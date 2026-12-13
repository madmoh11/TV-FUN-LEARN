package com.mohammad.lamma.phone

import android.app.Notification
import android.app.NotificationChannel
import android.app.NotificationManager
import android.app.PendingIntent
import android.app.Service
import android.content.Context
import android.content.Intent
import android.content.pm.PackageManager
import android.content.pm.ServiceInfo
import android.hardware.display.DisplayManager
import android.hardware.display.VirtualDisplay
import android.media.AudioAttributes
import android.media.AudioFormat
import android.media.AudioPlaybackCaptureConfiguration
import android.media.AudioRecord
import android.media.MediaCodec
import android.media.MediaCodecInfo
import android.media.MediaFormat
import android.media.projection.MediaProjection
import android.media.projection.MediaProjectionManager
import android.os.Build
import android.os.Bundle
import android.os.Handler
import android.os.HandlerThread
import android.os.Looper
import android.util.DisplayMetrics
import android.view.Surface
import android.view.WindowManager
import java.io.OutputStream
import java.net.InetSocketAddress
import java.net.Socket
import java.util.concurrent.LinkedBlockingDeque
import java.util.concurrent.TimeUnit

/**
 * Sends this phone's screen and the sound it plays to the TV. The screen is drawn into the phone's own H.264 encoder
 * and each frame goes out the moment it is ready; the sound other apps play is captured (Android 10 and later) and
 * sent as it is. When the Wi-Fi cannot keep up, waiting frames are thrown away and a fresh whole frame is asked for,
 * so the picture stays close to now instead of falling behind.
 */
class CastService : Service() {
    companion object {
        @Volatile var state = "off"; private set        // off, starting, on, lost (the TV went away), fail (the phone could not start it)
        @Volatile var sound = false; private set         // whether the phone's sound is being sent too
        @Volatile var paused = false; private set        // the picture and the sound are held back; the TV keeps the last picture
        @Volatile var quality = 1; private set           // see QUALITIES
        const val STOP = "com.mohammad.lamma.phone.CAST_STOP"
        const val PAUSE = "com.mohammad.lamma.phone.CAST_PAUSE"        // extra "on": true holds the picture back, false goes on
        const val QUALITY = "com.mohammad.lamma.phone.CAST_QUALITY"    // extra "q": 0..3
        /** Long side in pixels, frames a second, bits a second: 0 light (weak Wi-Fi), 1 balanced, 2 sharp (small text), 3 smooth (games). */
        val QUALITIES = arrayOf(intArrayOf(960, 24, 2_000_000), intArrayOf(1280, 30, 5_000_000), intArrayOf(1920, 30, 10_000_000), intArrayOf(1280, 60, 8_000_000))
        fun savedQuality(c: Context) = c.getSharedPreferences("cast", 0).getInt("q", 1).coerceIn(0, QUALITIES.size - 1)
        private const val RATE = 48000
        private const val CHUNK = RATE * 2 * 2 / 50      // 20 ms of stereo sound
        private const val MAX_WAITING = 20                // frames waiting to leave before the stream is cut back to now
    }
    private val ui = Handler(Looper.getMainLooper())
    private var projection: MediaProjection? = null
    private var display: VirtualDisplay? = null
    private var codec: MediaCodec? = null
    private var input: Surface? = null
    private var work: HandlerThread? = null
    private var sock: Socket? = null
    @Volatile private var alive = false
    private val queue = LinkedBlockingDeque<CastWire.Packet>()
    private val waiting = java.util.concurrent.atomic.AtomicInteger(0)
    @Volatile private var dropping = false
    private var rotation = -1
    private var gen = 0

    override fun onBind(i: Intent?) = null

    override fun onStartCommand(i: Intent?, flags: Int, id: Int): Int {
        if (i?.action == STOP || i == null) { end("off"); return START_NOT_STICKY }
        if (i.action == PAUSE) { if (alive) pause(i.getBooleanExtra("on", !paused)) else stopSelf(); return START_NOT_STICKY }
        if (i.action == QUALITY) { val q = i.getIntExtra("q", 1).coerceIn(0, QUALITIES.size - 1); getSharedPreferences("cast", 0).edit().putInt("q", q).apply()
            if (q != quality) { quality = q; if (alive && display != null) remake() }
            if (!alive) stopSelf(); return START_NOT_STICKY }
        val nm = getSystemService(NotificationManager::class.java)
        nm.createNotificationChannel(NotificationChannel("cast", getString(R.string.cast_title), NotificationManager.IMPORTANCE_LOW))
        paused = false; quality = savedQuality(this)
        val n = note()
        try { if (Build.VERSION.SDK_INT >= 29) startForeground(7, n, ServiceInfo.FOREGROUND_SERVICE_TYPE_MEDIA_PROJECTION) else startForeground(7, n) }
        catch (e: Throwable) { end("fail"); return START_NOT_STICKY }
        if (alive) stopAll()
        val code = i.getIntExtra("code", 0); val data: Intent? = if (Build.VERSION.SDK_INT >= 33) i.getParcelableExtra("data", Intent::class.java) else @Suppress("DEPRECATION") i.getParcelableExtra("data")
        val ip = i.getStringExtra("ip") ?: ""; val port = i.getIntExtra("port", 0)
        if (data == null || ip.isEmpty() || port <= 0) { end("fail"); return START_NOT_STICKY }
        state = "starting"; sound = false; alive = true
        val mp = try { getSystemService(MediaProjectionManager::class.java).getMediaProjection(code, data) } catch (e: Throwable) { null }
        if (mp == null) { end("fail"); return START_NOT_STICKY }
        projection = mp
        mp.registerCallback(object : MediaProjection.Callback() { override fun onStop() { ui.post { if (projection === mp) end("off") } } }, ui)
        work = HandlerThread("cast-encode").also { it.start() }
        Thread({ connect(ip, port, mp) }, "cast-send").start()
        return START_NOT_STICKY
    }

    private fun note(): Notification {
        val open = PendingIntent.getActivity(this, 0, Intent(this, MainActivity::class.java), PendingIntent.FLAG_IMMUTABLE)
        val stop = PendingIntent.getService(this, 1, Intent(this, CastService::class.java).setAction(STOP), PendingIntent.FLAG_IMMUTABLE)
        val hold = PendingIntent.getService(this, if (paused) 2 else 3, Intent(this, CastService::class.java).setAction(PAUSE).putExtra("on", !paused), PendingIntent.FLAG_IMMUTABLE or PendingIntent.FLAG_UPDATE_CURRENT)
        return Notification.Builder(this, "cast").setContentTitle(getString(R.string.cast_title)).setContentText(getString(if (paused) R.string.cast_text_paused else R.string.cast_text))
            .setSmallIcon(android.R.drawable.ic_menu_slideshow).setOngoing(true).setContentIntent(open)
            .addAction(Notification.Action.Builder(null, getString(if (paused) R.string.cast_resume else R.string.cast_pause), hold).build())
            .addAction(Notification.Action.Builder(null, getString(R.string.cast_stop), stop).build()).build()
    }
    /** Holds the picture and the sound back at once, or lets them go on from a whole fresh frame. What is already waiting to leave is thrown away. */
    private fun pause(on: Boolean) {
        if (on == paused) return
        paused = on
        if (on) { val it = queue.iterator(); while (it.hasNext()) { val k = it.next().kind; if (k == CastWire.VIDEO) { it.remove(); waiting.decrementAndGet() } else if (k == CastWire.AUDIO) it.remove() } }
        else { dropping = true; try { codec?.setParameters(Bundle().apply { putInt(MediaCodec.PARAMETER_KEY_REQUEST_SYNC_FRAME, 0) }) } catch (e: Throwable) { } }
        queue.offer(CastWire.Packet(CastWire.PAUSE, byteArrayOf(if (on) 1 else 0)))
        try { getSystemService(NotificationManager::class.java).notify(7, note()) } catch (e: Throwable) { }
    }

    private fun connect(ip: String, port: Int, mp: MediaProjection) {
        val s = Socket()
        try { s.tcpNoDelay = true; s.sendBufferSize = 256 * 1024; s.connect(InetSocketAddress(ip, port), 4000) }
        catch (e: Throwable) { ui.post { if (projection === mp) end("lost") }; return }
        sock = s
        ui.post { if (projection !== mp) return@post
            try { startVideo(mp); state = "on" } catch (e: Throwable) { end("fail"); return@post }
            startSound(mp) }
        try { val out: OutputStream = s.getOutputStream()
            var sent = android.os.SystemClock.uptimeMillis()
            while (alive && projection === mp) { val p = queue.poll(500, TimeUnit.MILLISECONDS)
                if (p == null) { if (paused && android.os.SystemClock.uptimeMillis() - sent > 2000) { CastWire.write(out, CastWire.PAUSE, byteArrayOf(1)); sent = android.os.SystemClock.uptimeMillis() }; continue }      // the TV must not think the phone is gone
                if (p.kind == CastWire.VIDEO) waiting.decrementAndGet()
                CastWire.write(out, p.kind, p.body); sent = android.os.SystemClock.uptimeMillis() }
        } catch (e: Throwable) { }
        ui.post { if (projection === mp) end(if (state == "on" || state == "starting") "lost" else state) }
    }

    // ---- the picture ----
    private fun screen(): IntArray { val m = DisplayMetrics(); @Suppress("DEPRECATION") (getSystemService(Context.WINDOW_SERVICE) as WindowManager).defaultDisplay.getRealMetrics(m)
        return intArrayOf(m.widthPixels, m.heightPixels, m.densityDpi) }
    private fun turned(): Int = @Suppress("DEPRECATION") (getSystemService(Context.WINDOW_SERVICE) as WindowManager).defaultDisplay.rotation

    private fun makeEncoder(w: Int, h: Int): MediaCodec {
        val f = MediaFormat.createVideoFormat(MediaFormat.MIMETYPE_VIDEO_AVC, w, h)
        f.setInteger(MediaFormat.KEY_COLOR_FORMAT, MediaCodecInfo.CodecCapabilities.COLOR_FormatSurface)
        val q = QUALITIES[quality]
        f.setInteger(MediaFormat.KEY_BIT_RATE, q[2]); f.setInteger(MediaFormat.KEY_FRAME_RATE, q[1]); f.setInteger(MediaFormat.KEY_I_FRAME_INTERVAL, 2)
        f.setFloat(MediaFormat.KEY_MAX_FPS_TO_ENCODER, q[1].toFloat())      // a 120 Hz phone screen is not sent at 120
        f.setLong(MediaFormat.KEY_REPEAT_PREVIOUS_FRAME_AFTER, 200_000L)       // a still screen is sent again five times a second, so a TV that joins late has a picture
        val c = MediaCodec.createEncoderByType(MediaFormat.MIMETYPE_VIDEO_AVC); val mine = ++gen
        c.setCallback(object : MediaCodec.Callback() {
            override fun onInputBufferAvailable(c: MediaCodec, i: Int) { }
            override fun onOutputBufferAvailable(c: MediaCodec, i: Int, info: MediaCodec.BufferInfo) {
                try { val buf = c.getOutputBuffer(i)
                    if (buf != null && info.size > 0 && mine == gen && alive) { val b = ByteArray(info.size); buf.position(info.offset); buf.get(b)
                        if (info.flags and MediaCodec.BUFFER_FLAG_CODEC_CONFIG != 0) queue.offer(CastWire.Packet(CastWire.VIDEO_CONFIG, CastWire.videoConfig(w, h, b)))
                        else frame(c, info.flags and MediaCodec.BUFFER_FLAG_KEY_FRAME != 0, info.presentationTimeUs, b) }
                    c.releaseOutputBuffer(i, false) } catch (e: Throwable) { }
            }
            override fun onError(c: MediaCodec, e: MediaCodec.CodecException) { ui.post { if (mine == gen) end("fail") } }
            override fun onOutputFormatChanged(c: MediaCodec, f: MediaFormat) { }
        }, Handler(work!!.looper))
        c.configure(f, null, null, MediaCodec.CONFIGURE_FLAG_ENCODE)
        return c
    }
    /** One encoded frame. When too many are waiting for the Wi-Fi, they are dropped and the encoder is asked for a frame that stands alone. */
    private fun frame(c: MediaCodec, key: Boolean, pts: Long, b: ByteArray) {
        if (paused) return
        if (dropping && !key) return
        if (!key && waiting.get() > MAX_WAITING) {
            dropping = true; val it = queue.iterator(); while (it.hasNext()) if (it.next().kind == CastWire.VIDEO) { it.remove(); waiting.decrementAndGet() }
            try { c.setParameters(Bundle().apply { putInt(MediaCodec.PARAMETER_KEY_REQUEST_SYNC_FRAME, 0) }) } catch (e: Throwable) { }
            return
        }
        dropping = false; waiting.incrementAndGet(); queue.offer(CastWire.Packet(CastWire.VIDEO, CastWire.video(key, pts, b)))
    }
    /** A running encoder for this screen and the surface it reads from: at the full size, or a smaller one when the phone's encoder refuses that. */
    private class Enc(val codec: MediaCodec, val surface: Surface, val w: Int, val h: Int)
    private fun openEncoder(m: IntArray): Enc {
        var last: Throwable? = null
        val top = QUALITIES[quality][0]
        for (side in intArrayOf(top, 1280, 960, 640).filter { it <= top }.distinct()) { val sz = CastWire.encodeSize(m[0], m[1], side); var c: MediaCodec? = null
            try { c = makeEncoder(sz[0], sz[1]); val s = c.createInputSurface(); c.start(); return Enc(c, s, sz[0], sz[1]) }
            catch (e: Throwable) { last = e; gen++; try { c?.release() } catch (x: Throwable) { } } }
        throw last ?: IllegalStateException()
    }
    private fun startVideo(mp: MediaProjection) {
        val m = screen(); rotation = turned()
        val e = openEncoder(m); codec = e.codec; input = e.surface
        display = mp.createVirtualDisplay("lamma", e.w, e.h, m[2], DisplayManager.VIRTUAL_DISPLAY_FLAG_AUTO_MIRROR, e.surface, null, null)
        (getSystemService(Context.DISPLAY_SERVICE) as DisplayManager).registerDisplayListener(turns, ui)
    }
    /** The phone was turned: the picture changes shape, so a new encoder takes over and tells the TV its new size. */
    private val turns = object : DisplayManager.DisplayListener {
        override fun onDisplayAdded(id: Int) { }
        override fun onDisplayRemoved(id: Int) { }
        override fun onDisplayChanged(id: Int) { if (id != android.view.Display.DEFAULT_DISPLAY || !alive) return
            val r = turned(); if (r == rotation) return; rotation = r
            remake() }
    }
    /** A new encoder takes over from the running one: the phone was turned, or another quality was chosen. */
    private fun remake() {
        val d = display ?: return; val old = codec; val oldIn = input
        try { val m = screen(); val e = openEncoder(m)
            d.resize(e.w, e.h, m[2]); d.surface = e.surface; codec = e.codec; input = e.surface; dropping = false
            try { old?.stop() } catch (e: Throwable) { }; try { old?.release() } catch (e: Throwable) { }; try { oldIn?.release() } catch (e: Throwable) { }
        } catch (e: Throwable) { end("fail") }
    }

    // ---- the sound ----
    private fun startSound(mp: MediaProjection) {
        if (Build.VERSION.SDK_INT < 29 || checkSelfPermission(android.Manifest.permission.RECORD_AUDIO) != PackageManager.PERMISSION_GRANTED) return
        val rec = try {
            val cfg = AudioPlaybackCaptureConfiguration.Builder(mp).addMatchingUsage(AudioAttributes.USAGE_MEDIA).addMatchingUsage(AudioAttributes.USAGE_GAME).addMatchingUsage(AudioAttributes.USAGE_UNKNOWN).build()
            val fmt = AudioFormat.Builder().setEncoding(AudioFormat.ENCODING_PCM_16BIT).setSampleRate(RATE).setChannelMask(AudioFormat.CHANNEL_IN_STEREO).build()
            val min = AudioRecord.getMinBufferSize(RATE, AudioFormat.CHANNEL_IN_STEREO, AudioFormat.ENCODING_PCM_16BIT)
            AudioRecord.Builder().setAudioFormat(fmt).setBufferSizeInBytes(maxOf(min * 2, CHUNK * 4)).setAudioPlaybackCaptureConfig(cfg).build().also { it.startRecording() }
        } catch (e: Throwable) { null } ?: return
        if (rec.recordingState != AudioRecord.RECORDSTATE_RECORDING) { try { rec.release() } catch (e: Throwable) { }; return }
        sound = true; queue.offer(CastWire.Packet(CastWire.AUDIO_CONFIG, CastWire.audioConfig(RATE, 2)))
        Thread({ val buf = ByteArray(CHUNK); var quiet = 0
            try { while (alive && projection === mp) { var n = 0
                    while (n < CHUNK) { val r = rec.read(buf, n, CHUNK - n); if (r <= 0) break; n += r }
                    if (n < CHUNK) break
                    var silent = true; var k = 0; while (k < CHUNK) { if (buf[k] != 0.toByte()) { silent = false; break }; k += 97 }
                    quiet = if (silent) quiet + 1 else 0
                    if (!paused && quiet < 25 && queue.size < 150) queue.offer(CastWire.Packet(CastWire.AUDIO, buf.copyOf())) }      // nothing is playing: nothing is sent
            } catch (e: Throwable) { }
            try { rec.stop() } catch (e: Throwable) { }; try { rec.release() } catch (e: Throwable) { } }, "cast-sound").start()
    }

    private fun stopAll() {
        alive = false; gen++
        try { (getSystemService(Context.DISPLAY_SERVICE) as DisplayManager).unregisterDisplayListener(turns) } catch (e: Throwable) { }
        try { display?.release() } catch (e: Throwable) { }; display = null
        try { codec?.stop() } catch (e: Throwable) { }; try { codec?.release() } catch (e: Throwable) { }; codec = null
        try { input?.release() } catch (e: Throwable) { }; input = null
        val p = projection; projection = null; try { p?.stop() } catch (e: Throwable) { }
        try { sock?.close() } catch (e: Throwable) { }; sock = null
        try { work?.quitSafely() } catch (e: Throwable) { }; work = null
        queue.clear(); waiting.set(0); dropping = false; sound = false; paused = false
    }
    private fun end(now: String) {
        stopAll(); state = now
        try { if (Build.VERSION.SDK_INT >= 24) stopForeground(STOP_FOREGROUND_REMOVE) else @Suppress("DEPRECATION") stopForeground(true) } catch (e: Throwable) { }
        stopSelf()
    }
    override fun onDestroy() { stopAll(); if (state == "on" || state == "starting") state = "off"; super.onDestroy() }
}

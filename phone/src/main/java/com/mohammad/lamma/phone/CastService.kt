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
        const val STOP = "com.mohammad.lamma.phone.CAST_STOP"
        private const val FPS = 30
        private const val BITRATE = 5_000_000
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
        val nm = getSystemService(NotificationManager::class.java)
        nm.createNotificationChannel(NotificationChannel("cast", getString(R.string.cast_title), NotificationManager.IMPORTANCE_LOW))
        val open = PendingIntent.getActivity(this, 0, Intent(this, MainActivity::class.java), PendingIntent.FLAG_IMMUTABLE)
        val stop = PendingIntent.getService(this, 1, Intent(this, CastService::class.java).setAction(STOP), PendingIntent.FLAG_IMMUTABLE)
        val n = Notification.Builder(this, "cast").setContentTitle(getString(R.string.cast_title)).setContentText(getString(R.string.cast_text)).setSmallIcon(android.R.drawable.ic_menu_slideshow)
            .setOngoing(true).setContentIntent(open).addAction(Notification.Action.Builder(null, getString(R.string.cast_stop), stop).build()).build()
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

    private fun connect(ip: String, port: Int, mp: MediaProjection) {
        val s = Socket()
        try { s.tcpNoDelay = true; s.sendBufferSize = 256 * 1024; s.connect(InetSocketAddress(ip, port), 4000) }
        catch (e: Throwable) { ui.post { if (projection === mp) end("lost") }; return }
        sock = s
        ui.post { if (projection !== mp) return@post
            try { startVideo(mp); state = "on" } catch (e: Throwable) { end("fail"); return@post }
            startSound(mp) }
        try { val out: OutputStream = s.getOutputStream()
            while (alive && projection === mp) { val p = queue.poll(500, TimeUnit.MILLISECONDS) ?: continue
                if (p.kind == CastWire.VIDEO) waiting.decrementAndGet()
                CastWire.write(out, p.kind, p.body) }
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
        f.setInteger(MediaFormat.KEY_BIT_RATE, BITRATE); f.setInteger(MediaFormat.KEY_FRAME_RATE, FPS); f.setInteger(MediaFormat.KEY_I_FRAME_INTERVAL, 2)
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
        for (side in intArrayOf(1280, 960, 640)) { val sz = CastWire.encodeSize(m[0], m[1], side); var c: MediaCodec? = null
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
            val d = display ?: return; val old = codec; val oldIn = input
            try { val m = screen(); val e = openEncoder(m)
                d.resize(e.w, e.h, m[2]); d.surface = e.surface; codec = e.codec; input = e.surface; dropping = false
                try { old?.stop() } catch (e: Throwable) { }; try { old?.release() } catch (e: Throwable) { }; try { oldIn?.release() } catch (e: Throwable) { }
            } catch (e: Throwable) { end("fail") } }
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
                    if (quiet < 25 && queue.size < 150) queue.offer(CastWire.Packet(CastWire.AUDIO, buf.copyOf())) }      // nothing is playing: nothing is sent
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
        queue.clear(); waiting.set(0); dropping = false; sound = false
    }
    private fun end(now: String) {
        stopAll(); state = now
        try { if (Build.VERSION.SDK_INT >= 24) stopForeground(STOP_FOREGROUND_REMOVE) else @Suppress("DEPRECATION") stopForeground(true) } catch (e: Throwable) { }
        stopSelf()
    }
    override fun onDestroy() { stopAll(); if (state == "on" || state == "starting") state = "off"; super.onDestroy() }
}

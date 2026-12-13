package com.mohammad.tvdraw

import android.content.Context
import android.graphics.SurfaceTexture
import android.media.AudioAttributes
import android.media.AudioFormat
import android.media.AudioManager
import android.media.AudioTrack
import android.media.MediaCodec
import android.media.MediaFormat
import android.os.Handler
import android.os.Looper
import android.view.Gravity
import android.view.Surface
import android.view.TextureView
import android.view.View
import android.widget.FrameLayout
import java.io.DataInputStream
import java.net.ServerSocket
import java.net.Socket
import java.util.concurrent.LinkedBlockingQueue
import kotlin.concurrent.thread

/**
 * Shows a phone's screen on the TV and plays its sound. The phone app connects, sends H.264 video and plain sound
 * (see CastWire); the picture is decoded by the TV's own decoder into a view that sits under the drawing layer, at the
 * size and in the corner the family chose. One phone at a time: a new one takes the place of the one before.
 */
class Cast(private val ctx: Context, private val layer: FrameLayout) {
    private val ui = Handler(Looper.getMainLooper())
    private val sp = ctx.getSharedPreferences("cast", 0)
    @Volatile var port = 0; private set
    @Volatile var state = "off"; private set          // off, on (a phone is showing), err (this TV could not decode it)
    @Volatile var size = sp.getInt("size", 50); private set
    @Volatile var pos = sp.getInt("pos", 8); private set
    @Volatile private var vw = 0
    @Volatile private var vh = 0
    @Volatile private var session: Session? = null
    private var tex: TextureView? = null
    @Volatile private var surface: Surface? = null
    private var frame: View? = null
    private var reader: Thread? = null

    fun start() { thread(name = "cast-accept") {
        var ss: ServerSocket? = null
        for (p in CastWire.PORTS) { try { ss = ServerSocket(p); break } catch (e: Throwable) { } }
        val s = ss ?: return@thread; port = s.localPort
        while (true) { val c = try { s.accept() } catch (e: Throwable) { break }
            session?.close(); try { reader?.join(1500) } catch (e: Throwable) { }          // the phone before lets go of the picture first
            val n = Session(c); session = n; reader = thread(name = "cast-read") { n.run() } }
    } }

    /** "cast size N" (percent of the screen), "cast pos N" (0..8, see CastBox), "cast stop". */
    fun command(p: List<String>) {
        when (p.getOrNull(1)) {
            "size" -> { size = (p.getOrNull(2)?.toIntOrNull() ?: size).coerceIn(15, 100); sp.edit().putInt("size", size).apply(); ui.post { layout() } }
            "pos" -> { pos = (p.getOrNull(2)?.toIntOrNull() ?: pos).coerceIn(0, 8); sp.edit().putInt("pos", pos).apply(); ui.post { layout() } }
            "stop" -> session?.close()
        }
    }
    @Volatile private var why = ""                    // with state err: surface (the view got no surface), codec (no decoder took the picture), plus the decoders tried
    fun status() = "|cast=$port|casts=$state|castz=$size|castp=$pos|castw=$vw|casth=$vh|caste=$why"

    // ---- the picture's place on the screen (UI thread) ----
    private fun layout() {
        val t = tex ?: return; val sw = layer.width; val sh = layer.height
        if (sw <= 0 || sh <= 0 || vw <= 0 || vh <= 0) return
        val b = CastBox.place(sw, sh, vw, vh, size, pos)
        fun put(v: View, x: Int, y: Int, w: Int, h: Int) { val lp = v.layoutParams as FrameLayout.LayoutParams
            if (lp.width != w || lp.height != h || lp.leftMargin != x || lp.topMargin != y) { lp.width = w; lp.height = h; lp.leftMargin = x; lp.topMargin = y; lp.gravity = Gravity.TOP or Gravity.LEFT; v.layoutParams = lp } }
        val e = if (size >= 100) 0 else maxOf(2, sh / 360)                    // a thin dark edge, so the picture stands out from what is behind it
        frame?.let { put(it, (b[0] - e).coerceAtLeast(0), (b[1] - e).coerceAtLeast(0), minOf(sw, b[2] + 2 * e), minOf(sh, b[3] + 2 * e)); it.visibility = if (e == 0) View.GONE else View.VISIBLE }
        put(t, b[0], b[1], b[2], b[3])
    }
    private fun show() {
        if (tex != null) { layout(); return }
        val f = View(ctx); f.setBackgroundColor(0xE6000000.toInt()); frame = f
        val t = TextureView(ctx); t.isOpaque = true; tex = t
        t.surfaceTextureListener = object : TextureView.SurfaceTextureListener {
            override fun onSurfaceTextureAvailable(st: SurfaceTexture, w: Int, h: Int) { surface = Surface(st) }
            override fun onSurfaceTextureSizeChanged(st: SurfaceTexture, w: Int, h: Int) { }
            override fun onSurfaceTextureDestroyed(st: SurfaceTexture): Boolean { surface = null; return true }
            override fun onSurfaceTextureUpdated(st: SurfaceTexture) { }
        }
        layer.addView(f, 0, FrameLayout.LayoutParams(1, 1)); layer.addView(t, 1, FrameLayout.LayoutParams(1, 1))
        layout()
    }
    private fun hide() { tex?.let { layer.removeView(it) }; frame?.let { layer.removeView(it) }; tex = null; frame = null; surface = null }

    private inner class Session(private val sock: Socket) {
        @Volatile private var open = true
        private var codec: MediaCodec? = null
        @Volatile private var drain: Thread? = null
        private var waitKey = true
        private var track: AudioTrack? = null
        private val sound = LinkedBlockingQueue<ByteArray>()

        fun close() { open = false; try { sock.close() } catch (e: Throwable) { } }

        fun run() {
            try {
                sock.tcpNoDelay = true; sock.soTimeout = 15000
                val inp = DataInputStream(java.io.BufferedInputStream(sock.getInputStream(), 1 shl 16))
                state = "on"; why = ""
                while (open) { val pk = CastWire.read(inp) ?: break
                    when (pk.kind) {
                        CastWire.VIDEO_CONFIG -> config(pk.body)
                        CastWire.VIDEO -> video(pk.body)
                        CastWire.AUDIO_CONFIG -> audioConfig(CastWire.int(pk.body, 0), CastWire.int(pk.body, 4))
                        CastWire.AUDIO -> { if (sound.size > 25) { repeat(12) { sound.poll() } }; sound.offer(pk.body) }      // behind by half a second: catch up
                        CastWire.BYE -> open = false
                    } }
            } catch (e: Throwable) { }
            open = false; try { sock.close() } catch (e: Throwable) { }
            stopCodec(); try { track?.pause(); track?.flush(); track?.release() } catch (e: Throwable) { }; track = null
            if (session === this) { session = null; if (state != "err") state = "off"; vw = 0; vh = 0; ui.post { if (session == null) hide() } }
        }

        private fun stopCodec() { val c = codec; codec = null; val d = drain; drain = null
            try { d?.join(600) } catch (e: Throwable) { }
            try { c?.stop() } catch (e: Throwable) { }; try { c?.release() } catch (e: Throwable) { } }

        private var last: ByteArray? = null          // the last picture size and its codec data, to start over with another decoder
        private var skip = 0                         // how many of this TV's decoders have already failed on this picture
        @Volatile private var broken = false

        /** This TV's H.264 decoders, best first: its own chip's before plain software, those that say they take this size before the rest. */
        private fun decoders(w: Int, h: Int): List<android.media.MediaCodecInfo> {
            val all = try { android.media.MediaCodecList(android.media.MediaCodecList.REGULAR_CODECS).codecInfos.filter { i -> !i.isEncoder && !i.name.endsWith(".secure") &&
                i.supportedTypes.any { it.equals(MediaFormat.MIMETYPE_VIDEO_AVC, true) } } } catch (e: Throwable) { emptyList() }
            fun soft(i: android.media.MediaCodecInfo) = if (android.os.Build.VERSION.SDK_INT >= 29) i.isSoftwareOnly else i.name.startsWith("OMX.google.") || i.name.startsWith("c2.android.")
            fun fits(i: android.media.MediaCodecInfo) = try { i.getCapabilitiesForType(MediaFormat.MIMETYPE_VIDEO_AVC).videoCapabilities.isSizeSupported(w, h) } catch (e: Throwable) { false }
            return all.sortedBy { (if (fits(it)) 0 else 2) + (if (soft(it)) 1 else 0) }
        }

        /** A new picture size (the phone was turned) or the first one: the decoder is made again for it. */
        private fun config(b: ByteArray, again: Boolean = false) {
            if (b.size < 9) return
            val w = CastWire.int(b, 0); val h = CastWire.int(b, 4); if (w !in 16..4096 || h !in 16..4096) return
            if (!again) skip = 0
            stopCodec(); vw = w; vh = h; waitKey = true; last = b; broken = false
            ui.post { show() }
            var n = 0; while (open && surface == null && n++ < 250) Thread.sleep(20)        // the view needs a moment to get its surface
            val s = surface ?: run { state = "err"; why = "surface"; return }
            val list = decoders(w, h); var tried = ""
            while (true) {
                val info = list.getOrNull(skip); if (info == null && !(list.isEmpty() && skip == 0)) break
                var c: MediaCodec? = null
                try {
                    val f = MediaFormat.createVideoFormat(MediaFormat.MIMETYPE_VIDEO_AVC, w, h)
                    if (info != null && android.os.Build.VERSION.SDK_INT >= 30 && try { info.getCapabilitiesForType(MediaFormat.MIMETYPE_VIDEO_AVC)
                            .isFeatureSupported(android.media.MediaCodecInfo.CodecCapabilities.FEATURE_LowLatency) } catch (e: Throwable) { false }) f.setInteger(MediaFormat.KEY_LOW_LATENCY, 1)
                    val made = if (info != null) MediaCodec.createByCodecName(info.name) else MediaCodec.createDecoderByType(MediaFormat.MIMETYPE_VIDEO_AVC); c = made
                    made.configure(f, s, null, 0); made.start()
                    if (!feed(made, b, 8, b.size - 8, 0, MediaCodec.BUFFER_FLAG_CODEC_CONFIG, 1000)) throw IllegalStateException("no input")
                    codec = made; state = "on"; why = ""
                    drain = thread(name = "cast-draw") { val bi = MediaCodec.BufferInfo()
                        try { while (open && codec === made) { val i = made.dequeueOutputBuffer(bi, 20000); if (i >= 0) made.releaseOutputBuffer(i, true) } }
                        catch (e: Throwable) { if (codec === made) broken = true } }
                    return
                } catch (e: Throwable) {
                    try { c?.release() } catch (x: Throwable) { }
                    tried += (info?.name ?: "default") + ":" + e.javaClass.simpleName + " "; skip++
                    if (info == null) break
                }
            }
            codec = null; state = "err"; why = ("codec ${w}x$h " + tried).trim().replace('|', '/').take(160)
        }
        /** The decoder gave up in the middle: the next one takes over from the following full frame. */
        private fun retry() { val b = last ?: return; skip++; config(b, true) }
        private fun feed(c: MediaCodec, b: ByteArray, off: Int, len: Int, pts: Long, flags: Int, waitMs: Long): Boolean {
            val i = c.dequeueInputBuffer(waitMs * 1000); if (i < 0) return false
            val buf = c.getInputBuffer(i) ?: return false
            if (len > buf.capacity()) { c.queueInputBuffer(i, 0, 0, pts, 0); return false }
            buf.clear(); buf.put(b, off, len); c.queueInputBuffer(i, 0, len, pts, flags); return true
        }
        private fun video(b: ByteArray) {
            if (broken) retry()
            val c = codec ?: return; if (b.size < 10) return
            val key = b[0].toInt() and 1 != 0
            if (waitKey && !key) return                                          // a frame that leans on one we never showed would only smear
            try { if (feed(c, b, 9, b.size - 9, CastWire.long(b, 1), 0, 250)) waitKey = false else waitKey = true }
            catch (e: Throwable) { waitKey = true; retry() }
        }

        private fun audioConfig(rate: Int, channels: Int) {
            if (rate !in 8000..96000 || channels !in 1..2 || track != null) return
            try {
                val mask = if (channels == 2) AudioFormat.CHANNEL_OUT_STEREO else AudioFormat.CHANNEL_OUT_MONO
                val min = AudioTrack.getMinBufferSize(rate, mask, AudioFormat.ENCODING_PCM_16BIT)
                val t = AudioTrack.Builder().setAudioAttributes(AudioAttributes.Builder().setUsage(AudioAttributes.USAGE_MEDIA).setContentType(AudioAttributes.CONTENT_TYPE_MOVIE).build())
                    .setAudioFormat(AudioFormat.Builder().setEncoding(AudioFormat.ENCODING_PCM_16BIT).setSampleRate(rate).setChannelMask(mask).build())
                    .setBufferSizeInBytes(maxOf(min, rate * channels * 2 / 8)).setTransferMode(AudioTrack.MODE_STREAM).setSessionId(AudioManager.AUDIO_SESSION_ID_GENERATE).build()
                t.play(); track = t
                thread(name = "cast-sound") { try { while (open) { val a = sound.poll(200, java.util.concurrent.TimeUnit.MILLISECONDS) ?: continue; t.write(a, 0, a.size) } } catch (e: Throwable) { } }
            } catch (e: Throwable) { track = null }
        }
    }
}

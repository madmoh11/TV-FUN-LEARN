package com.mohammad.tvdraw

import java.io.DataInputStream
import java.io.DataOutputStream
import java.io.EOFException
import java.io.InputStream
import java.io.OutputStream

/**
 * How a phone sends its screen and its sound to the TV over one connection: packets of a kind, a length and a body.
 * The phone app carries the same file under its own package. Plain Kotlin, so both ends can be tested together.
 */
object CastWire {
    const val VIDEO_CONFIG = 1      // width, height, then what the decoder must be told first (SPS and PPS)
    const val VIDEO = 2             // one byte of flags (1 = a frame that stands alone), the time in microseconds, the frame
    const val AUDIO_CONFIG = 3      // sample rate, channels
    const val AUDIO = 4             // 16-bit samples
    const val BYE = 5
    const val PAUSE = 6             // one byte: 1 the phone holds its picture back (sent again every two seconds, so the TV keeps waiting), 0 it goes on
    const val MAX = 4 * 1024 * 1024
    val PORTS = listOf(8790, 8791, 8792, 9330)

    class Packet(val kind: Int, val body: ByteArray)

    fun write(out: OutputStream, kind: Int, body: ByteArray, len: Int = body.size) {
        val h = ByteArray(5); h[0] = kind.toByte(); h[1] = (len ushr 24).toByte(); h[2] = (len ushr 16).toByte(); h[3] = (len ushr 8).toByte(); h[4] = len.toByte()
        out.write(h); out.write(body, 0, len)
    }
    /** The next packet, or null when the other side has gone or sends something that is not ours. */
    fun read(inp: InputStream): Packet? {
        val d = inp as? DataInputStream ?: DataInputStream(inp)
        return try { val kind = d.readUnsignedByte(); val len = d.readInt()
            if (kind !in VIDEO_CONFIG..BYE || len < 0 || len > MAX) null else { val b = ByteArray(len); d.readFully(b); Packet(kind, b) } }
        catch (e: EOFException) { null }
    }

    fun videoConfig(w: Int, h: Int, csd: ByteArray): ByteArray { val o = java.io.ByteArrayOutputStream(); DataOutputStream(o).apply { writeInt(w); writeInt(h); write(csd) }; return o.toByteArray() }
    fun video(key: Boolean, ptsUs: Long, data: ByteArray, len: Int = data.size): ByteArray { val o = java.io.ByteArrayOutputStream(len + 9); DataOutputStream(o).apply { writeByte(if (key) 1 else 0); writeLong(ptsUs); write(data, 0, len) }; return o.toByteArray() }
    fun audioConfig(rate: Int, channels: Int): ByteArray { val o = java.io.ByteArrayOutputStream(); DataOutputStream(o).apply { writeInt(rate); writeInt(channels) }; return o.toByteArray() }
    fun int(b: ByteArray, at: Int) = ((b[at].toInt() and 255) shl 24) or ((b[at + 1].toInt() and 255) shl 16) or ((b[at + 2].toInt() and 255) shl 8) or (b[at + 3].toInt() and 255)
    fun long(b: ByteArray, at: Int) = (int(b, at).toLong() shl 32) or (int(b, at + 4).toLong() and 0xFFFFFFFFL)

    /** The size the phone encodes at: its screen scaled so the long side is at most [longSide], both sides a multiple of 16. */
    fun encodeSize(screenW: Int, screenH: Int, longSide: Int = 1280): IntArray {
        val big = maxOf(screenW, screenH).coerceAtLeast(1)
        // a TV shows 1080 lines at most, and many TV decoders take nothing taller than 1088: an upright phone is sent no taller
        val k = minOf(minOf(1f, longSide.toFloat() / big), 1088f / screenH.coerceAtLeast(1))
        fun r(v: Int) = (Math.round(v * k / 16f) * 16).coerceAtLeast(16)
        return intArrayOf(r(screenW), r(screenH))
    }
}

/** Where the phone's picture sits on the TV. Plain numbers, so it can be tested. */
object CastBox {
    val SIZES = listOf(25, 35, 50, 70, 100)
    const val MARGIN = 0.022f                 // of the screen's height, kept from the edges unless the picture fills the screen
    /**
     * left, top, width, height of the picture on a screen of sw x sh. It keeps the phone's shape and fits inside
     * [size] percent of the screen's width and height. [pos] is 0..8, counted like a phone's keypad: 0 top left,
     * 1 top middle, 2 top right, 3 middle left, 4 the centre, ... 8 bottom right.
     */
    fun place(sw: Int, sh: Int, vw: Int, vh: Int, size: Int, pos: Int, fill: Boolean = false): IntArray {
        val s = size.coerceIn(15, 100) / 100f; val vw1 = vw.coerceAtLeast(1); val vh1 = vh.coerceAtLeast(1)
        val k = minOf(sw * s / vw1, sh * s / vh1)
        val full = fills(vw1, vh1, fill)                       // the box takes the screen's own shape and the picture is cut to cover it
        val w = (if (full) Math.round(sw * s) else Math.round(vw1 * k)).coerceIn(1, sw); val h = (if (full) Math.round(sh * s) else Math.round(vh1 * k)).coerceIn(1, sh)
        val m = if (size >= 100) 0 else Math.round(sh * MARGIN)
        val p = pos.coerceIn(0, 8); val col = p % 3; val row = p / 3
        val x = when (col) { 0 -> m; 1 -> (sw - w) / 2; else -> sw - w - m }.coerceIn(0, sw - w)
        val y = when (row) { 0 -> m; 1 -> (sh - h) / 2; else -> sh - h - m }.coerceIn(0, sh - h)
        return intArrayOf(x, y, w, h)
    }
    /** Filling is for a phone held sideways: an upright one would lose most of its picture. */
    fun fills(vw: Int, vh: Int, fill: Boolean) = fill && vw > vh
    /** How much a picture of vw x vh, stretched over a box of bw x bh, must grow sideways and upwards to cover the box in its own shape. */
    fun cover(vw: Int, vh: Int, bw: Int, bh: Int): FloatArray {
        val a = vw.coerceAtLeast(1).toFloat() / vh.coerceAtLeast(1); val b = bw.coerceAtLeast(1).toFloat() / bh.coerceAtLeast(1)
        return if (a > b) floatArrayOf(a / b, 1f) else floatArrayOf(1f, b / a)
    }
    /** The place a remote's arrow leads to from [pos]: dx and dy are -1, 0 or 1. */
    fun step(pos: Int, dx: Int, dy: Int): Int { val p = pos.coerceIn(0, 8); return (p / 3 + dy).coerceIn(0, 2) * 3 + (p % 3 + dx).coerceIn(0, 2) }
    /** The size after [size] in the quick sizes, back to the smallest after the largest. */
    fun nextSize(size: Int): Int = SIZES.firstOrNull { it > size } ?: SIZES[0]
}

package com.mohammad.lamma.phone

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

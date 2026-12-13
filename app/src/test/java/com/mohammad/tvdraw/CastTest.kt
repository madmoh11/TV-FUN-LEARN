package com.mohammad.tvdraw

import org.junit.Assert.*
import org.junit.Test
import java.io.ByteArrayInputStream
import java.io.ByteArrayOutputStream

class CastTest {
    @Test fun packetsArriveAsTheyWereSent() {
        val o = ByteArrayOutputStream()
        val csd = byteArrayOf(0, 0, 0, 1, 103, 66, 0, 0, 0, 1, 104); val pic = ByteArray(70000) { (it * 7).toByte() }
        CastWire.write(o, CastWire.VIDEO_CONFIG, CastWire.videoConfig(576, 1280, csd))
        CastWire.write(o, CastWire.VIDEO, CastWire.video(true, 123456789012L, pic))
        CastWire.write(o, CastWire.AUDIO_CONFIG, CastWire.audioConfig(48000, 2))
        CastWire.write(o, CastWire.AUDIO, ByteArray(3840) { 5 })
        CastWire.write(o, CastWire.VIDEO, CastWire.video(false, 7L, pic, 10))
        val i = java.io.DataInputStream(ByteArrayInputStream(o.toByteArray()))
        val c = CastWire.read(i)!!; assertEquals(CastWire.VIDEO_CONFIG, c.kind); assertEquals(576, CastWire.int(c.body, 0)); assertEquals(1280, CastWire.int(c.body, 4)); assertArrayEquals(csd, c.body.copyOfRange(8, c.body.size))
        val v = CastWire.read(i)!!; assertEquals(1, v.body[0].toInt()); assertEquals(123456789012L, CastWire.long(v.body, 1)); assertArrayEquals(pic, v.body.copyOfRange(9, v.body.size))
        val a = CastWire.read(i)!!; assertEquals(48000, CastWire.int(a.body, 0)); assertEquals(2, CastWire.int(a.body, 4))
        assertEquals(3840, CastWire.read(i)!!.body.size)
        val s = CastWire.read(i)!!; assertEquals(0, s.body[0].toInt()); assertEquals(19, s.body.size)
        assertNull("the end of the stream is not an error", CastWire.read(i))
        assertNull("something that is not ours is refused", CastWire.read(ByteArrayInputStream(byteArrayOf(71, 69, 84, 32, 47, 32, 72))))
        assertNull("a length nobody would send is refused", CastWire.read(ByteArrayInputStream(byteArrayOf(2, 127, 0, 0, 0, 1))))
    }

    @Test fun thePhoneEncodesAtASizeEveryEncoderTakes() {
        assertArrayEquals("an upright phone is no taller than a TV decoder takes", intArrayOf(496, 1088), CastWire.encodeSize(1080, 2400)); assertArrayEquals(intArrayOf(1280, 576), CastWire.encodeSize(2400, 1080))
        assertArrayEquals(intArrayOf(608, 1088), CastWire.encodeSize(1440, 2560)); assertArrayEquals("a small screen is not blown up", intArrayOf(480, 800), CastWire.encodeSize(480, 800))
        for (s in listOf(intArrayOf(1080, 2340), intArrayOf(1170, 2532), intArrayOf(1600, 2560), intArrayOf(720, 1612))) { val e = CastWire.encodeSize(s[0], s[1])
            assertEquals(0, e[0] % 16); assertEquals(0, e[1] % 16); assertTrue(maxOf(e[0], e[1]) <= 1280)
            assertEquals("the shape is kept", s[0].toFloat() / s[1], e[0].toFloat() / e[1], 0.03f) }
    }

    @Test fun thePictureSitsWhereAndAsLargeAsChosen() {
        val sw = 1920; val sh = 1080; val m = Math.round(sh * CastBox.MARGIN)
        // an upright phone, half the screen, bottom right
        var b = CastBox.place(sw, sh, 576, 1280, 50, 8); assertEquals(540, b[3]); assertEquals(243, b[2]); assertEquals(sw - 243 - m, b[0]); assertEquals(sh - 540 - m, b[1])
        b = CastBox.place(sw, sh, 576, 1280, 50, 0); assertEquals(m, b[0]); assertEquals(m, b[1])
        b = CastBox.place(sw, sh, 576, 1280, 50, 4); assertEquals((sw - 243) / 2, b[0]); assertEquals(270, b[1])
        b = CastBox.place(sw, sh, 576, 1280, 50, 2); assertEquals(sw - 243 - m, b[0]); assertEquals(m, b[1])
        b = CastBox.place(sw, sh, 576, 1280, 50, 6); assertEquals(m, b[0]); assertEquals(sh - 540 - m, b[1])
        // the whole screen: an upright phone is as tall as the TV and in the middle; a phone on its side fills it
        b = CastBox.place(sw, sh, 576, 1280, 100, 4); assertEquals(sh, b[3]); assertEquals(486, b[2]); assertEquals(0, b[1]); assertEquals(717, b[0])
        b = CastBox.place(sw, sh, 1280, 720, 100, 8); assertArrayEquals(intArrayOf(0, 0, 1920, 1080), b)
        b = CastBox.place(sw, sh, 1280, 576, 50, 7); assertEquals(960, b[2]); assertEquals(432, b[3]); assertEquals(480, b[0]); assertEquals(sh - 432 - m, b[1])
        for (size in CastBox.SIZES + listOf(15, 5, 300)) for (pos in -1..9) for (v in listOf(intArrayOf(576, 1280), intArrayOf(1280, 576), intArrayOf(16, 4096))) { val r = CastBox.place(sw, sh, v[0], v[1], size, pos)
            assertTrue("always inside the screen: $size $pos ${r.toList()}", r[0] >= 0 && r[1] >= 0 && r[2] >= 1 && r[3] >= 1 && r[0] + r[2] <= sw && r[1] + r[3] <= sh) }
    }

    @Test fun theSameWordsOnBothEnds() {
        // the phone app carries its own copy of the wire format: the two must not drift apart
        fun body(p: String) = java.io.File(p).readText().substringAfter("object CastWire").substringBefore("/** Where the phone").trim()
        val tv = body("src/main/java/com/mohammad/tvdraw/CastWire.kt"); val phone = body("../phone/src/main/java/com/mohammad/lamma/phone/CastWire.kt")
        assertTrue(tv.length > 500); assertEquals(tv, phone)
    }

    @Test fun aSidewaysPhoneCanFillItsBoxAndAnUprightOneIsNeverCut() {
        val sw = 1920; val sh = 1080
        assertArrayEquals("20:9 covers the whole TV", intArrayOf(0, 0, 1920, 1080), CastBox.place(sw, sh, 1280, 576, 100, 4, true))
        assertArrayEquals("without filling it keeps its shape", intArrayOf(0, 108, 1920, 864), CastBox.place(sw, sh, 1280, 576, 100, 4, false))
        var b = CastBox.place(sw, sh, 1280, 576, 50, 8, true); assertEquals(960, b[2]); assertEquals(540, b[3])
        assertArrayEquals("upright: the same with and without", CastBox.place(sw, sh, 496, 1088, 70, 2, false), CastBox.place(sw, sh, 496, 1088, 70, 2, true))
        val k = CastBox.cover(1280, 576, 1920, 1080); assertEquals(1.25f, k[0], 0.001f); assertEquals(1f, k[1], 0.001f)       // a fifth of the width goes
        val k2 = CastBox.cover(1280, 960, 1920, 1080); assertEquals(1f, k2[0], 0.001f); assertEquals(1.3333f, k2[1], 0.001f)
    }
    @Test fun theRemoteWalksThePlacesAndTheSizes() {
        assertEquals(7, CastBox.step(8, -1, 0)); assertEquals(8, CastBox.step(8, 1, 0)); assertEquals(5, CastBox.step(8, 0, -1)); assertEquals(8, CastBox.step(8, 0, 1))
        assertEquals(1, CastBox.step(4, 0, -1)); assertEquals(3, CastBox.step(4, -1, 0)); assertEquals(0, CastBox.step(0, -1, -1))
        assertEquals(35, CastBox.nextSize(25)); assertEquals(70, CastBox.nextSize(50)); assertEquals(100, CastBox.nextSize(70)); assertEquals(25, CastBox.nextSize(100)); assertEquals(50, CastBox.nextSize(40))
    }
}

package com.mohammad.tvdraw

import org.junit.Assert.assertEquals
import org.junit.Assert.assertFalse
import org.junit.Assert.assertTrue
import org.junit.Test
import kotlin.random.Random

class SlingTest {
    private fun core() = SlingCore(Random(7))
    /** Puts one still bird where it is wanted. */
    private fun SlingCore.put(kind: Int, x: Float, y: Float): SlingCore.Bird { val b = SlingCore.Bird(kind, x, y, 0f, 0f); birds.clear(); birds.add(b); return b }
    private fun SlingCore.run(seconds: Float, playing: Boolean = true) { var t = 0f; while (t < seconds) { step(0.02f, playing); t += 0.02f } }

    @Test fun aFullPullLandsWhereThePhonePointsAndAWeakOneFallsShort() {
        assertEquals(0f, SlingCore.drop(1f), 0.0001f); assertTrue(SlingCore.drop(0.5f) > 0.05f); assertTrue(SlingCore.drop(0.2f) > SlingCore.drop(0.5f))
        assertTrue("a weak stone is slower", SlingCore.flight(0.3f) > SlingCore.flight(1f))
        val c = core(); c.join("a", "Sara"); c.aim("a", 0.5f, 0.4f)
        val y = 0.4f * 0.74f; val bird = c.put(1, SlingCore.ASPECT / 2, y)
        assertTrue(c.fire("a", 1f, 0f, true)); assertFalse("the sling is still being loaded", c.fire("a", 1f, 0f, true))
        c.birds.clear(); c.birds.add(bird); c.run(0.3f); c.birds.removeAll { it !== bird }; assertTrue("still in the air", bird.alive)
        c.run(0.4f); assertFalse(bird.alive); val p = c.players["a"]!!
        assertEquals(2, p.score); assertEquals(1, p.hits); assertEquals(1, p.shots); assertEquals(1, p.seq); assertEquals(2, p.lastPoints)
        // the same aim with a weak pull drops under the bird
        val b2 = c.put(1, SlingCore.ASPECT / 2, y); c.run(0.5f); c.birds.clear(); c.birds.add(b2)
        assertTrue(c.fire("a", 0.3f, 0f, true)); c.run(1.2f); assertTrue("fell short", b2.alive || c.birds.none { it === b2 }); assertEquals(2, p.score); assertEquals(0, p.lastPoints); assertEquals(0, p.streak)
    }
    @Test fun pullingToOneSideThrowsToTheOther() {
        val c = core(); c.join("a", ""); c.aim("a", 0.5f, 0.4f)
        c.fire("a", 1f, 1f, false); assertTrue(c.stones[0].tx < SlingCore.ASPECT / 2); assertEquals(0, c.players["a"]!!.shots)
    }
    @Test fun threeInARowEarnOneMoreAndTheGoldenBirdIsWorthFive() {
        val c = core(); c.join("a", ""); c.aim("a", 0.5f, 0.4f); val p = c.players["a"]!!
        val kinds = intArrayOf(0, 0, 0, 2); var want = 0
        for ((i, k) in kinds.withIndex()) { val b = c.put(k, SlingCore.ASPECT / 2, 0.4f * 0.74f); assertTrue(c.fire("a", 1f, 0f, true))
            repeat(40) { c.birds.removeAll { it !== b }; if (b !in c.birds) c.birds.add(b); c.step(0.02f, true) }
            want += SlingCore.POINTS[k] + (if (i >= 2) 1 else 0); assertEquals("after stone " + (i + 1), want, p.score) }
        assertEquals(4, p.best)
    }
    @Test fun sixPlayersStandApartAndTheClockEndsTheRound() {
        val c = core(); for (i in 1..6) assertTrue(c.join("p$i", "")); assertFalse(c.join("p7", ""))
        val lanes = c.players.values.map { it.lane }; assertEquals(6, lanes.distinct().size); assertTrue(lanes.all { it > 0f && it < SlingCore.ASPECT }); assertEquals(6, c.players.values.map { it.color }.distinct().size)
        c.leave("p2"); assertTrue(c.join("p7", "")); assertEquals(1, c.players["p7"]!!.color)
        c.duration = 30; c.reset(); c.run(29f); assertFalse(c.over); c.run(2f); assertTrue(c.over); assertFalse(c.fire("p1", 1f, 0f, true))
        assertTrue("birds keep crossing the sky", c.birds.isNotEmpty()); assertTrue(c.birds.all { it.y > 0f && it.y < 0.7f || !it.alive })
        c.run(5f, false); assertEquals("the lobby does not run the clock", 0f, c.timeLeft, 0.001f)
    }
}

package com.mohammad.lamma.phone

import org.junit.Assert.assertEquals
import org.junit.Assert.assertTrue
import org.junit.Test
import kotlin.math.cos
import kotlin.math.sin

class PointingTest {
    /** The rotation matrix of a phone whose top edge points [yaw] degrees right of north and is lifted [tilt] degrees from lying flat. */
    private fun phone(yaw: Double, tilt: Double): FloatArray {
        val a = Math.toRadians(yaw); val t = Math.toRadians(tilt)
        val x = doubleArrayOf(cos(a), -sin(a), 0.0)                                   // the phone's right side, in east, north, up
        val y = doubleArrayOf(sin(a) * cos(t), cos(a) * cos(t), sin(t))               // its top edge
        val z = doubleArrayOf(x[1] * y[2] - x[2] * y[1], x[2] * y[0] - x[0] * y[2], x[0] * y[1] - x[1] * y[0])      // out of the screen
        return floatArrayOf(x[0].toFloat(), y[0].toFloat(), z[0].toFloat(), x[1].toFloat(), y[1].toFloat(), z[1].toFloat(), x[2].toFloat(), y[2].toFloat(), z[2].toFloat())
    }
    @Test fun turningRightAndLiftingAreRead() {
        val a = pointing(phone(0.0, 45.0)); assertEquals(0f, a[0], 0.5f); assertEquals(0f, a[1], 0.5f)
        val right = pointing(phone(20.0, 45.0)); assertEquals(20f, right[0], 0.5f); assertEquals(0f, right[1], 0.5f)
        val up = pointing(phone(0.0, 60.0)); assertEquals(0f, up[0], 0.5f); assertEquals(15f, up[1], 0.5f)
        val left = pointing(phone(-30.0, 30.0)); assertEquals(-30f, left[0], 0.5f); assertEquals(-15f, left[1], 0.5f)
    }
    @Test fun itStaysSteadyFromFlatToUpright() {
        for (tilt in listOf(0.0, 20.0, 70.0, 90.0)) { val p = pointing(phone(35.0, tilt)); assertEquals("turn at tilt $tilt", 35f, p[0], 0.5f); assertEquals(tilt.toFloat() - 45f, p[1], 0.5f) }
        assertTrue(pointing(phone(179.0, 45.0))[0] > 170f)
    }
}

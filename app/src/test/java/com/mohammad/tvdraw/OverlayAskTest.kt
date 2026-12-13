package com.mohammad.tvdraw

import android.os.Looper
import org.junit.Assert.assertEquals
import org.junit.Assert.assertNotNull
import org.junit.Assert.assertNull
import org.junit.Assert.assertTrue
import org.junit.Test
import org.junit.runner.RunWith
import org.robolectric.Robolectric
import org.robolectric.RobolectricTestRunner
import org.robolectric.Shadows.shadowOf
import org.robolectric.annotation.Config
import org.robolectric.shadows.ShadowAlertDialog
import org.robolectric.shadows.ShadowSettings

/** A TV that has not allowed Lamma to show over other apps: the home screen opens and says so, instead of the app closing. */
@RunWith(RobolectricTestRunner::class)
@Config(sdk = [28], qualifiers = "ar-w1920dp-h1080dp-land-mdpi")
class OverlayAskTest {
    @Test fun asksWhenNotAllowed() {
        ShadowSettings.setCanDrawOverlays(false); ShadowAlertDialog.reset()
        val c = Robolectric.buildActivity(HomeActivity::class.java).setup(); shadowOf(Looper.getMainLooper()).idle()
        val d = ShadowAlertDialog.getLatestAlertDialog(); assertNotNull(d); assertTrue(d.isShowing)
        c.pause(); assertEquals(false, d.isShowing)
    }
    @Test fun silentWhenAllowed() {
        ShadowSettings.setCanDrawOverlays(true); ShadowAlertDialog.reset()
        Robolectric.buildActivity(HomeActivity::class.java).setup(); shadowOf(Looper.getMainLooper()).idle()
        assertNull(ShadowAlertDialog.getLatestAlertDialog())
    }
    @Test fun serviceSurvivesARefusedWindow() {
        ShadowSettings.setCanDrawOverlays(false)
        val s = Robolectric.buildService(OverlayService::class.java).create().get(); assertNotNull(s)      // must not throw
    }
}

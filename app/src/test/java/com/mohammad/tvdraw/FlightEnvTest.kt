package com.mohammad.tvdraw

import org.json.JSONArray
import org.json.JSONObject
import org.junit.Assert.*
import org.junit.Test
import org.junit.runner.RunWith
import org.robolectric.RobolectricTestRunner
import org.robolectric.annotation.Config

@RunWith(RobolectricTestRunner::class)
@Config(sdk = [28])
class FlightEnvTest {
    @Test fun theAirportsReport() {
        // a real report from the service, as it arrived
        val hazy = """[{"icaoId":"OJAI","receiptTime":"2026-11-28T21:07:39.686Z","obsTime":1795899600,"reportTime":"2026-11-28T21:00:00.000Z","temp":18,"dewp":6,"wdir":0,"wspd":0,"visib":3.11,"altim":1015,"qcField":16,"wxString":"HZ","metarType":"METAR","rawOb":"METAR OJAI 282100Z 00000KT 5000 HZ NSC 18/06 Q1015 NOSIG","lat":31.723,"lon":35.993,"elev":723,"name":"Amman/Alia Intl, AM, JO","cover":"CLR","clouds":[],"fltCat":"MVFR"}]"""
        var w = FlightEnv.parseMetar(hazy)!!
        assertEquals(0.0, w.getDouble("spd"), 0.001); assertEquals("five kilometres", 5005.0, w.getDouble("vis"), 10.0); assertEquals("dust", w.getString("kind")); assertEquals(0, w.getInt("cover")); assertEquals(-1, w.getInt("base"))
        assertTrue(w.getString("raw").startsWith("METAR OJAI"))
        val windy = """[{"wdir":250,"wspd":18,"wgst":29,"visib":"10+","altim":1009,"temp":12,"wxString":"-SHRA","clouds":[{"cover":"FEW","base":3000},{"cover":"BKN","base":6000}],"rawOb":"METAR OJAI 251200Z 25018G29KT 9999 -SHRA FEW030 BKN060 12/07 Q1009"}]"""
        w = FlightEnv.parseMetar(windy)!!
        assertEquals(250, w.getInt("dir")); assertEquals("18 knots is 9.3 metres a second", 9.3, w.getDouble("spd"), 0.05); assertEquals(14.9, w.getDouble("gust"), 0.05); assertEquals(16093, w.getInt("vis"))
        assertEquals("rain", w.getString("kind")); assertEquals("the most cloud", 75, w.getInt("cover")); assertEquals("the lowest cloud, 3000 feet", 914, w.getInt("base")); assertFalse(w.getBoolean("vrb"))
        w = FlightEnv.parseMetar("""[{"wdir":"VRB","wspd":3,"visib":0.25,"wxString":"FG","clouds":[{"cover":"OVC","base":200}]}]""")!!
        assertTrue(w.getBoolean("vrb")); assertEquals("fog", w.getString("kind")); assertEquals(402, w.getInt("vis")); assertEquals(100, w.getInt("cover"))
        assertNull(FlightEnv.parseMetar("[]")); assertNull(FlightEnv.parseMetar("<html>")); assertNull(FlightEnv.parseMetar("""{"error":true}"""))
    }

    @Test fun theWindsHigherUpAndTheAircraftInTheAir() {
        val hours = (0..23).joinToString(",") { "\"2026-11-28T%02d:00\"".format(it) }
        fun row(f: (Int) -> Number) = (0..23).joinToString(",") { f(it).toString() }
        val up = """{"current":{"cloud_cover":35},"hourly":{"time":[$hours],"wind_speed_850hPa":[${row { 5 + it }}],"wind_direction_850hPa":[${row { 200 + it }}],"wind_speed_700hPa":[${row { 12.5 }}],"wind_direction_700hPa":[${row { 270 }}],
            "wind_speed_500hPa":[${row { 25 }}],"wind_direction_500hPa":[${row { 280 }}],"wind_speed_300hPa":[${(0..23).joinToString(",") { if (it == 9) "null" else "40" }}],"wind_direction_300hPa":[${row { 290 }}]}}"""
        val nine = java.util.Calendar.getInstance(java.util.TimeZone.getTimeZone("GMT")).apply { set(2026, 10, 28, 9, 30, 0) }.timeInMillis
        val a = FlightEnv.parseAloft(up, nine)!!; val lv = a.getJSONArray("levels")
        assertEquals(35, a.getInt("cloud")); assertEquals("a missing height is left out", 3, lv.length())
        assertEquals("[1500,209,14]", lv.getJSONArray(0).toString().replace(".0", "")); assertEquals(3000, lv.getJSONArray(1).getInt(0)); assertEquals(12.5, lv.getJSONArray(1).getDouble(2), 0.001)
        assertNull(FlightEnv.parseAloft("""{"error":true,"reason":"limit"}""", nine))

        val sky = """{"ac":[{"hex":"407b8f","flight":"BAW4TH  ","r":"G-TTNP","t":"A20N","alt_baro":26800,"alt_geom":27650,"gs":442.5,"track":129.59,"lat":32.4,"lon":36.2},
            {"hex":"a","flight":"RJA112","t":"A320","alt_baro":"ground","gs":12,"lat":31.72,"lon":35.99},{"hex":"b","r":"JY-AYX","t":"B788","alt_baro":5000,"gs":250,"track":80,"lat":31.9,"lon":35.9},{"hex":"c","alt_baro":9000}],"now":1,"total":4}"""
        val ac = FlightEnv.parseTraffic(sky)!!
        assertEquals("one on the ground and one with no position are left out", 2, ac.length())
        assertEquals("the nearest to Amman is first, named by its registration when it has no flight number", "JY-AYX", ac.getJSONArray(0).getString(5)); assertEquals(1524, ac.getJSONArray(0).getInt(2))
        val b = ac.getJSONArray(1); assertEquals("BAW4TH", b.getString(5)); assertEquals("27,650 feet", 8428, b.getInt(2)); assertEquals(130, b.getInt(3)); assertEquals(227.6, b.getDouble(4), 0.1); assertEquals("A20N", b.getString(6))
        assertNull(FlightEnv.parseTraffic("""{"error":"x"}"""))
        val all = JSONObject(FlightEnv.pack(FlightEnv.parseMetar("""[{"wdir":250,"wspd":18}]"""), a, ac, 77L))
        assertEquals(250, all.getJSONObject("w").getInt("dir")); assertEquals(3, all.getJSONArray("aloft").length()); assertEquals(35, all.getInt("cloud")); assertEquals(2, all.getJSONArray("ac").length()); assertEquals(77L, all.getLong("t"))
        assertEquals("with nothing known yet there is still a list of aircraft", 0, JSONObject(FlightEnv.pack(null, null, JSONArray(), 1L)).getJSONArray("ac").length())
    }
}

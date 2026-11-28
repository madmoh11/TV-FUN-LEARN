package com.mohammad.tvdraw

import org.json.JSONArray
import org.json.JSONObject
import java.net.HttpURLConnection
import java.net.URL

/** The real sky over Jordan, for the flight simulator: the airport's weather report, the winds higher up, and the aircraft in the air right now.
    Three free services are asked while a flight is on, and what they say is handed to the simulator's page as one small piece of JSON. */
object FlightEnv {
    const val METAR = "https://aviationweather.gov/api/data/metar?ids=OJAI&format=json"
    const val ALOFT = "https://api.open-meteo.com/v1/forecast?latitude=31.95&longitude=35.93&current=cloud_cover&hourly=wind_speed_850hPa,wind_direction_850hPa,wind_speed_700hPa,wind_direction_700hPa,wind_speed_500hPa,wind_direction_500hPa,wind_speed_300hPa,wind_direction_300hPa&forecast_days=1&wind_speed_unit=ms&timezone=GMT"
    const val TRAFFIC = "https://api.adsb.lol/v2/point/31.95/35.93/160"
    private const val KT = 0.514444; private const val FT = 0.3048; private const val MILE = 1609.34

    @Volatile var json = "{}"; private set
    private var worker: Thread? = null

    /** Starts asking, and keeps asking while a flight is on: the weather every five minutes, the winds aloft every half hour, the aircraft every fifteen seconds. */
    @Synchronized fun start() {
        if (worker?.isAlive == true) return
        worker = Thread({
            var w: JSONObject? = null; var up: JSONObject? = null; var ac = JSONArray(); var wAt = 0L; var upAt = 0L; var acAt = 0L
            while (Flight.active) {
                val now = System.currentTimeMillis()
                if (now >= wAt) { val r = get(METAR)?.let { parseMetar(it) }; if (r != null) w = r; wAt = now + if (r != null) 300000 else 60000 }
                if (now >= upAt) { val r = get(ALOFT)?.let { parseAloft(it, now) }; if (r != null) up = r; upAt = now + if (r != null) 1800000 else 120000 }
                if (now >= acAt) { val r = get(TRAFFIC)?.let { parseTraffic(it) }; if (r != null) ac = r; acAt = now + if (r != null) 15000 else 45000 }
                json = pack(w, up, ac, System.currentTimeMillis())
                try { Thread.sleep(1000) } catch (e: InterruptedException) { break }
            }
        }, "fly-env").apply { isDaemon = true; start() }
    }

    fun pack(w: JSONObject?, up: JSONObject?, ac: JSONArray, at: Long): String { val o = JSONObject()
        if (w != null) o.put("w", w); if (up != null) { o.put("aloft", up.optJSONArray("levels")); if (up.has("cloud")) o.put("cloud", up.getInt("cloud")) }
        return o.put("ac", ac).put("t", at).toString() }

    private fun get(u: String): String? = try {
        val c = URL(u).openConnection() as HttpURLConnection; c.connectTimeout = 8000; c.readTimeout = 10000; c.setRequestProperty("User-Agent", "Mozilla/5.0"); c.setRequestProperty("Accept", "application/json")
        if (c.responseCode == 200) c.inputStream.use { it.readBytes().toString(Charsets.UTF_8) } else null
    } catch (e: Throwable) { null }

    /** The airport's report: wind (where from, in degrees, and metres a second), gusts, how far one can see in metres, what is in the air, and the lowest cloud. */
    fun parseMetar(text: String): JSONObject? = try {
        val m = JSONArray(text).getJSONObject(0); val o = JSONObject()
        val dir = m.opt("wdir"); val spd = m.optDouble("wspd", 0.0)
        o.put("dir", if (dir is Number) dir.toInt() else 0).put("vrb", dir !is Number).put("spd", round1(spd * KT)).put("gust", round1(m.optDouble("wgst", spd) * KT))
        val vis = m.opt("visib"); val miles = when (vis) { is Number -> vis.toDouble(); is String -> vis.filter { it.isDigit() || it == '.' }.toDoubleOrNull() ?: 10.0; else -> 10.0 }
        o.put("vis", minOf(20000, Math.round(miles * MILE).toInt()))
        val wx = m.optString("wxString", ""); o.put("wx", wx)
        o.put("kind", when { Regex("FG|BR").containsMatchIn(wx) -> "fog"; Regex("DU|SA|HZ|DS|SS|FU").containsMatchIn(wx) -> "dust"; Regex("RA|DZ|TS|SH|SN").containsMatchIn(wx) -> "rain"; else -> "" })
        val clouds = m.optJSONArray("clouds"); var base = -1; var cover = 0
        if (clouds != null) for (i in 0 until clouds.length()) { val c = clouds.getJSONObject(i); val pct = when (c.optString("cover")) { "FEW" -> 20; "SCT" -> 40; "BKN" -> 75; "OVC", "OVX" -> 100; else -> 0 }
            if (pct > 0 && base < 0 && c.has("base") && !c.isNull("base")) base = Math.round(c.getDouble("base") * FT).toInt(); if (pct > cover) cover = pct }
        o.put("cover", cover).put("base", base).put("temp", m.optDouble("temp", 20.0)).put("qnh", m.optDouble("altim", 1013.0)).put("raw", m.optString("rawOb", "").take(120))
    } catch (e: Throwable) { null }
    private fun round1(v: Double) = Math.round(v * 10) / 10.0

    /** The winds higher up at this hour, as [height in metres, where from, metres a second], and how much of the sky is cloud. */
    fun parseAloft(text: String, now: Long): JSONObject? = try {
        val r = JSONObject(text); val h = r.getJSONObject("hourly"); val n = h.getJSONArray("time").length()
        val hour = java.util.Calendar.getInstance(java.util.TimeZone.getTimeZone("GMT")).apply { timeInMillis = now }.get(java.util.Calendar.HOUR_OF_DAY).coerceIn(0, n - 1)
        val levels = JSONArray()
        for ((name, alt) in listOf("850hPa" to 1500, "700hPa" to 3000, "500hPa" to 5600, "300hPa" to 9200)) { val s = h.optJSONArray("wind_speed_$name"); val d = h.optJSONArray("wind_direction_$name")
            if (s != null && d != null && !s.isNull(hour) && !d.isNull(hour)) levels.put(JSONArray().put(alt).put(d.getInt(hour)).put(round1(s.getDouble(hour)))) }
        val o = JSONObject().put("levels", levels); val cur = r.optJSONObject("current"); if (cur != null && cur.has("cloud_cover")) o.put("cloud", cur.getInt("cloud_cover")); o
    } catch (e: Throwable) { null }

    /** The aircraft in the air, nearest to Amman first, at most forty: [lat, lon, height in metres, track, metres a second, callsign, type]. */
    fun parseTraffic(text: String): JSONArray? = try {
        val a = JSONObject(text).getJSONArray("ac"); val list = ArrayList<Pair<Double, JSONArray>>()
        for (i in 0 until a.length()) { val p = a.getJSONObject(i)
            val alt = p.opt("alt_geom") as? Number ?: p.opt("alt_baro") as? Number ?: continue          // "ground" is not flying
            if (!p.has("lat") || !p.has("lon")) continue
            val lat = p.getDouble("lat"); val lon = p.getDouble("lon"); val d = Math.hypot(lat - 31.95, (lon - 35.93) * 0.85)
            val name = p.optString("flight", "").trim().filter { it.isLetterOrDigit() }.take(8).ifEmpty { p.optString("r", "").filter { it.isLetterOrDigit() || it == '-' }.take(8) }
            list.add(d to JSONArray().put(Math.round(lat * 1e5) / 1e5).put(Math.round(lon * 1e5) / 1e5).put(Math.round(alt.toDouble() * FT).toInt()).put(Math.round(p.optDouble("track", 0.0)).toInt())
                .put(round1(p.optDouble("gs", 0.0) * KT)).put(name).put(p.optString("t", "").filter { it.isLetterOrDigit() }.take(4))) }
        JSONArray().also { out -> list.sortedBy { it.first }.take(40).forEach { out.put(it.second) } }
    } catch (e: Throwable) { null }
}

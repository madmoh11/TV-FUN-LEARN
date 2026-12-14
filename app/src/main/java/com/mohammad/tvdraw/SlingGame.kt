package com.mohammad.tvdraw

import android.graphics.*
import android.os.SystemClock
import android.view.View
import kotlin.math.cos
import kotlin.math.sin

/**
 * The slingshot game on the TV: a bright field seen from behind the players, birds crossing the sky, and the stones
 * the phones let go. Lobby (where everyone can warm up), countdown, clock and the final ranking around SlingCore.
 */
class SlingGame(private val view: View) {
    private fun s(id: Int, vararg a: Any) = view.context.str(id, *a)
    companion object { const val OFF = 0; const val LOBBY = 1; const val COUNT = 2; const val PLAY = 3; const val END = 4; const val GONE_MS = 8000L
        val COLORS = intArrayOf(0xFFFF5A4F.toInt(), 0xFF2F80FF.toInt(), 0xFF34C759.toInt(), 0xFFFF9F0A.toInt(), 0xFFBF5AF2.toInt(), 0xFF00C7BE.toInt())
        val HAIR = intArrayOf(0xFF5A3A22.toInt(), 0xFFF2C94C.toInt(), 0xFF2B2B33.toInt(), 0xFFC0392B.toInt(), 0xFF8E5B3A.toInt(), 0xFFECECEC.toInt())
        val BIRD = intArrayOf(0xFF8FA3B8.toInt(), 0xFFB5651D.toInt(), 0xFFFFC61A.toInt()); val BELLY = intArrayOf(0xFFE4EBF2.toInt(), 0xFFF3D9B1.toInt(), 0xFFFFF0A8.toInt()) }
    var sfx: Sfx? = null
    var onEnd: ((List<GameResult>) -> Unit)? = null
    private val core = SlingCore()
    private var state = OFF
    private var stateAt = 0L; private var countShown = -1; private var last = 0L
    private val seen = java.util.concurrent.ConcurrentHashMap<String, Long>()
    private class Bit(var x: Float, var y: Float, var vx: Float, var vy: Float, var rot: Float, var life: Float, val color: Int)
    private class Pop(val x: Float, var y: Float, val text: String, val color: Int, var life: Float)
    private val bits = ArrayList<Bit>(); private val pops = ArrayList<Pop>()
    private val shownAim = HashMap<String, FloatArray>()            // the rings glide to where the phones point
    val active get() = state != OFF

    private val p = Paint(Paint.ANTI_ALIAS_FLAG)
    private val tx = Paint(Paint.ANTI_ALIAS_FLAG).apply { typeface = Ui.font(view.context); textAlign = Paint.Align.CENTER }
    private val path = Path()
    private fun sc() = (if (view.height > 0) view.height else 1080) / 1080f

    fun stopNow() { state = OFF; synchronized(core) { core.players.clear(); core.birds.clear(); core.reset() }; seen.clear(); bits.clear(); pops.clear(); shownAim.clear() }

    /** state|seconds left|joined 1 or 0|my colour|my score|my rank|players|my landed stones|points of the last one|duration|my hits|my shots|winner's name */
    fun status(cid: String): String = synchronized(core) {
        seen[cid] = SystemClock.uptimeMillis()
        val me = core.players[cid]
        "" + state + "|" + Math.ceil(core.timeLeft.toDouble()).toInt() + "|" + (if (me != null) 1 else 0) + "|" + (me?.color ?: -1) + "|" + (me?.score ?: 0) + "|" + (if (me != null) core.rank(cid) else 0) +
            "|" + core.players.size + "|" + (me?.seq ?: 0) + "|" + (me?.lastPoints ?: 0) + "|" + core.duration + "|" + (me?.hits ?: 0) + "|" + (me?.shots ?: 0) +
            "|" + (if (state == END) java.net.URLEncoder.encode(core.ranking().firstOrNull()?.name ?: "", "UTF-8").replace("+", "%20") else "")
    }

    /** "sl join NAME", "sl leave", "sl start", "sl stop", "sl time n", "sl aim X Y" (0..1 of the screen), "sl fire POWER SIDE" */
    fun command(pp: List<String>, cid: String) = synchronized(core) {
        val now = SystemClock.uptimeMillis(); seen[cid] = now
        when (pp[1]) {
            "join" -> { val name = java.net.URLDecoder.decode(pp.getOrElse(2) { "" }, "UTF-8").trim().take(14)
                if (core.join(cid, name) && state == OFF) { state = LOBBY; stateAt = now; last = now; core.reset() } }
            "leave" -> { core.leave(cid); shownAim.remove(cid); if (core.players.isEmpty()) stopNow() }
            "start" -> if ((state == LOBBY || state == END) && core.players.isNotEmpty()) { core.reset(); pops.clear(); state = COUNT; stateAt = now; countShown = -1 }
            "time" -> if (state != PLAY) { core.duration = pp[2].toInt().coerceIn(30, 300); if (state == LOBBY) core.reset() }
            "aim" -> core.aim(cid, pp[2].toFloat(), pp[3].toFloat())
            "fire" -> if (state == LOBBY || state == PLAY || state == END) core.fire(cid, pp[2].toFloat(), pp.getOrElse(3) { "0" }.toFloat(), state == PLAY)
            "stop" -> stopNow()
        }
        view.invalidate()
    }

    private fun update(now: Long) = synchronized(core) {
        val dt = ((now - last) / 1000f).coerceIn(0f, 0.1f); last = now
        val gone = core.players.keys.filter { now - (seen[it] ?: now) > GONE_MS }
        if (gone.isNotEmpty()) { gone.forEach { core.leave(it); seen.remove(it); shownAim.remove(it) }; if (core.players.isEmpty()) { stopNow(); return } }
        when (state) {
            COUNT -> { val n = 3 - ((now - stateAt) / 1000).toInt()
                if (n != countShown && n >= 0) { countShown = n; sfx?.play("blip", 0.7f) }
                if (now - stateAt >= 3000) { state = PLAY; sfx?.play("blip", 1f) } }
            END -> if (now - stateAt > 600000) { stopNow(); return }
        }
        core.step(dt, state == PLAY)
        for (e in core.events) when (e.kind) {
            SlingCore.FIRE -> sfx?.play("swish", 0.45f)
            SlingCore.HIT -> { sfx?.play("clack", 0.9f); if (e.points >= 5) sfx?.play("chime", 0.6f)
                val col = BIRD[e.bird.coerceIn(0, 2)]
                repeat(14) { val a = Math.random() * 6.28; val v = 0.15f + Math.random().toFloat() * 0.35f
                    bits.add(Bit(e.x, e.y, cos(a).toFloat() * v, sin(a).toFloat() * v - 0.15f, (Math.random() * 360).toFloat(), 0.9f + Math.random().toFloat() * 0.5f, if (it % 3 == 0) Color.WHITE else col)) }
                pops.add(Pop(e.x, e.y - 0.05f, "+" + e.points, COLORS[e.player.color], 1.2f)) }
            SlingCore.MISS -> repeat(4) { val a = Math.random() * 6.28; bits.add(Bit(e.x, e.y, cos(a).toFloat() * 0.08f, sin(a).toFloat() * 0.08f, 0f, 0.35f, Color.argb(200, 255, 255, 255))) }
        }
        core.events.clear()
        if (state == PLAY && core.over) { state = END; stateAt = now; sfx?.play("chime", 1f)
            val top = core.ranking().firstOrNull()
            onEnd?.invoke(core.players.values.map { GameResult(it.cid, it === top && it.score > 0) }) }
        val bi = bits.iterator(); while (bi.hasNext()) { val b = bi.next(); b.life -= dt; if (b.life <= 0f) { bi.remove(); continue }; b.vy += 0.5f * dt; b.x += b.vx * dt; b.y += b.vy * dt; b.vx *= 0.97f; b.rot += 300f * dt }
        val pi = pops.iterator(); while (pi.hasNext()) { val o = pi.next(); o.life -= dt; o.y -= 0.06f * dt; if (o.life <= 0f) pi.remove() }
        val glide = 1f - Math.pow(0.0005, dt.toDouble()).toFloat()
        for (pl in core.players.values) { val a = shownAim.getOrPut(pl.cid) { floatArrayOf(pl.ax, pl.ay) }; a[0] += (pl.ax - a[0]) * glide; a[1] += (pl.ay - a[1]) * glide }
    }

    private fun text(cv: Canvas, t: String, x: Float, y: Float, size: Float, color: Int, outline: Boolean = true) {
        tx.textSize = size
        if (outline) { tx.style = Paint.Style.STROKE; tx.strokeWidth = size * 0.16f; tx.color = Color.argb(230, 20, 30, 50); tx.strokeJoin = Paint.Join.ROUND; cv.drawText(t, x, y, tx) }
        tx.style = Paint.Style.FILL; tx.color = color; cv.drawText(t, x, y, tx)
    }
    private fun shade(c: Int, f: Float) = Color.rgb((Color.red(c) * f).toInt().coerceIn(0, 255), (Color.green(c) * f).toInt().coerceIn(0, 255), (Color.blue(c) * f).toInt().coerceIn(0, 255))

    private fun cloud(cv: Canvas, x: Float, y: Float, r: Float) {
        p.style = Paint.Style.FILL; p.color = Color.argb(60, 60, 110, 170); cv.drawOval(RectF(x - r * 1.9f, y + r * 0.25f, x + r * 1.9f, y + r * 0.95f), p)
        p.color = Color.WHITE
        cv.drawCircle(x - r, y + r * 0.2f, r * 0.75f, p); cv.drawCircle(x, y - r * 0.15f, r, p); cv.drawCircle(x + r * 1.05f, y + r * 0.2f, r * 0.8f, p)
        cv.drawRoundRect(RectF(x - r * 1.7f, y + r * 0.1f, x + r * 1.8f, y + r * 0.85f), r * 0.4f, r * 0.4f, p)
    }
    private fun tree(cv: Canvas, x: Float, ground: Float, r: Float) {
        p.color = Color.rgb(122, 84, 52); cv.drawRoundRect(RectF(x - r * 0.16f, ground - r * 1.1f, x + r * 0.16f, ground), r * 0.08f, r * 0.08f, p)
        p.color = Color.rgb(58, 150, 70); cv.drawCircle(x, ground - r * 1.6f, r, p)
        p.color = Color.rgb(86, 182, 86); cv.drawCircle(x - r * 0.25f, ground - r * 1.8f, r * 0.72f, p)
        p.color = Color.rgb(130, 208, 104); cv.drawCircle(x - r * 0.38f, ground - r * 2.0f, r * 0.36f, p)
    }

    /** The field: sky, sun, clouds, two rows of hills, trees, a fence and the grass with its mown stripes. */
    private fun scene(cv: Canvas, w: Float, h: Float, now: Long) {
        val horizon = h * 0.62f
        p.style = Paint.Style.FILL
        p.shader = LinearGradient(0f, 0f, 0f, horizon, Color.rgb(46, 138, 232), Color.rgb(176, 226, 255), Shader.TileMode.CLAMP); cv.drawRect(0f, 0f, w, horizon, p); p.shader = null
        p.color = Color.argb(70, 255, 244, 170); cv.drawCircle(w * 0.86f, h * 0.15f, h * 0.115f, p)
        p.color = Color.rgb(255, 226, 92); cv.drawCircle(w * 0.86f, h * 0.15f, h * 0.075f, p)
        for (i in 0..4) { val span = w + h * 0.6f; val x = ((i * 0.23f * span + now * (0.006f + i * 0.0015f) * h / 1080f) % span) - h * 0.3f
            cloud(cv, x, h * (0.09f + (i * 37 % 23) / 100f), h * (0.035f + (i % 3) * 0.012f)) }
        p.color = Color.rgb(126, 196, 150); path.reset(); path.moveTo(0f, horizon)
        for (i in 0..24) { val x = w * i / 24f; path.lineTo(x, horizon - h * (0.07f + 0.035f * sin(i * 0.9f) + 0.02f * sin(i * 2.3f + 1f))) }
        path.lineTo(w, horizon); path.close(); cv.drawPath(path, p)
        p.color = Color.rgb(96, 178, 110); path.reset(); path.moveTo(0f, horizon)
        for (i in 0..24) { val x = w * i / 24f; path.lineTo(x, horizon - h * (0.035f + 0.025f * sin(i * 0.6f + 2f))) }
        path.lineTo(w, horizon); path.close(); cv.drawPath(path, p)
        var i = 0; var txx = -h * 0.02f; while (txx < w + h * 0.1f) { tree(cv, txx, horizon + h * 0.004f, h * (0.034f + (i * 7 % 5) * 0.005f)); txx += h * (0.085f + (i * 13 % 7) * 0.012f); i++ }
        // grass, lighter and darker bands that open towards the players
        p.shader = LinearGradient(0f, horizon, 0f, h, Color.rgb(132, 214, 82), Color.rgb(74, 172, 62), Shader.TileMode.CLAMP); cv.drawRect(0f, horizon, w, h, p); p.shader = null
        p.color = Color.argb(34, 255, 255, 255)
        for (b in -7..7 step 2) { path.reset(); path.moveTo(w / 2 + b * w * 0.012f, horizon); path.lineTo(w / 2 + (b + 1) * w * 0.012f, horizon)
            path.lineTo(w / 2 + (b + 1) * w * 0.16f, h); path.lineTo(w / 2 + b * w * 0.16f, h); path.close(); cv.drawPath(path, p) }
        // fence along the far edge of the grass
        p.color = Color.rgb(250, 250, 250); cv.drawRect(0f, horizon + h * 0.012f, w, horizon + h * 0.019f, p); cv.drawRect(0f, horizon + h * 0.030f, w, horizon + h * 0.036f, p)
        var fx = h * 0.01f; while (fx < w) { cv.drawRoundRect(RectF(fx, horizon - h * 0.002f, fx + h * 0.009f, horizon + h * 0.046f), h * 0.004f, h * 0.004f, p); fx += h * 0.06f }
        p.color = Color.argb(40, 0, 60, 0); cv.drawRect(0f, horizon + h * 0.046f, w, horizon + h * 0.056f, p)
        // flowers
        for (f in 0..17) { val x = w * ((f * 0.618f) % 1f); val y = horizon + h * (0.10f + ((f * 0.37f) % 1f) * 0.24f); val r = h * 0.006f * (0.6f + (y - horizon) / (h * 0.4f))
            p.color = if (f % 3 == 0) Color.rgb(255, 240, 120) else if (f % 3 == 1) Color.WHITE else Color.rgb(255, 170, 200)
            for (q in 0..4) cv.drawCircle(x + cos(q * 1.256f) * r, y + sin(q * 1.256f) * r, r * 0.7f, p)
            p.color = Color.rgb(255, 180, 40); cv.drawCircle(x, y, r * 0.6f, p) }
    }

    private fun bird(cv: Canvas, b: SlingCore.Bird, X: Float, Y: Float, r: Float, now: Long) {
        cv.save(); cv.translate(X, Y)
        if (!b.alive) cv.rotate(b.spin * 40f)
        cv.scale(if (b.vx >= 0) 1f else -1f, 1f)
        val body = BIRD[b.kind]; val flap = if (b.alive) sin(now / (if (b.kind == 2) 45.0 else 70.0) + b.phase).toFloat() else 0.6f
        p.style = Paint.Style.FILL
        p.color = shade(body, 0.75f); path.reset(); path.moveTo(-r * 0.8f, 0f); path.lineTo(-r * 1.75f, -r * 0.45f); path.lineTo(-r * 1.6f, r * 0.35f); path.close(); cv.drawPath(path, p)   // tail
        p.color = body; cv.drawOval(RectF(-r * 1.1f, -r * 0.8f, r * 1.0f, r * 0.8f), p)
        p.color = BELLY[b.kind]; cv.drawOval(RectF(-r * 0.6f, -r * 0.05f, r * 0.8f, r * 0.78f), p)
        p.color = body; cv.drawCircle(r * 0.78f, -r * 0.45f, r * 0.55f, p)                                                     // head
        p.color = Color.rgb(255, 150, 30); path.reset(); path.moveTo(r * 1.25f, -r * 0.55f); path.lineTo(r * 1.8f, -r * 0.38f); path.lineTo(r * 1.25f, -r * 0.22f); path.close(); cv.drawPath(path, p)
        p.color = Color.WHITE; cv.drawCircle(r * 0.92f, -r * 0.55f, r * 0.2f, p)
        p.color = Color.rgb(30, 30, 40)
        if (b.alive) cv.drawCircle(r * 0.98f, -r * 0.55f, r * 0.1f, p)
        else { p.style = Paint.Style.STROKE; p.strokeWidth = r * 0.07f; cv.drawLine(r * 0.8f, -r * 0.67f, r * 1.04f, -r * 0.43f, p); cv.drawLine(r * 1.04f, -r * 0.67f, r * 0.8f, -r * 0.43f, p); p.style = Paint.Style.FILL }
        p.color = shade(body, 0.82f); cv.save(); cv.rotate(-flap * 55f, -r * 0.1f, -r * 0.15f)                                 // the wing beats
        path.reset(); path.moveTo(-r * 0.55f, -r * 0.1f); path.quadTo(-r * 0.2f, -r * 1.7f, r * 0.55f, -r * 0.15f); path.quadTo(0f, r * 0.2f, -r * 0.55f, -r * 0.1f); cv.drawPath(path, p); cv.restore()
        if (b.kind == 2 && b.alive) { p.color = Color.argb(150, 255, 255, 255); val t = (now % 700) / 700f; cv.drawCircle(-r * 1.9f - t * r, -r * 0.2f + sin(t * 6.28f) * r * 0.3f, r * 0.14f * (1f - t), p) }
        cv.restore()
    }

    /** One player, seen from behind, holding the slingshot up. */
    private fun figure(cv: Canvas, pl: SlingCore.Player, X: Float, h: Float, now: Long, aimX: Float) {
        val u = h * 0.012f; val base = h * 1.07f; val col = COLORS[pl.color]
        val bob = sin(now / 500.0 + pl.color).toFloat() * u * 0.3f
        val lean = ((aimX - X) / h * 26f).coerceIn(-14f, 14f)
        cv.save(); cv.rotate(lean * 0.35f, X, base)
        p.style = Paint.Style.FILL
        p.color = Color.argb(50, 0, 50, 0); cv.drawOval(RectF(X - u * 7f, base - u * 2.2f, X + u * 7f, base + u * 0.6f), p)
        val shoulder = base - u * 13f + bob
        p.color = shade(col, 0.82f); cv.drawRoundRect(RectF(X - u * 5.6f, shoulder, X + u * 5.6f, base + u * 3f), u * 3.2f, u * 3.2f, p)      // back
        p.color = col; cv.drawRoundRect(RectF(X - u * 5.6f, shoulder, X + u * 3.4f, base + u * 3f), u * 3.2f, u * 3.2f, p)
        // the arm that holds the slingshot up, and the slingshot itself
        val hx = X + u * 9f; val hy = h * SlingCore.HAND_Y; val g = u * 1.7f
        p.style = Paint.Style.STROKE; p.strokeCap = Paint.Cap.ROUND; p.strokeWidth = u * 2.8f; p.color = col; cv.drawLine(X + u * 4.4f, shoulder + u * 3f, hx, hy + g * 3.6f, p)
        p.strokeWidth = g * 0.95f; p.color = Color.rgb(132, 86, 44)
        cv.drawLine(hx, hy + g * 3.6f, hx, hy, p); cv.drawLine(hx, hy, hx - g * 1.9f, hy - g * 2.6f, p); cv.drawLine(hx, hy, hx + g * 1.9f, hy - g * 2.6f, p)
        p.strokeWidth = g * 0.4f; p.color = Color.rgb(60, 40, 30); val sag = if (pl.wait > 0f) -g * 1.4f else g * 1.1f
        path.reset(); path.moveTo(hx - g * 1.9f, hy - g * 2.6f); path.quadTo(hx, hy - g * 2.6f + sag, hx + g * 1.9f, hy - g * 2.6f); cv.drawPath(path, p)
        if (pl.wait <= 0f) { p.style = Paint.Style.FILL; p.color = Color.rgb(110, 112, 122); cv.drawCircle(hx, hy - g * 2.6f + sag * 0.5f, g * 0.6f, p) }
        p.color = Color.rgb(255, 214, 170); p.style = Paint.Style.FILL; cv.drawCircle(hx, hy + g * 3.2f, u * 1.7f, p)
        p.style = Paint.Style.FILL
        // head from behind: hair, ears
        val headY = shoulder - u * 4.3f; val hr = u * 5f
        p.color = Color.rgb(255, 214, 170); cv.drawCircle(X - hr * 0.95f, headY + hr * 0.15f, hr * 0.26f, p); cv.drawCircle(X + hr * 0.95f, headY + hr * 0.15f, hr * 0.26f, p)
        cv.drawRoundRect(RectF(X - u * 1.7f, headY + hr * 0.6f, X + u * 1.7f, shoulder + u * 1.2f), u, u, p)
        p.color = HAIR[pl.color]; cv.drawCircle(X, headY, hr, p)
        p.color = shade(HAIR[pl.color], 1.25f); cv.drawCircle(X - hr * 0.3f, headY - hr * 0.3f, hr * 0.5f, p)
        cv.restore()
        text(cv, pl.name, X, shoulder - u * 11f, h * 0.03f, Color.WHITE)
    }

    private fun stone(cv: Canvas, X: Float, Y: Float, r: Float) {
        p.style = Paint.Style.FILL; p.color = Color.rgb(96, 98, 108); cv.drawCircle(X, Y, r, p)
        p.color = Color.rgb(150, 152, 162); cv.drawCircle(X - r * 0.25f, Y - r * 0.28f, r * 0.62f, p)
        p.color = Color.argb(180, 255, 255, 255); cv.drawCircle(X - r * 0.4f, Y - r * 0.45f, r * 0.2f, p)
    }

    fun draw(cv: Canvas, now: Long): Boolean {
        if (state == OFF) return false
        update(now)
        if (state == OFF) return false
        val w = view.width.toFloat(); val h = view.height.toFloat(); val k = sc()
        val ox = (w - SlingCore.ASPECT * h) / 2                        // the field is as wide as a 16:9 screen
        fun X(x: Float) = ox + x * h
        scene(cv, w, h, now)
        synchronized(core) {
            for (b in core.birds.sortedBy { it.r }) bird(cv, b, X(b.x), b.y * h, b.r * h, now)
            for (b in bits) { p.style = Paint.Style.FILL; p.color = Color.argb((255 * (b.life / 0.6f).coerceIn(0f, 1f)).toInt(), Color.red(b.color), Color.green(b.color), Color.blue(b.color))
                cv.save(); cv.rotate(b.rot, X(b.x), b.y * h); cv.drawOval(RectF(X(b.x) - h * 0.012f, b.y * h - h * 0.004f, X(b.x) + h * 0.012f, b.y * h + h * 0.004f), p); cv.restore() }
            // where each slingshot points
            if (state != END) for (pl in core.players.values) { val a = shownAim[pl.cid] ?: continue; val x = X(a[0]); val y = a[1] * h; val r = h * 0.03f
                p.style = Paint.Style.STROKE; p.strokeWidth = h * 0.008f; p.color = Color.argb(150, 20, 30, 50); cv.drawCircle(x, y, r, p)
                p.strokeWidth = h * 0.0045f; p.color = COLORS[pl.color]; cv.drawCircle(x, y, r, p)
                cv.drawLine(x - r * 1.4f, y, x - r * 0.5f, y, p); cv.drawLine(x + r * 0.5f, y, x + r * 1.4f, y, p); cv.drawLine(x, y - r * 1.4f, x, y - r * 0.5f, p); cv.drawLine(x, y + r * 0.5f, x, y + r * 1.4f, p)
                p.style = Paint.Style.FILL; cv.drawCircle(x, y, h * 0.004f, p) }
            for (st in core.stones) { val r = h * 0.03f * st.size
                p.style = Paint.Style.FILL; p.color = Color.argb(70, 255, 255, 255)
                for (q in 1..3) { val t = (st.t - q * 0.035f).coerceAtLeast(0f); val x = st.sx + (st.tx - st.sx) * t; val y = st.sy + (st.ty - st.sy) * t - 0.10f * sin(Math.PI * t).toFloat(); cv.drawCircle(X(x), y * h, r * (1f - q * 0.2f), p) }
                stone(cv, X(st.x), st.y * h, r) }
            for (pl in core.players.values) figure(cv, pl, X(pl.lane), h, now, X(shownAim[pl.cid]?.get(0) ?: pl.lane))
            for (o in pops) text(cv, o.text, X(o.x), o.y * h, h * 0.055f, Color.argb((255 * (o.life / 0.5f).coerceIn(0f, 1f)).toInt(), Color.red(o.color), Color.green(o.color), Color.blue(o.color)), o.life > 0.5f)
            // the scores
            if (state == PLAY || state == COUNT) {
                p.style = Paint.Style.FILL; p.color = Color.argb(215, 20, 30, 50); cv.drawRoundRect(RectF(w / 2 - 130f * k, 20f * k, w / 2 + 130f * k, 104f * k), 22f * k, 22f * k, p)
                val secs = Math.ceil(core.timeLeft.toDouble()).toInt()
                text(cv, "" + secs / 60 + ":" + (secs % 60).toString().padStart(2, '0'), w / 2, 83f * k, 58f * k, if (secs <= 10) Ui.GOLD else Color.WHITE, false)
                var y = 30f * k
                for (pl in core.ranking()) { val name = pl.name; tx.textSize = 34f * k; val tw = tx.measureText(name) + tx.measureText("  " + pl.score)
                    p.color = Color.argb(205, 20, 30, 50); cv.drawRoundRect(RectF(24f * k, y, 24f * k + tw + 96f * k, y + 56f * k), 28f * k, 28f * k, p)
                    p.color = COLORS[pl.color]; cv.drawCircle(52f * k, y + 28f * k, 16f * k, p)
                    tx.textAlign = Paint.Align.LEFT; text(cv, name + "  " + pl.score, 80f * k, y + 40f * k, 34f * k, Color.WHITE, false); tx.textAlign = Paint.Align.CENTER
                    if (pl.streak >= 3) text(cv, "🔥", 24f * k + tw + 122f * k, y + 42f * k, 34f * k, Color.WHITE, false)
                    y += 64f * k }
            }
            when (state) {
                LOBBY -> { Ui.title(cv, view, s(R.string.sling_title), w / 2, h * 0.16f, 92f * k)
                    val names = core.players.values.joinToString("   ") { it.name + " ✓" }
                    text(cv, names, w / 2, h * 0.16f + 78f * k, 44f * k, Color.WHITE)
                    text(cv, s(R.string.sling_hint), w / 2, h * 0.16f + 140f * k, 36f * k, Color.WHITE)
                    Ui.pill(cv, view, s(R.string.press_start), w / 2, h * 0.16f + 214f * k, 40f * k, now) }
                COUNT -> { val el = now - stateAt; Ui.countdown(cv, view, 3 - (el / 1000).toInt(), (el % 1000) / 1000f, w / 2, h * 0.45f, k) }
                END -> { Ui.dim(cv, 150); Ui.confetti(cv, view, now - stateAt)
                    val rank = core.ranking(); val top = rank.firstOrNull()
                    if (top != null) text(cv, s(R.string.wins_fmt, top.name), w / 2, h * 0.26f, 118f * k, COLORS[top.color])
                    var y = h * 0.42f
                    rank.take(6).forEachIndexed { i, pl -> val acc = if (pl.shots > 0) pl.hits * 100 / pl.shots else 0
                        text(cv, s(R.string.sling_line, i + 1, pl.name, pl.score, acc), w / 2, y, 48f * k, if (i == 0) Ui.GOLD else Color.WHITE); y += 68f * k } }
            }
        }
        return true
    }
}

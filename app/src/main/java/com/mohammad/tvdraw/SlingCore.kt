package com.mohammad.tvdraw

import kotlin.math.PI
import kotlin.math.hypot
import kotlin.math.sin
import kotlin.random.Random

/**
 * Rules of the slingshot game, with no Android code so they can be tested on their own.
 * Up to six players stand at the bottom of a field and shoot stones at birds that cross the sky. A phone sends where
 * its slingshot points and, on release, how far the band was pulled. Lengths are in screen heights: y runs from 0 at
 * the top to 1 at the bottom and x from 0 to ASPECT.
 */
class SlingCore(private val rnd: Random = Random.Default) {
    companion object {
        const val ASPECT = 16f / 9f
        const val MAX_PLAYERS = 6
        const val SKY_TOP = 0.10f; const val SKY_BOTTOM = 0.56f      // birds fly between these heights
        const val HAND_Y = 0.80f                                      // where a player's slingshot is held,
        const val HAND_X = 0.108f                                     // to the right of where the player stands
        const val RELOAD = 0.45f                                      // seconds between two stones of one player
        const val STONE_R = 0.022f
        const val HIT = 1; const val MISS = 2; const val FIRE = 3
        /** points, radius, slowest and fastest speed of a pigeon, a sparrow and the rare golden bird */
        val POINTS = intArrayOf(1, 2, 5); val RADIUS = floatArrayOf(0.050f, 0.036f, 0.028f)
        val SLOW = floatArrayOf(0.10f, 0.17f, 0.32f); val FAST = floatArrayOf(0.15f, 0.24f, 0.40f)
        /** How far below the aimed point a stone lands when the band was pulled to [power] (0..1) of its length. */
        fun drop(power: Float): Float { val weak = 1f - power.coerceIn(0f, 1f); return weak * weak * 0.30f }
        /** Seconds a stone flies: a weak pull is a slow stone. */
        fun flight(power: Float) = 0.50f + 0.45f * (1f - power.coerceIn(0f, 1f))
    }

    class Player(val cid: String, var name: String, val color: Int) {
        var ax = ASPECT / 2; var ay = 0.40f                  // where the slingshot points now
        var lane = ASPECT / 2                                // where the player stands
        var score = 0; var shots = 0; var hits = 0; var streak = 0; var best = 0
        var seq = 0; var lastPoints = 0                      // counts landed stones, with what the last one scored
        var wait = 0f
    }
    class Bird(val kind: Int, var x: Float, val baseY: Float, val vx: Float, val phase: Float) {
        var y = baseY; var age = 0f
        var alive = true; var fall = 0f; var vy = 0f; var spin = 0f      // after a hit it tumbles down
        val r get() = RADIUS[kind]
    }
    class Stone(val owner: Player, val sx: Float, val sy: Float, val tx: Float, val ty: Float, val time: Float, val counts: Boolean) {
        var t = 0f
        val x get() = sx + (tx - sx) * t
        val y get() = sy + (ty - sy) * t - 0.10f * sin(PI * t).toFloat()      // it rises a little on the way
        val size get() = 1f - 0.72f * t                                        // and gets smaller as it flies away
    }
    class Event(val kind: Int, val x: Float, val y: Float, val points: Int, val player: Player, val bird: Int = -1)

    val players = LinkedHashMap<String, Player>()
    val birds = ArrayList<Bird>()
    val stones = ArrayList<Stone>()
    val events = ArrayList<Event>()                           // what just happened, for sounds and feathers; the TV empties it
    var duration = 90
    var timeLeft = 90f; private set
    var over = false; private set
    private var spawnIn = 0f

    fun reset() { timeLeft = duration.toFloat(); over = false; stones.clear(); events.clear()
        players.values.forEach { it.score = 0; it.shots = 0; it.hits = 0; it.streak = 0; it.best = 0; it.seq = 0; it.lastPoints = 0; it.wait = 0f } }

    private fun lanes() { val n = players.size; players.values.forEachIndexed { i, p -> p.lane = ASPECT * (i + 1) / (n + 1) } }

    /** Returns false when the game is full. */
    fun join(cid: String, name: String): Boolean {
        val p = players[cid]
        if (p != null) { if (name.isNotBlank()) p.name = name; return true }
        if (players.size >= MAX_PLAYERS) return false
        val color = (0 until MAX_PLAYERS).first { c -> players.values.none { it.color == c } }
        players[cid] = Player(cid, name.ifBlank { "P" + (players.size + 1) }, color); lanes()
        return true
    }
    fun leave(cid: String) { if (players.remove(cid) != null) { stones.removeAll { it.owner.cid == cid }; lanes() } }

    /** x and y are 0..1 of the screen's width and height. */
    fun aim(cid: String, x: Float, y: Float) { val p = players[cid] ?: return; p.ax = x.coerceIn(0f, 1f) * ASPECT; p.ay = y.coerceIn(0f, 1f) * 0.74f }

    /**
     * The band is let go: [power] 0..1 is how far it was pulled, [side] -1..1 how far to one side, which throws the
     * stone to the other. [counts] is false while the players are only warming up.
     */
    fun fire(cid: String, power: Float, side: Float, counts: Boolean): Boolean {
        val p = players[cid] ?: return false
        if (p.wait > 0f || over) return false
        val pw = power.coerceIn(0.2f, 1f)
        val tx = (p.ax - side.coerceIn(-1f, 1f) * 0.12f).coerceIn(0f, ASPECT); val ty = (p.ay + drop(pw)).coerceIn(0f, 0.95f)
        stones.add(Stone(p, p.lane + HAND_X, HAND_Y - 0.05f, tx, ty, flight(pw), counts)); p.wait = RELOAD
        if (counts) p.shots++
        events.add(Event(FIRE, p.lane, HAND_Y, 0, p))
        return true
    }

    private fun spawn() {
        val roll = rnd.nextFloat(); val kind = if (roll < 0.10f) 2 else if (roll < 0.50f) 1 else 0
        val right = rnd.nextBoolean(); val speed = SLOW[kind] + rnd.nextFloat() * (FAST[kind] - SLOW[kind])
        val y = SKY_TOP + rnd.nextFloat() * (SKY_BOTTOM - SKY_TOP)
        birds.add(Bird(kind, if (right) -0.08f else ASPECT + 0.08f, y, if (right) speed else -speed, rnd.nextFloat() * 6.28f))
    }

    fun step(dt: Float, playing: Boolean) {
        if (playing && !over) { timeLeft -= dt; if (timeLeft <= 0f) { timeLeft = 0f; over = true } }
        players.values.forEach { if (it.wait > 0f) it.wait -= dt }
        // birds
        val want = (4 + players.size).coerceAtMost(9)
        spawnIn -= dt
        if (birds.count { it.alive } < want && spawnIn <= 0f) { spawn(); spawnIn = 0.35f + rnd.nextFloat() * 0.5f }
        val bi = birds.iterator()
        while (bi.hasNext()) { val b = bi.next(); b.age += dt
            if (b.alive) { b.x += b.vx * dt; b.y = b.baseY + 0.018f * sin(b.age * 2.4f + b.phase)
                if (b.x < -0.15f || b.x > ASPECT + 0.15f) bi.remove() }
            else { b.fall += dt; b.vy += 1.6f * dt; b.y += b.vy * dt; b.x += b.vx * 0.3f * dt; b.spin += 9f * dt; if (b.y > 1.2f) bi.remove() } }
        // stones
        val si = stones.iterator()
        while (si.hasNext()) { val s = si.next(); s.t += dt / s.time
            if (s.t < 1f) continue
            s.t = 1f; si.remove()
            val p = s.owner
            val hit = birds.filter { it.alive && hypot(it.x - s.tx, it.y - s.ty) < it.r * 1.15f + STONE_R }.minByOrNull { hypot(it.x - s.tx, it.y - s.ty) }
            if (hit != null) { hit.alive = false; hit.vy = -0.35f
                var pts = 0
                if (s.counts) { p.streak++; p.best = maxOf(p.best, p.streak); p.hits++; pts = POINTS[hit.kind] + (if (p.streak >= 3) 1 else 0); p.score += pts }
                p.seq++; p.lastPoints = if (s.counts) pts else POINTS[hit.kind]
                events.add(Event(HIT, hit.x, hit.y, p.lastPoints, p, hit.kind)) }
            else { if (s.counts) p.streak = 0; p.seq++; p.lastPoints = 0; events.add(Event(MISS, s.tx, s.ty, 0, p)) } }
    }

    /** Best first: by score, then by fewer stones thrown. */
    fun ranking(): List<Player> = players.values.sortedWith(compareByDescending<Player> { it.score }.thenBy { it.shots })
    fun rank(cid: String): Int = ranking().indexOfFirst { it.cid == cid } + 1
}

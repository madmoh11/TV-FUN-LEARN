/* Flight physics for the Amman flight simulator. No drawing here, so it can be tested on its own.
   Angles are radians, distances metres, speeds metres a second. Heading is a compass heading: 0 north, growing clockwise. */
(function (root) {
  'use strict';
  var G = 9.81, R = 6371000, D = Math.PI / 180;
  var VJET = 530, VMAX = 400, VSTALL = 62, GEAR = 3.9, BELLY = 3.4, CEIL = 12000, VFLAP = 92, VGEAR = 139;          // flaps to 330 km/h, wheels to 500
  function clamp(v, a, b) { return v < a ? a : v > b ? b : v; }
  function wrap(a) { a %= 2 * Math.PI; return a < 0 ? a + 2 * Math.PI : a; }
  /** The shortest way round from angle a to angle b. */
  function turn(a, b) { var d = (b - a) % (2 * Math.PI); if (d > Math.PI) d -= 2 * Math.PI; if (d < -Math.PI) d += 2 * Math.PI; return d; }

  /** A plane at a place. speed 0 on the ground, or flying level. */
  function start(latDeg, lonDeg, alt, hdgDeg, speed) {
    return { lat: latDeg * D, lon: lonDeg * D, alt: alt, hdg: wrap(hdgDeg * D), pitch: 0, roll: 0, v: speed, vs: 0, thr: speed > 0 ? Math.min(1, speed / VMAX + 0.12) : 0,
      ix: 0, iy: 0, onGround: false, level: 0, bump: 0, stall: false, show: 0,
      gear: speed > 0 ? 0 : 1, gearWant: speed > 0 ? 0 : 1, flaps: 0, flapPos: 0, brake: false, belly: false, touch: 0, touchVs: 0, vstall: VSTALL, over: false };
  }

  /** One step of time. inp: x right(+)/left(-) and y up(+)/down(-) between -1 and 1, thr 0..1, level true to ask for wings level.
      ground is the height of the land under the plane, or null when it is not known yet. */
  function step(s, inp, dt, ground) {
    dt = clamp(dt, 0, 0.1);
    // the stick is followed smoothly, so a jittery hand or a late message never jerks the wings
    var k = Math.min(1, dt * 7);
    s.ix += (clamp(inp.x || 0, -1, 1) - s.ix) * k; s.iy += (clamp(inp.y || 0, -1, 1) - s.iy) * k;
    s.thr += (clamp(inp.thr == null ? s.thr : inp.thr, 0, 1) - s.thr) * Math.min(1, dt * 2.5);
    if (inp.level) s.level = 2.2;
    if (s.level > 0) { s.level -= dt; if (Math.abs(inp.x || 0) > 0.35 || Math.abs(inp.y || 0) > 0.35) s.level = 0; }
    var auto = s.level > 0;
    // wheels and flaps: they take a few seconds to travel, and the wheels stay down while the plane stands on them
    if (inp.gear != null) s.gearWant = inp.gear ? 1 : 0;
    if (s.onGround && !s.belly) s.gearWant = 1;
    s.gear = clamp(s.gear + (s.gearWant > s.gear ? 1 : -1) * dt / 3, Math.min(s.gear, s.gearWant), Math.max(s.gear, s.gearWant));
    if (inp.flaps != null) s.flaps = clamp(Math.round(inp.flaps), 0, 2);
    s.flapPos += clamp(s.flaps - s.flapPos, -dt / 2.5, dt / 2.5);
    s.brake = !!inp.brake;
    var jet = !!inp.fighter, vmax = jet ? VJET : VMAX;          // the fast jet: lighter, far more thrust for its weight, quick on the stick
    s.vstall = (jet ? 58 : VSTALL) - s.flapPos * 8 + clamp(inp.ice || 0, 0, 1) * 14;          // flaps let the wing carry the plane more slowly; ice on it spoils its shape and it stalls sooner
    s.over = !s.onGround && ((s.flapPos > 0.2 && s.v > VFLAP) || (s.gear > 0.2 && s.v > VGEAR));          // too fast for what is hanging in the wind

    var lift = clamp((s.v / s.vstall) * (s.v / s.vstall), 0, 1);      // how much of its weight the wing carries
    s.stall = !s.onGround && (lift < 0.98 || (!!s.stall && s.v < s.vstall * 1.05));          // once stalled, the wing flies again only with a little speed in hand

    // the wing's angle to the air it meets. To carry the same weight more slowly the wing must meet the air more steeply (lift goes with speed squared times that angle),
    // so a slow plane flies nose-high, and one held level as it slows sinks: gently at first, faster the slower it gets. Above 1.8 times the stall speed the trim hides it.
    var vq = s.vstall / Math.max(s.v, s.vstall), aoff = s.onGround || s.man ? 0 : Math.max(0, 12 * D * vq * vq - 12 * D / 3.24); s.aoa = aoff;
    // the stick asks for an attitude; the plane rolls and pitches toward it at a limited rate. An airliner's nose moves slowly, and goes down less far than it goes up; near the middle the stick is gentle
    var sy = s.iy < 0 ? -Math.pow(-s.iy, 1.35) * 12 : Math.pow(s.iy, 1.35) * 20;
    var wantRoll = auto ? 0 : s.ix * (jet ? 80 : 58) * D, wantPitch = auto ? aoff + 1 * D : jet ? s.iy * 50 * D : sy * D;
    s.vr = s.vstall * 1.2;          // the speed to lift the nose at: a fifth above the stall, as airliners are flown
    if (s.onGround) { wantRoll = 0; wantPitch = s.v >= s.vr ? clamp(wantPitch, 0, 14 * D) : 0; }
    if (s.stall) wantPitch = Math.min(wantPitch, -6 * D - (1 - lift) * 14 * D);          // the nose drops when the wing gives up
    var man = s.man; if (man && (s.onGround || !jet)) man = s.man = null;
    if (man) { // a set-piece of aerobatics, flown through from start to finish: a full roll about the nose, or a loop up and over
      man.t += dt; var mk = Math.min(1, man.t / man.dur), ease = mk * mk * (3 - 2 * mk);
      if (man.k === 'roll') { s.roll = man.dir * 2 * Math.PI * ease; s.pitch += (3 * D - s.pitch) * Math.min(1, dt * 3); }
      else { s.pitch = 2 * Math.PI * mk; s.roll += (0 - s.roll) * Math.min(1, dt * 4); }
      if (mk >= 1) { s.roll = 0; if (man.k === 'loop') s.pitch = 0; s.man = null; s.manDone = (s.manDone || 0) + 1; s.manLast = man.k; }
    } else {
      s.roll += clamp((wantRoll - s.roll) * (jet ? 4.5 : 2.4), -(jet ? 150 : 55) * D, (jet ? 150 : 55) * D) * dt;
      s.pitch += clamp((wantPitch - s.pitch) * (jet ? 2.8 : 1.3), -(jet ? 40 : 9) * D, (jet ? 40 : 9) * D) * dt; }

    // a banked wing turns the plane; arcade-quick, but still slower the faster you go
    if (!s.onGround && !man) s.hdg = wrap(s.hdg + G * Math.tan(clamp(s.roll, -1.4, 1.4)) / Math.max(s.v, 45) * 1.7 * lift * dt);
    else if (s.v > 1) s.hdg = wrap(s.hdg + s.ix * 0.45 * Math.min(1, s.v / 20) * dt);  // steering on the runway

    // climb or sink: where the nose points, less what a steep bank and a slow wing lose
    var gam = s.pitch - aoff;          // the path through the air: where the nose points, less the wing's angle to the air
    var wantVs = s.v * Math.sin(gam) * lift - (1 - lift) * 38 - (1 - Math.cos(s.roll)) * s.v * 0.07;
    if (!s.onGround && ground != null && wantVs < 0) { var hg = s.alt - ground - GEAR; if (hg < 14) wantVs *= 0.72 + 0.28 * clamp(hg / 14, 0, 1); }          // within a wing's length of the ground the air is squeezed under the wing and cushions the last of the sink
    s.vs += (wantVs - s.vs) * Math.min(1, dt * (jet ? 2.6 : 1.5));          // a heavy plane's path follows its nose a moment late if (man && man.k === 'loop') s.vs = s.v * Math.sin(s.pitch); if (man) s.stall = false;

    // speed. The throttle sets the speed the engines settle at, but they push and the air holds back only as hard as a real airliner's:
    // about 2.2 m/s² on the take-off run (some 30 seconds and over a kilometre to flying speed), a little more once the wheels are up
    var pull = (s.thr * vmax - s.v) * 0.26, acc;
    if (s.onGround) { acc = clamp(pull, -0.5, (jet ? 7 : 2.2) * s.thr) - s.v * 0.004 * s.flapPos;
      if (s.thr < 0.06) acc -= 1.1; if (s.brake) acc -= inp.wet ? (s.v > 62 ? 0.5 : 1.3) : 2.3; if (s.belly) acc -= 5; }          // on a wet runway the tyres grip about half as well, and above about 225 km/h they ride up on the water and hardly grip at all          // idle with the spoilers up, the wheel brakes, or the belly on the runway
    else { acc = clamp(pull, -1.5, jet ? 2 + 13 * s.thr : 1 + 3 * s.thr) - G * Math.sin(gam) * (man ? 0.3 : jet ? 0.55 : 1);          // climbing costs speed and diving gives it back: for the airliner, all of it, as the energy must balance
      acc -= s.v * (0.006 * s.gear + 0.007 * s.flapPos + (s.brake ? 0.02 : 0)) * (s.over ? 1.8 : 1); }      // wheels, flaps and air brakes all hold it back
    if (man && man.k === 'loop') acc = 0;          // a loop is flown at a steady speed, so it closes where it began
    s.v = clamp(s.v + acc * dt, 0, vmax * 1.12);

    var vh = Math.sqrt(Math.max(0, s.v * s.v - s.vs * s.vs));
    // the plane moves through the air, and the air moves over the land: in flight the wind carries it along; on the ground the tyres hold it
    var we = 0, wn = 0; if (inp.wind && !s.onGround) { we = inp.wind.e || 0; wn = inp.wind.n || 0; if (inp.wind.bump) s.vs += inp.wind.bump * dt; if (inp.wind.roll) s.roll += inp.wind.roll * dt; }
    if (Math.cos(s.pitch) < 0) vh = -vh;          // over the top of a loop it is flying back the way it came
    var ge = vh * Math.sin(s.hdg) + we, gn = vh * Math.cos(s.hdg) + wn;
    s.gs = Math.sqrt(ge * ge + gn * gn); s.track = wrap(Math.atan2(ge, gn));          // speed and direction over the land
    s.lat += gn * dt / R;
    s.lon += ge * dt / (R * Math.max(0.2, Math.cos(s.lat)));
    s.alt += s.vs * dt;
    if (s.alt > (jet ? 15000 : CEIL)) { s.alt = jet ? 15000 : CEIL; if (s.vs > 0) s.vs = 0; }
    if (false) { s.alt = CEIL; if (s.vs > 0) s.vs = 0; }

    if (s.bump > 0) s.bump -= dt;
    if (ground != null) {
      var floor = ground + (s.gear > 0.9 ? GEAR : BELLY);
      if (s.alt <= floor) {
        if (!s.onGround) { s.touch++; s.touchVs = s.vs; s.touchRoll = s.roll; s.touchPitch = s.pitch; s.touchV = s.v; s.belly = s.gear < 0.9; if (s.vs < -4.5 || s.belly) s.bump = 2.5; }      // a hard or wheels-up landing: felt, never fatal
        s.alt = floor; if (s.vs < 0) s.vs = 0; s.onGround = true;
        if (s.pitch < 0) s.pitch += (0 - s.pitch) * Math.min(1, dt * 8);
        s.roll += (0 - s.roll) * Math.min(1, dt * 8);
      } else if (s.onGround && s.vs <= 0.4) { s.alt = floor;          // rolling where the land falls away: the wheels follow it down, and the plane leaves the ground only by climbing
      } else if (s.alt > floor + 0.6) { s.onGround = false; s.belly = false; }
    }
    // what the eye sees: a slow plane flies nose-high
    s.show = s.pitch + (s.onGround ? 0 : (1 - lift) * 7 * D);
    return s;
  }

  /** Where the plane is against a runway it is flying toward. rw: lat, lon of both ends in degrees, elev and width in metres.
      dist: metres still to go to the near end (negative once past it). cross: metres right(+) or left(-) of the centre line.
      slope: the angle in degrees up from the touchdown point to the plane; 3 is right. lights: how many of the four approach lights are white. */
  /** Begin a piece of aerobatics in the fast jet: 'roll' (dir 1 right, -1 left) or 'loop'. Returns '' when it has begun, or why it cannot:
      'slow' below 500 km/h, 'low' under 350 m above the ground, 'busy' while another is being flown, 'ground'. */
  function manoeuvre(s, kind, dir, agl) { if (s.onGround) return 'ground'; if (s.man) return 'busy'; if (s.v < 139) return 'slow'; if (agl != null && agl < (kind === 'loop' ? 350 : 120)) return 'low';
    s.man = { k: kind, dir: dir || 1, t: 0, dur: kind === 'loop' ? Math.max(7, 2 * Math.PI * s.v / (5 * G)) : 1.7 }; return ''; }

  function approach(s, rw) {
    var la = s.lat / D, lo = s.lon / D, mLat = R * D, mLon = R * D * Math.cos(rw.lat1 * D);
    var ex = (rw.lon2 - rw.lon1) * mLon, ey = (rw.lat2 - rw.lat1) * mLat, len = Math.sqrt(ex * ex + ey * ey), hdg = wrap(Math.atan2(ex, ey));
    var from1 = Math.abs(turn(s.hdg, hdg)) <= Math.PI / 2;                 // flying the runway's own direction, or the opposite one
    var ox = from1 ? rw.lon1 : rw.lon2, oy = from1 ? rw.lat1 : rw.lat2, ux = (from1 ? ex : -ex) / len, uy = (from1 ? ey : -ey) / len;
    var px = (lo - ox) * mLon, py = (la - oy) * mLat, along = px * ux + py * uy, cross = px * uy - py * ux;
    var aim = 300, h = s.alt - rw.elev - GEAR, d = aim - along, slope = d > 30 ? Math.atan2(h, d) / D : (h > 3 ? 90 : 3);
    return { dist: -along, cross: cross, len: len, hdg: from1 ? hdg : wrap(hdg + Math.PI), slope: slope, lights: slope > 3.5 ? 4 : slope > 3.2 ? 3 : slope >= 2.8 ? 2 : slope >= 2.5 ? 1 : 0,
      on: along >= 0 && along <= len && Math.abs(cross) <= rw.width / 2 + 8, show: along > -14000 && along < len && Math.abs(turn(s.hdg, from1 ? hdg : hdg + Math.PI)) < 70 * D && Math.abs(cross) < 4000 };
  }

  /** Why a touchdown wrecks the plane, or '' when it does not. a: approach() at the moment of touching.
      Real limits, rounded: an airliner's wheels are built for about 3 m/s down and fail near 6; a wing or the nose meeting the ground first, tyres
      far past their speed, wheels up at flying speed, or rough ground at speed all end the same way. */
  function wreck(s, a) {
    if (s.touchVs < -6) return 'sink'; if (Math.abs(s.touchRoll || 0) > 11 * D) return 'wing'; if ((s.touchPitch || 0) < -5 * D) return 'nose';
    if ((s.touchV || 0) > 110) return 'fast'; if (s.belly && (s.touchV || 0) > 30) return 'belly'; if (!(a && a.on) && (s.touchV || 0) > 45) return 'rough'; return ''; }

  /** A landing out of 100: how gently, how near the centre line, how near the touchdown point, and how straight. a: approach() at the moment of touching. */
  function score(s, a) { if (!a.on || s.belly) return 0; var along = -a.dist;
    return Math.round(40 * clamp(1 - (Math.abs(s.touchVs) - 1) / 4, 0, 1) + 25 * clamp(1 - Math.abs(a.cross) / 28, 0, 1) + 25 * clamp(1 - Math.abs(along - 300) / 900, 0, 1) + 10 * clamp(1 - Math.abs(turn(s.hdg, a.hdg)) / (8 * D), 0, 1)); }

  /** The wind at a height, from the wind at the ground and the winds measured higher up. surface: {dir, spd}; aloft: [[height, dir, spd], ...] rising.
      dir is where the wind comes from, in degrees. Returns how fast the air moves east and north, in metres a second. */
  function windAt(alt, groundAlt, surface, aloft) {
    var pts = [[groundAlt + 10, surface ? surface.dir : 0, surface ? surface.spd : 0]].concat((aloft || []).filter(function (a) { return a[0] > groundAlt + 200; }));
    var lo = pts[0], hi = pts[pts.length - 1];
    for (var i = 0; i < pts.length - 1; i++) if (alt >= pts[i][0] && alt <= pts[i + 1][0]) { lo = pts[i]; hi = pts[i + 1]; break; }
    if (alt <= pts[0][0]) hi = lo; else if (alt >= pts[pts.length - 1][0]) lo = hi;
    var t = hi[0] > lo[0] ? (alt - lo[0]) / (hi[0] - lo[0]) : 0;
    var e = -(lo[2] * Math.sin(lo[1] * D) * (1 - t) + hi[2] * Math.sin(hi[1] * D) * t), n = -(lo[2] * Math.cos(lo[1] * D) * (1 - t) + hi[2] * Math.cos(hi[1] * D) * t);
    return { e: e, n: n, spd: Math.sqrt(e * e + n * n), dir: wrap(Math.atan2(-e, -n)) / D };
  }

  var api = { windAt: windAt, approach: approach, score: score, wreck: wreck, manoeuvre: manoeuvre, VJET: VJET, VFLAP: VFLAP, VGEAR: VGEAR, BELLY: BELLY,  step: step, start: start, turn: turn, wrap: wrap, clamp: clamp, VMAX: VMAX, VSTALL: VSTALL, GEAR: GEAR, D: D };
  if (typeof module !== 'undefined' && module.exports) module.exports = api; else root.FlyCore = api;
})(typeof self !== 'undefined' ? self : this);

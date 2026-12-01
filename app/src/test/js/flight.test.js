// Run with: node app/src/test/js/flight.test.js
const F = require('../../main/assets/fly/core.js'), assert = require('assert');
const run = (s, inp, secs, ground) => { for (let i = 0; i < secs * 50; i++) F.step(s, inp, 0.02, ground); return s; };
const deg = r => r * 180 / Math.PI;

let s = run(F.start(31.95, 35.9, 2000, 90, 150), { x: 0, y: 0, thr: 150 / F.VMAX }, 30, 900);
assert(Math.abs(s.alt - 2000) < 60, 'hands off, it flies level: ' + s.alt);
assert(Math.abs(deg(s.hdg) - 90) < 1 && s.lon > 35.9 * F.D, 'heading east moves east');
assert(Math.abs(s.v - 150) < 12, 'and holds its speed: ' + s.v);

s = run(F.start(31.95, 35.9, 2000, 0, 150), { x: 1, y: 0.15, thr: 0.7 }, 6, 900);
assert(s.roll > 40 * F.D && s.roll < 60 * F.D, 'stick right banks right: ' + deg(s.roll));
assert(deg(s.hdg) > 20 && deg(s.hdg) < 180, 'and turns clockwise: ' + deg(s.hdg));
s = run(F.start(31.95, 35.9, 2000, 0, 150), { x: -1, y: 0.15, thr: 0.7 }, 6, 900);
assert(deg(s.hdg) > 180 && deg(s.hdg) < 340, 'stick left turns the other way: ' + deg(s.hdg));

s = run(F.start(31.95, 35.9, 2000, 0, 150), { x: 0, y: 1, thr: 1 }, 10, 900);
assert(s.alt > 2300 && s.pitch > 15 * F.D, 'stick back climbs: ' + s.alt);
s = run(F.start(31.95, 35.9, 2000, 0, 150), { x: 0, y: -1, thr: 0.5 }, 5, 900);
assert(s.alt < 1920 && s.alt > 1800 && s.pitch > -12.5 * F.D, 'stick forward descends, but an airliner does not plunge: ' + s.alt);
s = run(F.start(31.95, 35.9, 2000, 0, 120), { x: 0, y: -0.3, thr: 0.3 }, 20, 900);
assert(s.vs < -3 && s.vs > -7, 'a little nose-down gives a steady, gentle descent: ' + s.vs);
s = run(F.start(31.95, 35.9, 2000, 0, 150), { x: 0, y: 0, thr: 0 }, 25, 900); const early = s.alt;
assert(early > 1990, 'with the power off it first only slows: ' + early); run(s, { x: 0, y: 0, thr: 0 }, 15, 900);
assert(s.alt < early - 5 && s.vs < -1 && s.vs > -6 && !s.stall, 'and then, held level, it sinks gradually as the wing needs a steeper angle: ' + s.vs);
s = run(F.start(31.95, 35.9, 1500, 0, 75), { x: 0, y: 0, thr: 0.19, gear: 1, flaps: 2 }, 30, 700); const sinkA = s.vs;
s = run(F.start(31.95, 35.9, 1500, 0, 75), { x: 0, y: 0, thr: 0.14, gear: 1, flaps: 2 }, 30, 700);
assert(sinkA < -0.8 && s.vs < sinkA - 0.5 && !s.stall, 'on the approach less power means more sink: ' + sinkA + ' ' + s.vs);

s = F.start(31.95, 35.9, 2000, 0, 150); run(s, { x: 0.9, y: 0.6, thr: 0.8 }, 4, 900);
assert(Math.abs(s.roll) > 0.5);
F.step(s, { x: 0, y: 0, thr: 0.8, level: true }, 0.02, 900); run(s, { x: 0, y: 0, thr: 0.8 }, 3, 900);
assert(Math.abs(s.roll) < 3 * F.D && Math.abs(s.pitch) < 5 * F.D, 'auto-level brings the wings level: ' + deg(s.roll) + ' ' + deg(s.pitch));

s = run(F.start(31.95, 35.9, 2500, 0, 90), { x: 0, y: 0.5, thr: 0 }, 32, 900);
assert(s.stall || s.onGround, 'with no power it stalls');
const top = s.alt; run(s, { x: 0, y: 0.5, thr: 0 }, 20, 900); assert(s.alt < top - 100, 'and sinks: ' + top + ' ' + s.alt);
s = run(s, { x: 0, y: 0, thr: 0, gear: true }, 260, 900);
assert(s.onGround && Math.abs(s.alt - (900 + F.GEAR)) < 0.01, 'it never goes through the ground: ' + s.alt);
assert(s.v < 1, 'and brakes to a stop at idle: ' + s.v);

s = F.start(31.7225, 35.9932, 730 + F.GEAR, 80, 0); s.onGround = true;
run(s, { x: 0, y: 0.7, thr: 1 }, 14, 730);
assert(s.onGround && s.pitch === 0 && s.v > 25 && s.v < 35, 'a take-off run is slow to gather speed, and the nose will not lift below flying speed: ' + s.v);
const lon1 = s.lon; run(s, { x: 0, y: 0, thr: 1 }, 22, 730);
assert(s.onGround && s.v > s.vr && s.v < 85, 'after some 35 seconds it is past the speed to lift the nose, and stays down until asked: ' + s.v + ' ' + s.vr);
const roll = (s.lon - lon1) * 6371000 * Math.cos(s.lat); assert(roll > 900 && roll < 1700, 'having used about a kilometre and a half of runway: ' + roll);
run(s, { x: 0, y: 0.7, thr: 1 }, 15, 730);
assert(!s.onGround && s.alt > 800, 'pull back and it takes off: ' + s.alt);

s = F.start(31.95, 35.9, 2000, 0, 150);
for (let i = 0; i < 200; i++) F.step(s, { x: i % 2 ? 1 : -1, y: 0, thr: 0.7 }, 0.02, 900);
assert(Math.abs(s.roll) < 6 * F.D, 'a jittering stick does not shake the wings: ' + deg(s.roll));
assert(Math.abs(F.turn(350 * F.D, 10 * F.D) - 20 * F.D) < 1e-9 && Math.abs(F.turn(10 * F.D, 350 * F.D) + 20 * F.D) < 1e-9);

// wheels, flaps and brakes
s = F.start(31.95, 35.9, 2000, 0, 150); assert(s.gear === 0, 'it starts in the air with the wheels up');
run(s, { x: 0, y: 0, thr: 150 / F.VMAX, gear: true }, 4, 900); assert(s.gear === 1, 'the wheels take a moment and come down: ' + s.gear);
let clean = run(F.start(31.95, 35.9, 2000, 0, 150), { x: 0, y: 0, thr: 150 / F.VMAX }, 30, 900).v, dirty = run(F.start(31.95, 35.9, 2000, 0, 150), { x: 0, y: 0, thr: 150 / F.VMAX, gear: true, flaps: 2 }, 30, 900).v;
assert(dirty < clean - 8, 'wheels and flaps slow the plane: ' + clean + ' ' + dirty);
s = run(F.start(31.95, 35.9, 2000, 0, 56), { x: 0, y: 0.1, thr: 55 / F.VMAX, flaps: 2 }, 3, 900); assert(!s.stall, 'with full flaps it still flies at 200 km/h');
s = run(F.start(31.95, 35.9, 2000, 0, 56), { x: 0, y: 0.1, thr: 55 / F.VMAX, flaps: 0 }, 3, 900); assert(s.stall, 'without flaps it does not');
s = F.start(31.7225, 35.9932, 730 + F.GEAR, 80, 0); s.onGround = true; run(s, { x: 0, y: 0, thr: 0, gear: false }, 5, 730); assert(s.gear === 1, 'the wheels cannot be raised while it stands on them');
const stop = brake => { const p = F.start(31.7225, 35.9932, 730 + F.GEAR, 80, 0); p.onGround = true; p.v = 70; let t = 0; while (p.v > 1 && t < 200) { F.step(p, { x: 0, y: 0, thr: 0, brake }, 0.02, 730); t += 0.02; } return t; };
assert(stop(true) < stop(false) * 0.6, 'the brakes stop it much sooner: ' + stop(true) + ' ' + stop(false));
s = F.start(31.95, 35.9, 760, 0, 75); run(s, { x: 0, y: -0.2, thr: 0.2, gear: false }, 20, 730);
assert(s.onGround && s.belly && s.touch === 1, 'landing with the wheels up is a belly landing: ' + s.alt); assert(Math.abs(s.alt - 730 - F.BELLY) < 0.01);
s = F.start(31.95, 35.9, 745, 0, 70); run(s, { x: 0, y: 0, thr: 72.5 / F.VMAX, gear: true, flaps: 2 }, 0.1, 700); for (let i = 0; i < 4000 && !s.onGround; i++) F.step(s, { x: 0, y: -0.03, thr: 72.5 / F.VMAX, gear: true, flaps: 2 }, 0.02, 730);
assert(s.onGround && !s.belly && s.touch === 1 && s.touchVs < 0 && s.touchVs > -9, 'a gentle landing on its wheels is recorded: ' + s.touchVs);

// the approach aid, on Queen Alia's runway 08L/26R
const RW = { lat1: 31.7267, lon1: 35.9696, lat2: 31.7322, lon2: 36.0075, elev: 719, width: 61 };
let a = F.approach(F.start(31.7267, 35.9696, 719 + F.GEAR, 81.4, 0), RW); const RWH = a.hdg;
assert(Math.abs(a.dist) < 5 && Math.abs(a.cross) < 5 && a.on && Math.abs(a.len - 3660) < 60 && Math.abs(a.hdg / F.D - 81.4) < 1.5, 'standing on the threshold: ' + JSON.stringify(a));
const out = (km, h, side) => { const hd = RWH, d = km * 1000; return F.start(31.7267 - (d * Math.cos(hd) + side * Math.sin(hd)) / 6371000 / F.D, 35.9696 - (d * Math.sin(hd) - side * Math.cos(hd)) / (6371000 * Math.cos(31.7267 * F.D)) / F.D, 719 + F.GEAR + h, 81.4, 80); };
a = F.approach(out(8, 8300 * Math.tan(3 * F.D), 0), RW); assert(Math.abs(a.dist - 8000) < 30 && Math.abs(a.cross) < 20 && a.lights === 2 && a.show, 'on the glide path, two white and two red: ' + JSON.stringify(a));
assert(F.approach(out(8, 800, 0), RW).lights === 4 && F.approach(out(8, 200, 0), RW).lights === 0, 'too high is all white, too low is all red');
assert(F.approach(out(5, 300, 200), RW).cross > 150 && F.approach(out(5, 300, -200), RW).cross < -150, 'right of the centre line is positive');
s = F.start(31.7322, 36.0075, 1200, 261.4, 80); a = F.approach(s, RW); assert(Math.abs(a.dist) < 10 && Math.abs(a.hdg / F.D - 260.3) < 1.5, 'from the east it is the other end: ' + JSON.stringify(a));
assert(!F.approach(F.start(31.95, 35.9, 2000, 0, 150), RW).show && !F.approach(F.start(31.9, 35.9, 719, 81, 0), RW).on, 'far away there is no aid, and off the runway is off');

// too fast for the flaps or the wheels
s = run(F.start(31.95, 35.9, 2000, 0, 150), { x: 0, y: 0, thr: 150 / F.VMAX, flaps: 2 }, 1.5, 900); assert(s.over, 'flaps out at 540 km/h is too fast');
s = run(F.start(31.95, 35.9, 2000, 0, 80), { x: 0, y: 0, thr: 87 / F.VMAX, flaps: 2, gear: true }, 4, 900); assert(!s.over, 'at 290 km/h they are fine');
// the landing score
s = F.start(31.7267, 35.9696, 719 + F.GEAR, 81.4, 60); const P = (d, side) => { const hd = RWH; return [31.7267 + (d * Math.cos(hd) - side * Math.sin(hd)) / 6371000 / F.D, 35.9696 + (d * Math.sin(hd) + side * Math.cos(hd)) / (6371000 * Math.cos(31.7267 * F.D)) / F.D]; };
const land = (d, side, vs, hdg) => { const p = P(d, side), q = F.start(p[0], p[1], 719 + F.GEAR, 0, 65); q.hdg = hdg == null ? RWH : hdg; q.touchVs = vs; return F.score(q, F.approach(q, RW)); };
assert(land(300, 0, -1, null) === 100, 'a gentle touch on the mark, on the line and straight is 100: ' + land(300, 0, -1, null));
assert(land(300, 0, -7, null) < land(300, 0, -2, null) && land(300, 20, -2, null) < land(300, 0, -2, null) && land(1500, 0, -2, null) < land(300, 0, -2, null) && land(300, 0, -2, RWH + 6 * F.D) < land(300, 0, -2, null), 'harder, off the line, long or crooked each cost points');
assert(land(300, 200, -1, null) === 0, 'off the runway scores nothing');
// what wrecks the plane at touchdown
const hit = (o, onRw) => F.wreck(Object.assign({ touchVs: -1.5, touchRoll: 0, touchPitch: 2 * F.D, touchV: 68, belly: false }, o), { on: onRw !== false });
assert(hit({}) === '' && hit({ touchVs: -4 }) === '', 'a normal and a firm landing are survived');
assert(hit({ touchVs: -7 }) === 'sink' && hit({ touchRoll: 14 * F.D }) === 'wing' && hit({ touchPitch: -7 * F.D }) === 'nose' && hit({ touchV: 130 }) === 'fast', 'too hard, a wing low, nose first or far too fast each wreck it');
assert(hit({ belly: true }) === 'belly' && hit({}, false) === 'rough' && hit({ touchV: 30 }, false) === '', 'so do wheels up at speed and rough ground at speed, but not a slow roll onto the grass');
// a wet runway, and ice
const stopWet = wet => { const q = F.start(31.7225, 35.9932, 730 + F.GEAR, 80, 0); q.onGround = true; q.v = 70; let t = 0; while (q.v > 1 && t < 200) { F.step(q, { x: 0, y: 0, thr: 0, brake: true, wet }, 0.02, 730); t += 0.02; } return t; };
assert(stopWet(true) > stopWet(false) * 1.4, 'on a wet runway the brakes take much longer: ' + stopWet(true) + ' ' + stopWet(false));
s = run(F.start(31.95, 35.9, 2000, 0, 68), { x: 0, y: 0.1, thr: 68 / F.VMAX, ice: 1 }, 2, 900); assert(s.stall && s.vstall > F.VSTALL + 10, 'ice on the wing raises the speed it stalls at: ' + s.vstall);
// the fast jet, and its aerobatics
let slowJet = run(F.start(31.95, 35.9, 3000, 0, 150), { x: 0, y: 0, thr: 1 }, 20, 900).v, fastJet = run(F.start(31.95, 35.9, 3000, 0, 150), { x: 0, y: 0, thr: 1, fighter: true }, 20, 900).v;
assert(fastJet > slowJet + 100, 'the jet gathers speed far faster than the airliner: ' + slowJet + ' ' + fastJet);
s = run(F.start(31.95, 35.9, 3000, 0, 200), { x: 1, y: 0, thr: 0.5, fighter: true }, 1.2, 900); assert(s.roll > 60 * F.D, 'and rolls much quicker: ' + deg(s.roll));
s = F.start(31.95, 35.9, 3000, 0, 100); assert(F.manoeuvre(s, 'loop', 1, 2000) === 'slow', 'too slow to loop');
s = F.start(31.95, 35.9, 3000, 0, 220); assert(F.manoeuvre(s, 'loop', 1, 200) === 'low' && F.manoeuvre(s, 'roll', 1, 2000) === '' && F.manoeuvre(s, 'loop', 1, 2000) === 'busy', 'too low to loop; one at a time');
run(s, { x: 0, y: 0, thr: 0.7, fighter: true }, 3, 900); assert(!s.man && s.manDone === 1 && Math.abs(s.roll) < 0.01 && Math.abs(s.alt - 3000) < 150, 'a roll goes all the way round and comes out level: ' + s.alt);
s = F.start(31.95, 35.9, 3000, 0, 220); F.manoeuvre(s, 'loop', 1, 2000); let apex = 0, lat0 = s.lat; for (let i = 0; i < 50 * 40 && s.man; i++) { F.step(s, { x: 0, y: 0, thr: 1, fighter: true }, 0.02, 900); apex = Math.max(apex, s.alt); }
assert(!s.man && apex > 3300 && Math.abs(s.pitch) < 0.01 && Math.abs(s.alt - 3000) < 500 && s.lat > lat0, 'a loop climbs over the top and comes back out near where it began, still going forward: ' + apex + ' ' + s.alt);
// many small steps or a few large ones end in the same place
const a1 = F.start(31.95, 35.9, 2000, 40, 150), a2 = F.start(31.95, 35.9, 2000, 40, 150);
for (let i = 0; i < 1200; i++) F.step(a1, { x: 0.5, y: 0.2, thr: 0.8 }, 1 / 120, 900);
for (let i = 0; i < 100; i++) for (let k = 0; k < 12; k++) F.step(a2, { x: 0.5, y: 0.2, thr: 0.8 }, 1 / 120, 900);
assert(Math.abs(a1.alt - a2.alt) < 1e-6 && Math.abs(a1.hdg - a2.hdg) < 1e-9, 'fixed steps give one answer whatever the frame rate');

// wind
let calm = run(F.start(31.95, 35.9, 2000, 0, 150), { x: 0, y: 0, thr: 150 / F.VMAX }, 20, 900), windy = run(F.start(31.95, 35.9, 2000, 0, 150), { x: 0, y: 0, thr: 150 / F.VMAX, wind: { e: 15, n: 0 } }, 20, 900);
assert(Math.abs(windy.lat - calm.lat) < 1e-7 && windy.lon > calm.lon + 250 / (6371000 * Math.cos(31.95 * F.D)), 'a wind from the west carries the plane east: ' + (windy.lon - calm.lon));
assert(windy.gs > calm.gs && windy.track > 0.05 && windy.track < 0.2 && Math.abs(windy.v - calm.v) < 1e-9, 'its path over the land leans downwind while its airspeed is unchanged');
s = F.start(31.7225, 35.9932, 730 + F.GEAR, 80, 0); s.onGround = true; const lon0 = s.lon; run(s, { x: 0, y: 0, thr: 0, wind: { e: 20, n: 0 } }, 10, 730); assert(s.lon === lon0, 'standing on its wheels it is not blown along');
let w = F.windAt(730, 720, { dir: 270, spd: 10 }, [[1500, 300, 20], [3000, 320, 30]]); assert(Math.abs(w.e - 10) < 1e-6 && Math.abs(w.n) < 1e-6 && Math.abs(w.dir - 270) < 1e-6, 'a wind from the west blows east: ' + JSON.stringify(w));
w = F.windAt(3000, 720, { dir: 270, spd: 10 }, [[1500, 300, 20], [3000, 320, 30]]); assert(Math.abs(w.spd - 30) < 1e-6 && Math.abs(w.dir - 320) < 1e-6, 'at a measured height it is that height\'s wind');
w = F.windAt(1115, 720, { dir: 270, spd: 10 }, [[1500, 300, 20]]); assert(w.spd > 12 && w.spd < 18 && w.dir > 280 && w.dir < 295, 'between two heights it is between their winds: ' + JSON.stringify(w));
assert(F.windAt(9000, 720, null, []).spd === 0 && F.windAt(9000, 720, { dir: 90, spd: 5 }, [[1500, 90, 12]]).spd === 12, 'no report is calm air; above the highest report it is the highest');
console.log('flight physics: all checks passed');

/* The light engine: a small WebGL 1 renderer written for old TV graphics chips (OpenGL ES 2.0, no fine arithmetic in pixel programs).
   It draws satellite pictures draped over real terrain heights, the airliner, the sky and the approach lines, and nothing else.
   The land is kept as square map tiles in four or five sizes around the plane: big coarse ones far away, small sharp ones near. */
(function () {
  'use strict';
  var S = window.FlySim, F = S.F, D = S.D, T = S.T, Q = S.Q, RW = S.RW, onLine = S.onLine;
  var $ = function (id) { return document.getElementById(id); };
  var R = 6371000, LAT0 = 31.9 * D, KX = R * Math.cos(LAT0);          // the flat map all positions are measured on: metres east = lon * KX, metres north = lat * R
  var IMG = 'https://services.arcgisonline.com/ArcGIS/rest/services/World_Imagery/MapServer/tile/', HGT = 'https://s3.amazonaws.com/elevation-tiles-prod/terrarium/';
  var N = 16, HZ = 12;                                               // a tile is a 16 by 16 grid of squares; heights come from zoom 12 or coarser

  var cv = document.createElement('canvas'); cv.style.cssText = 'position:absolute;left:0;top:0;width:100%;height:100%'; $('c').innerHTML = ''; $('c').appendChild(cv);
  var gl = null;
  try { gl = cv.getContext('webgl', { antialias: false, alpha: false, depth: true, stencil: false, powerPreference: 'high-performance', preserveDrawingBuffer: false }) || cv.getContext('experimental-webgl'); } catch (e) {}
  if (!gl) { S.say(T.nogl); S.tell('err|nogl|light: no webgl'); return; }
  var glName = ''; try { var di = gl.getExtension('WEBGL_debug_renderer_info'); glName = ('' + (di ? gl.getParameter(di.UNMASKED_RENDERER_WEBGL) : gl.getParameter(gl.RENDERER))).slice(0, 30); } catch (e) {}
  function resize() { var h = Q === 3 ? Math.round(innerHeight * Math.min(2, window.devicePixelRatio || 1)) : [360, 540, 720][Q], w = Math.round(h * innerWidth / Math.max(1, innerHeight) / 2) * 2; if (cv.width !== w || cv.height !== h) { cv.width = w; cv.height = h; } }
  resize(); addEventListener('resize', resize);
  $('credits').textContent = 'Imagery: Esri, Maxar, Earthstar Geographics  ·  Terrain: Mapzen, AWS Terrain Tiles';

  /* ---- shaders: short, and written so that medium precision in the pixel program is enough ---- */
  function program(vs, fs) {
    function sh(type, src) { var s = gl.createShader(type); gl.shaderSource(s, src); gl.compileShader(s); if (!gl.getShaderParameter(s, gl.COMPILE_STATUS)) throw new Error('shader: ' + gl.getShaderInfoLog(s)); return s; }
    var p = gl.createProgram(); gl.attachShader(p, sh(gl.VERTEX_SHADER, vs)); gl.attachShader(p, sh(gl.FRAGMENT_SHADER, 'precision mediump float;\n' + fs)); gl.linkProgram(p);
    if (!gl.getProgramParameter(p, gl.LINK_STATUS)) throw new Error('link: ' + gl.getProgramInfoLog(p));
    var o = { p: p }, i, n = gl.getProgramParameter(p, gl.ACTIVE_UNIFORMS); for (i = 0; i < n; i++) { var u = gl.getActiveUniform(p, i); o[u.name] = gl.getUniformLocation(p, u.name); }
    n = gl.getProgramParameter(p, gl.ACTIVE_ATTRIBUTES); for (i = 0; i < n; i++) { var a = gl.getActiveAttrib(p, i); o[a.name] = gl.getAttribLocation(p, a.name); }
    return o;
  }
  var HAZES = [[0.78, 0.86, 0.94], [0.80, 0.72, 0.58], [0.82, 0.84, 0.86], [0.62, 0.66, 0.72]], HAZE = HAZES[0].slice(), fogDist = 60000;          // clear air, dust, fog, rain
  var FOG = 'float d = length(p); vFog = 1.0 - exp(-d * uFog);';
  var pLand, pFlat, pSky, pPlane, pCloud; var pTower, towers = null, flags = [], flagBuf = null, winLights = [], roadPts = null; var sunBuf = null; var pFull, fullBuf = null, starBuf = null, cityBuf = null, cityAt = 0, cityWhole = false, NIGHT = 0, DIM = [1, 1, 1]; var pTex, pDot, strips = null, stripsAt = 0, asphalt = null, papiBuf = null;
  try {
    pLand = program('attribute vec3 aPos; attribute vec2 aUv; uniform mat4 uVP; uniform vec3 uOff; uniform float uFog; uniform vec3 uSun; uniform vec3 uGl; varying vec2 vUv; varying float vFog; varying float vG;\nvoid main(){ vec3 p = aPos + uOff; ' + FOG + ' vUv = aUv; vec3 vw = normalize(-p); float hz = max(normalize(uSun + vw).z, 0.0); float az = max(dot(normalize(p.xy + vec2(0.001)), uSun.xy / max(length(uSun.xy), 0.01)), 0.0); float el = vw.z - uSun.z; vG = (pow(az, 60.0) * exp(-el * el * 7.0) * 3.4 + pow(hz, 90.0) * 2.2) * (0.5 + 0.5 * sin((p.x + uGl.x) * 0.21 + uGl.z * 2.1) * sin((p.y + uGl.y) * 0.17 - uGl.z * 1.7)) + pow(hz, 14.0) * 0.2; gl_Position = uVP * vec4(p, 1.0); }',
      'uniform sampler2D uTex; uniform vec3 uHaze; uniform vec3 uSunC; varying vec2 vUv; varying float vFog; varying float vG;\nvoid main(){ vec3 c = texture2D(uTex, vUv).rgb; float w = clamp((min(c.g, c.b) - c.r) / (max(c.g, c.b) + 0.06) * 5.0 - 0.6, 0.0, 1.0); c += uSunC * (vG * w); gl_FragColor = vec4(mix(c, uHaze, vFog), 1.0); }');
    pFlat = program('attribute vec3 aPos; uniform mat4 uVP; uniform vec3 uOff; uniform float uFog; varying float vFog;\nvoid main(){ vec3 p = aPos + uOff; ' + FOG + ' gl_Position = uVP * vec4(p, 1.0); }',
      'uniform vec4 uCol; uniform vec3 uHaze; varying float vFog;\nvoid main(){ gl_FragColor = vec4(mix(uCol.rgb, uHaze, vFog), uCol.a); }');
    pSky = program('attribute vec3 aPos; attribute vec3 aCol; uniform mat4 uVP; varying vec3 vCol;\nvoid main(){ vCol = aCol; gl_Position = uVP * vec4(aPos, 1.0); }', 'uniform vec3 uHaze; uniform float uMix; varying vec3 vCol;\nvoid main(){ gl_FragColor = vec4(mix(vCol, uHaze, uMix), 1.0); }');
    // the cloud sheet is one huge square, so its haze is worked out at every pixel, in kilometres to stay within the chip's arithmetic
    pCloud = program('attribute vec3 aPos; uniform mat4 uVP; uniform vec3 uOff; uniform vec2 uUv; varying vec2 vUv; varying vec3 vKm;\nvoid main(){ vec3 p = aPos + uOff; vKm = p / 1000.0; vUv = aPos.xy / 14000.0 + uUv; gl_Position = uVP * vec4(p, 1.0); }',
      'uniform sampler2D uTex; uniform vec3 uHaze; uniform float uCover; uniform float uFog; varying vec2 vUv; varying vec3 vKm;\nvoid main(){ float fog = 1.0 - exp(-length(vKm) * uFog); float a = clamp((texture2D(uTex, vUv).a + texture2D(uTex, vUv * 2.7).a * 0.5 - (1.45 - uCover * 1.45)) * 2.2, 0.0, 0.92); gl_FragColor = vec4(mix(vec3(0.97), uHaze, fog * 0.8), a * (1.0 - fog * 0.9)); }');
    pPlane = program('attribute vec3 aPos; attribute vec3 aNor; uniform mat4 uVP; uniform mat4 uM; uniform float uFlat; varying float vL;\nvoid main(){ vec3 n = normalize((uM * vec4(aNor, 0.0)).xyz); vL = 0.52 + 0.48 * max(dot(n, vec3(0.35, -0.45, 0.82)), 0.0) + 0.1 * max(-n.z, 0.0); gl_Position = uVP * (uM * vec4(aPos, 1.0)); if (uFlat > 0.5) gl_Position.z = -0.999 * gl_Position.w; }',
      'uniform vec3 uCol; varying float vL;\nvoid main(){ gl_FragColor = vec4(uCol * vL, 1.0); }');
    // a picture laid on the ground (the runway's surface and its painted numbers), and points of light
    pTex = program('attribute vec3 aPos; attribute vec2 aUv; uniform mat4 uVP; uniform vec3 uOff; uniform float uFog; varying vec2 vUv; varying float vFog;\nvoid main(){ vec3 p = aPos + uOff; ' + FOG + ' vUv = aUv; gl_Position = uVP * vec4(p, 1.0); }',
      'uniform sampler2D uTex; uniform vec3 uTint; uniform vec3 uHaze; varying vec2 vUv; varying float vFog;\nvoid main(){ vec4 t = texture2D(uTex, vUv); gl_FragColor = vec4(mix(t.rgb * uTint, uHaze, vFog), t.a); }');
    pDot = program('attribute vec3 aPos; attribute vec3 aCol; uniform mat4 uVP; uniform vec3 uOff; uniform float uSize; uniform float uBig; varying vec3 vCol;\nvoid main(){ vCol = aCol; gl_Position = uVP * vec4(aPos + uOff, 1.0); gl_PointSize = clamp(uSize / max(gl_Position.w, 1.0), 1.6, 9.0 + uBig); }',
      'uniform float uGain; varying vec3 vCol;\nvoid main(){ vec2 c = gl_PointCoord - 0.5; float a = 1.0 - smoothstep(0.12, 0.5, length(c)); gl_FragColor = vec4(vCol, a * uGain); }');
    pFull = program('attribute vec2 aPos;\nvoid main(){ gl_Position = vec4(aPos, 0.0, 1.0); }', 'uniform vec3 uCol;\nvoid main(){ gl_FragColor = vec4(uCol, 1.0); }');
    // tall buildings: plain walls banded floor by floor, lit from one side, fading into the haze
    pTower = program('attribute vec3 aPos; attribute vec3 aNor; uniform mat4 uVP; uniform vec3 uOff; uniform float uFog; varying float vL; varying float vZ; varying float vWall; varying float vFog;\nvoid main(){ vec3 p = aPos + uOff; ' + FOG + ' vL = 0.5 + 0.5 * max(dot(aNor, vec3(0.35, -0.45, 0.82)), 0.0) + 0.14 * max(dot(aNor, vec3(-0.6, 0.6, 0.0)), 0.0); vZ = aPos.z / 3.6; vWall = 1.0 - abs(aNor.z); gl_Position = uVP * vec4(p, 1.0); }',
      'uniform vec3 uCol; uniform vec3 uHaze; varying float vL; varying float vZ; varying float vWall; varying float vFog;\nvoid main(){ float band = 1.0 - 0.3 * vWall * step(0.42, fract(vZ)); gl_FragColor = vec4(mix(uCol * vL * band, uHaze, vFog), 1.0); }');
  } catch (e) { S.say(T.nogl + ' ' + e.message); S.tell('err|render|light ' + ('' + e.message).slice(0, 150)); return; }

  /* ---- small matrix helpers (column-major, as WebGL wants) ---- */
  function perspective(fovy, aspect, near, far) { var f = 1 / Math.tan(fovy / 2), o = new Float32Array(16); o[0] = f / aspect; o[5] = f; o[10] = (far + near) / (near - far); o[11] = -1; o[14] = 2 * far * near / (near - far); return o; }
  function mul(a, b) { var o = new Float32Array(16); for (var c = 0; c < 4; c++) for (var r = 0; r < 4; r++) o[c * 4 + r] = a[r] * b[c * 4] + a[4 + r] * b[c * 4 + 1] + a[8 + r] * b[c * 4 + 2] + a[12 + r] * b[c * 4 + 3]; return o; }
  /** A view from eye toward the origin; x, y, z are the camera's right, up and backward directions. */
  function viewFrom(eye, right, up, back, withEye) { var o = new Float32Array(16);
    o[0] = right[0]; o[4] = right[1]; o[8] = right[2]; o[1] = up[0]; o[5] = up[1]; o[9] = up[2]; o[2] = back[0]; o[6] = back[1]; o[10] = back[2]; o[15] = 1;
    if (withEye) { o[12] = -(right[0] * eye[0] + right[1] * eye[1] + right[2] * eye[2]); o[13] = -(up[0] * eye[0] + up[1] * eye[1] + up[2] * eye[2]); o[14] = -(back[0] * eye[0] + back[1] * eye[1] + back[2] * eye[2]); } return o; }
  function cross(a, b) { return [a[1] * b[2] - a[2] * b[1], a[2] * b[0] - a[0] * b[2], a[0] * b[1] - a[1] * b[0]]; }
  function unit(a) { var l = Math.hypot(a[0], a[1], a[2]) || 1; return [a[0] / l, a[1] / l, a[2] / l]; }

  /* ---- map tiles ---- */
  function tileX(lon, z) { return (lon / D + 180) / 360 * Math.pow(2, z); }
  function tileY(lat, z) { return (1 - Math.log(Math.tan(lat) + 1 / Math.cos(lat)) / Math.PI) / 2 * Math.pow(2, z); }
  function lonOf(x, z) { return (x / Math.pow(2, z) * 360 - 180) * D; }
  function latOf(y, z) { return Math.atan(Math.sinh(Math.PI * (1 - 2 * y / Math.pow(2, z)))); }

  var heights = {}, hQueue = [], hBusy = 0, hCanvas = document.createElement('canvas'), hCtx; hCanvas.width = hCanvas.height = 256; hCtx = hCanvas.getContext('2d', { willReadFrequently: true });
  /** The height grid of one terrain tile: asked for once, null until it arrives, false if it cannot be had. */
  function heightTile(z, x, y) { var k = z + '/' + x + '/' + y, h = heights[k]; if (h !== undefined) return h; heights[k] = null; hQueue.push([z, x, y, k]); return null; }
  function pumpHeights() { while (hBusy < 3 && hQueue.length) (function (q) { hBusy++; var im = new Image(); im.crossOrigin = 'anonymous';
    im.onload = function () { hBusy--; try { hCtx.drawImage(im, 0, 0); var d = hCtx.getImageData(0, 0, 256, 256).data, a = new Float32Array(65536); for (var i = 0; i < 65536; i++) a[i] = d[i * 4] * 256 + d[i * 4 + 1] + d[i * 4 + 2] / 256 - 32768; heights[q[3]] = a; } catch (e) { heights[q[3]] = false; } };
    im.onerror = function () { hBusy--; heights[q[3]] = false; hErr++; }; im.src = HGT + q[0] + '/' + q[1] + '/' + q[2] + '.png'; })(hQueue.shift()); }
  /** The land's height at a place, from the terrain tile that holds it. undefined while that tile has not arrived. */
  function heightAt(lat, lon, z) { z = Math.min(z, HZ); var fx = tileX(lon, z), fy = tileY(lat, z), x = Math.floor(fx), y = Math.floor(fy), h = heightTile(z, x, y); if (!h) return h === false ? fallbackH : undefined;
    var u = (fx - x) * 255, v = (fy - y) * 255, i = Math.min(254, Math.floor(u)), j = Math.min(254, Math.floor(v)), a = u - i, b = v - j, o = j * 256 + i;
    return (h[o] * (1 - a) + h[o + 1] * a) * (1 - b) + (h[o + 256] * (1 - a) + h[o + 257] * a) * b; }

  /** A height inside one terrain tile, between its samples; places on the very edge stay inside it. */
  function within(h, u, v) { u = Math.max(0, Math.min(254.999, u)); v = Math.max(0, Math.min(254.999, v)); var i = Math.floor(u), j = Math.floor(v), a = u - i, b = v - j, o = j * 256 + i;
    return (h[o] * (1 - a) + h[o + 1] * a) * (1 - b) + (h[o + 256] * (1 - a) + h[o + 257] * a) * b; }
  var index = (function () { var a = [], i, j; for (j = 0; j < N; j++) for (i = 0; i < N; i++) { var p = j * (N + 1) + i; a.push(p, p + N + 1, p + 1, p + 1, p + N + 1, p + N + 2); }
    var b = gl.createBuffer(); gl.bindBuffer(gl.ELEMENT_ARRAY_BUFFER, b); gl.bufferData(gl.ELEMENT_ARRAY_BUFFER, new Uint16Array(a), gl.STATIC_DRAW); return { b: b, n: a.length }; })();
  var tiles = {}, tileCount = 0, loading = 0, queue = [], tErr = 0, hErr = 0, fallbackH = 900, stamp = 0;
  /** Makes the tile's surface once its picture and its heights are both here. Positions are metres from the tile's own corner, so small numbers stay exact. */
  function build(t) {
    var z = t.z, hz = Math.min(z, HZ), sh = z - hz, hx = t.x >> sh, hy = t.y >> sh;
    var h = heightTile(hz, hx, hy); if (h === null) return false;
    var lon0 = lonOf(t.x, z), v = new Float32Array((N + 1) * (N + 1) * 5), o = 0, i, j, lo, hi = -1e9; lo = 1e9;
    t.ox = lon0 * KX; t.oy = latOf(t.y + 1, z) * R;
    for (j = 0; j <= N; j++) { var lat = latOf(t.y + j / N, z); for (i = 0; i <= N; i++) { var lon = lonOf(t.x + i / N, z), hh = h ? within(h, (tileX(lon, hz) - hx) * 255, (tileY(lat, hz) - hy) * 255) : fallbackH; if (hh < -500) hh = -430;
      v[o++] = lon * KX - t.ox; v[o++] = lat * R - t.oy; v[o++] = hh; v[o++] = i / N; v[o++] = j / N; if (hh < lo) lo = hh; if (hh > hi) hi = hh; } }
    t.buf = gl.createBuffer(); gl.bindBuffer(gl.ARRAY_BUFFER, t.buf); gl.bufferData(gl.ARRAY_BUFFER, v, gl.STATIC_DRAW); return true;
  }
  function upload(t) { t.tex = gl.createTexture(); gl.bindTexture(gl.TEXTURE_2D, t.tex);
    try { gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGB, gl.RGB, gl.UNSIGNED_SHORT_5_6_5, t.img); } catch (e) { gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGB, gl.RGB, gl.UNSIGNED_BYTE, t.img); }
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_S, gl.CLAMP_TO_EDGE); gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_T, gl.CLAMP_TO_EDGE); gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MAG_FILTER, gl.LINEAR);
    if (t.img.width === 256 && t.img.height === 256) { gl.generateMipmap(gl.TEXTURE_2D); gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MIN_FILTER, gl.LINEAR_MIPMAP_NEAREST); } else gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MIN_FILTER, gl.LINEAR);
    t.img = null; }
  function drop(k) { var t = tiles[k]; if (!t) return; if (t.tex) gl.deleteTexture(t.tex); if (t.buf) gl.deleteBuffer(t.buf); if (t.im) { t.im.onload = t.im.onerror = null; t.im.src = ''; if (t.state === 1) loading--; } delete tiles[k]; tileCount--; }
  function pump() { queue.sort(function (a, b) { return a.pri - b.pri; });
    while (loading < 6 && queue.length) (function (t) { if (t.state !== 0) return; t.state = 1; loading++; var im = new Image(); t.im = im; im.crossOrigin = 'anonymous';
      im.onload = function () { loading--; t.im = null; t.img = im; t.state = 2; }; im.onerror = function () { loading--; t.im = null; t.state = 9; tErr++; };
      im.src = IMG + t.z + '/' + t.y + '/' + t.x; })(queue.shift()); }

  /** Which tiles the picture needs now: five by five of each size around a point a little ahead of the plane; the smallest sizes only when low. */
  var levels = [], wantAt = 0;
  function want(s, ground) {
    var agl = s.alt - (ground == null ? fallbackH : ground), zs = agl < 140 ? [9, 11, 13, 15, 17, 19] : agl < 900 ? [9, 11, 13, 15, 17] : agl < 5000 ? [9, 11, 13, 15] : [9, 11, 13];
    stamp++; levels = []; queue = [];
    for (var li = 0; li < zs.length; li++) { var z = zs[li], r = z === 9 ? 1 : 2, n = Math.pow(2, z), size = 2 * Math.PI * KX / n;
      var ahead = Math.min(size * 0.6, s.v * 6), lat = s.lat + ahead * Math.cos(s.hdg) / R, lon = s.lon + ahead * Math.sin(s.hdg) / KX;
      var cx = Math.floor(tileX(lon, z)), cy = Math.floor(tileY(lat, z)), list = [];
      for (var dy = -r; dy <= r; dy++) for (var dx = -r; dx <= r; dx++) { var x = cx + dx, y = cy + dy; if (y < 0 || y >= n) continue; var k = z + '/' + x + '/' + y, t = tiles[k];
        if (!t) { t = tiles[k] = { z: z, x: x, y: y, state: 0, k: k }; tileCount++; }
        t.stamp = stamp; t.pri = li * 100 + Math.abs(dx) + Math.abs(dy) - (z <= 11 ? 1000 : 0); if (t.state === 0) queue.push(t); list.push(t); }
      levels.push({ z: z, far: size * (r + 1.2) * 1.5, list: list }); }
    if (tileCount > 230) { var old = []; for (var kk in tiles) if (tiles[kk].stamp !== stamp) old.push(tiles[kk]); old.sort(function (a, b) { return a.stamp - b.stamp; }); for (var i = 0; i < old.length && tileCount > 180; i++) drop(old[i].k); }
    pump(); pumpHeights();
  }

  /* ---- the sky: a bowl of colour around the camera, pale at the horizon and deep blue overhead, with the far land's haze below ---- */
  var sky = (function () { var v = [], rings = [[-90, 0.62, 0.66, 0.6], [-6, 0.7, 0.76, 0.76], [0, HAZE[0], HAZE[1], HAZE[2]], [5, 0.66, 0.8, 0.95], [18, 0.42, 0.64, 0.93], [45, 0.22, 0.46, 0.86], [90, 0.13, 0.33, 0.74]], seg = 16;
    function pt(e, a, c) { var ce = Math.cos(e * D); v.push(ce * Math.sin(a), ce * Math.cos(a), Math.sin(e * D), c[1], c[2], c[3]); }
    for (var i = 0; i < rings.length - 1; i++) for (var k = 0; k < seg; k++) { var a0 = k / seg * 2 * Math.PI, a1 = (k + 1) / seg * 2 * Math.PI, lo = rings[i], hi = rings[i + 1];
      pt(lo[0], a0, lo); pt(lo[0], a1, lo); pt(hi[0], a1, hi); pt(lo[0], a0, lo); pt(hi[0], a1, hi); pt(hi[0], a0, hi); }
    var b = gl.createBuffer(); gl.bindBuffer(gl.ARRAY_BUFFER, b); gl.bufferData(gl.ARRAY_BUFFER, new Float32Array(v), gl.STATIC_DRAW); return { b: b, n: v.length / 6 }; })();

  /* ---- the airliner: read from the same plane.glb the full engine uses ---- */
  var parts = [];
  var partsF = [];
  [['plane.glb', parts], ['fighter.glb', partsF]].forEach(function (pm) { var parts = pm[1];
    fetch(pm[0]).then(function (r) { return r.arrayBuffer(); }).then(function (ab) {
    var dv = new DataView(ab), jl = dv.getUint32(12, true), json = JSON.parse(new TextDecoder().decode(new Uint8Array(ab, 20, jl))), bin = 20 + jl + 8;
    function acc(i) { var a = json.accessors[i], bv = json.bufferViews[a.bufferView]; return new Float32Array(ab.slice(bin + (bv.byteOffset || 0), bin + (bv.byteOffset || 0) + a.count * 12)); }
    json.nodes.forEach(function (node) { json.meshes[node.mesh].primitives.forEach(function (pr) { var pos = acc(pr.attributes.POSITION), nor = acc(pr.attributes.NORMAL), n = pos.length / 3, v = new Float32Array(n * 6);
      for (var i = 0; i < n; i++) { v[i * 6] = pos[i * 3]; v[i * 6 + 1] = pos[i * 3 + 1]; v[i * 6 + 2] = pos[i * 3 + 2]; v[i * 6 + 3] = nor[i * 3]; v[i * 6 + 4] = nor[i * 3 + 1]; v[i * 6 + 5] = nor[i * 3 + 2]; }
      var b = gl.createBuffer(); gl.bindBuffer(gl.ARRAY_BUFFER, b); gl.bufferData(gl.ARRAY_BUFFER, v, gl.STATIC_DRAW); var m = json.materials[pr.material];
      parts.push({ b: b, n: n, col: m.pbrMetallicRoughness.baseColorFactor.slice(0, 3), gear: node.name === 'gear' || node.name.indexOf('wheel') === 0, name: node.name, two: !!m.doubleSided, burn: node.name.indexOf('burn') === 0 }); }); });
  }).catch(function (e) { S.error('plane: ' + e.message); }); });

  /* ---- Queen Alia's two runways, drawn rather than photographed: a surface with every painted mark as sharp geometry
     lying on the land's own height, the numbers at each end, and the lights along the edges, the centre and the approach.
     Thresholds from the OurAirports data (public domain); marks to the usual pattern for a 60 m instrument runway. ---- */
  var STRIPS = [{ a: [31.7267, 35.9696], b: [31.7322, 36.0075], ids: ['08', 'L', '26', 'R'], tint: [1, 1, 1] }, { a: [31.7144, 35.9806], b: [31.7199, 36.0185], ids: ['08', 'R', '26', 'L'], tint: [1.5, 1.47, 1.38] },
    { a: [31.9663, 35.9760], b: [31.9791, 36.0072], ids: ['06', '', '24', ''], tint: [1.05, 1.05, 1.05], w: 45 }, { a: [29.5980, 35.0133], b: [29.6240, 35.0224], ids: ['01', '', '19', ''], tint: [1.1, 1.08, 1.04], w: 45 }];          // Queen Alia's two, Amman's city airport at Marka, and Aqaba
  function paintAsphalt() { var c = document.createElement('canvas'); c.width = c.height = 256; var g = c.getContext('2d'), seed = 11, i; function rnd() { seed = (seed * 16807) % 2147483647; return seed / 2147483647; }
    g.fillStyle = '#3b3d41'; g.fillRect(0, 0, 256, 256); for (i = 0; i < 5200; i++) { var q = 40 + Math.floor(rnd() * 46); g.fillStyle = 'rgba(' + q + ',' + q + ',' + (q + 3) + ',' + (0.25 + rnd() * 0.5) + ')'; g.fillRect(rnd() * 256, rnd() * 256, 1 + rnd() * 2, 1 + rnd() * 2); }
    for (i = 0; i < 14; i++) { g.fillStyle = 'rgba(20,21,23,' + (0.05 + rnd() * 0.07) + ')'; g.fillRect(rnd() * 256, 0, 6 + rnd() * 26, 256); } g.fillStyle = 'rgba(15,15,16,.5)'; g.fillRect(0, 127, 256, 1.5); g.fillRect(127, 0, 1.5, 256);
    var t = gl.createTexture(); gl.bindTexture(gl.TEXTURE_2D, t); gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA, gl.RGBA, gl.UNSIGNED_BYTE, c); gl.generateMipmap(gl.TEXTURE_2D);
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MIN_FILTER, gl.LINEAR_MIPMAP_LINEAR); gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MAG_FILTER, gl.LINEAR); gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_S, gl.REPEAT); gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_T, gl.REPEAT); return t; }
  function paintName(num, side) { // 16 m across by 32 m along, the letter nearer the threshold and the number beyond it, read by a pilot coming in
    var c = document.createElement('canvas'); c.width = 256; c.height = 512; var g = c.getContext('2d'); g.fillStyle = '#f4f4f0'; g.textAlign = 'center'; g.textBaseline = 'alphabetic'; g.font = 'bold 200px Arial, Helvetica, sans-serif';
    g.save(); g.translate(128, 512 - 15 * 16); g.scale(0.6, 1); g.fillText(num, 0, 0); g.restore(); g.save(); g.translate(128, 512); g.scale(0.6, 1); g.fillText(side, 0, 0); g.restore();
    var t = gl.createTexture(); gl.bindTexture(gl.TEXTURE_2D, t); gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA, gl.RGBA, gl.UNSIGNED_BYTE, c); gl.generateMipmap(gl.TEXTURE_2D);
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MIN_FILTER, gl.LINEAR_MIPMAP_LINEAR); gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MAG_FILTER, gl.LINEAR); gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_S, gl.CLAMP_TO_EDGE); gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_T, gl.CLAMP_TO_EDGE); return t; }
  function makeStrips(key) { var out = [], missing = 0; if (!asphalt) asphalt = paintAsphalt();
    STRIPS.forEach(function (st) { if (!st.near) return; var ox = st.a[1] * D * KX, oy = st.a[0] * D * R, ex = st.b[1] * D * KX - ox, ey = st.b[0] * D * R - oy, L = Math.hypot(ex, ey), ax = ex / L, ay = ey / L, nx = ay, ny = -ax, HW = (st.w || 61) / 2, wide = HW > 26;
      // a point s metres along from the first threshold and c metres to the right, on the land
      function P(s2, c, lift) { var x = ax * s2 + nx * c, y = ay * s2 + ny * c, h = heightAt((oy + y) / R, (ox + x) / KX, HZ); if (h === undefined || h === null) { missing++; h = RW.elev; } return [x, y, h + (lift || 0.35)]; }
      function quad(v, p0, p1, p2, p3) { v.push(p0[0], p0[1], p0[2], p1[0], p1[1], p1[2], p2[0], p2[1], p2[2], p0[0], p0[1], p0[2], p2[0], p2[1], p2[2], p3[0], p3[1], p3[2]); }
      // a painted band from s0 to s1 between c0 and c1, cut every 60 m so it follows the land
      function band(v, s0, s1, c0, c1) { var lo = Math.min(s0, s1), hi = Math.max(s0, s1), a = lo; while (a < hi - 0.01) { var b = Math.min(hi, a + 60); quad(v, P(a, c0, 0.4), P(b, c0, 0.4), P(b, c1, 0.4), P(a, c1, 0.4)); a = b; } }
      var slab = [], white = [], yellow = [], rubber = [], lights = [], s2, i, e;
      for (s2 = -60; s2 < L + 60 - 0.01; s2 += 60) [[-HW, 0], [0, HW]].forEach(function (cc) { var a = P(s2, cc[0]), b = P(s2 + 60, cc[0]), c = P(s2 + 60, cc[1]), d = P(s2, cc[1]);
        slab.push(a[0], a[1], a[2], cc[0] / 16, s2 / 16, b[0], b[1], b[2], cc[0] / 16, (s2 + 60) / 16, c[0], c[1], c[2], cc[1] / 16, (s2 + 60) / 16, a[0], a[1], a[2], cc[0] / 16, s2 / 16, c[0], c[1], c[2], cc[1] / 16, (s2 + 60) / 16, d[0], d[1], d[2], cc[1] / 16, s2 / 16); });
      band(white, 0, L, -HW + 1.2, -HW + 2.1); band(white, 0, L, HW - 2.1, HW - 1.2);                       // the side stripes
      for (s2 = 96; s2 < L - 96 - 30; s2 += 50) band(white, s2, s2 + 30, -0.45, 0.45);                       // the centre line
      var names = [];
      [0, 1].forEach(function (end) { function S2(v) { return end ? L - v : v; } var k = end ? -1 : 1;          // each end, seen from its own threshold
        for (i = 0; i < (wide ? 8 : 6); i++) { var c0 = 1.8 + i * 3.6; band(white, S2(6), S2(36), k * c0, k * (c0 + 1.8)); band(white, S2(6), S2(36), -k * c0, -k * (c0 + 1.8)); }          // the threshold's piano keys
        band(white, S2(400), S2(460), wide ? 9 : 6.5, wide ? 19 : 15); band(white, S2(400), S2(460), wide ? -9 : -6.5, wide ? -19 : -15);                          // the aiming point
        [[150, 3], [300, 3], [600, 2], [750, 1], [900, 1]].forEach(function (z) { for (i = 0; i < z[1]; i++) { var c1 = (wide ? 9 : 6.5) + i * 3.3; band(white, S2(z[0]), S2(z[0] + 22.5), c1, c1 + 1.8); band(white, S2(z[0]), S2(z[0] + 22.5), -c1, -c1 - 1.8); } });          // the touchdown marks
        for (i = 0; i < 2; i++) { var s0 = -60 + i * 30; [1, -1].forEach(function (sd) { quad(yellow, P(S2(s0 + 15), 0, 0.4), P(S2(s0 + 17), 0, 0.4), P(S2(s0 + 2), sd * HW, 0.4), P(S2(s0), sd * HW, 0.4)); }); }          // the arrows of the paved end before the threshold
        for (i = 0; i < 9; i++) { var rc = 4 + ((i * 37) % 11), rs = 250 + ((i * 53) % 260); band(rubber, S2(rs), S2(rs + 160 + (i * 29) % 120), rc, rc + 0.8); band(rubber, S2(rs), S2(rs + 160 + (i * 29) % 120), -rc, -rc - 0.8); }          // tyre marks where planes touch down
        var a0 = P(S2(46), -8 * k, 0.42), a1 = P(S2(78), -8 * k, 0.42), a2 = P(S2(78), 8 * k, 0.42), a3 = P(S2(46), 8 * k, 0.42);
        names.push({ v: [a0[0], a0[1], a0[2], 0, 1, a1[0], a1[1], a1[2], 0, 0, a2[0], a2[1], a2[2], 1, 0, a0[0], a0[1], a0[2], 0, 1, a2[0], a2[1], a2[2], 1, 0, a3[0], a3[1], a3[2], 1, 1], num: st.ids[end * 2], side: st.ids[end * 2 + 1] });
        function lamp(sv, c, col, up) { var q = P(S2(sv), c, up || 0.7); lights.push(q[0], q[1], q[2], col[0], col[1], col[2]); }
        var nl2 = Math.floor(HW / 3.2); for (i = -nl2; i <= nl2; i++) { lamp(0, i * 3.2, [0.25, 1, 0.4]); lamp(-2, i * 3.2, [1, 0.2, 0.15]); }   // green over the threshold for those landing, red for those running out of runway
        for (i = 1; i <= 30; i++) { lamp(-i * 30, 0, [1, 0.97, 0.9], 1.2); lamp(-i * 30, 1.6, [1, 0.97, 0.9], 1.2); lamp(-i * 30, -1.6, [1, 0.97, 0.9], 1.2); if (i <= 9) { lamp(-i * 30, 9, [1, 0.25, 0.2], 1.2); lamp(-i * 30, -9, [1, 0.25, 0.2], 1.2); } }          // the approach lights, 900 m of them
        for (i = -7; i <= 7; i++) if (Math.abs(i) > 1) lamp(-300, i * 3, [1, 0.97, 0.9], 1.2);                // and their crossbar
      });
      for (s2 = 60; s2 < L; s2 += 60) { e = s2 > L - 600 || s2 < 600 ? [1, 0.82, 0.3] : [1, 0.98, 0.92]; [1, -1].forEach(function (sd) { var q = P(s2, sd * (HW + 1.5), 0.7); lights.push(q[0], q[1], q[2], e[0], e[1], e[2]); }); }          // the edge lights, amber toward each end
      for (s2 = 15; s2 < L; s2 += 30) { var q2 = P(s2, 0, 0.45); lights.push(q2[0], q2[1], q2[2], 0.95, 0.95, 0.9); }
      function buf(a) { var b = gl.createBuffer(); gl.bindBuffer(gl.ARRAY_BUFFER, b); gl.bufferData(gl.ARRAY_BUFFER, new Float32Array(a), gl.STATIC_DRAW); return { b: b, n: a.length }; }
      out.push({ x: ox, y: oy, HW: HW, tint: st.tint, slab: buf(slab), white: buf(white), yellow: buf(yellow), rubber: buf(rubber), lights: buf(lights), L: L, ax: ax, ay: ay, nx: nx, ny: ny, elev: [P(0, 0, 0)[2], P(L, 0, 0)[2]],
        names: names.map(function (nm) { var o = buf(nm.v); o.tex = paintName(nm.num, nm.side); return o; }) }); });
    if (strips) strips.forEach(function (o) { [o.slab, o.white, o.yellow, o.rubber, o.lights].concat(o.names).forEach(function (q) { gl.deleteBuffer(q.b); if (q.tex) gl.deleteTexture(q.tex); }); });
    strips = out; strips.whole = missing === 0; strips.key = key; }
  function drawStrips(v, vp, px, py, alt) {
    var key = '', i, j; for (i = 0; i < STRIPS.length; i++) { var dx = STRIPS[i].a[1] * D * KX - px, dy = STRIPS[i].a[0] * D * R - py; STRIPS[i].near = dx * dx + dy * dy < 45000 * 45000; key += STRIPS[i].near ? '1' : '0'; }
    if (key.indexOf('1') < 0) { if (strips && strips.length) makeStrips(key); return; }          // only the runways within reach are built, and they are let go when the plane has left them behind
    if (!strips || strips.key !== key || (!strips.whole && v.now - stripsAt > 1500)) { stripsAt = v.now; makeStrips(key); }
    gl.disable(gl.DEPTH_TEST); gl.enable(gl.BLEND); gl.blendFunc(gl.SRC_ALPHA, gl.ONE_MINUS_SRC_ALPHA);
    for (i = 0; i < strips.length; i++) { var o = strips[i], ox = o.x - px, oy = o.y - py;
      gl.useProgram(pTex.p); gl.uniformMatrix4fv(pTex.uVP, false, vp); gl.uniform3f(pTex.uOff, ox, oy, -alt); gl.uniform3f(pTex.uHaze, HAZE[0], HAZE[1], HAZE[2]); gl.uniform1f(pTex.uFog, 1 / fogDist); gl.uniform1i(pTex.uTex, 0); gl.activeTexture(gl.TEXTURE0);
      gl.enableVertexAttribArray(pTex.aPos); gl.enableVertexAttribArray(pTex.aUv); gl.uniform3f(pTex.uTint, o.tint[0], o.tint[1], o.tint[2]); gl.bindTexture(gl.TEXTURE_2D, asphalt); gl.bindBuffer(gl.ARRAY_BUFFER, o.slab.b);
      gl.vertexAttribPointer(pTex.aPos, 3, gl.FLOAT, false, 20, 0); gl.vertexAttribPointer(pTex.aUv, 2, gl.FLOAT, false, 20, 12); gl.drawArrays(gl.TRIANGLES, 0, o.slab.n / 5); gl.disableVertexAttribArray(pTex.aUv);
      gl.useProgram(pFlat.p); gl.uniformMatrix4fv(pFlat.uVP, false, vp); gl.uniform3f(pFlat.uHaze, HAZE[0], HAZE[1], HAZE[2]); gl.uniform1f(pFlat.uFog, 1 / fogDist); gl.uniform3f(pFlat.uOff, ox, oy, -alt); gl.enableVertexAttribArray(pFlat.aPos);
      [[o.rubber, [0.05, 0.05, 0.06, 0.3]], [o.white, [0.93, 0.93, 0.9, 1]], [o.yellow, [0.95, 0.76, 0.1, 1]]].forEach(function (q) { gl.uniform4f(pFlat.uCol, q[1][0], q[1][1], q[1][2], q[1][3]); gl.bindBuffer(gl.ARRAY_BUFFER, q[0].b); gl.vertexAttribPointer(pFlat.aPos, 3, gl.FLOAT, false, 12, 0); gl.drawArrays(gl.TRIANGLES, 0, q[0].n / 3); });
      gl.useProgram(pTex.p); gl.enableVertexAttribArray(pTex.aUv); gl.uniform3f(pTex.uTint, 1, 1, 1);
      for (j = 0; j < o.names.length; j++) { gl.bindTexture(gl.TEXTURE_2D, o.names[j].tex); gl.bindBuffer(gl.ARRAY_BUFFER, o.names[j].b); gl.vertexAttribPointer(pTex.aPos, 3, gl.FLOAT, false, 20, 0); gl.vertexAttribPointer(pTex.aUv, 2, gl.FLOAT, false, 20, 12); gl.drawArrays(gl.TRIANGLES, 0, 6); }
      gl.disableVertexAttribArray(pTex.aUv); }
    gl.disable(gl.BLEND); gl.enable(gl.DEPTH_TEST); if (NIGHT < 0.12) drawLamps(vp, px, py, alt, 1, 1);
  }
  function drawLamps(vp, px, py, alt, gain, big) { var i, j; if (!strips || !strips.length) return; gl.disable(gl.DEPTH_TEST); gl.enable(gl.BLEND);
    // the lights, and beside each touchdown point four that show red or white by how steeply the plane is coming down to them
    var pv = []; for (i = 0; i < strips.length; i++) { var st = strips[i]; [0, 1].forEach(function (end) { var sv = end ? st.L - 420 : 420, k = end ? -1 : 1, bx = st.ax * sv, by = st.ay * sv, z = st.elev[end] + 1, ddx = st.x + bx - px, ddy = st.y + by - py, ang = Math.atan2(alt - z, Math.hypot(ddx, ddy)) / D;
        for (j = 0; j < 4; j++) { var c = -k * (st.HW + 15 + j * 9), wh = ang > [3.5, 3.17, 2.83, 2.5][j]; pv.push(st.x - strips[0].x + bx + st.nx * c, st.y - strips[0].y + by + st.ny * c, z, 1, wh ? 1 : 0.12, wh ? 1 : 0.1); } }); }
    if (!papiBuf) papiBuf = gl.createBuffer(); gl.blendFunc(gl.SRC_ALPHA, gl.ONE); gl.useProgram(pDot.p); gl.uniformMatrix4fv(pDot.uVP, false, vp); gl.uniform1f(pDot.uGain, gain); gl.enableVertexAttribArray(pDot.aPos); gl.enableVertexAttribArray(pDot.aCol);
    for (i = 0; i <= strips.length; i++) { var last = i === strips.length, src = last ? strips[0] : strips[i]; gl.uniform3f(pDot.uOff, src.x - px, src.y - py, -alt); gl.uniform1f(pDot.uSize, (last ? 5200 : 3400) * big * cv.height / 720);
      if (last) { gl.bindBuffer(gl.ARRAY_BUFFER, papiBuf); gl.bufferData(gl.ARRAY_BUFFER, new Float32Array(pv), gl.DYNAMIC_DRAW); } else gl.bindBuffer(gl.ARRAY_BUFFER, src.lights.b);
      gl.vertexAttribPointer(pDot.aPos, 3, gl.FLOAT, false, 24, 0); gl.vertexAttribPointer(pDot.aCol, 3, gl.FLOAT, false, 24, 12); gl.drawArrays(gl.POINTS, 0, last ? pv.length / 6 : src.lights.n / 6); }
    gl.disableVertexAttribArray(pDot.aCol); gl.disable(gl.BLEND); gl.blendFunc(gl.SRC_ALPHA, gl.ONE_MINUS_SRC_ALPHA); gl.enable(gl.DEPTH_TEST);
  }
  var HWL = 30.5;

  /* ---- night: when the sun is down over Amman the whole picture is dimmed to moonlight, warm at dusk, and then the lights come out:
     stars, the lamps of the towns, and the runway's own lights ---- */
  function nightPass(v, view, rot, fovy, aspect, px, py, alt) {
    var e = v.sun == null ? 50 : v.sun, k = F.clamp((6 - e) / 14, 0, 1); k = k * k * (3 - 2 * k); NIGHT = k; var w = Math.max(0, 1 - Math.abs(e - 1) / 6);
    DIM = [1 + (0.11 - 1) * k, (1 + (0.13 - 1) * k) * (1 - 0.18 * w), (1 + (0.25 - 1) * k) * (1 - 0.4 * w)]; if (k < 0.01 && w < 0.01) return;
    if (!fullBuf) { fullBuf = gl.createBuffer(); gl.bindBuffer(gl.ARRAY_BUFFER, fullBuf); gl.bufferData(gl.ARRAY_BUFFER, new Float32Array([-1, -1, 1, -1, 1, 1, -1, -1, 1, 1, -1, 1]), gl.STATIC_DRAW); }
    gl.disable(gl.DEPTH_TEST); gl.enable(gl.BLEND); gl.blendFunc(gl.DST_COLOR, gl.ZERO); gl.useProgram(pFull.p); gl.uniform3f(pFull.uCol, DIM[0], DIM[1], DIM[2]);
    gl.bindBuffer(gl.ARRAY_BUFFER, fullBuf); gl.enableVertexAttribArray(pFull.aPos); gl.vertexAttribPointer(pFull.aPos, 2, gl.FLOAT, false, 8, 0); gl.drawArrays(gl.TRIANGLES, 0, 6);
    gl.blendFunc(gl.SRC_ALPHA, gl.ONE_MINUS_SRC_ALPHA); gl.disable(gl.BLEND); gl.enable(gl.DEPTH_TEST); if (k < 0.12) return;
    var seed = 5, i; function rnd() { seed = (seed * 16807) % 2147483647; return seed / 2147483647; } function gauss() { return (rnd() + rnd() + rnd() + rnd() - 2) * 1.2; }
    if (!starBuf) { var st = []; for (i = 0; i < 520; i++) { var az = rnd() * 6.2832, el = Math.asin(0.04 + rnd() * 0.96), b = 0.35 + rnd() * rnd() * 0.65; st.push(Math.cos(el) * Math.sin(az) * 5, Math.cos(el) * Math.cos(az) * 5, Math.sin(el) * 5, b, b, b * (0.9 + rnd() * 0.2)); }
      starBuf = gl.createBuffer(); gl.bindBuffer(gl.ARRAY_BUFFER, starBuf); gl.bufferData(gl.ARRAY_BUFFER, new Float32Array(st), gl.STATIC_DRAW); starBuf.n = st.length / 6; }
    if (!cityBuf || (!cityWhole && v.now - cityAt > 3000)) { cityAt = v.now; var c = [], miss = 0, ox = 35.915 * D * KX, oy = 31.955 * D * R;
      [[31.955, 35.915, 5200, roadPts ? 900 : 2300], [31.975, 35.85, 4200, roadPts ? 320 : 800], [31.99, 35.99, 3500, roadPts ? 180 : 420], [32.07, 36.09, 3200, 520], [31.716, 35.794, 1500, 200], [31.7225, 35.99, 650, 130], [31.89, 35.95, 3500, 380], [29.535, 35.005, 2300, 420]].forEach(function (t) {
        for (i = 0; i < t[3]; i++) { var x = t[1] * D * KX + gauss() * t[2], y = t[0] * D * R + gauss() * t[2], h = heightAt(y / R, x / KX, HZ); if (h === undefined || h === null) { miss++; h = 850; } var wh = rnd() < 0.22;
          c.push(x - ox, y - oy, h + 9, 1, wh ? 0.95 : 0.74, wh ? 0.85 : 0.38); } });
      if (roadPts) for (i = 0; i < roadPts.length; i += 2) { var rx = roadPts[i + 1] / 1e5 * D * KX, ry = roadPts[i] / 1e5 * D * R, rh = heightAt(ry / R, rx / KX, HZ); if (rh === undefined || rh === null) { miss++; rh = 900; } c.push(rx - ox, ry - oy, rh + 10, 1, 0.64, 0.24); }          // the main roads, a lamp every 75 m
      for (i = 0; i < winLights.length; i += 3) { var top2 = winLights[i + 2] < 0; c.push(winLights[i] - ox, winLights[i + 1] - oy, Math.abs(winLights[i + 2]), 1, top2 ? 0.1 : 0.86, top2 ? 0.08 : 0.6); }          // lit windows, and a red lamp on each tower's top
      if (!cityBuf) cityBuf = gl.createBuffer(); gl.bindBuffer(gl.ARRAY_BUFFER, cityBuf); gl.bufferData(gl.ARRAY_BUFFER, new Float32Array(c), gl.STATIC_DRAW); cityBuf.n = c.length / 6; cityBuf.x = ox; cityBuf.y = oy; cityWhole = miss === 0; }
    gl.disable(gl.DEPTH_TEST); gl.enable(gl.BLEND); gl.blendFunc(gl.SRC_ALPHA, gl.ONE); gl.useProgram(pDot.p); gl.enableVertexAttribArray(pDot.aPos); gl.enableVertexAttribArray(pDot.aCol);
    gl.uniformMatrix4fv(pDot.uVP, false, mul(perspective(fovy, aspect, 0.1, 10), rot)); gl.uniform3f(pDot.uOff, 0, 0, 0); gl.uniform1f(pDot.uSize, 11 * cv.height / 720); gl.uniform1f(pDot.uGain, k * F.clamp(1.15 - (v.cover || 0) / 80, 0.15, 1));
    gl.bindBuffer(gl.ARRAY_BUFFER, starBuf); gl.vertexAttribPointer(pDot.aPos, 3, gl.FLOAT, false, 24, 0); gl.vertexAttribPointer(pDot.aCol, 3, gl.FLOAT, false, 24, 12); gl.drawArrays(gl.POINTS, 0, starBuf.n);
    var vp = mul(perspective(fovy, aspect, 5, 90000), view); gl.uniformMatrix4fv(pDot.uVP, false, vp); gl.uniform3f(pDot.uOff, cityBuf.x - px, cityBuf.y - py, -alt); gl.uniform1f(pDot.uSize, 2600 * cv.height / 720); gl.uniform1f(pDot.uGain, k * 0.9);
    gl.bindBuffer(gl.ARRAY_BUFFER, cityBuf); gl.vertexAttribPointer(pDot.aPos, 3, gl.FLOAT, false, 24, 0); gl.vertexAttribPointer(pDot.aCol, 3, gl.FLOAT, false, 24, 12); gl.drawArrays(gl.POINTS, 0, cityBuf.n);
    gl.disableVertexAttribArray(pDot.aCol); gl.disable(gl.BLEND); gl.blendFunc(gl.SRC_ALPHA, gl.ONE_MINUS_SRC_ALPHA); gl.enable(gl.DEPTH_TEST);
    drawLamps(vp, px, py, alt, 1, 1.5);
  }

  /* ---- Amman's tall buildings: each outline from OpenStreetMap raised to its height, standing on the land's own height ---- */
  function ears(q) { // cut a simple outline into triangles
    var n = q.length, a = 0, i, idx = [], out = []; for (i = 0; i < n; i++) { a += q[i][0] * q[(i + 1) % n][1] - q[(i + 1) % n][0] * q[i][1]; idx.push(i); } if (a < 0) idx.reverse();
    function side(p, b, c) { return (b[0] - p[0]) * (c[1] - p[1]) - (b[1] - p[1]) * (c[0] - p[0]); } var guard = 0;
    while (idx.length > 3 && guard++ < 2000) { var cut = false; for (i = 0; i < idx.length; i++) { var i0 = idx[(i + idx.length - 1) % idx.length], i1 = idx[i], i2 = idx[(i + 1) % idx.length], A = q[i0], B = q[i1], C2 = q[i2];
        if (side(A, B, C2) <= 0) continue; var inside = false; for (var j = 0; j < idx.length && !inside; j++) { var k = idx[j]; if (k === i0 || k === i1 || k === i2) continue; var P = q[k]; if (side(A, B, P) >= 0 && side(B, C2, P) >= 0 && side(C2, A, P) >= 0) inside = true; }
        if (inside) continue; out.push(A, B, C2); idx.splice(i, 1); cut = true; break; } if (!cut) break; }
    if (idx.length >= 3) for (i = 1; i < idx.length - 1; i++) out.push(q[idx[0]], q[idx[i]], q[idx[i + 1]]); return out; }
  fetch('roads.json').then(function (r) { return r.json(); }).then(function (j) { roadPts = j.p; cityBuf = null; cityWhole = false; }).catch(function () {});
  fetch('towers.json').then(function (r) { return r.json(); }).then(function (j) { var list = [], tints = [[0.5, 0.6, 0.7], [0.62, 0.66, 0.7], [0.46, 0.55, 0.62], [0.7, 0.68, 0.62], [0.4, 0.5, 0.6]];
    function push(v, ox, oy, e, col, far) { var buf = gl.createBuffer(); gl.bindBuffer(gl.ARRAY_BUFFER, buf); gl.bufferData(gl.ARRAY_BUFFER, new Float32Array(v), gl.STATIC_DRAW); list.push({ b: buf, n: v.length / 6, x: ox, y: oy, e: e, col: col }); }
    function prism(v, q, z0, z1) { for (var i = 0, n = q.length; i < n; i++) { var a = q[i], c = q[(i + 1) % n], dx = c[0] - a[0], dy = c[1] - a[1], l = Math.hypot(dx, dy) || 1, nx = dy / l, ny = -dx / l;
        v.push(a[0], a[1], z0, nx, ny, 0, c[0], c[1], z0, nx, ny, 0, c[0], c[1], z1, nx, ny, 0, a[0], a[1], z0, nx, ny, 0, c[0], c[1], z1, nx, ny, 0, a[0], a[1], z1, nx, ny, 0); } ears(q).forEach(function (c) { v.push(c[0], c[1], z1, 0, 0, 1); }); }
    function square(cx, cy, r) { return [[cx - r, cy - r], [cx + r, cy - r], [cx + r, cy + r], [cx - r, cy + r]]; }
    var seed = 3; function rnd() { seed = (seed * 16807) % 2147483647; return seed / 2147483647; }
    j.b.forEach(function (b, bi) { var ox = b.p[0][1] * D * KX, oy = b.p[0][0] * D * R, q = b.p.map(function (c) { return [c[1] * D * KX - ox, c[0] * D * R - oy]; }), v = [], top = b.h + 2, n = q.length, i;
      if (b.flag) { prism(v, square(0, 0, 0.9), 0, b.h); push(v, ox, oy, b.e, [0.9, 0.9, 0.9]); flags.push({ x: ox, y: oy, e: b.e, h: b.h, kind: 1 }); return; }          // the great flagpole: its flag is drawn each frame, flying downwind
      var cx = 0, cy = 0; q.forEach(function (c) { cx += c[0] / n; cy += c[1] / n; });
      if (b.dome) { var dv = [], dr = b.dome[0], dk = b.dome[1], RN = 7, SG = 18, ri, si; function dp(ri, si) { var el = ri / RN * 1.5708, az = si / SG * 6.2832; return [cx + Math.cos(el) * Math.cos(az) * dr, cy + Math.cos(el) * Math.sin(az) * dr, top + Math.sin(el) * dr * dk, Math.cos(el) * Math.cos(az), Math.cos(el) * Math.sin(az), Math.sin(el)]; }
        for (ri = 0; ri < RN; ri++) for (si = 0; si < SG; si++) { var d0 = dp(ri, si), d1 = dp(ri, si + 1), d2 = dp(ri + 1, si + 1), d3 = dp(ri + 1, si); [d0, d1, d2, d0, d2, d3].forEach(function (c) { dv.push(c[0], c[1], c[2], c[3], c[4], c[5]); }); }
        push(dv, ox, oy, b.e, b.dome.slice(2)); }
      if (b.mins) { var mv = []; [[-1, -1], [1, 1]].forEach(function (c) { var mx = cx + c[0] * 44, my = cy + c[1] * 44; prism(mv, square(mx, my, 2.2), 0, 34); prism(mv, square(mx, my, 1.3), 34, 44); }); push(mv, ox, oy, b.e, b.c); }
      if (!b.c && b.h >= 30) { var per = 0; for (i = 0; i < n; i++) per += Math.hypot(q[(i + 1) % n][0] - q[i][0], q[(i + 1) % n][1] - q[i][1]); var cnt = Math.min(70, Math.round(per * b.h / 320));          // lit windows, scattered up the walls, for the night
        for (i = 0; i < cnt; i++) { var k = Math.floor(rnd() * n), t = rnd(), a2 = q[k], c2 = q[(k + 1) % n]; winLights.push(ox + a2[0] + (c2[0] - a2[0]) * t, oy + a2[1] + (c2[1] - a2[1]) * t, b.e + 6 + rnd() * (b.h - 8)); } winLights.push(ox + cx, oy + cy, -(b.e + b.h + 4)); }
      for (i = 0; i < n; i++) { var a = q[i], c = q[(i + 1) % n], dx = c[0] - a[0], dy = c[1] - a[1], l = Math.hypot(dx, dy) || 1, nx = dy / l, ny = -dx / l;
        v.push(a[0], a[1], 0, nx, ny, 0, c[0], c[1], 0, nx, ny, 0, c[0], c[1], top, nx, ny, 0, a[0], a[1], 0, nx, ny, 0, c[0], c[1], top, nx, ny, 0, a[0], a[1], top, nx, ny, 0); }
      ears(q).forEach(function (c) { v.push(c[0], c[1], top, 0, 0, 1); });
      var buf = gl.createBuffer(); gl.bindBuffer(gl.ARRAY_BUFFER, buf); gl.bufferData(gl.ARRAY_BUFFER, new Float32Array(v), gl.STATIC_DRAW); list.push({ b: buf, n: v.length / 6, x: ox, y: oy, e: b.e, col: b.c || tints[bi % tints.length] }); });
    // the landmarks: each a handful of plain shapes, grouped by colour
    fetch('landmarks.json').then(function (r) { return r.json(); }).then(function (L) { L.s.forEach(function (m) { var ox = m.lon * D * KX, oy = m.lat * D * R, by = {};
        m.pr.forEach(function (pr) { var k = pr[0] + ',' + pr[1] + ',' + pr[2], v = by[k] || (by[k] = []), q = []; for (var i = 0; i < pr[5].length; i += 2) q.push([pr[5][i], pr[5][i + 1]]); prism(v, q, pr[3], pr[4]); });
        for (var k in by) push(by[k], ox, oy, m.e, k.split(',').map(Number)); if (m.flag) flags.push({ x: ox, y: oy, e: m.e, h: m.h, kind: m.flag }); }); }).catch(function (e) { S.error('landmarks: ' + e.message); });
    towers = list; cityBuf = null; }).catch(function (e) { S.error('towers: ' + e.message); });

  /* ---- the approach lines: a flat green ribbon down each three-degree path ---- */
  var ribbon = gl.createBuffer(), ribbonAt = null;
  function ribbons() { var v = [], base = RW.elev; ribbonKey = RW.id; [[300, -1], [RW.len - 300, 1]].forEach(function (e) { var a = onLine(e[0]), b = onLine(e[0] + e[1] * 10000), ax = a[1] * D * KX, ay = a[0] * D * R, bx = b[1] * D * KX, by = b[0] * D * R;
      var dx = bx - ax, dy = by - ay, l = Math.hypot(dx, dy), nx = -dy / l * 5, ny = dx / l * 5, h1 = base + 3, h2 = base + 3 + 10000 * Math.tan(3 * D);
      v.push(ax - nx, ay - ny, h1, ax + nx, ay + ny, h1, bx + nx, by + ny, h2, ax - nx, ay - ny, h1, bx + nx, by + ny, h2, bx - nx, by - ny, h2); });
    ribbonAt = { x: v[0], y: v[1], z: 0 }; for (var i = 0; i < v.length; i += 3) { v[i] -= ribbonAt.x; v[i + 1] -= ribbonAt.y; }
    gl.bindBuffer(gl.ARRAY_BUFFER, ribbon); gl.bufferData(gl.ARRAY_BUFFER, new Float32Array(v), gl.STATIC_DRAW); ribbonElev = base; }
  var ribbonElev = null, ribbonKey = '';

  /* ---- cloud: one soft-edged pattern, made here once, spread over a wide sheet that stays where it is over the land ---- */
  var skyNote = '', cloudTex = gl.createTexture(), cloudBuf = gl.createBuffer(), farVP = null, farPos = null;
  (function () { var c = document.createElement('canvas'); c.width = c.height = 256; var g = c.getContext('2d'), seed = 7; function rnd() { seed = (seed * 16807) % 2147483647; return seed / 2147483647; }
    for (var i = 0; i < 90; i++) { var x = rnd() * 256, y = rnd() * 256, r = 14 + rnd() * 38, a = 0.25 + rnd() * 0.5;
      for (var dx = -256; dx <= 256; dx += 256) for (var dy = -256; dy <= 256; dy += 256) { var gr = g.createRadialGradient(x + dx, y + dy, 0, x + dx, y + dy, r); gr.addColorStop(0, 'rgba(255,255,255,' + a + ')'); gr.addColorStop(1, 'rgba(255,255,255,0)'); g.fillStyle = gr; g.fillRect(x + dx - r, y + dy - r, r * 2, r * 2); } }
    gl.bindTexture(gl.TEXTURE_2D, cloudTex); gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA, gl.RGBA, gl.UNSIGNED_BYTE, c); gl.generateMipmap(gl.TEXTURE_2D);
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MIN_FILTER, gl.LINEAR_MIPMAP_NEAREST); gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MAG_FILTER, gl.LINEAR);
    var h = 70000; gl.bindBuffer(gl.ARRAY_BUFFER, cloudBuf); gl.bufferData(gl.ARRAY_BUFFER, new Float32Array([-h, -h, 0, h, -h, 0, h, h, 0, -h, -h, 0, h, h, 0, -h, h, 0]), gl.STATIC_DRAW); })();

  /* ---- one picture ---- */
  var drawn = 0, lost = false, ident = new Float32Array([1, 0, 0, 0, 0, 1, 0, 0, 0, 0, 1, 0, 0, 0, 0, 1]);
  cv.addEventListener('webglcontextlost', function (e) { e.preventDefault(); lost = true; S.error('graphics lost'); S.tell('err|render|light context lost'); });
  function draw(v) {
    var s = v.s, px = s.lon * KX, py = s.lat * R, W = cv.width, H = cv.height, aspect = W / H, i, t;
    // the air: its colour and how far one can see drift toward what the airport reports
    var hz = HAZES[v.haze | 0] || HAZES[0], kk = Math.min(1, v.dt * 0.8); for (i = 0; i < 3; i++) HAZE[i] += (hz[i] - HAZE[i]) * kk; fogDist += ((v.fog || 60000) - fogDist) * kk;
    var fovy = 2 * Math.atan(Math.tan(v.fov / 2) / aspect);          // the simulator gives the angle across the picture; the projection wants it top to bottom
    if (v.now - wantAt > 350) { wantAt = v.now; want(s, heightAt(s.lat, s.lon, HZ)); }
    // finish at most two tiles a frame, so the picture never stalls
    var done = 0; for (var k in tiles) { t = tiles[k]; if (t.state === 2 && done < 2) { if (build(t)) { upload(t); t.state = 3; done++; } } }
    // the camera, behind and above the plane, which sits at the origin
    // the camera, wherever the simulator has put it: behind the plane, in the cockpit, over the wing or alongside
    var eye = v.eye, back = [-v.dir[0], -v.dir[1], -v.dir[2]], r2 = unit(cross(v.dir, v.up)), u2 = cross(r2, v.dir), eyeD = Math.hypot(eye[0], eye[1], eye[2]);
    var view = viewFrom(eye, r2, u2, back, true), rot = viewFrom(eye, r2, u2, back, false);
    gl.viewport(0, 0, W, H); gl.disable(gl.BLEND); gl.disable(gl.CULL_FACE); gl.depthMask(true); gl.clearColor(HAZE[0], HAZE[1], HAZE[2], 1); gl.clear(gl.COLOR_BUFFER_BIT | gl.DEPTH_BUFFER_BIT);
    // sky first, with no depth
    gl.disable(gl.DEPTH_TEST); gl.useProgram(pSky.p); gl.uniformMatrix4fv(pSky.uVP, false, mul(perspective(fovy, aspect, 0.1, 10), rot)); gl.uniform3f(pSky.uHaze, HAZE[0], HAZE[1], HAZE[2]); gl.uniform1f(pSky.uMix, F.clamp((60000 - fogDist) / 60000, 0, 0.88));
    gl.bindBuffer(gl.ARRAY_BUFFER, sky.b); gl.enableVertexAttribArray(pSky.aPos); gl.enableVertexAttribArray(pSky.aCol); gl.vertexAttribPointer(pSky.aPos, 3, gl.FLOAT, false, 24, 0); gl.vertexAttribPointer(pSky.aCol, 3, gl.FLOAT, false, 24, 12);
    gl.drawArrays(gl.TRIANGLES, 0, sky.n); gl.disableVertexAttribArray(pSky.aCol);
    // the sun, where it really stands over Amman at this hour: a bright disc in its glow, dimmed by cloud and haze, reddened near the horizon
    if (v.sun != null && v.sun > -1.5) { var se = v.sun * D, sa = (v.sunAz == null ? 180 : v.sunAz) * D, low = F.clamp(1 - v.sun / 14, 0, 1), dim = F.clamp(1 - (v.cover || 0) / 100 * 0.9, 0.08, 1) * F.clamp(fogDist / 30000, 0.25, 1);
      var sv = [Math.cos(se) * Math.sin(sa) * 5, Math.cos(se) * Math.cos(sa) * 5, Math.sin(se) * 5, 1, 1 - 0.35 * low, 1 - 0.7 * low]; if (!sunBuf) sunBuf = gl.createBuffer();
      gl.enable(gl.BLEND); gl.blendFunc(gl.SRC_ALPHA, gl.ONE); gl.useProgram(pDot.p); gl.uniformMatrix4fv(pDot.uVP, false, mul(perspective(fovy, aspect, 0.1, 10), rot)); gl.uniform3f(pDot.uOff, 0, 0, 0);
      gl.bindBuffer(gl.ARRAY_BUFFER, sunBuf); gl.bufferData(gl.ARRAY_BUFFER, new Float32Array(sv), gl.DYNAMIC_DRAW); gl.enableVertexAttribArray(pDot.aPos); gl.enableVertexAttribArray(pDot.aCol); gl.vertexAttribPointer(pDot.aPos, 3, gl.FLOAT, false, 24, 0); gl.vertexAttribPointer(pDot.aCol, 3, gl.FLOAT, false, 24, 12);
      gl.uniform1f(pDot.uBig, 400); gl.uniform1f(pDot.uSize, 1900 * H / 720); gl.uniform1f(pDot.uGain, 0.22 * dim); gl.drawArrays(gl.POINTS, 0, 1); gl.uniform1f(pDot.uSize, 420 * H / 720); gl.uniform1f(pDot.uGain, dim); gl.drawArrays(gl.POINTS, 0, 1);
      gl.uniform1f(pDot.uBig, 0); gl.disableVertexAttribArray(pDot.aCol); gl.disable(gl.BLEND); gl.blendFunc(gl.SRC_ALPHA, gl.ONE_MINUS_SRC_ALPHA); }
    // the land: coarse and far first, then each finer size over it, each with its own depth range
    gl.enable(gl.DEPTH_TEST); gl.useProgram(pLand.p); gl.uniform3f(pLand.uHaze, HAZE[0], HAZE[1], HAZE[2]); gl.uniform1f(pLand.uFog, 1 / fogDist); gl.uniform1i(pLand.uTex, 0); gl.activeTexture(gl.TEXTURE0);
    var gE = (v.sun == null ? 50 : v.sun) * D, gA = (v.sunAz == null ? 180 : v.sunAz) * D, gLow = F.clamp(1 - (v.sun == null ? 50 : v.sun) / 14, 0, 1), gK = F.clamp((v.sun == null ? 50 : v.sun) / 3, 0, 1) * F.clamp(1 - (v.cover || 0) / 100 * 0.9, 0.08, 1) * F.clamp(fogDist / 30000, 0.25, 1);
    gl.uniform3f(pLand.uSun, Math.cos(gE) * Math.sin(gA), Math.cos(gE) * Math.cos(gA), Math.sin(gE)); gl.uniform3f(pLand.uSunC, gK, gK * (1 - 0.3 * gLow), gK * (1 - 0.6 * gLow)); gl.uniform3f(pLand.uGl, px % (2 * Math.PI / 0.21), py % (2 * Math.PI / 0.17), (v.now / 1000) % 600);
    gl.bindBuffer(gl.ELEMENT_ARRAY_BUFFER, index.b); gl.enableVertexAttribArray(pLand.aPos); gl.enableVertexAttribArray(pLand.aUv); drawn = 0;
    for (var li = 0; li < levels.length; li++) { var lv = levels[li], far = Math.max(lv.far, 4000), near = Math.max(1.5, far / 4000);
      gl.clear(gl.DEPTH_BUFFER_BIT); gl.uniformMatrix4fv(pLand.uVP, false, mul(perspective(fovy, aspect, near, far), view));
      for (i = 0; i < lv.list.length; i++) { t = lv.list[i]; if (t.state !== 3) continue;
        gl.uniform3f(pLand.uOff, t.ox - px, t.oy - py, -s.alt); gl.bindTexture(gl.TEXTURE_2D, t.tex); gl.bindBuffer(gl.ARRAY_BUFFER, t.buf);
        gl.vertexAttribPointer(pLand.aPos, 3, gl.FLOAT, false, 20, 0); gl.vertexAttribPointer(pLand.aUv, 2, gl.FLOAT, false, 20, 12); gl.drawElements(gl.TRIANGLES, index.n, gl.UNSIGNED_SHORT, 0); drawn++; } }
    gl.disableVertexAttribArray(pLand.aUv);
    try { drawStrips(v, mul(perspective(fovy, aspect, 1.5, 60000), view), px, py, s.alt); } catch (e) { S.error('runway: ' + e.message); }
    // the tall buildings, over the land
    if (towers) { gl.clear(gl.DEPTH_BUFFER_BIT); gl.useProgram(pTower.p); gl.uniformMatrix4fv(pTower.uVP, false, mul(perspective(fovy, aspect, 8, 60000), view)); gl.uniform3f(pTower.uHaze, HAZE[0], HAZE[1], HAZE[2]); gl.uniform1f(pTower.uFog, 1 / fogDist);
      gl.enableVertexAttribArray(pTower.aPos); gl.enableVertexAttribArray(pTower.aNor);
      for (i = 0; i < towers.length; i++) { var tw = towers[i], tdx = tw.x - px, tdy = tw.y - py; if (tdx * tdx + tdy * tdy > 2.5e9) continue; gl.uniform3f(pTower.uOff, tdx, tdy, tw.e - s.alt); gl.uniform3f(pTower.uCol, tw.col[0], tw.col[1], tw.col[2]);
        gl.bindBuffer(gl.ARRAY_BUFFER, tw.b); gl.vertexAttribPointer(pTower.aPos, 3, gl.FLOAT, false, 24, 0); gl.vertexAttribPointer(pTower.aNor, 3, gl.FLOAT, false, 24, 12); gl.drawArrays(gl.TRIANGLES, 0, tw.n); }
      gl.disableVertexAttribArray(pTower.aNor); }
    flags.forEach(function (flagAt) { if (Math.hypot(flagAt.x - px, flagAt.y - py) > 25000) return; // Jordan's flag on the great pole: 60 m by 30, rippling, flying the way the wind blows
      var fw = Math.hypot(v.we || 0, v.wn || 0), fdx = fw > 0.5 ? v.we / fw : 1, fdy = fw > 0.5 ? v.wn / fw : 0, ft = v.now / 1000, SEG = 14, z1 = flagAt.h - 2, bands = [[], [], [], []];
      function fp(u, zz) { var side = (Math.sin(u * 9 - ft * 4.2) * 2.4 + Math.sin(u * 4.3 - ft * 2.6) * 1.6) * u, droop = u * u * 5 * Math.max(0, 1 - fw / 6); return [fdx * u * 60 - fdy * side, fdy * u * 60 + fdx * side, zz - droop]; }
      function fq(arr, u0, u1, za0, zb0, za1, zb1) { var a = fp(u0, za0), b = fp(u0, zb0), c = fp(u1, zb1), d = fp(u1, za1); arr.push(a[0], a[1], a[2], b[0], b[1], b[2], c[0], c[1], c[2], a[0], a[1], a[2], c[0], c[1], c[2], d[0], d[1], d[2]); }
      for (var i = 0; i < SEG; i++) { var u0 = i / SEG, u1 = (i + 1) / SEG; fq(bands[0], u0, u1, z1, z1 - 10, z1, z1 - 10); fq(bands[1], u0, u1, z1 - 10, z1 - 20, z1 - 10, z1 - 20); fq(bands[2], u0, u1, z1 - 20, z1 - 30, z1 - 20, z1 - 30);
        if (u0 < 0.5) { var h0 = 15 * (1 - u0 / 0.5), h1 = 15 * Math.max(0, 1 - u1 / 0.5); fq(bands[3], u0, u1, z1 - 15 + h0, z1 - 15 - h0, z1 - 15 + h1, z1 - 15 - h1); } }
      if (!flagBuf) flagBuf = gl.createBuffer(); gl.useProgram(pFlat.p); gl.uniformMatrix4fv(pFlat.uVP, false, mul(perspective(fovy, aspect, 8, 60000), view)); gl.uniform3f(pFlat.uHaze, HAZE[0], HAZE[1], HAZE[2]); gl.uniform1f(pFlat.uFog, 1 / fogDist);
      gl.uniform3f(pFlat.uOff, flagAt.x - px, flagAt.y - py, flagAt.e - s.alt); gl.enableVertexAttribArray(pFlat.aPos); gl.bindBuffer(gl.ARRAY_BUFFER, flagBuf); gl.depthFunc(gl.LEQUAL);
      (flagAt.kind === 2 ? [[0.06, 0.06, 0.06], [0.0, 0.48, 0.24], [0.96, 0.96, 0.96], [0.8, 0.07, 0.15]] : [[0.06, 0.06, 0.06], [0.96, 0.96, 0.96], [0.0, 0.48, 0.24], [0.8, 0.07, 0.15]]).forEach(function (c, bi) { gl.bufferData(gl.ARRAY_BUFFER, new Float32Array(bands[bi]), gl.DYNAMIC_DRAW); gl.vertexAttribPointer(pFlat.aPos, 3, gl.FLOAT, false, 12, 0); gl.uniform4f(pFlat.uCol, c[0], c[1], c[2], 1); gl.drawArrays(gl.TRIANGLES, 0, bands[bi].length / 3); });
      gl.depthFunc(gl.LESS); });
    // the plane's shadow on the ground when it is low: the plane itself, laid flat along the sun's rays. Every pixel of it is darkened once only.
    if (parts.length && !v.wreck && v.ground != null && s.alt - v.ground < 450) { var gz = v.ground - s.alt + 0.5, sx = 0.35 / 0.82, sy = -0.45 / 0.82, fade = F.clamp(1 - (s.alt - v.ground - 30) / 420, 0, 1);
      var ch2 = Math.cos(s.hdg), sh2 = Math.sin(s.hdg), cp2 = Math.cos(s.show), sp2 = Math.sin(s.show), f2 = [sh2 * cp2, ch2 * cp2, sp2], r02 = [ch2, -sh2, 0], u02 = cross(r02, f2), cr2 = Math.cos(s.roll), sr2 = Math.sin(s.roll);
      var rw2 = [r02[0] * cr2 - u02[0] * sr2, r02[1] * cr2 - u02[1] * sr2, r02[2] * cr2 - u02[2] * sr2], uw2 = [u02[0] * cr2 + r02[0] * sr2, u02[1] * cr2 + r02[1] * sr2, u02[2] * cr2 + r02[2] * sr2];
      function flat(c) { return [c[0] - sx * c[2], c[1] - sy * c[2], 0]; }          // a direction of the plane, as its shadow lies
      var a = flat([-rw2[0], -rw2[1], -rw2[2]]), b = flat(uw2), c2 = flat(f2), sm = new Float32Array([a[0], a[1], 0, 0, b[0], b[1], 0, 0, c2[0], c2[1], 0, 0, sx * gz, sy * gz, gz, 1]);
      gl.clear(gl.DEPTH_BUFFER_BIT); gl.enable(gl.DEPTH_TEST); gl.depthFunc(gl.LESS); gl.enable(gl.BLEND); gl.blendColor(0, 0, 0, 0.42 * fade); gl.blendFunc(gl.CONSTANT_ALPHA, gl.ONE_MINUS_CONSTANT_ALPHA);
      gl.useProgram(pPlane.p); gl.uniformMatrix4fv(pPlane.uVP, false, mul(perspective(fovy, aspect, 2, 30000), view)); gl.uniformMatrix4fv(pPlane.uM, false, sm); gl.uniform1f(pPlane.uFlat, 1); gl.uniform3f(pPlane.uCol, 0, 0, 0);
      gl.enableVertexAttribArray(pPlane.aPos); gl.enableVertexAttribArray(pPlane.aNor);
      for (i = 0; i < parts.length; i++) { var sp3 = parts[i]; if (sp3.gear && s.gear < 0.5) continue; gl.bindBuffer(gl.ARRAY_BUFFER, sp3.b); gl.vertexAttribPointer(pPlane.aPos, 3, gl.FLOAT, false, 24, 0); gl.vertexAttribPointer(pPlane.aNor, 3, gl.FLOAT, false, 24, 12); gl.drawArrays(gl.TRIANGLES, 0, sp3.n); }
      gl.uniform1f(pPlane.uFlat, 0); gl.disableVertexAttribArray(pPlane.aNor); gl.disable(gl.BLEND); }
    // a layer of cloud at the height the airport reports, as much of it as the sky really has
    skyNote = Math.round(fogDist / 1000) + 'km' + (v.cloudBase != null ? ' cloud' + Math.round(v.cover) + '@' + Math.round(v.cloudBase) : '');
    if (v.cloudBase != null && v.cover > 8) { gl.disable(gl.DEPTH_TEST); gl.enable(gl.BLEND); gl.blendFunc(gl.SRC_ALPHA, gl.ONE_MINUS_SRC_ALPHA); gl.useProgram(pCloud.p);
      gl.uniformMatrix4fv(pCloud.uVP, false, mul(perspective(fovy, aspect, 20, 200000), view)); gl.uniform3f(pCloud.uOff, 0, 0, v.cloudBase - s.alt); gl.uniform2f(pCloud.uUv, (px / 14000) % 1, (py / 14000) % 1);
      gl.uniform1f(pCloud.uFog, 1000 / Math.min(fogDist, 45000)); gl.uniform3f(pCloud.uHaze, HAZE[0], HAZE[1], HAZE[2]); gl.uniform1f(pCloud.uCover, F.clamp(v.cover / 100, 0, 1)); gl.uniform1i(pCloud.uTex, 0); gl.activeTexture(gl.TEXTURE0); gl.bindTexture(gl.TEXTURE_2D, cloudTex);
      gl.bindBuffer(gl.ARRAY_BUFFER, cloudBuf); gl.enableVertexAttribArray(pCloud.aPos); gl.vertexAttribPointer(pCloud.aPos, 3, gl.FLOAT, false, 12, 0); gl.drawArrays(gl.TRIANGLES, 0, 6); gl.disable(gl.BLEND); gl.enable(gl.DEPTH_TEST); }
    try { nightPass(v, view, rot, fovy, aspect, px, py, s.alt); } catch (e) { S.error('night: ' + e.message); }
    // the other aircraft in the real sky, drawn large enough to pick out, each pointing the way it flies
    farVP = mul(perspective(fovy, aspect, 30, 250000), view); farPos = [px, py, s.alt];
    if (parts.length && v.others && v.others.length) { gl.clear(gl.DEPTH_BUFFER_BIT); gl.useProgram(pPlane.p); gl.uniformMatrix4fv(pPlane.uVP, false, farVP); gl.enableVertexAttribArray(pPlane.aPos); gl.enableVertexAttribArray(pPlane.aNor);
      for (var oi = 0; oi < v.others.length; oi++) { var oa = v.others[oi], op = v.otherAt(oa, v.now), ox = op[1] * KX - px, oy = op[0] * R - py, oz = op[2] - s.alt, od = Math.hypot(ox, oy, oz); if (od > 60000 || od < 150) continue;
        var sc = F.clamp(od / 1500, 1, 14), ct = Math.cos(oa.trk), st = Math.sin(oa.trk), om = new Float32Array([-ct * sc, st * sc, 0, 0, 0, 0, sc, 0, st * sc, ct * sc, 0, 0, ox, oy, oz, 1]);
        gl.uniformMatrix4fv(pPlane.uM, false, om);
        for (i = 0; i < parts.length; i++) { var q = parts[i]; if (q.gear) continue; gl.uniform3f(pPlane.uCol, q.col[0] * DIM[0], q.col[1] * DIM[1], q.col[2] * DIM[2]); gl.bindBuffer(gl.ARRAY_BUFFER, q.b); gl.vertexAttribPointer(pPlane.aPos, 3, gl.FLOAT, false, 24, 0); gl.vertexAttribPointer(pPlane.aNor, 3, gl.FLOAT, false, 24, 12); gl.drawArrays(gl.TRIANGLES, 0, q.n); } }
      gl.disableVertexAttribArray(pPlane.aNor); }
    // the approach ribbons and the plane, in front of everything near
    var vp = mul(perspective(fovy, aspect, 2, 30000), view); gl.clear(gl.DEPTH_BUFFER_BIT);
    if (v.guides) { if (ribbonElev !== RW.elev || ribbonKey !== RW.id) ribbons(); gl.enable(gl.BLEND); gl.blendFunc(gl.SRC_ALPHA, gl.ONE_MINUS_SRC_ALPHA); gl.useProgram(pFlat.p); gl.uniformMatrix4fv(pFlat.uVP, false, vp);
      gl.uniform3f(pFlat.uHaze, HAZE[0], HAZE[1], HAZE[2]); gl.uniform1f(pFlat.uFog, 1 / fogDist); gl.uniform4f(pFlat.uCol, 0.22, 1, 0.42, 0.6); gl.uniform3f(pFlat.uOff, ribbonAt.x - px, ribbonAt.y - py, -s.alt);
      gl.bindBuffer(gl.ARRAY_BUFFER, ribbon); gl.enableVertexAttribArray(pFlat.aPos); gl.vertexAttribPointer(pFlat.aPos, 3, gl.FLOAT, false, 12, 0); gl.drawArrays(gl.TRIANGLES, 0, 12); gl.disable(gl.BLEND); }
    // the plane has a depth range of its own, tight around it, so its painted lines sit cleanly on its skin
    vp = mul(perspective(fovy, aspect, Math.max(0.6, eyeD - 60), eyeD + 90), view); gl.clear(gl.DEPTH_BUFFER_BIT);
    var own = v.craft && partsF.length ? partsF : parts;
    if (own.length && !v.hidePlane) { // the plane's own directions on the map: nose, right wing, and up, rolled about the nose
      var ch = Math.cos(s.hdg), sh = Math.sin(s.hdg), cp = Math.cos(s.show), sp = Math.sin(s.show), f = [sh * cp, ch * cp, sp], r0 = [ch, -sh, 0], u0 = cross(r0, f), cr = Math.cos(s.roll), sr = Math.sin(s.roll);
      var rw = [r0[0] * cr - u0[0] * sr, r0[1] * cr - u0[1] * sr, r0[2] * cr - u0[2] * sr], uw = [u0[0] * cr + r0[0] * sr, u0[1] * cr + r0[1] * sr, u0[2] * cr + r0[2] * sr];
      var m = new Float32Array([-rw[0], -rw[1], -rw[2], 0, uw[0], uw[1], uw[2], 0, f[0], f[1], f[2], 0, 0, 0, 0, 1]);          // the model's +X is its left wing, +Y up, +Z the nose
      gl.useProgram(pPlane.p); gl.uniformMatrix4fv(pPlane.uVP, false, vp); gl.enableVertexAttribArray(pPlane.aPos); gl.enableVertexAttribArray(pPlane.aNor);
      for (i = 0; i < own.length; i++) { var p = own[i]; if (p.burn && !v.burn) continue; var base = m; if (p.gear) { if (s.gear < 0.03) continue; var lift = (1 - s.gear) * 2.3; base = new Float32Array(m); base[12] = uw[0] * lift; base[13] = uw[1] * lift; base[14] = uw[2] * lift; }
        var loc = S.partM(p.name); gl.uniformMatrix4fv(pPlane.uM, false, loc ? mul(base, loc) : base);          // a part that moves is turned about its own hinge first
        gl.uniform3f(pPlane.uCol, p.col[0] * (DIM[0] + 0.16 * NIGHT), p.col[1] * (DIM[1] + 0.16 * NIGHT), p.col[2] * (DIM[2] + 0.12 * NIGHT)); gl.bindBuffer(gl.ARRAY_BUFFER, p.b); gl.vertexAttribPointer(pPlane.aPos, 3, gl.FLOAT, false, 24, 0); gl.vertexAttribPointer(pPlane.aNor, 3, gl.FLOAT, false, 24, 12); gl.drawArrays(gl.TRIANGLES, 0, p.n); }
      gl.disableVertexAttribArray(pPlane.aNor);
      // the plane's own lights once the day fades: red on the left wing tip and green on the right, white at the tail, a red flash on top,
      // white flashes at the tips, and the landing lights under the nose while the wheels are down, with their pool of light on the ground ahead
      if (NIGHT > 0.2) { var lp = [], tt = v.now / 1000, fl = (tt % 1.3) < 0.07, bc = (tt % 1.0) < 0.12; function L3(a, b, c, col) { var ks = v.small || 1; a *= ks; b *= ks; c *= ks; lp.push(f[0] * a + rw[0] * b + uw[0] * c, f[1] * a + rw[1] * b + uw[1] * c, f[2] * a + rw[2] * b + uw[2] * c, col[0], col[1], col[2]); }
        L3(-3.5, -17.6, 0.7, fl ? [1, 1, 1] : [1, 0.12, 0.1]); L3(-3.5, 17.6, 0.7, fl ? [1, 1, 1] : [0.15, 1, 0.3]); L3(-19, 0, 2.2, [1, 1, 1]); if (bc) L3(-2, 0, 3.4, [1, 0.1, 0.08]);
        var nl = lp.length / 6; if (s.gear > 0.5) { L3(9, -1.4, -1.6, [1, 1, 0.92]); L3(9, 1.4, -1.6, [1, 1, 0.92]); }
        var agl2 = v.ground == null ? 9999 : s.alt - v.ground, pool = s.gear > 0.5 && agl2 < 320 ? lp.length / 6 : -1;
        if (pool >= 0) for (i = 0; i < 4; i++) { var ah = 35 + agl2 * 3 + i * 38; lp.push(Math.sin(s.hdg) * ah, Math.cos(s.hdg) * ah, -agl2 + 0.6, 1, 0.97, 0.86); }
        if (!papiBuf) papiBuf = gl.createBuffer(); gl.disable(gl.DEPTH_TEST); gl.enable(gl.BLEND); gl.blendFunc(gl.SRC_ALPHA, gl.ONE); gl.useProgram(pDot.p); gl.uniformMatrix4fv(pDot.uVP, false, mul(perspective(fovy, aspect, 1, 6000), view)); gl.uniform3f(pDot.uOff, 0, 0, 0);
        gl.bindBuffer(gl.ARRAY_BUFFER, papiBuf); gl.bufferData(gl.ARRAY_BUFFER, new Float32Array(lp), gl.DYNAMIC_DRAW); gl.enableVertexAttribArray(pDot.aPos); gl.enableVertexAttribArray(pDot.aCol); gl.vertexAttribPointer(pDot.aPos, 3, gl.FLOAT, false, 24, 0); gl.vertexAttribPointer(pDot.aCol, 3, gl.FLOAT, false, 24, 12);
        gl.uniform1f(pDot.uBig, 0); gl.uniform1f(pDot.uGain, NIGHT); gl.uniform1f(pDot.uSize, 900 * cv.height / 720); gl.drawArrays(gl.POINTS, 0, pool >= 0 ? pool : lp.length / 6);
        if (pool >= 0) { gl.uniform1f(pDot.uBig, 240); gl.uniform1f(pDot.uGain, NIGHT * 0.16 * F.clamp(1.2 - agl2 / 320, 0, 1)); gl.uniform1f(pDot.uSize, 30000 * cv.height / 720); gl.drawArrays(gl.POINTS, pool, 4); gl.uniform1f(pDot.uBig, 0); }
        gl.disableVertexAttribArray(pDot.aCol); gl.disable(gl.BLEND); gl.blendFunc(gl.SRC_ALPHA, gl.ONE_MINUS_SRC_ALPHA); gl.enable(gl.DEPTH_TEST); } }
  }

  /* ---- the engine, as the simulator sees it ---- */
  var B = { name: 'light', flat: false, mode: 'light', note: '', slowHud: !S.L.pc, cheapGround: true,
    ready: function () { var near = 0; for (var i = 0; i < levels.length; i++) if (levels[i].z <= 13) for (var j = 0; j < levels[i].list.length; j++) if (levels[i].list[j].state === 3) near++; return near >= 30; },
    ground: function (lat, lon) { return heightAt(lat, lon, HZ); },
    moved: function (p) { fallbackH = p.elev; wantAt = 0; },
    /** Where a place in the sky is on the screen, as fractions from the left and from the top; null when it is behind the camera. */
    project: function (lat, lon, alt) { if (!farVP) return null; var x = lon * KX - farPos[0], y = lat * R - farPos[1], z = alt - farPos[2], m = farVP;
      var w = m[3] * x + m[7] * y + m[11] * z + m[15]; if (w <= 1) return null; return [((m[0] * x + m[4] * y + m[8] * z + m[12]) / w + 1) / 2, 1 - ((m[1] * x + m[5] * y + m[9] * z + m[13]) / w + 1) / 2]; },
    info: function () { return glName + ' ' + cv.width + 'x' + cv.height + ' sky' + skyNote + ' tiles' + drawn + '/' + tileCount + ' load' + loading + ' q' + queue.length + (tErr ? ' imgerr' + tErr : '') + (hErr ? ' hgterr' + hErr : '') + ' P' + parts.length; } };
  window.flyLight = { marks: function () { return towers ? towers.length : -1; }, tiles: function () { return tileCount; }, drawn: function () { return drawn; }, gl: gl };
  S.start(B);
  function loop() { requestAnimationFrame(loop); if (lost) return; var v = S.tick(); if (!v) return; try { draw(v); } catch (e) { S.error('draw: ' + e.message); } S.drawn(); }
  requestAnimationFrame(loop);
})();

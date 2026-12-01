/* The flight simulator on the TV, whichever engine draws the world: the pilot's inputs, the flying, the chase camera's motion,
   the instruments and the sound. An engine (cz.js for strong TVs, light.js for old graphics chips) draws what tick() describes. */
(function () {
  'use strict';
  var F = window.FlyCore, D = Math.PI / 180;
  var keys = {}, kthr = null, kgear = null, kflap = null;
  /* Outside the TV app (a desktop browser, a test) there is no bridge: the keyboard flies and nothing is reported. */
  var L = window.Lamma || { conf: function () { var q = new URLSearchParams(location.search); return JSON.stringify({ g: '', ion: '', lang: q.get('lang') || 'ar', q: +(q.get('q') || 1), spot: +(q.get('spot') || 1), eng: +(q.get('eng') || 0) }); },
    poll: function () { return '0,0,-1,0,0,0,0,1,0,-1,-1,0,1'; }, tell: function () {} };
  var conf = {}; try { conf = JSON.parse(L.conf()); } catch (e) {}
  var AR = conf.lang !== 'en', Q = F.clamp(conf.q == null ? 1 : conf.q | 0, 0, 3);          // 3 is the screen's own sharpness, for a computer
  var T = AR ? { kmh: 'كم/س', m: 'م', load: 'جاري تحميل عمّان…', stall: 'السرعة قليلة! زِد قوة المحرك', hard: 'هبوط قاسي!', ground: 'على الأرض', spots: 'إلى أين نطير؟', thr: 'المحرك',
      nogl: 'هذا التلفزيون لا يدعم الرسم ثلاثي الأبعاد، فالمحاكي لا يعمل عليه.', google: 'عمّان ثلاثية الأبعاد', sat: 'صور الأقمار', light: 'صور الأقمار على تضاريس حقيقية', basic: 'خريطة بسيطة (لا يوجد إنترنت)', nokey: 'بدون مفتاح خرائط: أرض مصوّرة بلا مبانٍ', badkey: 'مفتاح الخرائط لم يعمل: أرض مصوّرة بلا مبانٍ', N: 'ش', E: 'ق', S: 'ج', W: 'غ', map: 'الخريطة', maps: ['صغيرة', 'كبيرة', 'مخفية'], more: 'زِد قوة المحرك', less: 'خفّف قوة المحرك', rot: 'ارفع المقدمة عند', vref: 'سرعة الهبوط', rotate: 'ارفع المقدمة', times: ['حسب الساعة الحقيقية', 'نهار دائماً', 'ليل دائماً'], time: 'الوقت', why: { sink: 'النزول كان قوي جداً', wing: 'الجناح ضرب الأرض', nose: 'المقدمة ضربت الأرض أول', fast: 'السرعة عالية جداً على العجلات', belly: 'العجلات كانت مرفوعة', rough: 'نزلت خارج المدرج بسرعة' }, say1: 'احكي أمر صوتي', hear: 'احكي الآن…', autop: 'الطيار الآلي', auton: 'الطيار الآلي يعمل', autoff: 'الطيار الآلي متوقف', autoland: 'الطيار الآلي متوقف. استعد للهبوط', hands: 'يد الطيار', hudm: 'الشاشة', hudfull: 'كاملة', hudlean: 'بسيطة', replay: 'إعادة اللقطة', repoff: 'إيقاف الإعادة', norep: 'ما في لقطة مسجلة بعد', crafts: ['طائرة ركاب', 'مقاتلة'], craftn: 'الطائرة', needjet: 'الحركات الاستعراضية بدها المقاتلة', manno: { slow: 'السرعة قليلة: فوق 500 كم/س أول', low: 'الارتفاع قليل لهالحركة', busy: '', ground: 'لازم تكون بالجو' }, rollt: 'لفّة', loopt: 'حلقة', under: 'مررت من تحت الجسر!', hitbridge: 'اصطدمت بالجسر', pts: 'النقاط', wxn: 'الطقس', wxs: ['الحقيقي الآن', 'صافٍ', 'غيوم كثيفة', 'مطر', 'ضباب', 'غبار', 'عاصفة رعدية'], turb: ['', 'مطبات خفيفة', 'مطبات متوسطة', 'مطبات قوية!'], ice: 'جليد على الأجنحة', birdhit: 'اصطدام بطير! قوة المحرك أقل لفترة', traffic: 'طائرة قريبة', climb: 'اصعد!', descend: 'انزل!', recordT: 'الرقم القياسي', vox: 'الأوامر الصوتية', on: 'شغّالة', off: 'مطفية', mdone: 'خلصت المهمة', mfail: 'جرّب مرة ثانية', mnext: 'ممتاز', dirs: ['شمال', 'شمال شرق', 'شرق', 'جنوب شرق', 'جنوب', 'جنوب غرب', 'غرب', 'شمال غرب'], auto: 'توازن تلقائي', weak: 'التلفزيون ضعيف على المباني المجسّمة: رجعنا لصور الأقمار', gear: 'العجلات', flaps: 'القلّابات', brake: 'فرامل', rwy: 'المدرج', km: 'كم', soft: 'هبوط ناعم 👏', good: 'هبوط جيد 👍', firm: 'هبوط قاسٍ شوي', belly: 'هبوط بدون عجلات!', onrw: 'على المدرج ✅', offrw: 'خارج المدرج', nogear: 'نزّل العجلات!', close: '↩ كمّل الطيران', gearUp: 'ارفع العجلات', gearDn: 'نزّل العجلات', exit: 'اخرج من الطيران', wind: 'رياح من', dust: 'غبار، الرؤية', fogw: 'ضباب، الرؤية', rain: 'مطر، الرؤية', clear: 'الرؤية', cam: 'الكاميرا', cams: ['خلف الطائرة', 'قمرة القيادة', 'فوق الجناح', 'من الجنب', 'كاميرا الهبوط'], agl: 'فوق الأرض', pull: 'تضاريس! اسحب لفوق', over: 'سرعة زائدة! ارفع القلّابات والعجلات', crash: 'تحطّمت 💥 نبدأ من جديد', best: 'أفضل', keysPc: 'الأسهم: التوجيه   •   W / S: المحرك   •   G عجلات   •   F قلّابات   •   B فرامل   •   C كاميرا   •   Enter: القائمة', keys: 'الأسهم: التوجيه   •   OK: القائمة (وفيها الكاميرات)   •   الصوت + −: المحرك   •   رجوع: خروج' }
    : { kmh: 'km/h', m: 'm', load: 'Loading Amman…', stall: 'Too slow! Add power', hard: 'Hard landing!', ground: 'On the ground', spots: 'Where to?', thr: 'Engine',
      nogl: 'This TV cannot draw 3D, so the simulator does not run on it.', google: 'Amman in 3D', sat: 'Satellite pictures', light: 'Satellite pictures on real terrain', basic: 'Simple map (no internet)', nokey: 'No map key: pictured ground without buildings', badkey: 'The map key did not work: pictured ground without buildings', N: 'N', E: 'E', S: 'S', W: 'W', map: 'Map', maps: ['small', 'large', 'off'], more: 'More engine', less: 'Less engine', rot: 'Lift the nose at', vref: 'Landing speed', rotate: 'Rotate', times: ['real clock', 'always day', 'always night'], time: 'Time', why: { sink: 'came down far too hard', wing: 'a wing hit the ground', nose: 'the nose hit first', fast: 'far too fast for the wheels', belly: 'the wheels were up', rough: 'off the runway at speed' }, say1: 'Speak a command', hear: 'Speak now…', autop: 'Autopilot', auton: 'Autopilot on', autoff: 'Autopilot off', autoland: 'Autopilot off. Get ready to land', hands: "The pilot's hands", hudm: 'Screen', hudfull: 'full', hudlean: 'simple', replay: 'Replay', repoff: 'Stop the replay', norep: 'Nothing recorded yet', crafts: ['Airliner', 'Fast jet'], craftn: 'Aircraft', needjet: 'Aerobatics need the fast jet', manno: { slow: 'Too slow: over 500 km/h first', low: 'Too low for that', busy: '', ground: 'In the air first' }, rollt: 'Roll', loopt: 'Loop', under: 'Under the bridge!', hitbridge: 'hit the bridge', pts: 'Points', wxn: 'Weather', wxs: ['real', 'clear', 'heavy cloud', 'rain', 'fog', 'dust', 'storm'], turb: ['', 'Light bumps', 'Bumpy air', 'Rough air!'], ice: 'Ice on the wings', birdhit: 'Bird strike! Less power for a while', traffic: 'Traffic', climb: 'Climb!', descend: 'Descend!', recordT: 'Record', vox: 'Voice commands', on: 'on', off: 'off', mdone: 'Mission complete', mfail: 'Try again', mnext: 'Well done', dirs: ['north', 'north-east', 'east', 'south-east', 'south', 'south-west', 'west', 'north-west'], auto: 'Auto-level', weak: 'This TV is too weak for the 3D buildings: back to satellite pictures', gear: 'Wheels', flaps: 'Flaps', brake: 'Brakes', rwy: 'Runway', km: 'km', soft: 'A soft landing 👏', good: 'A good landing 👍', firm: 'A firm landing', belly: 'Landed with the wheels up!', onrw: 'on the runway ✅', offrw: 'off the runway', nogear: 'Wheels down!', close: '↩ Keep flying', gearUp: 'Wheels up', gearDn: 'Wheels down', exit: 'Leave the flight', wind: 'wind from', dust: 'dust, visibility', fogw: 'fog, visibility', rain: 'rain, visibility', clear: 'visibility', cam: 'Camera', cams: ['Behind the plane', 'Cockpit', 'Over the wing', 'Alongside', 'Landing camera'], agl: 'above ground', pull: 'Terrain! Pull up', over: 'Too fast! Raise the flaps and wheels', crash: 'Crashed 💥 starting again', best: 'best', keysPc: 'Arrows: steer   •   W / S: engine   •   G wheels   •   F flaps   •   B brakes   •   C camera   •   Enter: the list', keys: 'Arrows: steer   •   OK: the list   •   Volume + −: engine   •   Back: leave' };
  /* The places of the quick-jump list. elev is the height of the land there above the sea. */
  var SPOTS = [
    { ar: 'مطار الملكة علياء: الإقلاع', en: 'Queen Alia airport: take-off', lat: 31.7225, lon: 35.9932, elev: 719, hdg: 80, land: true },
    { ar: 'أبراج العبدلي والبوليفارد', en: 'Abdali towers and the Boulevard', lat: 31.9634, lon: 35.9065, elev: 940, hdg: 35 },
    { ar: 'جسر عبدون', en: 'Abdoun Bridge', lat: 31.9400, lon: 35.8885, elev: 885, hdg: 60 },
    { ar: 'جبل القلعة ووسط البلد', en: 'The Citadel and downtown', lat: 31.9544, lon: 35.9349, elev: 850, hdg: 100 },
    { ar: 'البحر الميت', en: 'The Dead Sea', lat: 31.5590, lon: 35.4732, elev: -430, hdg: 250 },
    { ar: 'مطار الملكة علياء: الهبوط', en: 'Queen Alia airport: landing', lat: 31.7225, lon: 35.9932, elev: 719, hdg: 80, final: true },
    { ar: 'مطار ماركا: الإقلاع', en: 'Marka airport: take-off', lat: 31.9727, lon: 35.9916, elev: 779, hdg: 65, land: true, f: 1 },
    { ar: 'مطار العقبة: الإقلاع', en: 'Aqaba airport: take-off', lat: 29.611, lon: 35.018, elev: 53, hdg: 19, land: true, f: 2 },
    { ar: 'سارية العلم ورغدان', en: 'The great flagpole', lat: 31.9689, lon: 35.9356, elev: 856, hdg: 60 },
    { ar: 'قلعة عجلون', en: 'Ajloun Castle', lat: 32.3253, lon: 35.7274, elev: 992, hdg: 330 },
    { ar: 'البتراء: الدير', en: 'Petra: the Monastery', lat: 30.3382, lon: 35.4310, elev: 1064, hdg: 200 },
    { ar: 'جرش', en: 'Jerash', lat: 32.2775, lon: 35.8907, elev: 561, hdg: 10 },
    { ar: 'قلعة الشوبك', en: 'Shobak Castle', lat: 30.5315, lon: 35.5608, elev: 1345, hdg: 180 },
    { ar: 'قصر الخرّانة', en: 'Qasr Kharana', lat: 31.7289, lon: 36.4628, elev: 654, hdg: 90 },
    { ar: 'العقبة: القلعة والسارية', en: 'Aqaba: the fort and the flag', lat: 29.5214, lon: 35.0015, elev: 12, hdg: 200 }];
  /* Queen Alia's northern runway, 08L/26R: both ends, from the OurAirports data (public domain). 3,660 m long and 61 m wide. */
  var FIELDS = [{ id: 'OJAI', ar: 'مطار الملكة علياء', en: 'Queen Alia', lat1: 31.7267, lon1: 35.9696, lat2: 31.7322, lon2: 36.0075, elev: 719, width: 61 },
    { id: 'OJAM', ar: 'مطار ماركا', en: 'Marka', lat1: 31.9663, lon1: 35.9760, lat2: 31.9791, lon2: 36.0072, elev: 779, width: 45 },          // Amman's city airport, runway 06/24, 3,275 m
    { id: 'OJAQ', ar: 'مطار العقبة', en: 'Aqaba', lat1: 29.5980, lon1: 35.0133, lat2: 29.6240, lon2: 35.0224, elev: 53, width: 45 }];           // King Hussein airport, runway 01/19, 3,004 m
  /* The runway the plane is dealing with: the nearest airport's, or the one a place of the list names. One object, refilled, so every part of the page sees the change. */
  var RW = {}, RWH = 0;
  function useField(k) { var f = FIELDS[k] || FIELDS[0]; if (RW.id === f.id) return; for (var q in f) RW[q] = f[q];
    RWH = Math.atan2((f.lon2 - f.lon1) * Math.cos(f.lat1 * D), f.lat2 - f.lat1); RW.len = Math.hypot((f.lon2 - f.lon1) * D * 6371000 * Math.cos(f.lat1 * D), (f.lat2 - f.lat1) * D * 6371000); }
  useField(0);
  function nearField() { if (!s) return; var best = 0, bd = 1e12; FIELDS.forEach(function (f, k) { var d = Math.hypot((s.lat / D - (f.lat1 + f.lat2) / 2) * 111200, (s.lon / D - (f.lon1 + f.lon2) / 2) * 95000); if (d < bd) { bd = d; best = k; } }); useField(best); }
  function onLine(d) { return [RW.lat1 + d * Math.cos(RWH) / 6371000 / D, RW.lon1 + d * Math.sin(RWH) / (6371000 * Math.cos(RW.lat1 * D)) / D]; }
  var $ = function (id) { return document.getElementById(id); };
  function say(t) { $('msg').textContent = t; $('msg').hidden = !t; }
  function tell(extra) { try { L.tell(extra); } catch (e) {} }
  var B = null;                 // the engine drawing the world
  var DEBUG = /[?&]debug=1/.test(location.search);
  var lastErr = '', cpu = 0, f0 = 0, fps = -1, fpsN = 0, fpsAt = performance.now();
  addEventListener('error', function (e) { lastErr = ('' + (e.message || e)).slice(0, 90); });
  addEventListener('unhandledrejection', function (e) { lastErr = ('' + (e.reason && e.reason.message || e.reason)).slice(0, 90); });
  var shake = 0, touchSeen = 0, touchMsg = '', touchUntil = 0, sndOn = true, ap = null;
  var s = null, spot = 1, groundH = null, groundAt = 0, camH = 0, camP = 0, camR = 0, camRange = 110, menu = false, menuAt = 1, lvlSeq = '0', goSeq = '0', ready = false, last = 0, hudAt = 0, tellAt = 0, started = performance.now();
  /* ---- the real sky: the airport's weather, the winds higher up and the aircraft in the air, as the TV app fetched them ---- */
  var env = { ac: [] }, envAt = 0, envGot = 0, wind = { e: 0, n: 0, spd: 0, dir: 0, bump: 0 }, others = [];
  function readEnv(now) { if (now - envAt < 4000) return; envAt = now; var t = null; try { t = L.env ? L.env() : null; } catch (e) {}
    if (!t || t.length < 3) return; var o = null; try { o = JSON.parse(t); } catch (e) { return; } if (!o || !o.t || o.t === env.t) return;
    env = o; envGot = now; others = (o.ac || []).map(function (a) { return { lat: a[0] * D, lon: a[1] * D, alt: a[2], trk: a[3] * D, gs: a[4], name: a[5] || a[6] || '?', type: a[6] || '' }; }); }
  /** Where another aircraft is now, moved on from where it was reported by its own speed and direction. */
  function otherAt(a, now) { var dt = Math.min(60, (now - envGot) / 1000), d = a.gs * dt; return [a.lat + d * Math.cos(a.trk) / 6371000, a.lon + d * Math.sin(a.trk) / (6371000 * Math.cos(a.lat)), a.alt]; }
  /* How high the sun stands over Amman at this moment, in degrees: below the horizon it is night in the simulator too. */
  function sunOver(t) { var d = t / 86400000 - 10957.5, g = (357.529 + 0.98560028 * d) * D, q = 280.459 + 0.98564736 * d, lam = (q + 1.915 * Math.sin(g) + 0.02 * Math.sin(2 * g)) * D, eps = 23.439 * D;
    var dec = Math.asin(Math.sin(eps) * Math.sin(lam)), ra = Math.atan2(Math.cos(eps) * Math.sin(lam), Math.cos(lam)), gmst = (280.46061837 + 360.98564736629 * d) * D, ha = gmst + 35.93 * D - ra, la = 31.95 * D;
    sunAzNow = ((Math.atan2(Math.sin(ha), Math.cos(ha) * Math.sin(la) - Math.tan(dec) * Math.cos(la)) / D + 180) % 360 + 360) % 360;          // the sun's bearing, kept beside its height
    return Math.asin(Math.sin(la) * Math.sin(dec) + Math.cos(la) * Math.cos(dec) * Math.cos(ha)) / D; }
  var sunAzNow = 180;
  var timeMode = 0; try { timeMode = +localStorage.flyTime || 0; } catch (e) {}
  function setTime(m) { timeMode = m % 3; sunAt = 0; try { localStorage.flyTime = '' + timeMode; } catch (e) {} }
  var sunAt = 0, sunEl = 50, FIXED = [null, 9, 55, 0.5, -25];          // the computer's panel can still ask for early morning, sunset or night
  function daylight(now) { if (now - sunAt > 20000 || !sunAt) { sunAt = now || 1; var f = timeMode === 1 ? 55 : timeMode === 2 ? -25 : FIXED[conf.time | 0]; sunEl = f == null ? sunOver(Date.now()) : f; sunAz = f == null ? sunAzNow : f < 5 && f > -5 ? 265 : 190; } view.sun = mis && mis.sun != null ? mis.sun : sunEl; view.sunAz = sunAz; }
  var sunAz = 180;
  /* The weather in force: the airport's real report, unless another is chosen from the list to fly in. */
  var wxMode = 0, ice = 0, turb = 0, flashAt = 0, flashNext = 0, tAlt = 15, inCloud = false;
  function wxNow() { var w = env.w; if (!wxMode) return w; var o = { dir: w ? w.dir : 270, spd: w ? w.spd : 4, gust: w ? w.gust : 6, vis: 20000, kind: '', cover: 0, base: 0, temp: w ? w.temp : 20, qnh: w ? w.qnh : 1013 };
    if (wxMode === 2) { o.cover = 88; o.base = 900; } else if (wxMode === 3) { o.cover = 96; o.base = 600; o.vis = 5000; o.kind = 'rain'; o.spd = Math.max(o.spd, 7); o.gust = o.spd + 6; o.temp = Math.min(o.temp, 11); }
    else if (wxMode === 4) { o.vis = 700; o.kind = 'fog'; o.spd = 1; o.gust = 1; o.temp = Math.min(o.temp, 8); } else if (wxMode === 5) { o.vis = 2500; o.kind = 'dust'; o.spd = 12; o.gust = 19; }
    else if (wxMode === 6) { o.cover = 100; o.base = 500; o.vis = 3500; o.kind = 'rain'; o.storm = true; o.spd = 13; o.gust = 24; o.temp = Math.min(o.temp, 14); } return o; }
  function weather(now, dt) { var w = wxNow(), g = groundH == null ? 0 : groundH, agl = s.alt - g, at = F.windAt(s.alt, g, w ? { dir: w.dir, spd: w.spd } : null, wxMode ? [] : env.aloft || []);
    var gust = w ? Math.max(0, w.gust - w.spd) : 0, k = 1 + (at.spd > 0.1 ? gust / Math.max(1, at.spd) * 0.5 * (0.5 + 0.5 * noise(now / 1000 * 0.35, 7)) : 0);
    wind.e = at.e * k; wind.n = at.n * k; wind.spd = at.spd * k; wind.dir = at.dir;
    if (mis && mis.wind) { var mg = 1 + 0.35 * noise(now / 1000 * 0.5, 9), md = mis.wind[0] * D; wind.e = -Math.sin(md) * mis.wind[1] * mg; wind.n = -Math.cos(md) * mis.wind[1] * mg; wind.spd = mis.wind[1] * mg; wind.dir = mis.wind[0]; }
    view.we = wind.e; view.wn = wind.n;
    var vis = w ? w.vis : 20000; view.fog = F.clamp(vis * 2.4, 1500, 60000); view.haze = !w ? 0 : w.kind === 'dust' ? 1 : w.kind === 'fog' ? 2 : w.kind === 'rain' ? 3 : 0;
    if (mis && mis.fog) { view.fog = mis.fog; view.haze = 2; }
    var cover = w && w.cover ? w.cover : (wxMode ? 0 : env.cloud || 0), base = cover < 8 ? null : (w && w.base > 0 ? RW.elev + w.base : g + 2300), thick = cover > 80 ? 1600 : 700; view.cover = cover; view.cloudBase = base;
    inCloud = base != null && cover > 40 && s.alt > base && s.alt < base + thick; if (inCloud) { view.fog = Math.min(view.fog, 420); view.haze = 2; }          // inside the cloud there is nothing to see but grey
    view.rain = w && w.kind === 'rain' && (base == null || s.alt < base + 200) ? (w.storm ? 1 : 0.6) : 0; view.wet = !!(w && w.kind === 'rain');
    /* Rough air, from its four causes: wind tumbling over the ground, low down; warm air rising off sun-heated land by day, up to the cloud base;
       the churning inside a cloud, worst in a storm; and the shear between fast and slow winds high up. */
    var sunUp = F.clamp((view.sun == null ? 50 : view.sun) / 40, 0, 1), wet = w && (w.kind === 'rain' || w.kind === 'fog');
    var mech = F.clamp(wind.spd * 0.045 + gust * 0.09, 0, 1.3) * F.clamp(1 - agl / 900, 0, 1);
    var therm = 0.6 * sunUp * F.clamp(1 - cover / 100 * 0.7, 0.25, 1) * (wet ? 0.3 : 1) * (agl < 2000 ? F.clamp(agl / 150, 0.15, 1) : F.clamp(1 - (agl - 2000) / 800, 0, 1));
    var cloudT = inCloud ? 0.55 + (w && w.storm ? 1.1 : 0) : 0, shear = 0, al = wxMode ? [] : env.aloft || [];
    for (var ai = 0; ai < al.length - 1; ai++) if (s.alt >= al[ai][0] && s.alt <= al[ai + 1][0] && al[ai + 1][0] > al[ai][0]) shear = F.clamp((Math.abs(al[ai + 1][2] - al[ai][2]) / (al[ai + 1][0] - al[ai][0]) * 1000 - 6) / 18, 0, 0.9);
    var want = s.onGround ? 0 : mech + therm + cloudT + shear; turb += (want - turb) * Math.min(1, dt * 0.8); view.turb = turb;
    wind.bump = s.onGround ? 0 : noise(now / 1000 * 2.3, 3) * turb * 4.2; wind.roll = s.onGround ? 0 : noise(now / 1000 * 1.7, 11) * turb * 0.2;
    // ice: in cloud or rain where the air is between 0 and -20 degrees, drops still liquid freeze as they strike the wing
    tAlt = (w ? w.temp : 20) - 6.5 * (s.alt - RW.elev) / 1000; var icing = (inCloud || view.rain > 0) && tAlt < 0 && tAlt > -20 && !s.onGround;
    ice = F.clamp(ice + (icing ? dt / 80 : -dt / (tAlt > 2 ? 25 : 70)), 0, 1); wind.ice = ice;
    if (w && w.storm && now > flashNext) { flashAt = now; flashNext = now + 5000 + Math.random() * 9000; setTimeout(function () { try { thud(true, 1.3); } catch (e) {} }, 900 + Math.random() * 2500); } }
  /* ---- the captain's two announcements, each played once: before take-off, and as the plane settles onto the approach; the engines are turned down under it ---- */
  var clips = {}, said = {}, ann = null;
  var APCLIP = { OJAI: 'captain', OJAM: 'marka_approach', OJAQ: 'aqaba_approach' }, LANDCLIP = { OJAI: 'landed', OJAM: 'marka_landed', OJAQ: 'aqaba_landed' };
  var AREAS = [{ clip: 'karak', card: 'karak', ar: 'قلعة الكرك', en: 'Karak Castle', lat: 31.1805, lon: 35.7013, r: 8000, elev: 950, high: true }, { clip: 'petra', card: 'petra', ar: 'البتراء', en: 'Petra', lat: 30.3382, lon: 35.4310, r: 17000, elev: 1000, high: true },
    { clip: 'wadirum', ar: 'وادي رم', en: 'Wadi Rum', lat: 29.58, lon: 35.42, r: 22000, elev: 950, high: true }, { clip: 'redsea', ar: 'البحر الأحمر', en: 'The Red Sea', lat: 29.5, lon: 34.97, r: 24000, elev: 0, high: true },
    { clip: 'abdali', card: 'abdali', ar: 'العبدلي', en: 'Abdali', lat: 31.9634, lon: 35.9065, r: 1500, elev: 940 }, { clip: 'abdoun', ar: 'جسر عبدون', en: 'Abdoun Bridge', lat: 31.9400, lon: 35.8885, r: 1300, elev: 885 },
    { clip: 'downtown', ar: 'وسط البلد', en: 'Downtown', lat: 31.9544, lon: 35.9349, r: 1700, elev: 850 }, { clip: 'deadsea', card: 'deadsea', ar: 'البحر الميت', en: 'The Dead Sea', lat: 31.56, lon: 35.48, r: 13000, elev: -430 },
    { card: 'mosque', clip: 'mosque', ar: 'مسجد الملك عبدالله الأول', en: 'King Abdullah I Mosque', lat: 31.9611, lon: 35.9130, r: 700, elev: 870 }, { card: 'flag', clip: 'flagpole', ar: 'سارية العلم', en: 'The great flagpole', lat: 31.9689, lon: 35.9356, r: 1500, elev: 856 },
    { card: 'jgate', clip: 'jgate', ar: 'بوابة الأردن', en: 'Jordan Gate', lat: 31.9623, lon: 35.8689, r: 1500, elev: 1000 }, { card: 'ajloun', clip: 'ajloun', ar: 'قلعة عجلون', en: 'Ajloun Castle', lat: 32.3253, lon: 35.7274, r: 5000, elev: 992, high: true },
    { clip: 'theatre', ar: 'المدرج الروماني', en: 'The Roman Theatre', lat: 31.9516, lon: 35.9394, r: 600, elev: 760 }, { ar: 'جبل القلعة: معبد هرقل', en: 'The Citadel: Temple of Hercules', lat: 31.9545, lon: 35.9345, r: 500, elev: 825 },
    { clip: 'jerash', ar: 'جرش', en: 'Jerash', lat: 32.2775, lon: 35.8907, r: 4000, elev: 561, high: true }, { clip: 'treasury', ar: 'الخزنة', en: 'The Treasury', lat: 30.3221, lon: 35.4515, r: 2500, elev: 1011 },
    { clip: 'shobak', ar: 'قلعة الشوبك', en: 'Shobak Castle', lat: 30.5315, lon: 35.5608, r: 5000, elev: 1345, high: true }, { clip: 'aqabafort', ar: 'قلعة العقبة وسارية الثورة العربية', en: 'Aqaba fort and the Arab Revolt flag', lat: 29.5214, lon: 35.0015, r: 3000, elev: 12 },
    { clip: 'kharana', ar: 'قصر الخرّانة', en: 'Qasr Kharana', lat: 31.7289, lon: 36.4628, r: 5000, elev: 654, high: true }];
  /* A landmark's card: its name, and a picture of it where the app carries one, shown for a few seconds as the plane arrives. */
  var card = null, cardImgs = {};
  function showCard(a) { card = { a: a, t: performance.now() }; if (a.card && cardImgs[a.card] === undefined) { var im = new Image(); cardImgs[a.card] = null; im.onload = function () { cardImgs[a.card] = im; }; im.onerror = function () { cardImgs[a.card] = false; }; im.src = 'cards/' + a.card + '.jpg'; } }
  /* Short recorded calls (a warning, "rotate"): each on its own player so it sounds over anything else, and no more often than its gap. */
  var warnAt = {};
  var noClip = {};
  function warn(name, gap, words) { var t = performance.now(); if (warnAt[name] && t - warnAt[name] < gap) return; warnAt[name] = t; if (!sndOn) return; if (noClip[name]) { if (words) voice(words); return; }
    try { var a = clips['w:' + name]; if (!a) { a = clips['w:' + name] = new Audio(name + '.mp3'); a.onerror = function () { noClip[name] = true; if (words) voice(words); }; } a.currentTime = 0; a.volume = 1; var p = a.play(); if (p && p.catch) p.catch(function () {}); } catch (e) {} }
  function again(name) { said[name] = false; announce(name); }
  var annEnd = -1e9;          // the captain leaves a pause between one announcement and the next
  function calm(now) { if (speaking()) { annEnd = now; return false; } return now - annEnd > 8000; }
  var welcomed = false, nightSaid = false, wasGround = true, flew = false, lowPass = false, landedSaid = true;
  var CABIN = ['welcome', 'climb', 'takeoff', 'captain', 'marka_approach', 'aqaba_approach', 'landed', 'marka_landed', 'aqaba_landed', 'softland', 'hardland', 'goaround', 'turbulence', 'night'];
  function announce(name) { if (said[name]) return; if (RQ && RQ.cur) return; /* the radio has the air: the cabin hears it when the call is over */ said[name] = true; if (!sndOn) return; if (craft && CABIN.indexOf(name) >= 0) return; /* the fast jet has no cabin to speak to */ try { hush(); ann = clips[name] || (clips[name] = new Audio(name + '.mp3')); ann.preload = 'auto'; ann.currentTime = 0; ann.volume = 1; var p = ann.play(); if (p && p.catch) p.catch(function () {}); } catch (e) {} }
  function hush() { try { if (ann && !ann.paused) ann.pause(); } catch (e) {} }
  function speaking() { return !!ann && !ann.paused && !ann.ended; }
  var gpwsSaid = 0;
  /** A few words said aloud, where the screen's browser has a voice. */
  function voice(t) { try { if (!sndOn || !window.speechSynthesis || (speaking() && /^\d+$/.test(t))) return; var u = new SpeechSynthesisUtterance(t); u.lang = AR ? 'ar-SA' : 'en-US'; u.rate = 1.15; speechSynthesis.cancel(); speechSynthesis.speak(u); } catch (e) {} }
  /* ---- the plane's moving parts: flaps, ailerons, elevators, rudder, spoilers, fans, wheels and the engines' reversing sleeves.
     The model names each part and its hinge; here is how far each has moved, and the matrix that moves it. Both engines use the same. ---- */
  var anim = { flap: 0, ail: 0, elev: 0, rud: 0, spoil: 0, fan: 0, wheel: 0, rev: 0 }, wheelV = 0, hasFlown = false, PIV = {}, smoke = null;
  var PIVS = [{}, {}], craft = 0, craftSeq = '0', rollSeq = '0', loopSeq = '0', points = 0, bridge = null, lastLL = null; try { craft = +localStorage.flyCraft ? 1 : 0; } catch (e) {}          // 0 the airliner, 1 the fast jet
  ['plane.glb', 'fighter.glb'].forEach(function (file, k) { try { fetch(file).then(function (r) { return r.arrayBuffer(); }).then(function (ab) { var dv = new DataView(ab), jl = dv.getUint32(12, true), j = JSON.parse(new TextDecoder().decode(new Uint8Array(ab, 20, jl)));
      j.nodes.forEach(function (n) { if (n.extras) PIVS[k][n.name] = n.extras; }); }).catch(function () {}); } catch (e) {} });
  try { fetch('landmarks.json').then(function (r) { return r.json(); }).then(function (j) { j.s.forEach(function (m) { if (m.line) bridge = m; }); }).catch(function () {}); } catch (e) {}
  function setCraft(k) { craft = k ? 1 : 0; try { localStorage.flyCraft = '' + craft; } catch (e) {} if (s) s.man = null; voice(T.crafts[craft]); }
  /* Aerobatics in the fast jet: a roll or a loop, begun when there is speed and height for it. */
  function stunt(kind, dir) { if (!s) return; if (!craft) { say2(T.needjet); return; } var why = F.manoeuvre(s, kind, dir || 1, s.alt - (groundH == null ? RW.elev : groundH)); if (why) say2(T.manno[why] || ''); }
  function say2(t) { if (!t) return; touchMsg = t; touchUntil = performance.now() + 3000; voice(t); }
  /* Abdoun Bridge: flying under its deck earns points; flying into it wrecks the plane. Worked out where the plane's path crosses the bridge's line. */
  function underBridge(now) { if (rep) return; if (!bridge || s.onGround) { lastLL = [s.lat, s.lon]; return; } var a = lastLL; lastLL = [s.lat, s.lon]; if (!a || crashAt) return;
    var c0 = Math.cos(s.lat) * 6371000, ax = a[1] * c0, ay = a[0] * 6371000, bx = s.lon * c0, by = s.lat * 6371000;
    for (var i = 0; i < bridge.line.length - 1; i++) { var p = bridge.line[i], q = bridge.line[i + 1], px = p[1] * D * c0, py = p[0] * D * 6371000, qx = q[1] * D * c0, qy = q[0] * D * 6371000;
      var d1 = (bx - ax) * (py - ay) - (by - ay) * (px - ax), d2 = (bx - ax) * (qy - ay) - (by - ay) * (qx - ax), d3 = (qx - px) * (ay - py) - (qy - py) * (ax - px), d4 = (qx - px) * (by - py) - (qy - py) * (bx - px);
      if (d1 * d2 > 0 || d3 * d4 > 0) continue; var h = s.alt - bridge.e, top = h + (craft ? 2.2 : 8.5), bot = h - (s.gear > 0.5 ? F.GEAR : craft ? 2 : 2.8);
      if (top < bridge.deck[0]) { points += 500; bridgeAt = now; ping(); say2('🌉 ' + T.under + '  +500'); } else if (bot < bridge.deck[1] + 1) { crashAt = now; lastScore = -1; touchMsg = T.crash + '  •  ' + T.hitbridge; touchUntil = now + 5500; shake = 2.4; thud(true, 2.4); voice(T.hitbridge); } return; } }
  var bridgeAt = 0;
  var PIV = {};
  function animate(dt) { if (!s.onGround) hasFlown = true;
    var roll = s.onGround && hasFlown && s.thr < 0.08 && s.v > 12, k = Math.min(1, dt * 6);          // rolling out after a landing
    anim.flap = s.flapPos / 2; anim.ail += (s.ix - anim.ail) * k; anim.elev += (s.iy - anim.elev) * k; anim.rud += (s.ix * (s.onGround ? 1 : 0.35) - anim.rud) * k;
    anim.spoil += ((roll || (s.brake && !s.onGround) ? 1 : 0) - anim.spoil) * Math.min(1, dt * 4); anim.rev += ((roll && s.v > 25 ? 1 : 0) - anim.rev) * Math.min(1, dt * 2.2);
    anim.fan = (anim.fan + dt * (5 + s.thr * 45)) % 6.2832; wheelV += ((s.onGround ? s.v : 0) - wheelV) * Math.min(1, dt * (s.onGround ? 20 : 0.5)); anim.wheel = (anim.wheel + wheelV / 0.6 * dt) % 6.2832; }
  function partPose(n) { // how far a part has turned, and how far it has slid
    if (n.indexOf('flap') === 0) return [anim.flap * 33 * D, anim.flap]; if (n === 'ailL') return [anim.ail * 18 * D, 0]; if (n === 'ailR') return [-anim.ail * 18 * D, 0];
    if (n.indexOf('elev') === 0) return [-anim.elev * 20 * D, 0]; if (n === 'rud') return [anim.rud * 22 * D, 0]; if (n.indexOf('sp') === 0) return [-anim.spoil * 48 * D, 0];
    if (n.indexOf('fan') === 0) return [anim.fan, 0]; if (n.indexOf('wheel') === 0) return [anim.wheel, 0]; if (n.indexOf('rev') === 0) return [0, anim.rev]; return null; }
  function partM(n) { var ex = PIVS[craft][n], q = ex && partPose(n); if (!q) return null; var a = ex.a, p = ex.p, sl = ex.s || [0, 0, 0], c = Math.cos(q[0]), sn = Math.sin(q[0]), t = 1 - c, x = a[0], y = a[1], z = a[2];
    var r = [t * x * x + c, t * x * y + z * sn, t * x * z - y * sn, t * x * y - z * sn, t * y * y + c, t * y * z + x * sn, t * x * z + y * sn, t * y * z - x * sn, t * z * z + c], o = new Float32Array(16);
    for (var i = 0; i < 3; i++) { o[i] = r[i]; o[4 + i] = r[3 + i]; o[8 + i] = r[6 + i]; o[12 + i] = p[i] - (r[i] * p[0] + r[3 + i] * p[1] + r[6 + i] * p[2]) + sl[i] * q[1]; } o[15] = 1; return o; }

  /* ---- the autopilot: holds the height and the heading it was switched on at, or flies toward a mission's target; the engine stays the pilot's.
     A firm hand on the stick, the ground, or a stall switches it off. ---- */
  // watching it again: the flight is put back as it was recorded and filmed from the ground beside its path, a new place every six seconds
  var duckOn = false, duckAt = 0;
  var gearUntil = 0, flapSeen = null, gearSeen = null;
  var tape = [], lastTape = null, tapeAt = 0, rep = null, repSeq = null;
  function replay() { if (rep) { endRep(); return; } if (crashAt || !s) return; var tp = tape.length >= 30 ? tape.slice() : lastTape; if (!tp || tp.length < 20) { say2(T.norep); return; }
    var sv = Object.assign({}, s); if (s.man) sv.man = Object.assign({}, s.man); rep = { t0: performance.now(), tp: tp, saved: sv, t: 0, wreck: false }; }
  function endRep() { if (!rep) return; Object.assign(s, rep.saved); rep = null; touchSeen = s.touch; manSeen = s.manDone; stepLeft = 0; }
  function wrapA(a) { while (a > Math.PI) a -= 2 * Math.PI; while (a < -Math.PI) a += 2 * Math.PI; return a; }
  function playTape(now) { var tp = rep.tp, t = (now - rep.t0) / 1000, x = t * 10, i = Math.floor(x), k = x - i; if (i >= tp.length - 1) { endRep(); return; }
    var a = tp[i], b = tp[i + 1]; Object.assign(s, a); ['lat', 'lon', 'alt', 'v', 'thr', 'pitch', 'show', 'gear'].forEach(function (n) { if (typeof a[n] === 'number' && typeof b[n] === 'number') s[n] = a[n] + (b[n] - a[n]) * k; });
    ['hdg', 'roll'].forEach(function (n) { if (typeof a[n] === 'number' && typeof b[n] === 'number') s[n] = a[n] + wrapA(b[n] - a[n]) * k; });
    rep.t = t; rep.wreck = !!a._w; touchSeen = s.touch; manSeen = s.manDone; }
  function repCam(now) { var tp = rep.tp, seg = Math.floor(rep.t / 6), m = tp[Math.min(tp.length - 1, Math.round((seg * 6 + 3) * 10))], side = seg % 2 ? 1 : -1, RE = 6371000, sh = Math.sin(m.hdg), ch = Math.cos(m.hdg);
    var aLat = m.lat - sh * 62 * side / RE, aLon = m.lon + ch * 62 * side / (RE * Math.cos(m.lat)), aAlt = Math.max((m._g == null ? m.alt - 20 : m._g) + 9, m.alt - 22);
    var e = (aLon - s.lon) * RE * Math.cos(s.lat), n = (aLat - s.lat) * RE, up = aAlt - s.alt, d = Math.hypot(e, n, up) || 1;
    view.eye = [e, n, up]; view.dir = unit3([-e, -n, -up + 2]); view.up = [0, 0, 1]; view.fov = F.clamp(2 * Math.atan(34 / d), 7 * D, 62 * D); view.mode = 3; view.small = 0; view.hidePlane = rep.wreck; view.wreck = rep.wreck; }
  var hx = 0, hy = 0, holdX = 0, holdY = 0, lockX = false, lockY = false;
  function nudge(v, d, dt, ax, step, slow, fast) { var hold = ax ? holdY : holdX, lock = ax ? lockY : lockX;
    if (!d) { hold = 0; lock = false; if (Math.abs(v) < 0.02) v = 0; }
    else if (!lock) { var was = v; v += d * (hold === 0 ? step : dt * (hold > 0.7 ? fast : slow)); hold += dt; if (was !== 0 && (was > 0) !== (v > 0)) { v = 0; lock = true; } v = F.clamp(v, -1, 1); }
    if (ax) { holdY = hold; lockY = lock; } else { holdX = hold; lockX = lock; } return v; }
  var lean = true; try { lean = localStorage.flyHud !== '1'; } catch (e) {}          // the simple screen shows only what matters now; the full one shows everything
  var handsOn = true; try { handsOn = localStorage.flyHands !== '0'; } catch (e) {}
  var autoOn = false, autoAlt = 0, autoHdg = 0, autoSeq = '0';
  function autoSet(on) { if (on === undefined) on = !autoOn; if (on && (!s || s.onGround || s.stall)) on = false; if (on === autoOn) return; autoOn = on; if (on) { autoAlt = Math.round(s.alt / 50) * 50; autoHdg = s.hdg; } voice(on ? T.auton : T.autoff); }
  function autoFly(inp) { if (!autoOn) return;
    if (s.onGround || s.stall || Math.abs(inp.x) > 0.4 || Math.abs(inp.y) > 0.4) { autoSet(false); return; }
    var want = autoHdg; if (mis && mis.tgt) { want = Math.atan2((mis.tgt.lon * D - s.lon) * Math.cos(s.lat), mis.tgt.lat * D - s.lat); if (!mis.tgt.r && far(mis.tgt.lat, mis.tgt.lon) < 24000) { autoSet(false); voice(T.autoland); return; } }
    var e = F.turn(s.hdg, want), bank = F.clamp(e * 1.4, -25 * D, 25 * D), vsWant = F.clamp((autoAlt - s.alt) * 0.1, -10, 10);
    inp.x = bank / (58 * D); inp.y = F.clamp(Math.asin(F.clamp((vsWant + (1 - Math.cos(s.roll)) * s.v * 0.07) / Math.max(s.v, 50), -0.3, 0.3)) / (26 * D), -0.6, 0.6); inp.level = false; }

  var mapMode = 0, mapSeq = '0', mapCv = null, mapAt = 0, tiles = {}, tileN = 0;          // the moving map: small, large or hidden
  var lowK = 0, camMode = 0, camSeq = '0', CAMS = 5;          // behind the plane, in the cockpit, over the wing, from the side
  function cross3(a, b) { return [a[1] * b[2] - a[2] * b[1], a[2] * b[0] - a[0] * b[2], a[0] * b[1] - a[1] * b[0]]; }
  function unit3(a) { var l = Math.hypot(a[0], a[1], a[2]) || 1; return [a[0] / l, a[1] / l, a[2] / l]; }
  function mix3(a, ka, b, kb, c, kc) { return [a[0] * ka + b[0] * kb + c[0] * kc, a[1] * ka + b[1] * kb + c[1] * kc, a[2] * ka + b[2] * kb + c[2] * kc]; }
  /** Where the camera is (east, north and up of the plane, in metres), which way it looks and which way is up for it. Every engine draws from this. */
  function pose(now) { pose0(now); if (craft) { var kc = camMode === 1 ? 0.36 : 0.5; view.eye = [view.eye[0] * kc, view.eye[1] * kc, view.eye[2] * kc]; view.small = 0.4; } else view.small = 1; }
  function pose0(now) {
    var ch = Math.cos(s.hdg), sh = Math.sin(s.hdg), cp = Math.cos(s.show), sp = Math.sin(s.show), f = [sh * cp, ch * cp, sp], r0 = [ch, -sh, 0], u0 = cross3(r0, f), cr = Math.cos(s.roll), sr = Math.sin(s.roll);
    var rw = mix3(r0, cr, u0, -sr, f, 0), uw = mix3(u0, cr, r0, sr, f, 0);          // the plane's nose, right wing and up
    view.mode = camMode; view.hidePlane = false;
    if (camMode === 1) { // the pilot's seat: the world tilts with the plane
      var jx = noise(now / 1000 * 9, 1) * shake * 0.03, jy = noise(now / 1000 * 11, 4) * shake * 0.04;
      view.eye = mix3(f, 15.9, uw, 0.95 + jy, rw, jx); view.dir = unit3(mix3(f, 1, uw, -0.045, rw, 0)); view.up = uw; view.fov = 78 * D; view.hidePlane = true; }
    else if (camMode === 2) { view.eye = mix3(f, -8.5, rw, -2.35, uw, 1.15); view.dir = unit3(mix3(f, 0.86, rw, -0.5, uw, -0.13)); view.up = uw; view.fov = 74 * D; }          // a window seat over the left wing
    else if (camMode === 3) { var back = 46 + s.v * 0.05; view.eye = [r0[0] * 62 + sh * 22, r0[1] * 62 + ch * 22, 9]; view.dir = unit3([-view.eye[0], -view.eye[1], -view.eye[2] + 2]); view.up = [0, 0, 1]; view.fov = 60 * D; }          // flying alongside
    else if (camMode === 4) { view.eye = [-sh * 44 - r0[0] * 15, -ch * 44 - r0[1] * 15, 13]; view.dir = unit3([sh * 0.93 + r0[0] * 0.26, ch * 0.93 + r0[1] * 0.26, -0.2]); view.up = [0, 0, 1]; view.fov = 62 * D; }          // close behind and to the left, a little above: the runway ahead over the plane's shoulder
    else { var ce = Math.cos(view.camE), bk = [-Math.sin(view.camH) * ce, -Math.cos(view.camH) * ce, Math.sin(view.camE)], rt = unit3(cross3([0, 0, 1], bk)), up = cross3(bk, rt), c = Math.cos(view.camR), sn = Math.sin(view.camR);
      view.eye = [bk[0] * view.range, bk[1] * view.range, bk[2] * view.range + view.aimUp]; view.dir = [-bk[0], -bk[1], -bk[2]]; view.up = mix3(up, c, rt, sn, bk, 0); }
  }
  function nextCam() { camMode = (camMode + 1) % CAMS; }
  var STEP = 1 / 120, stepLeft = 0, crashAt = 0, best = 0, lastScore = -1, called = 9999; try { best = +localStorage.flyBest || 0; } catch (e) {}
  function noise(t, k) { return Math.sin(t * 1.7 + k) * 0.5 + Math.sin(t * 3.1 + k * 2) * 0.3 + Math.sin(t * 5.3 + k * 3) * 0.2; }
  var view = { mode: 0, eye: [0, -100, 20], dir: [0, 1, 0], up: [0, 0, 1], hidePlane: false, aimUp: 0, ground: null, fog: 60000, haze: 0, cover: 0, cloudBase: null, others: [], s: null, camH: 0, camE: 0, camR: 0, range: 110, fov: 1, guides: false, now: 0, dt: 0 };
  var fieldAt = 0;
  var manSeen = 0;
  var mis = null, misGo = false, misStars = []; try { misStars = JSON.parse(localStorage.flyMis || '[]'); } catch (e) {}
  function go(i) { if (!misGo) mis = null; rep = null; greeted = {}; greetBack = null; hx = hy = 0; rqReset(true); if (tape && tape.length > 30) lastTape = tape; tape = [];
    spot = F.clamp(i | 0, 0, SPOTS.length - 1); var p = SPOTS[spot], base = B && B.flat ? 0 : p.elev;
    if (p.land || p.final) useField(p.f || 0); else { var nb = 0, nd = 1e12; FIELDS.forEach(function (f, k) { var d = Math.hypot(p.lat - f.lat1, p.lon - f.lon1); if (d < nd) { nd = d; nb = k; } }); useField(nb); }
    RW.elev = base;
    if (p.land) { var a = onLine(90); s = F.start(a[0], a[1], base + F.GEAR, RWH / D, 0); s.onGround = true; }                      // lined up at the start of the runway
    else if (p.final) { var b = onLine(-9000); s = F.start(b[0], b[1], base + F.GEAR + 9300 * Math.tan(3 * D), RWH / D, 72);          // nine kilometres out, on the glide path, ready to land
      s.gear = s.gearWant = 1; s.flaps = s.flapPos = 2; s.thr = 0.19; s.pitch = -3 * D; }
    else { // arrive from a little way off, already flying toward the landmark
      var back = 2600, h = p.hdg * D; s = F.start(p.lat - back * Math.cos(h) / 6371000 / D, p.lon - back * Math.sin(h) / (6371000 * Math.cos(p.lat * D)) / D, base + 420, p.hdg, 135); }
    AREAS.forEach(function (a) { a.shown = false; }); card = null;
    manSeen = 0; lastLL = null;
    hasFlown = false; autoOn = false; smoke = null; flocks = []; birdUntil = 0; radioDone = {}; atisAt = performance.now() - 150000; ice = 0; anim.spoil = anim.rev = 0;
    lowK = p.land ? 1 : 0; groundH = base; groundAt = 0; aheadH = null; gpws = false; stepLeft = 0; called = 9999; camH = s.hdg; camP = 0; camR = 0; kthr = null; touchSeen = 0; touchUntil = 0; shake = 0; hush(); said = {}; if (B && B.moved) B.moved(p);
  }
  /** The land under the plane, asked for about every forty metres flown when low, and the land a few seconds ahead, for the warning. */
  var aheadH = null, aheadAt = 0, gpws = false;
  function okH(h) { return h !== undefined && h !== null && isFinite(h) && h > -600 && h < 3000; }
  function sampleGround(now) {
    var low = s.alt - (groundH || 0) < 700, gap = B.cheapGround ? 0 : low ? F.clamp(40000 / Math.max(20, s.v), 120, 350) : 1200;
    if (now - groundAt >= gap) { groundAt = now; var h; try { h = B.ground(s.lat, s.lon); } catch (e) {} if (okH(h)) groundH = h; }
    if (now - aheadAt >= (B.cheapGround ? 200 : 700)) { aheadAt = now; var t = 5, d = s.v * t, h2;
      try { h2 = B.ground(s.lat + d * Math.cos(s.hdg) / 6371000, s.lon + d * Math.sin(s.hdg) / (6371000 * Math.cos(s.lat))); } catch (e) {}
      aheadH = okH(h2) ? h2 : null;
      // the land ahead is higher than where the plane will be: warn, unless it is coming in to land on the runway
      var landing = ap && ap.show && s.gearWant > 0.5 && ap.dist < 6000;
      gpws = !s.onGround && !landing && s.v > 50 && ((aheadH != null && s.alt + s.vs * t < aheadH + 45) || (groundH != null && s.alt - groundH < 150 && s.vs < -12)); }
  }

  /* ---- what the pilot asks for: the phone first, the TV remote or a keyboard when no phone is flying ---- */
  /* A key from a keyboard, or from the TV remote by way of the app. With the list open the arrows move in it; otherwise they fly the plane. */
  var kbrake = false, klevel = false, phone = false;
  var kthrP = null;          // what the phone's or the volume keys' engine setting was when the list last set the engine: the list's setting holds until that changes
  function engine(d) { kthr = F.clamp(Math.round(((kthr == null ? s.thr : kthr) + d) * 10) / 10, 0, 1); kthrP = ('' + L.poll()).split(',')[2]; }
  function items() { var pc = Math.round((kthr == null ? s.thr : kthr) * 100) + '%', a = [{ t: T.close, f: function () {} },
      { t: '⏫ ' + T.more + '  (' + pc + ')', stay: true, f: function () { engine(0.1); } }, { t: '⏬ ' + T.less + '  (' + pc + ')', stay: true, f: function () { engine(-0.1); } }];
    SPOTS.forEach(function (p, i) { if (p.land || p.final) a.push({ t: (p.final ? '🛬 ' : '🛫 ') + (AR ? p.ar : p.en), f: function () { go(i); kgear = kflap = null; kbrake = false; } }); });
    MIS.forEach(function (m, i) { a.push({ t: '🎯 ' + (AR ? m.ar : m.en) + (misStars[i] ? '  ' + '⭐⭐⭐'.slice(0, misStars[i]) : ''), f: function () { startMission(i); } }); });
    if (L.ears) a.push({ t: '🎤 ' + T.say1, f: function () { try { L.ears(true); } catch (e) {} } });
    a.push({ t: '🖥️ ' + T.hudm + ': ' + (lean ? T.hudfull : T.hudlean), f: function () { lean = !lean; try { localStorage.flyHud = lean ? '0' : '1'; } catch (e) {} } });
    a.push({ t: '🎬 ' + (rep ? T.repoff : T.replay), f: replay });
    a.push({ t: '🕹️ ' + T.hands + ': ' + (handsOn ? T.off : T.on), f: function () { handsOn = !handsOn; try { localStorage.flyHands = handsOn ? '1' : '0'; } catch (e) {} } });
    a.push({ t: '✈️ ' + T.craftn + ': ' + T.crafts[craft ? 0 : 1], f: function () { setCraft(!craft); } });
    if (craft) a.push({ t: '🌀 ' + T.rollt, f: function () { stunt('roll', 1); } }, { t: '➰ ' + T.loopt, f: function () { stunt('loop', 1); } });
    a.push({ t: '🤖 ' + T.autop + ': ' + (autoOn ? T.on : T.off), f: function () { autoSet(); } });
    a.push({ t: '🌦️ ' + T.wxn + ': ' + T.wxs[(wxMode + 1) % 7], f: function () { wxMode = (wxMode + 1) % 7; } });
    a.push({ t: '☀️ ' + T.time + ': ' + T.times[(timeMode + 1) % 3], f: function () { setTime(timeMode + 1); } });
    a.push({ t: '⚖️ ' + T.auto, f: function () { klevel = true; } },
      { t: '🛞 ' + (s.gearWant > 0.5 ? T.gearUp : T.gearDn), f: function () { kgear = !(s.gearWant > 0.5); } }, { t: '🪽 ' + T.flaps + ' ' + (s.flaps + 1) % 3, f: function () { kflap = (s.flaps + 1) % 3; } },
      { t: '🛑 ' + T.brake + (kbrake ? ' ✓' : ''), f: function () { kbrake = !kbrake; } }, { t: '📷 ' + T.cam + ': ' + T.cams[(camMode + 1) % CAMS], f: nextCam }, { t: '🗺️ ' + T.map + ': ' + T.maps[(mapMode + 1) % 3], f: function () { mapMode = (mapMode + 1) % 3; } });
    SPOTS.forEach(function (p, i) { if (!p.land && !p.final) a.push({ t: '📍 ' + (AR ? p.ar : p.en), f: function () { go(i); kgear = kflap = null; kbrake = false; } }); });
    a.push({ t: '✕ ' + T.exit, f: function () { try { L.quit && L.quit(); } catch (e) {} } }); return a; }
  function key(k, down) {
    if (!down) { delete keys[k]; return; }
    if (!keys[k] && s) { if (k === 'c') nextCam(); if (k === 'a') autoSet(); if (k === 'j') setCraft(!craft); if (k === 'r') stunt('roll', 1); if (k === 'l') stunt('loop', 1); if (k === 'm') mapMode = (mapMode + 1) % 3; if (k === 'g') kgear = !(s.gearWant > 0.5); if (k === 'f') kflap = (s.flaps + 1) % 3; }
    keys[k] = 1; audio();
    if (menu) { var n = items().length; if (k === 'ArrowDown') menuAt = (menuAt + 1) % n; else if (k === 'ArrowUp') menuAt = (menuAt + n - 1) % n; else if (k === 'Enter') { var it = items()[menuAt]; if (it) { if (!it.stay) menu = false; it.f(); } else menu = false; } showMenu(); }
    else if (k === 'Enter') { menu = true; menuAt = 1; showMenu(); }
  }
  window.flyKey = function (k, down) { key(k, !!down); };
  addEventListener('keydown', function (e) { key(e.key, true); });
  addEventListener('keyup', function (e) { key(e.key, false); });
  function showMenu() { var el = $('menu'); el.hidden = !menu; if (!menu) return; el.dir = AR ? 'rtl' : 'ltr'; var a = items(); if (menuAt >= a.length) menuAt = 0;
    el.innerHTML = '<h2>' + T.spots + '</h2>' + a.map(function (it, i) { return '<div class="' + (i === menuAt ? 'on' : '') + '">' + it.t + '</div>'; }).join(''); var on = el.querySelector('.on'); if (on && on.scrollIntoView) on.scrollIntoView({ block: 'nearest' }); }
  function input(dt) {
    var p = ('' + L.poll()).split(','), inp = { x: 0, y: 0, thr: null, level: false, gear: null, flaps: null, brake: false };
    if (p[8] === '1') { inp.x = p[0] / 100; inp.y = p[1] / 100; }
    else if (!menu) { var dx = (keys.ArrowRight ? 1 : 0) - (keys.ArrowLeft ? 1 : 0), dy = (keys.ArrowUp ? 1 : 0) - (keys.ArrowDown ? 1 : 0);
      // a remote has only buttons, so each press moves the stick a little and it stays where it is put, as a trimmed aircraft holds its bank and its nose;
      // a short press is a small step, a long one moves faster, and pressing back the other way stops at the middle
      if (s.onGround) { hx = 0; lockX = false; holdX = 0; inp.x = dx; } else { hx = nudge(hx, dx, dt, 0, 0.05, 0.32, 0.9); inp.x = hx; }
      hy = nudge(hy, dy, dt, 1, 0.09, 0.28, 0.7); if (s.onGround && !dy) hy *= Math.max(0, 1 - dt * 3); inp.y = hy; }
    else { hx = hy = 0; }
    if (kthrP != null && p[2] !== kthrP) { kthrP = null; kthr = null; }
    if (+p[2] >= 0 && kthrP == null) inp.thr = p[2] / 100;
    try { var gp = navigator.getGamepads && navigator.getGamepads()[0];          // a game controller, where one is plugged in: left stick to steer, right stick's height for the engine
      if (gp && p[8] !== '1' && gp.axes.length >= 2) { var dz = function (v) { return Math.abs(v) < 0.12 ? 0 : v; }; if (dz(gp.axes[0]) || dz(gp.axes[1])) { inp.x = dz(gp.axes[0]); inp.y = dz(gp.axes[1]); }
        if (gp.axes.length >= 4 && Math.abs(gp.axes[3]) > 0.15) kthr = F.clamp((kthr == null ? s.thr : kthr) - gp.axes[3] * dt * 0.6, 0, 1); } } catch (e) {}
    if (keys.MediaFastForward || keys.PageUp || keys.w) kthr = Math.min(1, (kthr == null ? s.thr : kthr) + dt * 0.5);
    if (keys.MediaRewind || keys.PageDown || keys.s) kthr = Math.max(0, (kthr == null ? s.thr : kthr) - dt * 0.5);
    if (inp.thr == null && kthr != null) inp.thr = kthr;
    if (+p[9] >= 0) inp.gear = p[9] === '1'; else if (kgear != null) inp.gear = kgear;
    if (+p[10] >= 0) inp.flaps = +p[10]; else if (kflap != null) inp.flaps = kflap;
    inp.brake = p[11] === '1' || !!keys.b || kbrake; sndOn = p[12] !== '0'; phone = p[8] === '1';
    if (p[16] !== undefined && p[16] !== craftSeq) { if (craftSeq !== '0' || p[16] !== '0') setCraft(!craft); craftSeq = p[16]; }
    if (p[17] !== undefined && p[17] !== rollSeq) { if (rollSeq !== '0' || p[17] !== '0') stunt('roll', 1); rollSeq = p[17]; }
    if (p[18] !== undefined && p[18] !== loopSeq) { if (loopSeq !== '0' || p[18] !== '0') stunt('loop', 1); loopSeq = p[18]; }
    if (p[19] !== undefined && p[19] !== repSeq) { if (repSeq !== null) replay(); repSeq = p[19]; }
    if (p[15] !== undefined && p[15] !== autoSeq) { if (autoSeq !== '0' || p[15] !== '0') autoSet(); autoSeq = p[15]; }
    autoFly(inp);
    if (klevel) { klevel = false; inp.level = true; }
    if (p[3] !== lvlSeq) { lvlSeq = p[3]; inp.level = true; }
    if (inp.level) { hx = hy = 0; }
    if (p[4] !== goSeq) { goSeq = p[4]; if (+p[5] >= SPOTS.length) startMission(+p[5] - SPOTS.length); else go(+p[5]); menu = false; showMenu(); kgear = kflap = null; inp.gear = inp.flaps = null; }
    var m = p[6] === '1'; if (p[8] === '1' && m !== menu) { menu = m; menuAt = 0; showMenu(); }
    if (p[14] !== undefined && p[14] !== mapSeq) { if (mapSeq !== '0' || p[14] !== '0') mapMode = (mapMode + 1) % 3; mapSeq = p[14]; }
    if (p[13] !== undefined && p[13] !== camSeq) { if (camSeq !== '0' || p[13] !== '0') nextCam(); camSeq = p[13]; }
    return inp;
  }

  /* ---- one frame: fly, and say where the plane and the camera are. The engine calls this, then draws. ---- */
  function tick() {
    var now = performance.now(), dt = Math.min(0.1, (now - (last || now)) / 1000); last = now; f0 = now;
    if (!s || !B) return null;
    var inp = input(dt); readEnv(now); weather(now, dt); inp.wind = wind; inp.ice = ice; inp.wet = view.wet; inp.fighter = !!craft; view.craft = craft; view.burn = craft && s.thr > 0.9 && !s.onGround ? 1 : craft && s.thr > 0.9 ? 1 : 0;
    if (now < birdUntil && s) { if (inp.thr != null) inp.thr = Math.min(inp.thr, 0.55); else if (s.thr > 0.55) inp.thr = 0.55; }
    if (mis && mis.maxThr != null && s) { if (inp.thr != null) inp.thr = Math.min(inp.thr, mis.maxThr); else if (s.thr > mis.maxThr) inp.thr = mis.maxThr; }
    if (!ready && (B.ready() || now - started > 15000)) { ready = true; say(''); } else if (!ready && now - started > 2500) say('');
    if (ready) { sampleGround(now);
      // the flying is worked out in fixed small steps, so a slow TV and a fast computer fly the same plane
      stepLeft += dt; var first = true, was = s.onGround && s.v < s.vr; while (stepLeft >= STEP) { stepLeft -= STEP; if (!first) inp.level = false; if (!crashAt && !rep) F.step(s, inp, STEP, groundH); first = false; }
      if (was && s.onGround && s.v >= s.vr && s.thr > 0.5) warn('rotate', 8000); }
    if (rep) playTape(now); else if (ready && now - tapeAt >= 100) { tapeAt = now; var tc = Object.assign({}, s); if (s.man) tc.man = Object.assign({}, s.man); tc._g = groundH; tc._w = crashAt ? 1 : 0; tape.push(tc); if (tape.length > 250) tape.shift(); }          // the last twenty-five seconds are kept, to be watched again
    if (now - fieldAt > 2000 && !s.onGround) { fieldAt = now; nearField(); }
    ap = F.approach(s, RW); if (ap.on && s.onGround && groundH != null) RW.elev = groundH;
    if (s.touch !== touchSeen) { touchSeen = s.touch;                 // the wheels have just met the ground: say how it went, shake the camera, make the sound
      lastScore = ap.on ? F.score(s, ap) : -1; if (lastScore > best) { best = lastScore; try { localStorage.flyBest = best; } catch (e) {} }
      var why = F.wreck(s, ap); if (why) { crashAt = now; lastScore = -1; touchMsg = T.crash + '  •  ' + T.why[why]; voice(T.why[why]); }          // the plane is wrecked: it burns where it fell, and the flight starts again
      else touchMsg = (s.belly ? T.belly : s.touchVs > -1.5 ? T.soft : s.touchVs > -3 ? T.good : s.touchVs > -4.5 ? T.firm : T.hard) + (ap.show || ap.on ? '  •  ' + (ap.on ? T.onrw + (lastScore >= 0 ? '  •  ' + (Math.round(lastScore / 10) || 1) + ' / 10' + (best > lastScore ? '  (' + T.best + ' ' + best + ')' : ' 🏆') : '') : T.offrw) : '');
      if (!why && !s.belly) smoke = { lat: s.lat, lon: s.lon, alt: groundH == null ? RW.elev : groundH, t: now, k: F.clamp(-s.touchVs / 3, 0.5, 1.6) };          // the tyres smoke where they meet the runway
      if (!why && ap.on && !s.belly) { if (s.touchVs > -1.5) again('softland'); else if (s.touchVs <= -4.5) again('hardland'); }
      touchUntil = now + 5500; shake = why ? 2.4 : s.belly ? 1.6 : F.clamp(-s.touchVs / 4, 0.35, 1.5); thud(s.belly || !!why, shake); }
    if (!s.onGround && Math.abs(wind.bump) > 1.5) shake = Math.max(shake, Math.min(0.5, Math.abs(wind.bump) / 9));
    if (s.stall) shake = Math.max(shake, 0.22); if (s.onGround && s.v > 8) shake = Math.max(shake, s.belly ? 0.5 : 0.05 + s.v / 2500);
    shake *= Math.exp(-dt * 3.2); sound();
    if (crashAt && now - crashAt > 4200) { crashAt = 0; if (mis && mis.i === 0 && mis.step >= 3) { var keep = mis; misGo = true; try { go(5); } finally { misGo = false; } mis = keep; mis.step = 3; mis.touch = s.touch; } else if (mis && mis.i === 7) startMission(7, true); else if (mis && mis.i === 5) { var keep5 = mis; misGo = true; try { go(LEGS[mis.step][2]); } finally { misGo = false; } mis = keep5; mis.wait = false; mis.touch = s.touch; flewLeg = false; } else if (mis) startMission(mis.i, true); else go(spot); }
    if (s.manDone !== manSeen) { if (s.manDone > (manSeen || 0)) { var gain = s.manLast === 'loop' ? 300 : 100; points += gain; ping(); say2((s.manLast === 'loop' ? '➰ ' + T.loopt : '🌀 ' + T.rollt) + '  +' + gain); if (mis && mis.i === 8) mis[s.manLast] = (mis[s.manLast] || 0) + 1; } manSeen = s.manDone; }
    underBridge(now); mission(now, dt); birds(now, dt); traffic(now); radios(now); if (!rep) rqLogic(now); greet(now);
    // lined up with the runway and coming down toward it: the captain speaks to the cabin, once for each approach
    if (ready && ap && ap.show && !s.onGround && ap.dist < 9300 && ap.dist > 1500 && s.alt - RW.elev < 1300 && (!mis || mis.i === 5) && calm(now)) { if (!said.apc) { said.apc = true; again(APCLIP[RW.id]); } }
    else if (said.apc && !s.onGround && (!ap || !ap.show) && !speaking()) said.apc = false;
    // over the old city, and over the Dead Sea: the captain points each out, once for each visit
    if (ready && !s.onGround) AREAS.forEach(function (a) { var d = Math.hypot((s.lat - a.lat * D) * 6371000, (s.lon - a.lon * D) * 6371000 * Math.cos(s.lat)), inside = d < a.r && (a.high || s.alt - (groundH == null ? a.elev : groundH) < 3500);
      if (inside && !a.shown) { a.shown = true; showCard(a); } else if (a.shown && d > a.r * 2.2) a.shown = false;
      if (!a.clip) return; if (inside && welcomed && calm(now)) { announce(a.clip); annEnd = now; } else if (said[a.clip] && d > a.r * 2.2) said[a.clip] = false; });
    // the rest of what the captain and the cockpit say, each at its moment
    var aglV = s.alt - (groundH == null ? RW.elev : groundH), quiet = calm(now);
    if (ready && !welcomed) { welcomed = true; if (!mis && !(ap && ap.show) && !speaking()) { announce('welcome'); annEnd = now; quiet = false; } }
    if (wasGround && !s.onGround) { flew = true; said.climb = false; landedSaid = false; } wasGround = s.onGround;
    if (ready && quiet && flew && !s.onGround && aglV > 1000 && s.vs > 1 && !mis) { flew = false; announce('climb'); }
    if (ready && quiet && !nightSaid && view.sun < -6 && !s.onGround && aglV > 300 && !mis) { nightSaid = true; announce('night'); }
    if (ready && quiet && !s.onGround && Math.abs(wind.bump) > 3.2 && aglV > 200) announce('turbulence');
    if (!s.onGround && ap && ap.show && ap.dist < 4000 && ap.dist > 0 && aglV < 300) lowPass = true;          // low on the approach
    if (lowPass && !s.onGround && aglV > 380 && s.vs > 4) { lowPass = false; if (quiet && !mis) again('goaround'); } if (s.onGround) lowPass = false;
    if (ready && quiet && !landedSaid && s.onGround && ap && ap.on && s.v < 14 && !crashAt && now > touchUntil - 2500) { landedSaid = true; if ((!mis || (mis.i === 5 && !mis.done)) && LANDCLIP[RW.id]) again(LANDCLIP[RW.id]); }
    // the cockpit's own warnings
    if (!s.onGround && s.stall) warn('w_stall', 4500);
    if (!s.onGround && s.over) warn('w_fast', 6000);
    if (!s.onGround && ap && ap.show && aglV < 160 && s.vs < -0.5 && s.gearWant < 0.5 && ap.dist < 5000) warn('w_gear', 4000);
    // on the runway with the engines coming up: the captain speaks before take-off, once for each time the plane lines up
    if (ready && s.onGround && ap && ap.on && s.thr > 0.3 && s.v < 40 && now > touchUntil && !mis) announce('takeoff');
    else if (said.takeoff && !s.onGround && s.alt - RW.elev > 600 && !speaking()) said.takeoff = false;
    if (!sndOn || crashAt) hush();
    // the last metres are called out, as they are in a real cockpit
    var agl = groundH == null ? 9999 : s.alt - groundH - F.GEAR;
    if (!s.onGround && s.vs < -0.5 && ap && ap.show) { var marks = [100, 50, 30, 20, 10]; for (var mi = 0; mi < marks.length; mi++) if (agl <= marks[mi] && called > marks[mi]) { called = marks[mi]; voice('' + marks[mi]); break; } }
    if (agl > 130 || s.onGround) called = 9999;
    if (gpws && now - gpwsSaid > 4000) { gpwsSaid = now; warn('w_terrain', 3500); }
    // the camera hangs behind and above on a spring: it is late into every turn and falls back as the plane speeds up
    camH += F.turn(camH, s.hdg) * Math.min(1, dt * 2.3); camP += (s.show - camP) * Math.min(1, dt * 1.6); camR += (s.roll - camR) * Math.min(1, dt * 1.4);
    // near the ground the camera comes in close and high, so the runway lies ahead over the plane's back; up high it stands off
    var aglC = groundH == null ? 9999 : s.alt - groundH; lowK += (F.clamp(1 - (aglC - 40) / 320, 0, 1) - lowK) * Math.min(1, dt * 0.9);
    camRange += ((92 + s.v * 0.16) * (1 - lowK) + (68 + s.v * 0.07) * lowK - camRange) * Math.min(1, dt * 1.2);
    view.s = s; view.camH = camH + noise(now / 1000 * 9, 1) * shake * 0.007; view.aimUp = 5 * lowK; view.ground = groundH; view.camE = (11 + 8 * lowK) * D - camP * 0.35 - noise(now / 1000 * 11, 4) * shake * 0.011; view.camR = camR * 0.22;
    view.others = others; view.otherAt = otherAt;
    view.range = camRange; view.fov = (58 + F.clamp(s.v / F.VMAX, 0, 1) * 10) * D; view.guides = !s.onGround; view.now = now; view.dt = dt; view.fps = fps; view.started = started; pose(now); daylight(now); animate(dt); view.wreck = !!crashAt; if (crashAt) view.hidePlane = true; if (rep) repCam(now);
    fpsN++; if (now - fpsAt > 1000) { fps = Math.round(fpsN * 1000 / (now - fpsAt)); fpsN = 0; fpsAt = now; }
    if (now - hudAt >= (B.slowHud ? 160 : L.pc ? 0 : 80)) { hudAt = now; hud(); }          // every frame on a computer, less often where drawing is dear
    if (now - tellAt > 500) { tellAt = now; tell('on|' + Math.round(s.v * 3.6) + '|' + Math.round(s.alt) + '|' + Math.round(s.hdg / D) + '|' + B.mode + '|' + spot + '|' + Math.round(s.thr * 100) + '|' + (s.onGround ? 1 : 0) + '|' + (ready ? 1 : 0) + '|' + (s.gearWant > 0.5 ? 1 : 0) + '|' + s.flaps + '|' + s.touch + '|' + (ap && ap.show ? Math.round(ap.dist) : '')); }
    return view;
  }

  /* ---- the instruments, drawn over the picture ---- */
  function box(g, x, y, w, h, r) { g.beginPath(); g.moveTo(x + r, y); g.arcTo(x + w, y, x + w, y + h, r); g.arcTo(x + w, y + h, x, y + h, r); g.arcTo(x, y + h, x, y, r); g.arcTo(x, y, x + w, y, r); g.closePath(); }
  /* ---- the cockpit, drawn after the one in the Children's Museum's airliner: a dark shield with a row of lit square buttons, slim window posts, and a panel of round dials ---- */

  /* ---- birds: flocks low over the land, as a plane meets them near the ground. Jordan's rift valley is one of the world's great flyways. ---- */
  var flocks = [], flockAt = 0, birdUntil = 0;
  function birds(now, dt) { var agl = s.alt - (groundH == null ? RW.elev : groundH);
    if (now > flockAt && !s.onGround && agl < 800 && flocks.length < 2 && view.sun > -4 && !view.rain) { flockAt = now + 14000 + Math.random() * 22000; var d = 1400 + Math.random() * 1300, side = (Math.random() - 0.5) * 700, h = s.hdg;
      flocks.push({ lat: s.lat + (d * Math.cos(h) - side * Math.sin(h)) / 6371000, lon: s.lon + (d * Math.sin(h) + side * Math.cos(h)) / (6371000 * Math.cos(s.lat)), alt: Math.max((groundH || 0) + 40, s.alt + (Math.random() - 0.5) * 130), hdg: Math.random() * 6.28, n: 7 + Math.floor(Math.random() * 9), t0: now }); }
    for (var i = flocks.length - 1; i >= 0; i--) { var f = flocks[i]; f.lat += 13 * Math.cos(f.hdg) * dt / 6371000; f.lon += 13 * Math.sin(f.hdg) * dt / (6371000 * Math.cos(f.lat));
      var dist = Math.hypot((f.lat - s.lat) * 6371000, (f.lon - s.lon) * 6371000 * Math.cos(s.lat), f.alt - s.alt); f.d = dist;
      if (dist < 32 && now > birdUntil) { birdUntil = now + 25000; shake = Math.max(shake, 1.2); thud(false, 1.1); touchMsg = '🐦 ' + T.birdhit; touchUntil = now + 5000; warn('w_bird', 9000, T.birdhit); flocks.splice(i, 1); continue; }
      if (dist > 4500 || now - f.t0 > 90000) flocks.splice(i, 1); } }
  function birdsHud(g, W, H, u, now) { if (!B.project) return; g.strokeStyle = '#15171a'; g.lineCap = 'round';
    flocks.forEach(function (f) { if (f.d > 3200) return; for (var k = 0; k < f.n; k++) { var row = Math.ceil(k / 2), sd = k % 2 ? 1 : -1, bx = -row * 5, by = sd * row * 4.5, la = f.lat + (bx * Math.cos(f.hdg) - by * Math.sin(f.hdg)) / 6371000, lo = f.lon + (bx * Math.sin(f.hdg) + by * Math.cos(f.hdg)) / (6371000 * Math.cos(f.lat));
        var p = B.project(la, lo, f.alt + Math.sin(now / 700 + k) * 1.5); if (!p || p[0] < 0 || p[0] > 1 || p[1] < 0 || p[1] > 1) continue; var w = F.clamp(1100 / Math.max(40, f.d), 1.6, 26) * u, fl = Math.sin(now / 95 + k * 1.7) * 0.55, x = p[0] * W, y = p[1] * H;
        g.lineWidth = Math.max(1.2, w * 0.16); g.beginPath(); g.moveTo(x - w, y - w * fl); g.lineTo(x, y); g.lineTo(x + w, y - w * fl); g.stroke(); } }); }

  /* ---- other aircraft too near: a call of "traffic", and which way to go if one is very near and level with the plane ---- */
  function traffic(now) { if (s.onGround) return; for (var i = 0; i < others.length; i++) { var op = otherAt(others[i], now), dkm = Math.hypot((op[0] - s.lat) * 6371, (op[1] - s.lon) * 6371 * Math.cos(s.lat)), dz = op[2] - s.alt;
      if (dkm < 2.2 && Math.abs(dz) < 220) { warn(dz > 0 ? 'w_descend' : 'w_climb', 7000, dz > 0 ? T.descend : T.climb); touchMsg = '✈️ ' + (dz > 0 ? T.descend : T.climb); touchUntil = now + 3000; return; }
      if (dkm < 6 && Math.abs(dz) < 350) { warn('w_traffic', 15000, T.traffic); return; } } }

  /* ---- the radio: what the tower and the controllers say to the plane, with the real wind and pressure in it ---- */
  // The recorded radio calls of a landing (Arabic). One channel: a call never overlaps another, leaves at least a second and a half before the next,
  // waits for the captain's announcement to end, and lowers the engines and wind under it. Each is said once in an approach.
  var RLINE = { pilot_final: 'اقتراب عمّان، الرحلة اثنان ثمانية واحد، على النهائي، المدرج ثلاثة ثلاثة.', atc_clearance: 'الرحلة اثنان ثمانية واحد، الرياح اثنان خمسة صفر درجة، خمس عقد، المدرج ثلاثة ثلاثة، مسموح بالهبوط.', pilot_readback: 'مسموح بالهبوط، المدرج ثلاثة ثلاثة، الرحلة اثنان ثمانية واحد.',
    atc_reduce_speed: 'الرحلة اثنان ثمانية واحد، خفّض سرعة الاقتراب إلى الحد الأدنى.', pilot_may_goaround: 'الرحلة اثنان ثمانية واحد، قد نضطر إلى التحليق مرة أخرى.', atc_missed_approach: 'الرحلة اثنان ثمانية واحد، في هذه الحالة تابع منهج التحليق المجدد، واتصل بالاقتراب على واحد واحد ثمانية فاصلة ثمانية.',
    pilot_continue: 'الرحلة اثنان ثمانية واحد، سنتابع الاقتراب.', atc_expect_late: 'الرحلة اثنان ثمانية واحد، مفهوم، توقع تصريح الهبوط متأخرًا.', pilot_copy: 'مفهوم، ننتظر التصريح، الرحلة اثنان ثمانية واحد.',
    atc_vacate_ground: 'الرحلة اثنان ثمانية واحد، أخلِ المدرج من المخرج الثالث، واتصل بالأرضية على واحد واحد تسعة فاصلة سبعة.', pilot_ground_readback: 'المخرج الثالث، الأرضية واحد واحد تسعة فاصلة سبعة، الرحلة اثنان ثمانية واحد.', atc_taxi_stand: 'الرحلة اثنان ثمانية واحد، توجّه إلى الموقف خمسة عشر، طاب يومك.' };
  var RQ = { q: [], cur: null, endAt: -1e9, startAt: 0, done: {}, min: 1e9, dec: 0, wasG: true, tdAt: 0, log: [] };
  function rqReset(hard) { if (!RQ) return; RQ.q = []; RQ.done = {}; RQ.min = 1e9; RQ.dec = 0; if (hard && RQ.cur) { try { RQ.cur.pause(); } catch (e) {} RQ.cur = null; } }
  function rqBusy() { return !!RQ.cur || RQ.q.length > 0; }
  function rqAdd(name, gap) { if (RQ.done[name]) return; RQ.done[name] = 1; RQ.q.push({ n: name, gap: Math.max(1.5, gap || 1.5) }); }
  function rqTick(now) {
    if (RQ.cur) { var a = RQ.cur; if (a.ended || a.error || RQ.err || now - RQ.startAt > 14000 || (a.paused && now - RQ.startAt > 1500)) { RQ.cur = null; RQ.endAt = now; } return; }
    if (!RQ.q.length || now - RQ.endAt < RQ.q[0].gap * 1000) return;
    if (speaking()) { if (!RQ.waitAt) RQ.waitAt = now; if (now - RQ.waitAt < 4000) return; hush(); }          // the captain is given a few seconds to finish speaking to the cabin; then the radio takes the air
    RQ.waitAt = 0;
    var e = RQ.q.shift(); RQ.log.push(e.n); if (RQ.log.length > 40) RQ.log.shift(); if (!sndOn) { RQ.endAt = now - 1000; return; }
    try { var c = clips['r:' + e.n] || (clips['r:' + e.n] = new Audio(e.n + '.mp3')); RQ.err = false; c.onerror = function () { RQ.err = true; }; c.currentTime = 0; c.volume = 1; var pr = c.play(); if (pr && pr.catch) pr.catch(function () { RQ.err = true; }); RQ.cur = c; RQ.startAt = now; radioMsg = RLINE[e.n]; radioAt = now; } catch (x) { RQ.endAt = now; } }
  function rqLogic(now) { if (!AR || !ready || !ap || !s) return; rqTick(now);
    var agl = s.alt - (groundH == null ? RW.elev : groundH), d = ap.dist, fin = !s.onGround && ap.show && agl < 1500, vref = s.vstall * 1.3, idle = !rqBusy();
    if (s.onGround) { if (!RQ.wasG) { RQ.wasG = true; RQ.tdAt = now; } } else RQ.wasG = false;
    if (fin && d < 19000 && d > 3000 && s.gearWant > 0.5 && Math.abs(ap.cross) < d * 0.27 + 150 && !RQ.done.pilot_final) { rqAdd('pilot_final'); rqAdd('atc_clearance', 5); rqAdd('pilot_readback', 1.8); RQ.min = agl; }          // on the final approach, wheels down, lined up
    if (RQ.done.pilot_final && !s.onGround) { RQ.min = Math.min(RQ.min, agl); if (agl > RQ.min + 220 && s.vs > 2) { rqReset(false); return; } }          // climbing away again: a go-around, and the next approach starts afresh
    if (!s.onGround && (agl > 1700 || !ap.show) && idle && RQ.done.pilot_final) rqReset(false);
    if (fin && idle && RQ.done.pilot_readback && d < 5500 && d > 1500 && s.v > vref + 7.7) rqAdd('atc_reduce_speed');          // fifteen knots too fast inside three miles
    if (fin && idle && RQ.done.pilot_readback && !RQ.done.pilot_may_goaround && d < 4500 && d > 600 && agl < 400 && (Math.abs(ap.cross) > 130 || s.v > vref + 15 || s.vs < -9 || s.gearWant < 0.5)) { rqAdd('pilot_may_goaround'); rqAdd('atc_missed_approach', 2); RQ.dec = 1; }          // not settled close in: it may have to go round
    else if (RQ.dec === 1 && idle && now - RQ.endAt > 2500) { RQ.dec = 2; if (!s.onGround && s.vs < 1.5) { rqAdd('pilot_continue'); rqAdd('atc_expect_late', 2); rqAdd('pilot_copy', 1.5); } }          // still coming down: it carries on
    if (s.onGround && hasFlown && ap.on && now - RQ.tdAt > 3000 && s.v < 31 && !RQ.done.atc_vacate_ground) { rqAdd('atc_vacate_ground'); rqAdd('pilot_ground_readback', 2); }          // rolling out, below sixty knots
    if (s.onGround && RQ.done.pilot_ground_readback && idle && !RQ.done.atc_taxi_stand && (s.v < 3 || Math.abs(ap.cross) > 40)) rqAdd('atc_taxi_stand'); }          // off the runway, or stopped
  // meeting a real aircraft in the sky: the two crews greet each other on the radio, once for each aircraft met
  var greeted = {}, greetBack = null;
  function greet(now) { if (!ready || !sndOn || !s || rep) return;
    if (greetBack && now > greetBack.t && !rqBusy() && !speaking()) { radio(greetBack.x); greetBack = null; return; }
    if (greetBack || s.onGround || rqBusy() || speaking() || now - radioAt < 12000 || (ap && ap.show && ap.dist < 12000 && s.gearWant > 0.5)) return;          // not while the landing is on the radio
    for (var i = 0; i < others.length; i++) { var oa = others[i]; if (!oa.name || oa.name === '?' || greeted[oa.name]) continue; var op = otherAt(oa, now), de = (op[1] - s.lon) * 6371 * Math.cos(s.lat), dn = (op[0] - s.lat) * 6371, dk = Math.hypot(de, dn); if (dk > 15 || op[2] < 300) continue;
      greeted[oa.name] = 1; var rel = F.wrap ? F.wrap(Math.atan2(de, dn) - s.hdg) : Math.atan2(de, dn) - s.hdg, sn = Math.sin(rel), cs = Math.cos(rel), dh = op[2] - s.alt;
      var side = cs > 0.8 ? mTxt('أمامنا', 'ahead of us') : cs < -0.8 ? mTxt('خلفنا', 'behind us') : sn > 0 ? mTxt('على يميننا', 'on our right') : mTxt('على يسارنا', 'on our left'), lvl = dh > 300 ? mTxt('فوقنا', 'above us') : dh < -300 ? mTxt('تحتنا', 'below us') : mTxt('على ارتفاعنا', 'at our level');
      radio(mTxt(oa.name + '، هنا ' + CALL + '. السلام عليكم، نراكم ' + side + ' ' + lvl + ' على بعد ' + Math.max(1, Math.round(dk)) + ' كيلومتر. رحلة سعيدة', oa.name + ', this is ' + CALL + '. Good day, we have you in sight ' + side + ', ' + lvl + ', ' + Math.max(1, Math.round(dk)) + ' kilometres. Have a good flight'));
      greetBack = { t: now + 9000, x: mTxt(CALL + '، هنا ' + oa.name + '. وعليكم السلام، نراكم أيضاً. رحلة موفقة وهبوط سالم', CALL + ', ' + oa.name + '. Good day to you, we see you too. Safe flight and happy landings') }; return; } }
  window.flyRadio = function () { return { log: RQ.log.slice(), busy: rqBusy(), done: Object.keys(RQ.done), q: RQ.q.length, cur: !!RQ.cur, sp: speaking(), st: ap ? [ap.show, Math.round(ap.dist), Math.round(ap.cross), s.gearWant, ready, AR, sndOn] : null }; };
  var radioMsg = '', radioAt = 0, radioDone = {}, atisAt = 0, CALL = AR ? 'لمّة واحد صفر واحد' : 'Lamma one zero one';
  function radio(text) { radioMsg = text; radioAt = performance.now(); try { if (AC && sndOn) { var o = AC.createOscillator(), g2 = AC.createGain(); o.type = 'square'; o.frequency.value = 1250; g2.gain.setValueAtTime(0.05, AC.currentTime); g2.gain.exponentialRampToValueAtTime(0.001, AC.currentTime + 0.09); o.connect(g2); g2.connect(AC.destination); o.start(); o.stop(AC.currentTime + 0.1); } } catch (e) {} voice(text); }
  function windSay(w) { var d = Math.round((w ? w.dir : 0) / 10) * 10, k = Math.round((w ? w.spd : 0) * 1.944); return k < 2 ? mTxt('الريح هادئة', 'wind calm') : mTxt('الريح ' + d + ' درجة ' + k + ' عقدة', 'wind ' + d + ' degrees ' + k + ' knots'); }
  function rwyName() { return ('0' + (Math.round(((ap ? ap.hdg : RWH) / D + 360) % 360 / 10) || 36)).slice(-2); }
  function radios(now) { if (!ready || !sndOn || speaking() || rqBusy() || now - radioAt < 9000) return; var w = wxNow(), agl = s.alt - (groundH == null ? RW.elev : groundH), fld = AR ? RW.ar : RW.en, twr = mTxt('برج ', '') + fld + mTxt('', ' tower');
    if (s.onGround && ap && ap.on && s.thr > 0.3 && s.v < 30 && !hasFlown && !radioDone.to) { radioDone.to = 1; radio(twr + mTxt('، ' + CALL + '، ' + windSay(w) + '، المدرج ' + rwyName() + '، مسموح الإقلاع', ', ' + CALL + ', ' + windSay(w) + ', runway ' + rwyName() + ', cleared for take-off')); }
    else if (hasFlown && !s.onGround && agl > 600 && !radioDone.dep && radioDone.to) { radioDone.dep = 1; radio(mTxt(CALL + '، اتصل بمراقبة الاقتراب. رحلة موفقة', CALL + ', contact approach. Good day')); }
    else if (!s.onGround && ap && ap.show && ap.dist < 12000 && ap.dist > 2500 && agl < 1500 && s.gearWant > 0.5 && Math.abs(ap.cross) < 1500 && !radioDone.land && !AR) { radioDone.land = 1; radio(twr + mTxt('، ' + CALL + '، ' + windSay(w) + '، المدرج ' + rwyName() + '، مسموح الهبوط' + (view.wet ? '. انتبه، المدرج مبلول' : ''), ', ' + CALL + ', ' + windSay(w) + ', runway ' + rwyName() + ', cleared to land' + (view.wet ? '. Caution, the runway is wet' : ''))); }
    else if (s.onGround && hasFlown && ap && ap.on && s.v < 9 && !radioDone.gate && !AR) { radioDone.gate = 1; radio(mTxt(CALL + '، أهلاً بكم في ' + fld + '. اتجه إلى موقف الطائرات', CALL + ', welcome to ' + fld + '. Taxi to the stand')); }
    else if (!s.onGround && agl > 1500 && now - atisAt > 240000 && w) { atisAt = now; radio(mTxt('نشرة الطقس: ' + windSay(w) + '، مدى الرؤية ' + Math.max(1, Math.round(w.vis / 1000)) + ' كيلومتر، الحرارة ' + Math.round(w.temp) + ' درجة، الضغط ' + Math.round(w.qnh) + ' هكتوباسكال', 'Weather: ' + windSay(w) + ', visibility ' + Math.max(1, Math.round(w.vis / 1000)) + ' kilometres, temperature ' + Math.round(w.temp) + ', pressure ' + Math.round(w.qnh) + ' hectopascals')); }
    if (!ap || !ap.show) radioDone.land = 0; if (!s.onGround && agl > 900) radioDone.gate = 0; }

  /* ---- missions: each is a short list of steps, every step a sentence for the pilot and a test of the plane that says when it is done ---- */
  var MIS = [{ ar: 'رخصة الطيار', en: 'Pilot licence' }, { ar: 'جولة عمّان', en: 'Tour of Amman' }, { ar: 'رحلة البحر الميت', en: 'Dead Sea run' }, { ar: 'هبوط صعب', en: 'Hard landing' }, { ar: 'طوارئ: محرك معطّل', en: 'Emergency: engine out' }, { ar: 'جولة الأردن: ثلاثة مطارات', en: 'Round Jordan: three airports' }, { ar: 'جولة المعالم', en: 'The landmarks' }, { ar: 'سباق مع الزمن: ماركا إلى الملكة علياء', en: 'Against the clock: Marka to Queen Alia' }, { ar: 'العرض الجوي بالمقاتلة', en: 'The air show, in the fast jet' }];
  var raceBest = 0; try { raceBest = +localStorage.flyRace || 0; } catch (e) {}
  function clock(t) { return Math.floor(t / 60) + ':' + ('0' + Math.floor(t % 60)).slice(-2); }
  var VISIT = [['المدرج الروماني', 'The Roman Theatre', 31.9516, 35.9394], ['جبل القلعة', 'The Citadel', 31.9545, 35.9345], ['جسر عبدون', 'Abdoun Bridge', 31.9400, 35.8885], ['سارية العلم', 'The great flagpole', 31.9689, 35.9356], ['مسجد الملك عبدالله', 'King Abdullah I Mosque', 31.9611, 35.9130],
    ['جرش', 'Jerash', 32.2775, 35.8907], ['قلعة عجلون', 'Ajloun Castle', 32.3253, 35.7274], ['قصر الخرّانة', 'Qasr Kharana', 31.7289, 36.4628], ['قلعة الكرك', 'Karak Castle', 31.1804, 35.7013], ['قلعة الشوبك', 'Shobak Castle', 30.5315, 35.5608], ['الخزنة في البتراء', 'The Treasury at Petra', 30.3221, 35.4515], ['قلعة العقبة', 'Aqaba fort', 29.5214, 35.0015]];
  var visited = []; try { visited = JSON.parse(localStorage.flyVisit || '[]'); } catch (e) {}
  var LEGS = [[0, 1, 0], [1, 2, 6], [2, 0, 7]];          // each leg: the airport left, the airport to land at, and the place of the list that stands the plane on the first one's runway
  var RINGS = [[31.9634, 35.9065], [31.975, 35.935], [31.962, 35.962], [31.938, 35.955], [31.932, 35.925], [31.9482, 35.8825]], RINGALT = 1300;
  function mTxt(ar, en) { return AR ? ar : en; }
  var flewLeg = false;
  function far(lat, lon) { return Math.hypot((s.lat - lat * D) * 6371000, (s.lon - lon * D) * 6371000 * Math.cos(s.lat)); }
  function startMission(i, same) { i = F.clamp(i | 0, 0, MIS.length - 1); var hv = mis && mis.i === 3 ? mis.variant - (same ? 1 : 0) : -1; misGo = true;
    try { go(i === 0 || i === 2 || i === 5 ? 0 : i === 1 || i === 8 ? 2 : i === 6 ? 3 : i === 7 ? 6 : 5); } finally { misGo = false; }
    mis = { i: i, step: 0, t0: performance.now(), hold: 0, touch: s.touch, note: '', noteUntil: 0, tgt: null, text: '', done: false };
    if (i === 1) { s.thr = 0.3; s.v = 120; s.alt = RINGALT; kthr = 0.3; }
    if (i === 8) { if (!craft) setCraft(1); s.thr = 0.45; s.v = 200; kthr = 0.45; mis.bridge0 = bridgeAt; }
    if (i === 3) { mis.variant = (hv + 1) % 4; if (mis.variant === 3) mis.short = 1100; if (mis.variant === 0) mis.wind = [(RWH / D + 80) % 360, 15]; else if (mis.variant === 1) mis.fog = 3200; else if (mis.variant === 2) mis.sun = -25; }
    if (i === 4) { var b = onLine(-15000); s.lat = b[0] * D; s.lon = b[1] * D; s.alt = RW.elev + 1500; s.v = 95; s.thr = 0.2; s.pitch = -2 * D; s.gear = s.gearWant = 0; s.flaps = s.flapPos = 0; mis.maxThr = 0.2; kthr = 0.2; }
    flewLeg = false; welcomed = true; if (i === 4) again('engine'); else if (same) { } else if (i === 0) again('licence'); else if (i === 1) again('tour'); else if (i === 5) again('jordan_start'); else if (i === 3 && mis.variant === 0) again('crosswind'); else if (i === 3 && mis.variant === 1) again('fog'); else voice(AR ? MIS[i].ar : MIS[i].en); }          // the captain tells the cabin an engine has failed, each time the emergency begins
  function mNote(t, ms) { mis.note = t; mis.noteUntil = performance.now() + (ms || 4000); voice(t); }
  function mNext(t) { mis.step++; mis.hold = 0; mNote(t || T.mnext, 2500); }
  function mWin(stars) { stars = F.clamp(stars | 0, 1, 3); mis.done = true; mis.tgt = null; mis.maxThr = null; if (!(misStars[mis.i] >= stars)) { misStars[mis.i] = stars; try { localStorage.flyMis = JSON.stringify(misStars); } catch (e) {} }
    mis.stars = stars; mis.note = '🏅 ' + T.mdone + '  ' + '⭐⭐⭐'.slice(0, stars); mis.noteUntil = performance.now() + 9000; again(mis.i === 5 ? 'jordan_done' : 'passed'); }
  function mLandStars() { return lastScore >= 80 ? 3 : lastScore >= 55 ? 2 : 1; }
  function mission(now, dt) { if (rep) return; if (!mis || !s || !ready) return; if (crashAt) { mis.touch = s.touch; return; } if (mis.done) { if (now > mis.noteUntil) mis = null; return; }
    var agl = s.alt - (groundH == null ? RW.elev : groundH), landed = s.touch !== mis.touch, okLand = landed && ap && ap.on && !s.belly && !F.wreck(s, ap), secs = (now - mis.t0) / 1000; if (landed) mis.touch = s.touch;
    function retry(to, why) { var keep = mis; misGo = true; try { go(to); } finally { misGo = false; } mis = keep; mis.touch = s.touch; mis.hold = 0; mNote(why || T.mfail, 3500); }
    if (mis.i === 0) { // the licence: five lessons, one after the other
      if (mis.step === 0) { mis.text = mTxt('الدرس 1 من 5: الإقلاع. زِد المحرك للآخر، ولما توصل ' + Math.round((s.vr || 75) * 3.6) + ' كم/س اسحب لفوق', 'Lesson 1 of 5: take-off. Full power, and at ' + Math.round((s.vr || 75) * 3.6) + ' km/h pull up'); if (!s.onGround && agl > 250) mNext(); }
      else if (mis.step === 1) { var want = (RWH / D + 90) % 360, off = Math.abs(((s.hdg / D - want) % 360 + 540) % 360 - 180); mis.text = mTxt('الدرس 2: لفّ يمين لاتجاه ' + Math.round(want) + '°', 'Lesson 2: turn right to heading ' + Math.round(want) + '°'); mis.hold = off < 9 ? mis.hold + dt : 0; if (mis.hold > 1.5) mNext(); }
      else if (mis.step === 2) { var okA = Math.abs(s.alt - 1500) < 80; mis.hold = okA ? mis.hold + dt : 0; mis.text = mTxt('الدرس 3: اطلع لارتفاع 1500 م وثبّت عليه 12 ثانية', 'Lesson 3: climb to 1500 m and hold it for 12 seconds') + (okA ? '  (' + Math.ceil(12 - mis.hold) + ')' : ''); if (mis.hold > 12) { mis.step = 3; retry(5, T.mnext); } }
      else if (mis.step === 3) { mis.text = mTxt('الدرس 4: الاقتراب. خلّي الماسة بالنص والأضواء أبيضين وأحمرين', 'Lesson 4: the approach. Keep the diamond centred and two lights white, two red'); if (ap && ap.dist < 2500 && !s.onGround) { if (Math.abs(ap.cross) < 110) mNext(); else retry(5); } if (landed) retry(5); }
      else { mis.text = mTxt('الدرس 5: الهبوط. خفّف المحرك وانزل بهدوء على المدرج', 'Lesson 5: the landing. Ease the power and settle onto the runway'); if (okLand) mWin(mLandStars()); else if (landed) { mis.step = 3; retry(5); } } }
    else if (mis.i === 1) { // six rings around the city, against the clock
      var r = RINGS[mis.step]; mis.tgt = { lat: r[0], lon: r[1], alt: RINGALT, r: 320 }; mis.text = mTxt('مرّ من الحلقة ' + (mis.step + 1) + ' من ' + RINGS.length, 'Fly through ring ' + (mis.step + 1) + ' of ' + RINGS.length) + '  •  ' + Math.floor(secs) + ' ' + mTxt('ث', 's');
      if (far(r[0], r[1]) < 320 && Math.abs(s.alt - RINGALT) < 220) { if (mis.step === RINGS.length - 1) mWin(secs < 170 ? 3 : secs < 240 ? 2 : 1); else { mis.step++; ping(); } }
      if (landed) retry(2); }
    else if (mis.i === 2) { // down below the level of the sea, and home again
      if (mis.step === 0) { mis.tgt = { lat: 31.56, lon: 35.48, alt: -150, r: 7000 }; mis.text = mTxt('طير للبحر الميت وانزل تحت مستوى سطح البحر (أقل من 0 م)', 'Fly to the Dead Sea and go below sea level (under 0 m)'); if (far(31.56, 35.48) < 9000 && s.alt < 0) mNext(mTxt('أنت الآن تحت مستوى سطح البحر', 'You are below the level of the sea')); }
      else { mis.tgt = { lat: RW.lat1, lon: RW.lon1, alt: RW.elev, r: 0 }; mis.text = mTxt('ارجع واهبط في مطار الملكة علياء', 'Fly back and land at Queen Alia') + '  •  ' + Math.floor(secs / 60) + ':' + ('0' + Math.floor(secs % 60)).slice(-2); if (okLand) mWin(secs < 420 ? 3 : secs < 600 ? 2 : 1); }
      if (landed && !okLand && mis.step === 1 && !(ap && ap.on)) mNote(mTxt('هذا مش المدرج', 'That is not the runway'), 3000); }
    else if (mis.i === 3) { // one landing in bad conditions; each try brings the next kind
      mis.text = [mTxt('اهبط مع ريح جانبية قوية من الشمال', 'Land in a strong wind from the side'), mTxt('اهبط في الضباب: اتبع الأضواء', 'Land in fog: follow the lights'), mTxt('اهبط بالليل', 'Land at night'), mTxt('مدرج قصير: المس أول المدرج ووقّف قبل ' + (mis.short || 0) + ' م', 'Short runway: touch down early and stop within ' + (mis.short || 0) + ' m')][mis.variant];
      if (mis.short) { var used = ap ? -ap.dist : 0; if (s.onGround && mis.down) mis.text += '  •  ' + Math.max(0, Math.round(mis.short - used)) + ' ' + T.m;
        if (okLand) mis.down = true; else if (landed) { startMission(3, true); mNote(T.mfail, 3000); }
        else if (mis.down && s.onGround && used > mis.short) { startMission(3, true); mNote(mTxt('طلعت عن آخر المدرج القصير', 'Ran past the end of the short runway'), 3500); }
        else if (mis.down && s.onGround && s.v < 3) mWin(used < mis.short - 300 ? 3 : used < mis.short - 120 ? 2 : 1); }
      else if (okLand) mWin(mLandStars()); else if (landed) { startMission(3, true); mNote(T.mfail, 3000); } }
    else if (mis.i === 5) { // round Jordan: Queen Alia to Marka, Marka to Aqaba, Aqaba home, a landing at each
      var leg = LEGS[mis.step], to = FIELDS[leg[1]], onIt = RW.id === to.id; mis.best = mis.best || [];
      mis.tgt = { lat: (to.lat1 + to.lat2) / 2, lon: (to.lon1 + to.lon2) / 2, alt: to.elev, r: 0 };
      if (mis.wait) { mis.text = mTxt('هبطت في ' + to.ar + ' ✓  وقّف الطيارة وبنكمّل', 'Landed at ' + to.en + ' ✓  stop the plane to go on'); if (s.onGround && s.v < 6 && !speaking()) { mis.wait = false; mis.step++; var keep2 = mis; misGo = true; try { go(LEGS[mis.step][2]); } finally { misGo = false; } mis = keep2; mis.touch = s.touch; mis.note = mTxt('الرحلة ' + (mis.step + 1) + ' من 3', 'Leg ' + (mis.step + 1) + ' of 3'); mis.noteUntil = performance.now() + 3000; again(mis.step === 1 ? 'leg_aqaba' : 'leg_home'); } }
      else { mis.text = mTxt('الرحلة ' + (mis.step + 1) + ' من 3: من ' + FIELDS[leg[0]].ar + ' إلى ' + to.ar + '. أقلع، اتبع السهم، واهبط هناك', 'Leg ' + (mis.step + 1) + ' of 3: ' + FIELDS[leg[0]].en + ' to ' + to.en + '. Take off, follow the arrow, and land there');
        if (okLand && onIt && flewLeg) { mis.best.push(Math.max(0, lastScore)); flewLeg = false; if (mis.step === LEGS.length - 1) { var avg = mis.best.reduce(function (a, b) { return a + b; }, 0) / mis.best.length; mWin(avg >= 75 ? 3 : avg >= 50 ? 2 : 1); } else { mis.wait = true; mNote(T.mnext, 2500); } }
        else if (landed && !s.onGround) { } else if (landed && okLand && !onIt && flewLeg) mNote(mTxt('هذا مش المطار المطلوب', 'That is not the airport asked for'), 3000); }
      if (!s.onGround && agl > 200) flewLeg = true; }
    else if (mis.i === 6) { // the landmarks: fly low over each, in any order; what has been seen is kept from one flight to the next
      var seen = 0, near = -1, nd = 1e12; if (mis.step === 0) { mis.step = 1; if (VISIT.every(function (q, k) { return visited[k]; })) visited = []; }
      VISIT.forEach(function (q, k) { if (visited[k]) { seen++; return; } var d = far(q[2], q[3]); if (d < nd) { nd = d; near = k; } });
      if (near >= 0 && nd < 900 && agl < 1300 && !s.onGround) { visited[near] = 1; seen++; try { localStorage.flyVisit = JSON.stringify(visited); } catch (e) {} ping();
        var st = seen >= VISIT.length ? 3 : seen >= 8 ? 2 : seen >= 4 ? 1 : 0; if (seen >= VISIT.length) { mWin(3); return; } if (st > (misStars[6] || 0)) { misStars[6] = st; try { localStorage.flyMis = JSON.stringify(misStars); } catch (e) {} }
        mNote('✓ ' + mTxt(VISIT[near][0], VISIT[near][1]) + '  (' + seen + ' / ' + VISIT.length + ')' + (st ? '  ' + '⭐⭐⭐'.slice(0, st) : ''), 4500); near = -1; }
      if (near >= 0) { mis.tgt = { lat: VISIT[near][2], lon: VISIT[near][3], alt: 0, r: 0 }; mis.text = mTxt('طِر فوق المعالم على ارتفاع منخفض: ' + seen + ' من ' + VISIT.length + '. الأقرب: ' + VISIT[near][0], 'Fly low over the landmarks: ' + seen + ' of ' + VISIT.length + '. Nearest: ' + VISIT[near][1]); } }
    else if (mis.i === 7) { // against the clock: off Marka's runway and down on Queen Alia's, as fast as it can be done without wrecking the plane
      if (mis.step === 0) { mis.t0 = now; secs = 0; if (s.thr > 0.2 || s.v > 3) mis.step = 1; } mis.tgt = { lat: (FIELDS[0].lat1 + FIELDS[0].lat2) / 2, lon: (FIELDS[0].lon1 + FIELDS[0].lon2) / 2, alt: FIELDS[0].elev, r: 0 };
      mis.text = mTxt('أقلع من ماركا واهبط في مطار الملكة علياء بأسرع وقت', 'Take off from Marka and land at Queen Alia as fast as you can') + '  •  ⏱ ' + clock(secs) + (raceBest ? '  •  ' + T.recordT + ' ' + clock(raceBest) : '');
      if (okLand && RW.id === 'OJAI' && mis.step === 1) { var rec = !raceBest || secs < raceBest; if (rec) { raceBest = secs; try { localStorage.flyRace = '' + Math.round(secs); } catch (e) {} } mWin(secs < 300 ? 3 : secs < 420 ? 2 : 1); mis.note = '⏱ ' + clock(secs) + (rec ? '  🏆 ' + T.recordT : '') + '  ' + '⭐⭐⭐'.slice(0, mis.stars); } }
    else if (mis.i === 8) { // the air show: two rolls, a loop, and a pass under Abdoun Bridge, in any order, against the clock
      var rl = Math.min(2, mis.roll || 0), lp = Math.min(1, mis.loop || 0), br = bridgeAt > mis.bridge0 ? 1 : 0; if (bridge) mis.tgt = br ? null : { lat: bridge.lat, lon: bridge.lon, alt: bridge.e + 20, r: 0 };
      mis.text = mTxt('لفّتين ' + rl + '/2  •  حلقة ' + lp + '/1  •  من تحت جسر عبدون ' + br + '/1', 'Two rolls ' + rl + '/2  •  a loop ' + lp + '/1  •  under Abdoun Bridge ' + br + '/1') + '  •  ⏱ ' + clock(secs);
      if (rl >= 2 && lp >= 1 && br) mWin(secs < 150 ? 3 : secs < 240 ? 2 : 1); else if (landed) { startMission(8, true); mNote(T.mfail, 3000); } }
    else { // one engine gone: little power, and a long way to the runway
      mis.text = mTxt('محرك معطّل! أقصى قوة 20%. وصّل المدرج واهبط', 'An engine has failed! 20% power at most. Reach the runway and land') + '  •  ' + (Math.max(0, ap ? ap.dist : 0) / 1000).toFixed(1) + ' ' + T.km;
      if (okLand) mWin(mLandStars()); else if (landed) { startMission(4); mNote(T.mfail, 3000); } }
  }
  function ping() { try { if (!AC || !sndOn) return; var o = AC.createOscillator(), g2 = AC.createGain(); o.frequency.value = 880; g2.gain.setValueAtTime(0.18, AC.currentTime); g2.gain.exponentialRampToValueAtTime(0.001, AC.currentTime + 0.35); o.connect(g2); g2.connect(AC.destination); o.start(); o.stop(AC.currentTime + 0.36); } catch (e) {} }
  function wrapText(g, t, w) { var words = t.split(' '), lines = [], cur = ''; words.forEach(function (x) { var n = cur ? cur + ' ' + x : x; if (g.measureText(n).width > w && cur) { lines.push(cur); cur = x; } else cur = n; }); if (cur) lines.push(cur); return lines; }
  function missionHud(g, W, H, u, gold, glass, now) { if (!mis) return;
    var x = 16 * u, y = 14 * u, w = 262 * u; g.font = 'bold ' + Math.round(13 * u) + 'px L, sans-serif'; var lines = mis.done ? [] : wrapText(g, mis.text || '', w - 20 * u).slice(0, 4), h = (30 + lines.length * 18 + (mis.tgt ? 26 : 0)) * u;
    g.fillStyle = 'rgba(8,16,36,.8)'; box(g, x, y, w, h, 12 * u); g.fill(); g.strokeStyle = gold; g.lineWidth = 2 * u; box(g, x, y, w, h, 12 * u); g.stroke();
    g.textAlign = AR ? 'right' : 'left'; var tx = AR ? x + w - 10 * u : x + 10 * u; g.fillStyle = gold; g.font = 'bold ' + Math.round(15 * u) + 'px L, sans-serif'; g.fillText('🎯 ' + (AR ? MIS[mis.i].ar : MIS[mis.i].en), tx, y + 16 * u);
    g.fillStyle = '#fff'; g.font = 'bold ' + Math.round(13 * u) + 'px L, sans-serif'; lines.forEach(function (ln, i) { g.fillText(ln, tx, y + (36 + i * 18) * u); });
    if (mis.tgt && !mis.done) { var t = mis.tgt, dkm = far(t.lat, t.lon) / 1000, brg = Math.atan2((t.lon * D - s.lon) * Math.cos(s.lat), t.lat * D - s.lat), ay = y + h - 15 * u;
      g.save(); g.translate(AR ? x + w - 22 * u : x + 22 * u, ay); g.rotate(brg - s.hdg); g.fillStyle = gold; g.beginPath(); g.moveTo(0, -10 * u); g.lineTo(7 * u, 8 * u); g.lineTo(0, 4 * u); g.lineTo(-7 * u, 8 * u); g.fill(); g.restore();
      g.fillStyle = '#fff'; g.fillText((dkm < 10 ? dkm.toFixed(1) : Math.round(dkm)) + ' ' + T.km + (t.r ? '   ' + (s.alt > t.alt + 150 ? '⬇' : s.alt < t.alt - 150 ? '⬆' : '✓') + ' ' + Math.round(t.alt) + ' ' + T.m : ''), AR ? x + w - 42 * u : x + 42 * u, ay);
      if (B.project && t.r) { var sp = B.project(t.lat * D, t.lon * D, t.alt), dist = Math.hypot(dkm * 1000, s.alt - t.alt); if (sp && sp[0] > 0 && sp[0] < 1 && sp[1] > 0 && sp[1] < 1) { var rr = F.clamp(t.r / Math.max(200, dist) * W * 0.55, 10 * u, H * 0.45);
          g.strokeStyle = 'rgba(242,193,78,.95)'; g.lineWidth = 5 * u; g.beginPath(); g.arc(sp[0] * W, sp[1] * H, rr, 0, 7); g.stroke(); g.strokeStyle = 'rgba(255,255,255,.7)'; g.lineWidth = 1.5 * u; g.beginPath(); g.arc(sp[0] * W, sp[1] * H, rr + 5 * u, 0, 7); g.stroke(); } } }
    if (mis.note && now < mis.noteUntil) { g.font = 'bold ' + Math.round(26 * u) + 'px L, sans-serif'; g.textAlign = 'center'; var nw = g.measureText(mis.note).width + 40 * u; g.fillStyle = 'rgba(8,16,36,.86)'; box(g, W / 2 - nw / 2, H * 0.27, nw, 54 * u, 14 * u); g.fill(); g.strokeStyle = gold; g.lineWidth = 2 * u; box(g, W / 2 - nw / 2, H * 0.27, nw, 54 * u, 14 * u); g.stroke(); g.fillStyle = '#fff'; g.fillText(mis.note, W / 2, H * 0.27 + 28 * u); }
  }

  /* ---- spoken commands: the TV's own speech recogniser listens while the flight is on, and a short phrase that names a control works it ---- */
  var voxOn = true, voxSaid = '', voxUntil = 0, voxAt = 0; try { voxOn = localStorage.flyVox !== '0'; } catch (e) {}
  var VOX = [[/اعاد|إعاد|لقط|replay/, function () { replay(); }], [/عجل|دولاب|دواليب|wheel|gear/, function () { kgear = !(s.gearWant > 0.5); }], [/قلاب|فلاب|flap/, function () { kflap = (s.flaps + 1) % 3; }], [/فرامل|فرمل|بريك|brake/, function () { kbrake = !kbrake; }],
    [/قمر|كابينه|cockpit/, function () { camMode = 1; }], [/كامير|camera/, nextCam], [/خريط|خارط|map/, function () { mapMode = (mapMode + 1) % 3; }], [/توازن|استقام|عدل|level/, function () { klevel = true; }],
    [/عرض|استعراض|show/, function () { startMission(8); }], [/سباق|قياسي|race/, function () { startMission(7); }], [/معالم|landmark/, function () { startMission(6); }], [/جرش|jerash/, function () { go(11); }], [/شوبك|shobak/, function () { go(12); }], [/خران|kharan/, function () { go(13); }], [/الاردن|مطارات|jordan/, function () { startMission(5); }], [/علم|ساري|flag/, function () { go(8); }], [/عجلون|ajloun/, function () { go(9); }], [/بترا|petra/, function () { go(10); }], [/مارك|marka/, function () { go(6); }], [/العقب|aqaba/, function () { go(7); }], [/رخص|licen/, function () { startMission(0); }], [/جول|tour/, function () { startMission(1); }], [/طوار|emergency/, function () { startMission(4); }], [/هبوط صعب|hard landing/, function () { startMission(3); }], [/رحل|trip/, function () { startMission(2); }],
    [/مقاتل|fighter|jet/, function () { setCraft(1); }], [/ركاب|airliner/, function () { setCraft(0); }], [/لف|دوران|roll/, function () { stunt('roll', 1); }], [/حلق|loop/, function () { stunt('loop', 1); }], [/طيار ال|الالي|autopilot/, function () { autoSet(); }], [/مطر|rain/, function () { wxMode = 3; }], [/ضباب|fog/, function () { wxMode = 4; }], [/عاصف|رعد|storm/, function () { wxMode = 6; }], [/غيوم|غيم|cloud/, function () { wxMode = 2; }], [/صافي|صحو|clear/, function () { wxMode = 1; }], [/غبار|dust/, function () { wxMode = 5; }], [/نهار|daytime/, function () { setTime(1); }], [/ليل|night/, function () { setTime(2); }], [/اقلاع|take ?off/, function () { go(0); }], [/هبوط|نزول|landing/, function () { go(5); }], [/عبدلي|بوليفارد|abdali/, function () { go(1); }], [/عبدون|abdoun/, function () { go(2); }], [/قلع|وسط البلد|citadel|downtown/, function () { go(3); }], [/البحر|الميت|dead sea/, function () { go(4); }],
    [/اقصى|فل|كامل|full/, function () { engine(1); }], [/اقوى|زود|زيد|اسرع|سرع|faster|more/, function () { engine(0.2); }], [/اخف|خفف|ابطا|هدي|slower|less/, function () { engine(-0.2); }], [/وقف المحرك|طفي|idle/, function () { engine(-1); }]];
  window.flyEar = function (on) { if (on) { voxSaid = T.hear; voxUntil = performance.now() + 6000; ping(); } else if (voxSaid === T.hear) voxUntil = 0; };
  window.flyHeard = function (text) { try { if (performance.now() - voxAt < 1500) return; if (!s) return;
      var t = ('' + text).toLowerCase().replace(/[ً-ْـ]/g, '').replace(/[أإآ]/g, 'ا').replace(/ة/g, 'ه').replace(/ى/g, 'ي').trim(); if (!t || t.split(/\s+/).length > 4) return;
      for (var i = 0; i < VOX.length; i++) if (VOX[i][0].test(t)) { VOX[i][1](); voxSaid = text; voxAt = performance.now(); voxUntil = voxAt + 2500; ping(); return; } } catch (e) {} };
  /* The moving map: real streets and place names under a plane that always points up the screen, so what is ahead on
     the map is ahead of the nose. The rim carries the compass; a gold line shows where the plane is really going. */
  var MAPURL = 'https://services.arcgisonline.com/ArcGIS/rest/services/World_Street_Map/MapServer/tile/';
  function tile(z, x, y) { var k = z + '/' + y + '/' + x, t = tiles[k]; if (t) { t.used = performance.now(); return t.ok ? t.img : null; }
    if (tileN > 90) { var old = null, ok2; for (ok2 in tiles) if (!old || tiles[ok2].used < tiles[old].used) old = ok2; delete tiles[old]; tileN--; }
    t = tiles[k] = { img: new Image(), ok: false, used: performance.now() }; tileN++; t.img.onload = function () { t.ok = true; }; t.img.src = MAPURL + k; return null; }
  function mapPaint(R, u, now) {
    var d = Math.ceil(R * 2); if (!mapCv) mapCv = document.createElement('canvas'); if (mapCv.width !== d) { mapCv.width = d; mapCv.height = d; }
    var g = mapCv.getContext('2d'), agl = groundH == null ? 2000 : s.alt - groundH, z = agl < 500 && s.v < 130 ? 13 : s.v > 170 ? 10 : 11, n = Math.pow(2, z) * 256;
    var px = (s.lon / D + 180) / 360 * n, py = (1 - Math.log(Math.tan(s.lat) + 1 / Math.cos(s.lat)) / Math.PI) / 2 * n, k = Math.max(1, R / 170);          // screen pixels per map pixel
    function at(lat, lon) { return [((lon / D + 180) / 360 * n - px) * k, ((1 - Math.log(Math.tan(lat) + 1 / Math.cos(lat)) / Math.PI) / 2 * n - py) * k]; }
    g.setTransform(1, 0, 0, 1, 0, 0); g.clearRect(0, 0, d, d); g.save(); g.beginPath(); g.arc(R, R, R - 1, 0, 7); g.clip(); g.fillStyle = '#e9e5dc'; g.fillRect(0, 0, d, d);
    g.translate(R, R); g.rotate(-s.hdg); var span = R / k, x0 = Math.floor((px - span) / 256), x1 = Math.floor((px + span) / 256), y0 = Math.floor((py - span) / 256), y1 = Math.floor((py + span) / 256), tx, ty, im;
    for (ty = y0; ty <= y1; ty++) for (tx = x0; tx <= x1; tx++) { im = tile(z, tx, ty); if (im) g.drawImage(im, (tx * 256 - px) * k, (ty * 256 - py) * k, 256 * k + 0.6, 256 * k + 0.6); }
    // the runway, the places of the list and the other aircraft
    var a = at(RW.lat1 * D, RW.lon1 * D), b = at(RW.lat2 * D, RW.lon2 * D); g.strokeStyle = '#1d2733'; g.lineWidth = 5 * u; g.beginPath(); g.moveTo(a[0], a[1]); g.lineTo(b[0], b[1]); g.stroke();
    g.font = 'bold ' + Math.round(11 * u) + 'px L, sans-serif'; g.textBaseline = 'middle'; g.textAlign = 'center';
    for (var i = 0; i < SPOTS.length; i++) { if (SPOTS[i].land || SPOTS[i].final) continue; var q = at(SPOTS[i].lat * D, SPOTS[i].lon * D); if (Math.hypot(q[0], q[1]) > R) continue; g.fillStyle = '#c0392b'; g.beginPath(); g.arc(q[0], q[1], 4.5 * u, 0, 7); g.fill(); g.strokeStyle = '#fff'; g.lineWidth = 1.5 * u; g.stroke(); }
    if (mis && mis.tgt) { var mq = at(mis.tgt.lat * D, mis.tgt.lon * D), ml = Math.hypot(mq[0], mq[1]); if (ml > R - 12 * u) { mq[0] *= (R - 12 * u) / ml; mq[1] *= (R - 12 * u) / ml; } g.fillStyle = '#f2c14e'; g.strokeStyle = '#1b2230'; g.lineWidth = 2.5 * u; g.beginPath(); g.arc(mq[0], mq[1], 8 * u, 0, 7); g.fill(); g.stroke(); }
    for (var oi = 0; oi < others.length; oi++) { var op = otherAt(others[oi], now), o = at(op[0], op[1]); if (Math.hypot(o[0], o[1]) > R) continue; g.save(); g.translate(o[0], o[1]); g.rotate(others[oi].trk); g.fillStyle = '#0b63c5'; g.beginPath(); g.moveTo(0, -7 * u); g.lineTo(5 * u, 6 * u); g.lineTo(-5 * u, 6 * u); g.fill(); g.restore(); }
    g.restore(); g.save(); g.beginPath(); g.arc(R, R, R - 1, 0, 7); g.clip();
    // where the plane is really going, when the wind pushes it off its nose
    if (s.track != null && s.gs > 20) { g.save(); g.translate(R, R); g.rotate(s.track - s.hdg); g.strokeStyle = '#d4a017'; g.lineWidth = 2.5 * u; g.setLineDash([7 * u, 5 * u]); g.beginPath(); g.moveTo(0, -16 * u); g.lineTo(0, -R); g.stroke(); g.restore(); }
    // the plane, always nose up
    g.translate(R, R); var w = 11 * u; g.fillStyle = '#16202b'; g.strokeStyle = '#fff'; g.lineWidth = 2 * u; g.beginPath(); g.moveTo(0, -w * 1.5); g.lineTo(w * 0.28, -w * 0.4); g.lineTo(w * 1.3, w * 0.35); g.lineTo(w * 1.3, w * 0.7); g.lineTo(w * 0.28, w * 0.35); g.lineTo(w * 0.2, w * 1.1); g.lineTo(w * 0.6, w * 1.45); g.lineTo(w * 0.6, w * 1.7); g.lineTo(0, w * 1.45);
    g.lineTo(-w * 0.6, w * 1.7); g.lineTo(-w * 0.6, w * 1.45); g.lineTo(-w * 0.2, w * 1.1); g.lineTo(-w * 0.28, w * 0.35); g.lineTo(-w * 1.3, w * 0.7); g.lineTo(-w * 1.3, w * 0.35); g.lineTo(-w * 0.28, -w * 0.4); g.closePath(); g.stroke(); g.fill(); g.restore();
    mapCv.kmR = span * 40075 * Math.cos(s.lat) / n;          // how many km the circle's radius covers
  }
  function navMap(g, cx, cy, R, u, gold, now) {
    if (!mapCv || now - mapAt > 110 || mapCv.width !== Math.ceil(R * 2)) { mapAt = now; try { mapPaint(R, u, now); } catch (e) { return; } }
    g.drawImage(mapCv, cx - R, cy - R); g.strokeStyle = '#1b2230'; g.lineWidth = 9 * u; g.beginPath(); g.arc(cx, cy, R, 0, 7); g.stroke(); g.strokeStyle = 'rgba(255,255,255,.8)'; g.lineWidth = 1.5 * u; g.beginPath(); g.arc(cx, cy, R + 4.5 * u, 0, 7); g.stroke();
    g.save(); g.translate(cx, cy); g.rotate(-s.hdg); g.textAlign = 'center'; g.textBaseline = 'middle'; g.font = 'bold ' + Math.round(13 * u) + 'px L, sans-serif';
    for (var q = 0; q < 4; q++) { g.save(); g.rotate(q * 90 * D); g.fillStyle = '#1b2230'; g.beginPath(); g.arc(0, -R, 10 * u, 0, 7); g.fill(); g.fillStyle = q ? '#fff' : '#ff6b5e'; g.fillText([T.N, T.E, T.S, T.W][q], 0, -R + 1 * u); g.restore(); }
    g.restore(); g.fillStyle = gold; g.beginPath(); g.moveTo(cx, cy - R + 8 * u); g.lineTo(cx - 6 * u, cy - R - 3 * u); g.lineTo(cx + 6 * u, cy - R - 3 * u); g.fill();
    var hd = ((s.hdg / D) % 360 + 360) % 360, names = T.dirs, txt = ('00' + Math.round(hd) % 360).slice(-3) + '°  ' + names[Math.round(hd / 45) % 8];
    g.font = 'bold ' + Math.round(14 * u) + 'px L, sans-serif'; g.textAlign = 'center'; var tw = g.measureText(txt).width + 16 * u; g.fillStyle = 'rgba(8,16,36,.82)'; g.fillRect(cx - tw / 2, cy + R - 30 * u, tw, 22 * u); g.fillStyle = '#fff'; g.fillText(txt, cx, cy + R - 18 * u);
    g.font = Math.round(10 * u) + 'px L, sans-serif'; g.textAlign = 'center'; var st = (mapCv.kmR < 10 ? mapCv.kmR.toFixed(1) : Math.round(mapCv.kmR)) + ' ' + T.km + ' · Esri', sw = g.measureText(st).width + 8 * u; g.fillStyle = 'rgba(255,255,255,.7)'; g.fillRect(cx - sw / 2, cy - R * 0.66 - 7 * u, sw, 14 * u); g.fillStyle = '#1b2230'; g.fillText(st, cx, cy - R * 0.66);
  }
  function dial(g, x, y, r, u, label, val, lo, hi, text, warn) {
    g.fillStyle = '#0b0d10'; g.beginPath(); g.arc(x, y, r, 0, 7); g.fill(); g.strokeStyle = '#3a3f46'; g.lineWidth = 3 * u; g.stroke();
    g.strokeStyle = 'rgba(255,255,255,.75)'; g.lineWidth = 2 * u; for (var i = 0; i <= 10; i++) { var a = (-225 + i * 27) * D; g.beginPath(); g.moveTo(x + Math.cos(a) * r * 0.86, y + Math.sin(a) * r * 0.86); g.lineTo(x + Math.cos(a) * r * (i % 5 ? 0.76 : 0.68), y + Math.sin(a) * r * (i % 5 ? 0.76 : 0.68)); g.stroke(); }
    var k = F.clamp((val - lo) / (hi - lo), 0, 1), an = (-225 + k * 270) * D; g.strokeStyle = warn ? '#ff5a4f' : '#ffb02e'; g.lineWidth = 4 * u; g.beginPath(); g.moveTo(x, y); g.lineTo(x + Math.cos(an) * r * 0.78, y + Math.sin(an) * r * 0.78); g.stroke();
    g.fillStyle = '#c9d2de'; g.beginPath(); g.arc(x, y, r * 0.09, 0, 7); g.fill();
    g.textAlign = 'center'; g.fillStyle = warn ? '#ff8a80' : '#fff'; g.font = 'bold ' + Math.round(r * 0.36) + 'px L, sans-serif'; g.fillText(text, x, y + r * 0.42); g.fillStyle = '#9fb0c6'; g.font = Math.round(r * 0.2) + 'px L, sans-serif'; g.fillText(label, x, y - r * 0.38);
  }
  function cockpit(g, W, H, u, glass, gold) {
    var top = H * 0.60, body = '#191b1f', edge = '#2b2f36';
    // two front windows meeting at an angle on the centre post, as on a real airliner, with a smaller window at each side
    g.fillStyle = body;
    g.beginPath(); g.moveTo(0, 0); g.lineTo(W, 0); g.lineTo(W, H * 0.10); g.lineTo(W * 0.80, H * 0.085); g.lineTo(W / 2, H * 0.015); g.lineTo(W * 0.20, H * 0.085); g.lineTo(0, H * 0.10); g.fill();          // the brow, a shallow V
    g.beginPath(); g.moveTo(W / 2 - 7 * u, 0); g.lineTo(W / 2 + 7 * u, 0); g.lineTo(W / 2 + 17 * u, top); g.lineTo(W / 2 - 17 * u, top); g.fill();          // the centre post, wider toward the pilot
    g.beginPath(); g.moveTo(W * 0.215, H * 0.07); g.lineTo(W * 0.245, H * 0.07); g.lineTo(W * 0.165, top); g.lineTo(W * 0.125, top); g.fill(); g.beginPath(); g.moveTo(W * 0.785, H * 0.07); g.lineTo(W * 0.755, H * 0.07); g.lineTo(W * 0.835, top); g.lineTo(W * 0.875, top); g.fill();
    g.beginPath(); g.moveTo(0, top * 0.70); g.lineTo(W * 0.14, top); g.lineTo(0, top); g.fill(); g.beginPath(); g.moveTo(W, top * 0.70); g.lineTo(W * 0.86, top); g.lineTo(W, top); g.fill();          // the side sills rise toward the back
    g.fillRect(0, 0, W * 0.012, top); g.fillRect(W * 0.988, 0, W * 0.012, top);
    g.strokeStyle = edge; g.lineWidth = 2 * u; g.beginPath(); g.moveTo(W * 0.20, H * 0.085); g.lineTo(W / 2, H * 0.015); g.lineTo(W * 0.80, H * 0.085); g.stroke();
    // the shield, curved over the panel, and the panel under it
    g.beginPath(); g.moveTo(0, top + 6 * u); g.quadraticCurveTo(W / 2, top - 30 * u, W, top + 6 * u); g.lineTo(W, H); g.lineTo(0, H); g.closePath(); g.fillStyle = body; g.fill();
    g.strokeStyle = edge; g.lineWidth = 3 * u; g.beginPath(); g.moveTo(0, top + 6 * u); g.quadraticCurveTo(W / 2, top - 30 * u, W, top + 6 * u); g.stroke();
    var by = top + 10 * u; g.fillStyle = '#23262c'; g.fillRect(W * 0.04, by, W * 0.92, 34 * u);
    // the row of square lit buttons: wheels, flaps, brakes, sound and the autopilot's light among them
    var lit = ['#27d17c', '#27d17c', '#3b8cff', '#27d17c', '#3b8cff', '#ffb02e', '#27d17c', '#3b8cff', '#27d17c', '#27d17c', '#3b8cff', '#27d17c'], on = [s.gear > 0.9, s.gear > 0.9, s.flapPos > 0.5, s.flapPos > 1.5, s.level > 0, s.brake, true, true, !s.stall, !s.over, sndOn, ready];
    for (var i = 0; i < lit.length; i++) { var bx = W * 0.07 + i * (W * 0.86 / lit.length) + (i >= 6 ? W * 0.012 : -W * 0.012); g.fillStyle = on[i] ? lit[i] : '#34383f'; g.fillRect(bx, by + 7 * u, 22 * u, 20 * u); g.strokeStyle = '#0c0d10'; g.lineWidth = 2 * u; g.strokeRect(bx, by + 7 * u, 22 * u, 20 * u); }
    var py = by + 40 * u, ph = H - py; g.fillStyle = '#0f1114'; g.fillRect(W * 0.03, py, W * 0.94, ph); g.strokeStyle = edge; g.strokeRect(W * 0.03, py, W * 0.94, ph);
    var r = Math.min(ph * 0.42, W * 0.058), cy = py + ph * 0.5, hd = ((s.hdg / D) % 360 + 360) % 360;
    dial(g, W * 0.115, cy, r, u, T.kmh, s.v * 3.6, 0, 1100, '' + Math.round(s.v * 3.6), s.stall || s.over);
    dial(g, W * 0.60, cy, r, u, T.m, s.alt % 1000, 0, 1000, '' + Math.round(s.alt), false);
    dial(g, W * 0.725, cy, r, u, '±', s.vs, -30, 30, (s.vs >= 0 ? '+' : '−') + Math.abs(s.vs).toFixed(1), s.vs < -12);
    dial(g, W * 0.85, cy, r, u, T.thr, s.thr * 100, 0, 100, Math.round(s.thr * 100) + '%', false);
    // the attitude ball, large, in front of the pilot
    var ax = W * 0.255, ar = r * 1.18; g.save(); g.beginPath(); g.arc(ax, cy, ar, 0, 7); g.clip(); g.translate(ax, cy); g.rotate(-s.roll); var off = F.clamp(s.show / (30 * D), -1, 1) * ar;
    g.fillStyle = '#3d8fe0'; g.fillRect(-ar * 2, -ar * 2 + off, ar * 4, ar * 2); g.fillStyle = '#8a5a2b'; g.fillRect(-ar * 2, off, ar * 4, ar * 2); g.strokeStyle = '#fff'; g.lineWidth = 2.5 * u; g.beginPath(); g.moveTo(-ar * 2, off); g.lineTo(ar * 2, off); g.stroke();
    g.lineWidth = 1.5 * u; g.font = Math.round(ar * 0.16) + 'px L, sans-serif'; g.fillStyle = '#fff'; g.textAlign = 'left'; for (var k = -3; k <= 3; k++) if (k) { var yy = off - k * ar / 3; g.beginPath(); g.moveTo(-ar * 0.28, yy); g.lineTo(ar * 0.28, yy); g.stroke(); g.fillText('' + Math.abs(k) * 10, ar * 0.33, yy); }
    g.restore(); g.strokeStyle = gold; g.lineWidth = 4 * u; g.beginPath(); g.moveTo(ax - ar * 0.6, cy); g.lineTo(ax - ar * 0.2, cy); g.lineTo(ax, cy + ar * 0.13); g.lineTo(ax + ar * 0.2, cy); g.lineTo(ax + ar * 0.6, cy); g.stroke(); g.strokeStyle = '#3a3f46'; g.lineWidth = 3 * u; g.beginPath(); g.arc(ax, cy, ar, 0, 7); g.stroke();
    // the map display, turning under the plane like the compass card it replaces
    if (mapMode < 2) navMap(g, W * 0.43, cy, r * 1.12, u, gold, performance.now());
    g.textBaseline = 'middle';
  }
  function hud() {
    var now = performance.now(), cv = $('hud'), g = cv.getContext('2d'), W = cv.width, H = cv.height, u = H / 540, f = function (px, bold) { g.font = (bold ? 'bold ' : '') + Math.round(px * u) + 'px L, sans-serif'; };
    g.clearRect(0, 0, W, H); g.textBaseline = 'middle';
    if (view.rain > 0) { var rn = Math.round(70 * view.rain), sl = F.clamp(s.v / 120, 0.2, 1.4); g.strokeStyle = 'rgba(210,225,240,' + (0.28 + 0.2 * view.rain) + ')'; g.lineWidth = 1.4 * H / 540; g.beginPath();          // rain, streaking back faster the faster the plane flies
      for (var ri = 0; ri < rn; ri++) { var rx = ((ri * 7919 + now * 0.9 * (1 + (ri % 5) * 0.13)) % (W * 1.2)) - W * 0.1, ry = ((ri * 104729 + now * (0.5 + sl * 0.5) * (1 + (ri % 7) * 0.09)) % (H * 1.1)) - H * 0.05, ln = (14 + (ri % 4) * 6) * H / 540; g.moveTo(rx, ry); g.lineTo(rx - ln * sl * 0.9, ry + ln); } g.stroke(); }
    if (flashAt && now - flashAt < 260) { g.fillStyle = 'rgba(235,240,255,' + (0.55 * (1 - (now - flashAt) / 260)) + ')'; g.fillRect(0, 0, W, H); }
    birdsHud(g, W, H, H / 540, now);
    var glass = 'rgba(8,16,36,.62)', line = 'rgba(255,255,255,.9)', gold = '#f2c14e';
    var pit = camMode === 1; if (pit) cockpit(g, W, H, u, glass, gold);
    if (!pit) {
    // heading tape
    var hd = s.hdg / D, tw = 380 * u, tx = W / 2 - tw / 2, ty = 16 * u, th = 46 * u;
    if (!lean) {
    g.fillStyle = glass; box(g, tx, ty, tw, th, 10 * u); g.fill(); g.save(); box(g, tx, ty, tw, th, 10 * u); g.clip();
    g.strokeStyle = line; g.fillStyle = '#fff'; g.lineWidth = 2 * u; g.textAlign = 'center'; f(15, true);
    for (var a = Math.floor((hd - 50) / 10) * 10; a <= hd + 50; a += 10) { var x = W / 2 + (a - hd) * (tw / 90), n = ((a % 360) + 360) % 360;
      g.beginPath(); g.moveTo(x, ty + th); g.lineTo(x, ty + th - (n % 30 === 0 ? 14 : 8) * u); g.stroke();
      if (n % 30 === 0) g.fillText(n === 0 ? T.N : n === 90 ? T.E : n === 180 ? T.S : n === 270 ? T.W : '' + n / 10, x, ty + 16 * u); }
    g.restore();
    g.fillStyle = gold; g.beginPath(); g.moveTo(W / 2, ty + th + 2 * u); g.lineTo(W / 2 - 9 * u, ty + th + 14 * u); g.lineTo(W / 2 + 9 * u, ty + th + 14 * u); g.fill(); }
    var hy0 = lean ? 16 * u : ty + th + 16 * u, hn = Math.round(((hd % 360) + 360) % 360) % 360, hw = lean ? ' ' + [T.N, T.E, T.S, T.W][Math.round(hn / 90) % 4] : '';
    g.fillStyle = glass; box(g, W / 2 - (lean ? 62 : 46) * u, hy0, (lean ? 124 : 92) * u, 34 * u, 8 * u); g.fill(); g.fillStyle = '#fff'; g.textAlign = 'center'; f(22, true); g.fillText(('00' + hn).slice(-3) + '°' + hw, W / 2, hy0 + 18 * u);
    // speed, left; height above the sea, right
    function gauge(x, big, small, warn) { g.fillStyle = glass; box(g, x, H * 0.36, 150 * u, 92 * u, 14 * u); g.fill(); g.strokeStyle = warn ? '#ff5a4f' : 'rgba(255,255,255,.35)'; g.lineWidth = (warn ? 4 : 2) * u; box(g, x, H * 0.36, 150 * u, 92 * u, 14 * u); g.stroke();
      g.textAlign = 'center'; g.fillStyle = warn ? '#ff8a80' : '#fff'; f(42, true); g.fillText(big, x + 75 * u, H * 0.36 + 38 * u); g.fillStyle = gold; f(17, true); g.fillText(small, x + 75 * u, H * 0.36 + 74 * u); }
    gauge(26 * u, '' + Math.round(s.v * 3.6), T.kmh, s.stall);
    gauge(W - 176 * u, '' + Math.round(s.alt), T.m, false);
    var hint = s.onGround && s.thr > 0.2 && s.vr ? '🛫 ' + T.rot + ' ' + Math.round(s.vr * 3.6) : ap && ap.show && !s.onGround ? '🛬 ' + T.vref + ' ' + Math.round(s.vstall * 1.3 * 3.6) : '';
    if (hint) { var okV = s.onGround ? s.v >= s.vr : Math.abs(s.v - s.vstall * 1.3) < 7; g.fillStyle = glass; box(g, 26 * u, H * 0.36 + 98 * u, 150 * u, 30 * u, 10 * u); g.fill(); f(13, true); g.textAlign = 'center'; g.fillStyle = okV ? '#7dffa8' : '#ffd36b'; g.fillText(hint, 101 * u, H * 0.36 + 114 * u); }
    var aglNow = groundH == null ? null : Math.max(0, s.alt - groundH - F.GEAR);
    if (aglNow != null && aglNow < 600 && !s.onGround) { g.fillStyle = glass; box(g, W - 176 * u, H * 0.36 + 98 * u, 150 * u, 34 * u, 10 * u); g.fill(); f(16, true); g.textAlign = 'center'; g.fillStyle = aglNow < 60 ? '#ffd36b' : '#fff'; g.fillText(T.agl + ' ' + Math.round(aglNow) + ' ' + T.m, W - 101 * u, H * 0.36 + 116 * u); }
    f(13, true); g.textAlign = 'right'; g.fillStyle = s.vs < -12 ? '#ff8a80' : '#d7ffe6'; if (!lean) g.fillText((s.vs >= 0 ? '+' : '−') + Math.abs(s.vs).toFixed(1), W - 204 * u, H * 0.36 + 46 * u);
    // climbing or sinking, beside the height
    var vsx = W - 196 * u, vy = H * 0.36 + 46 * u, vl = F.clamp(s.vs / 25, -1, 1) * 40 * u; g.strokeStyle = 'rgba(255,255,255,.4)'; g.lineWidth = 3 * u; g.beginPath(); g.moveTo(vsx, vy - 42 * u); g.lineTo(vsx, vy + 42 * u); g.stroke();
    g.strokeStyle = s.vs < -12 ? '#ff5a4f' : '#6fe39a'; g.lineWidth = 7 * u; g.beginPath(); g.moveTo(vsx, vy); g.lineTo(vsx, vy - vl); g.stroke();
    // the artificial horizon
    var cx = 104 * u, cy = H - 108 * u, r = 70 * u; g.save(); g.beginPath(); g.arc(cx, cy, r, 0, 7); g.clip();
    g.translate(cx, cy); g.rotate(-s.roll); var off = F.clamp(s.show / (30 * D), -1, 1) * r;
    g.fillStyle = '#3d8fe0'; g.fillRect(-r * 2, -r * 2 + off, r * 4, r * 2); g.fillStyle = '#8a5a2b'; g.fillRect(-r * 2, off, r * 4, r * 2);
    g.strokeStyle = '#fff'; g.lineWidth = 2.5 * u; g.beginPath(); g.moveTo(-r * 2, off); g.lineTo(r * 2, off); g.stroke();
    g.lineWidth = 1.5 * u; for (var k = -2; k <= 2; k++) if (k) { var yy = off - k * r / 3; g.beginPath(); g.moveTo(-r * 0.25, yy); g.lineTo(r * 0.25, yy); g.stroke(); }
    g.restore(); g.strokeStyle = gold; g.lineWidth = 4 * u; g.beginPath(); g.moveTo(cx - r * 0.62, cy); g.lineTo(cx - r * 0.2, cy); g.lineTo(cx, cy + r * 0.14); g.lineTo(cx + r * 0.2, cy); g.lineTo(cx + r * 0.62, cy); g.stroke();
    g.strokeStyle = 'rgba(255,255,255,.8)'; g.lineWidth = 3 * u; g.beginPath(); g.arc(cx, cy, r, 0, 7); g.stroke();
    // the throttle
    var bx = W - 60 * u, by = H - 178 * u, bh = 140 * u; g.fillStyle = glass; box(g, bx - 8 * u, by - 26 * u, 44 * u, bh + 40 * u, 10 * u); g.fill();
    g.fillStyle = 'rgba(255,255,255,.18)'; g.fillRect(bx, by, 28 * u, bh); g.fillStyle = s.thr > 0.9 ? '#ff8a3d' : '#6fe39a'; g.fillRect(bx, by + bh * (1 - s.thr), 28 * u, bh * s.thr);
    g.fillStyle = '#fff'; f(13, true); g.textAlign = 'center'; g.fillText(Math.round(s.thr * 100) + '%', bx + 14 * u, by - 12 * u);
    // wheels, flaps and brakes, at the bottom
    var gMove = s.gear > 0.02 && s.gear < 0.98, gShow = !lean || s.onGround || gMove || (ap && ap.show) || (aglNow != null && aglNow < 500) || now < gearUntil; if (s.flaps !== flapSeen || (s.gearWant > 0.5) !== gearSeen) { flapSeen = s.flaps; gearSeen = s.gearWant > 0.5; gearUntil = now + 6000; }
    if (gShow) {
    var px = W / 2 - 150 * u, py = H - 74 * u; g.fillStyle = glass; box(g, px, py, 300 * u, 52 * u, 12 * u); g.fill(); f(14, true); g.textAlign = 'center'; g.fillStyle = '#fff';
    g.fillText(T.gear, px + 52 * u, py + 14 * u); g.fillText(T.flaps, px + 152 * u, py + 14 * u);
    for (var i = 0; i < 3; i++) { g.beginPath(); g.arc(px + (32 + i * 20) * u, py + 36 * u, 7 * u, 0, 7); var moving = s.gear > 0.02 && s.gear < 0.98;
      if (moving) { g.fillStyle = '#ffb02e'; g.fill(); } else if (s.gear >= 0.98) { g.fillStyle = '#39d353'; g.fill(); } else { g.strokeStyle = 'rgba(255,255,255,.6)'; g.lineWidth = 2 * u; g.stroke(); }
      g.fillStyle = i < Math.round(s.flapPos) ? gold : 'rgba(255,255,255,.22)'; if (i < 2) g.fillRect(px + (126 + i * 28) * u, py + 29 * u, 22 * u, 13 * u); }
    g.fillStyle = s.brake ? '#ff5a4f' : 'rgba(255,255,255,.25)'; f(15, true); g.fillText(T.brake, px + 250 * u, py + 27 * u); }
    if (mapMode === 0) navMap(g, W - 172 * u, H - 104 * u, 84 * u, u, gold, now); else if (mapMode === 1) navMap(g, W - 236 * u, H - 168 * u, 148 * u, u, gold, now);
    }
    // coming in to land: four lights (two white and two red is right), the runway's side, and how far it is
    if (ap && ap.show && !s.onGround && ap.dist > -300) { var ax = W / 2 - 150 * u, ay = 122 * u; g.fillStyle = glass; box(g, ax, ay, 300 * u, 62 * u, 12 * u); g.fill();
      for (var j = 0; j < 4; j++) { g.beginPath(); g.arc(ax + (26 + j * 24) * u, ay + 20 * u, 9 * u, 0, 7); g.fillStyle = j < 4 - ap.lights ? '#ff4336' : '#ffffff'; g.fill(); }
      g.fillStyle = '#fff'; f(16, true); g.textAlign = 'center'; g.fillText(T.rwy + ' ' + (Math.max(0, ap.dist) / 1000).toFixed(1) + ' ' + T.km, ax + 212 * u, ay + 20 * u);
      var lx0 = ax + 24 * u, lw = 252 * u, ly = ay + 46 * u; g.strokeStyle = 'rgba(255,255,255,.5)'; g.lineWidth = 2 * u; g.beginPath(); g.moveTo(lx0, ly); g.lineTo(lx0 + lw, ly); g.moveTo(lx0 + lw / 2, ly - 8 * u); g.lineTo(lx0 + lw / 2, ly + 8 * u); g.stroke();
      var dx = lx0 + lw / 2 - F.clamp(ap.cross / 500, -1, 1) * lw / 2; g.fillStyle = Math.abs(ap.cross) < 40 ? '#39d353' : gold; g.beginPath(); g.moveTo(dx, ly - 9 * u); g.lineTo(dx + 9 * u, ly); g.lineTo(dx, ly + 9 * u); g.lineTo(dx - 9 * u, ly); g.fill(); }
    // the other aircraft in the real sky: a mark where each is, with its name, its height and how far it is
    if (B.project) for (var oi = 0; oi < others.length; oi++) { var oa = others[oi], op = otherAt(oa, now), dkm = Math.hypot((op[0] - s.lat) * 6371, (op[1] - s.lon) * 6371 * Math.cos(s.lat)); if (dkm > (lean ? 20 : 120)) continue;
      var sp = B.project(op[0], op[1], op[2]); if (!sp || sp[0] < 0.02 || sp[0] > 0.98 || sp[1] < (lean ? 0.17 : 0.06) || sp[1] > 0.9) continue; var ox = sp[0] * W, oy = sp[1] * H;
      g.strokeStyle = dkm < 8 ? '#ffd36b' : 'rgba(140,230,255,.95)'; g.lineWidth = 2 * u; g.beginPath(); g.moveTo(ox, oy - 8 * u); g.lineTo(ox + 8 * u, oy); g.lineTo(ox, oy + 8 * u); g.lineTo(ox - 8 * u, oy); g.closePath(); g.stroke();
      f(12, true); g.textAlign = 'left'; var ot = lean ? oa.name + '  ' + dkm.toFixed(0) + ' ' + T.km : oa.name + '  ' + Math.round(op[2] / 10) * 10 + ' ' + T.m + '  ' + (dkm < 10 ? dkm.toFixed(1) : Math.round(dkm)) + ' ' + T.km, ow = g.measureText(ot).width + 10 * u;
      g.fillStyle = 'rgba(8,16,36,.55)'; g.fillRect(ox + 12 * u, oy - 10 * u, ow, 20 * u); g.fillStyle = '#e8f7ff'; g.fillText(ot, ox + 17 * u, oy + 1 * u); }
    // the wind where the plane is: an arrow the way it blows, as the pilot sees it, and its strength
    if ((env.w || (env.aloft && env.aloft.length)) && (!lean || (mis && mis.wind) || (ap && ap.show && wind.spd > 4))) { var wx0 = 26 * u, wy0 = H * 0.36 - 58 * u; g.fillStyle = glass; box(g, wx0, wy0, 150 * u, 48 * u, 12 * u); g.fill();
      g.save(); g.translate(wx0 + 26 * u, wy0 + 24 * u); g.rotate((wind.dir + 180) * D - s.hdg); g.strokeStyle = '#9fe0ff'; g.fillStyle = '#9fe0ff'; g.lineWidth = 3 * u;
      if (wind.spd > 0.5) { g.beginPath(); g.moveTo(0, 13 * u); g.lineTo(0, -9 * u); g.stroke(); g.beginPath(); g.moveTo(0, -15 * u); g.lineTo(6 * u, -6 * u); g.lineTo(-6 * u, -6 * u); g.fill(); } else { g.beginPath(); g.arc(0, 0, 5 * u, 0, 7); g.stroke(); }
      g.restore(); f(15, true); g.textAlign = 'left'; g.fillStyle = '#fff'; g.fillText(Math.round(wind.spd * 3.6) + ' ' + T.kmh, wx0 + 50 * u, wy0 + 16 * u);
      f(12, false); g.fillStyle = 'rgba(255,255,255,.8)'; g.fillText(T.wind + ' ' + ('00' + Math.round(wind.dir) % 360).slice(-3) + '°', wx0 + 50 * u, wy0 + 35 * u); }
    if (crashAt) { var ct = (now - crashAt) / 1000, cx0 = W / 2, cy0 = H * (pit ? 0.34 : 0.55), q, rr0;          // the wreck burns: a flash, a ball of fire that swells and darkens, smoke rising off it, and pieces thrown out
      if (ct < 0.18) { g.fillStyle = 'rgba(255,250,225,' + (0.95 - ct * 5) + ')'; g.fillRect(0, 0, W, H); }
      for (q = 0; q < 16; q++) { var an0 = q * 2.39996, grow = Math.min(1, ct / 0.9), dr = (30 + (q * 37 % 80)) * u * grow * 1.9, bx0 = cx0 + Math.cos(an0) * dr, by0 = cy0 + Math.sin(an0) * dr * 0.55 - ct * 26 * u * (1 + q % 3); rr0 = (44 + q * 5 % 50) * u * (0.4 + grow) * (1 + ct * 0.25);
        var heat = Math.max(0, 1 - ct / (1.9 + (q % 4) * 0.5)), gr = g.createRadialGradient(bx0, by0, 0, bx0, by0, rr0); gr.addColorStop(0, 'rgba(' + Math.round(60 + 195 * heat) + ',' + Math.round(50 + 180 * heat * heat) + ',' + Math.round(40 + 60 * heat * heat * heat) + ',' + Math.max(0, 0.92 - ct * 0.17) + ')'); gr.addColorStop(1, 'rgba(30,26,24,0)');
        g.fillStyle = gr; g.beginPath(); g.arc(bx0, by0, rr0, 0, 7); g.fill(); }
      g.strokeStyle = 'rgba(40,36,34,' + Math.max(0, 1 - ct / 1.6) + ')'; g.lineWidth = 3 * u; for (q = 0; q < 12; q++) { var an1 = q * 0.52 + 0.3, d1 = ct * (150 + q * 23 % 120) * u, px1 = cx0 + Math.cos(an1) * d1, py1 = cy0 - Math.abs(Math.sin(an1)) * d1 * 0.8 + ct * ct * 90 * u; g.beginPath(); g.moveTo(px1, py1); g.lineTo(px1 + Math.cos(an1 * 3) * 9 * u, py1 + Math.sin(an1 * 3) * 9 * u); g.stroke(); } }
    if (smoke && now - smoke.t < 2200 && B.project) { var sk = (now - smoke.t) / 2200, sp0 = B.project(smoke.lat, smoke.lon, smoke.alt + 1.5); if (sp0 && sp0[0] > 0 && sp0[0] < 1 && sp0[1] > 0 && sp0[1] < 1) for (var si = 0; si < 9; si++) {
        var sr = (10 + si * 5 + sk * 60) * u * smoke.k, sx = sp0[0] * W + ((si * 37) % 50 - 25) * u * (0.6 + sk * 2), sy = sp0[1] * H - sk * (22 + si * 7) * u, sg = g.createRadialGradient(sx, sy, 0, sx, sy, sr);
        sg.addColorStop(0, 'rgba(225,225,222,' + (0.5 * (1 - sk)) + ')'); sg.addColorStop(1, 'rgba(200,200,198,0)'); g.fillStyle = sg; g.beginPath(); g.arc(sx, sy, sr, 0, 7); g.fill(); } }
    if (card && now - card.t < 9000) { var ck = Math.min(1, (now - card.t) / 400, (9000 - (now - card.t)) / 600), im2 = card.a.card && cardImgs[card.a.card], cw = 230 * u, ch = im2 ? 144 * u : 0, cx2 = 190 * u, cy2 = H * 0.76 - ch - 42 * u;
      g.globalAlpha = ck; g.fillStyle = 'rgba(8,16,36,.9)'; box(g, cx2 - 4 * u, cy2 - 4 * u, cw + 8 * u, ch + 42 * u, 12 * u); g.fill(); g.strokeStyle = gold; g.lineWidth = 2 * u; box(g, cx2 - 4 * u, cy2 - 4 * u, cw + 8 * u, ch + 42 * u, 12 * u); g.stroke();
      if (im2) try { g.drawImage(im2, cx2, cy2, cw, ch); } catch (e) {} f(17, true); g.textAlign = 'center'; g.fillStyle = '#fff'; g.fillText('📍 ' + (AR ? card.a.ar : card.a.en), cx2 + cw / 2, cy2 + ch + 18 * u); g.globalAlpha = 1; }
    var tl = turb > 1.5 ? 3 : turb > 0.8 ? 2 : turb > 0.35 ? 1 : 0, notes = []; if (tl > (lean ? 1 : 0) && !s.onGround) notes.push(['🌀 ' + T.turb[tl], tl > 2 ? '#ff8a80' : '#ffd36b']); if (ice > 0.08) notes.push(['🧊 ' + T.ice + ' ' + Math.round(ice * 100) + '%', ice > 0.5 ? '#ff8a80' : '#9fe0ff']); if (now < birdUntil) notes.push(['🐦 ' + T.birdhit, '#ffd36b']);
    notes.forEach(function (nt, ni) { f(13, true); g.textAlign = 'center'; var nw = g.measureText(nt[0]).width + 20 * u; g.fillStyle = 'rgba(8,16,36,.8)'; box(g, W - 101 * u - nw / 2, H * 0.36 - (40 + ni * 32) * u, nw, 26 * u, 9 * u); g.fill(); g.fillStyle = nt[1]; g.fillText(nt[0], W - 101 * u, H * 0.36 - (27 + ni * 32) * u); });
    if (radioMsg && now - radioAt < 9000) { f(13, true); var rl = wrapText(g, '📻 ' + radioMsg, 400 * u).slice(0, 4), rh = (12 + rl.length * 18) * u, ryy = H - 150 * u - rh; g.fillStyle = 'rgba(6,22,12,.86)'; box(g, W / 2 - 210 * u, ryy, 420 * u, rh, 10 * u); g.fill(); g.strokeStyle = 'rgba(120,255,160,.5)'; g.lineWidth = 1.5 * u; box(g, W / 2 - 210 * u, ryy, 420 * u, rh, 10 * u); g.stroke();
      g.fillStyle = '#a9ffc4'; g.textAlign = 'center'; rl.forEach(function (ln, li) { g.fillText(ln, W / 2, ryy + (15 + li * 18) * u); }); }
    if (rep) { g.save(); g.fillStyle = 'rgba(0,0,0,.6)'; box(g, W / 2 - 130 * u, 196 * u, 260 * u, 42 * u, 12 * u); g.fill(); f(20, true); g.textAlign = 'center'; g.fillStyle = (performance.now() % 1000) < 550 ? '#ff5148' : '#fff'; g.fillText('●', W / 2 - 100 * u, 225 * u); g.fillStyle = '#fff'; g.fillText('🎬 ' + T.replay, W / 2 + 8 * u, 225 * u); g.restore(); }
    if (!pit && handsOn) { var hx = 252 * u, hy = H - 80 * u, hr = 58 * u, ix = s.ix || 0, iy = s.iy || 0, kx = hx + ix * 20 * u, ky = hy - 6 * u - iy * 15 * u;          // a round window on the pilot's hand: the stick leans as the plane is asked to
      g.save(); g.beginPath(); g.arc(hx, hy, hr, 0, 7); g.clip(); g.fillStyle = '#14171c'; g.fillRect(hx - hr, hy - hr, hr * 2, hr * 2); g.fillStyle = '#23272e'; g.fillRect(hx - hr, hy + 22 * u, hr * 2, hr); g.fillStyle = '#0c0e11'; g.beginPath(); g.ellipse(hx, hy + 30 * u, 26 * u, 9 * u, 0, 0, 7); g.fill();
      g.strokeStyle = '#3a3f47'; g.lineWidth = 9 * u; g.lineCap = 'round'; g.beginPath(); g.moveTo(hx, hy + 30 * u); g.lineTo(kx, ky + 10 * u); g.stroke(); g.fillStyle = '#1b1e23'; g.beginPath(); g.ellipse(kx, ky - 2 * u, 11 * u, 17 * u, ix * 0.35, 0, 7); g.fill();
      g.fillStyle = '#c9916b'; g.beginPath(); g.ellipse(kx + 3 * u, ky + 2 * u, 15 * u, 12 * u, ix * 0.35 - 0.3, 0, 7); g.fill(); g.strokeStyle = '#a87350'; g.lineWidth = 1.6 * u; for (var fi = 0; fi < 3; fi++) { g.beginPath(); g.moveTo(kx - 9 * u, ky - 4 * u + fi * 5 * u); g.lineTo(kx + 12 * u, ky - 6 * u + fi * 5 * u); g.stroke(); }
      g.fillStyle = '#c9916b'; g.beginPath(); g.moveTo(kx + 10 * u, ky + 8 * u); g.lineTo(hx + 46 * u, hy + hr); g.lineTo(hx + 20 * u, hy + hr); g.lineTo(kx - 4 * u, ky + 12 * u); g.fill(); g.fillStyle = '#d8302f'; g.beginPath(); g.arc(kx - 5 * u, ky - 14 * u, 3.4 * u, 0, 7); g.fill();
      g.restore(); g.strokeStyle = 'rgba(255,255,255,.7)'; g.lineWidth = 2.5 * u; g.beginPath(); g.arc(hx, hy, hr, 0, 7); g.stroke();
      if (!lean) {
      var tx0 = W / 2 + 162 * u, ty0 = H - 128 * u, tw = 46 * u, th2 = 108 * u, ly = ty0 + th2 - 16 * u - s.thr * (th2 - 34 * u);          // and the engine levers under the other hand
      g.fillStyle = '#14171c'; box(g, tx0, ty0, tw, th2, 10 * u); g.fill(); g.strokeStyle = 'rgba(255,255,255,.7)'; g.lineWidth = 2 * u; box(g, tx0, ty0, tw, th2, 10 * u); g.stroke(); g.strokeStyle = '#3a3f47'; g.lineWidth = 4 * u;
      [14, 32].forEach(function (lx) { g.beginPath(); g.moveTo(tx0 + lx * u, ty0 + th2 - 10 * u); g.lineTo(tx0 + lx * u, ly); g.stroke(); g.fillStyle = '#e8e8e8'; g.fillRect(tx0 + (lx - 6) * u, ly - 5 * u, 12 * u, 9 * u); });
      g.fillStyle = '#c9916b'; g.beginPath(); g.ellipse(tx0 + 23 * u, ly + 6 * u, 17 * u, 9 * u, 0, 0, 7); g.fill(); } }
    if (craft && points) { f(14, true); g.textAlign = 'center'; var pt = '🏅 ' + T.pts + ' ' + points, pw = g.measureText(pt).width + 22 * u; g.fillStyle = 'rgba(8,16,36,.8)'; box(g, W / 2 - pw / 2, H - 112 * u, pw, 28 * u, 10 * u); g.fill(); g.fillStyle = gold; g.fillText(pt, W / 2, H - 97 * u); }
    if (autoOn) { f(14, true); g.textAlign = 'center'; var at2 = '🤖 ' + Math.round(autoAlt) + ' ' + T.m + (mis && mis.tgt ? '  →  🎯' : '  •  ' + ('00' + Math.round(((autoHdg / D) % 360 + 360) % 360) % 360).slice(-3) + '°'), aw = g.measureText(at2).width + 24 * u; g.fillStyle = 'rgba(20,70,40,.88)'; box(g, W / 2 - aw / 2, 118 * u - (ap && ap.show && !s.onGround ? 0 : 0), aw, 28 * u, 10 * u); g.fill(); g.fillStyle = '#b8ffd0'; g.fillText(at2, W / 2, 133 * u); }
    missionHud(g, W, H, u, gold, glass, now);
    if (voxSaid && now < voxUntil) { f(15, true); g.textAlign = 'center'; var vw = g.measureText('🎤 ' + voxSaid).width + 24 * u; g.fillStyle = 'rgba(8,16,36,.8)'; box(g, W / 2 - vw / 2, H * 0.2, vw, 30 * u, 10 * u); g.fill(); g.fillStyle = '#9fe0ff'; g.fillText('🎤 ' + voxSaid, W / 2, H * 0.2 + 16 * u); }
    // where we are, what the picture is made of, and anything the pilot must know now
    var p = SPOTS[spot]; g.textAlign = AR ? 'right' : 'left'; var lx = AR ? W - 26 * u : 26 * u; g.fillStyle = glass; var nm = AR ? p.ar : p.en; f(19, true); var nw = g.measureText(nm).width + 28 * u;
    box(g, AR ? lx - nw : lx, 16 * u, nw, 38 * u, 10 * u); g.fill(); g.fillStyle = '#fff'; g.fillText(nm, AR ? lx - 14 * u : lx + 14 * u, 36 * u);
    var wl = env.w ? '   •   ' + (env.w.kind === 'dust' ? T.dust : env.w.kind === 'fog' ? T.fogw : env.w.kind === 'rain' ? T.rain : T.clear) + ' ' + (env.w.vis >= 9900 ? '10+' : (env.w.vis / 1000).toFixed(1)) + ' ' + T.km : '';
    f(13, false); g.fillStyle = 'rgba(255,255,255,.85)'; if (!lean || now - started < 12000) g.fillText((B.note || (B.mode === 'google' ? T.google : B.mode === 'sat' ? T.sat : B.mode === 'light' ? T.light : B.mode === 'basic' ? T.basic : '')) + wl, AR ? lx - 6 * u : lx + 6 * u, 68 * u);
    var warn = now < touchUntil ? touchMsg : gpws ? T.pull : s.over ? T.over : s.bump > 0 ? T.hard : (ap && ap.show && !s.onGround && ap.dist < 2500 && ap.dist > -400 && s.gearWant < 0.5 && s.alt - RW.elev < 400) ? T.nogear : s.stall ? T.stall : s.level > 0 ? T.auto : !ready ? T.load : (s.onGround && s.v < 3 ? T.ground : '');
    // for the first minute, one small line says what this TV is drawing with: it is what to photograph when the picture is wrong
    if (L.pc ? DEBUG : (now - started < 25000 || !ready || (fps >= 0 && fps < 8))) {          // what the picture is drawn with: on the TV at the start, on a computer only when asked for
      var dbg = B.name + ' ' + fps + 'fps ' + cpu + 'ms ' + B.info() + (lastErr ? ' ERR ' + lastErr : '');
      g.font = Math.round(12 * u) + 'px monospace'; g.textAlign = 'left'; var rows = dbg.match(/.{1,74}/g) || [];
      for (var ri = 0; ri < rows.length; ri++) { var ry = (300 + ri * 17) * u; g.fillStyle = 'rgba(0,0,0,.6)'; g.fillRect(190 * u, ry - 8 * u, 580 * u, 17 * u); g.fillStyle = '#d7e3ff'; g.fillText(rows[ri], 196 * u, ry); } }
    if (!phone && ready && now - started < 22000) { f(15, true); g.textAlign = 'center'; var kt = L.pc ? T.keysPc : T.keys, kw = g.measureText(kt).width + 36 * u; g.fillStyle = glass; box(g, W / 2 - kw / 2, H - 116 * u, kw, 32 * u, 10 * u); g.fill(); g.fillStyle = '#fff'; g.fillText(kt, W / 2, H - 99 * u); }
    if (warn) { f(24, true); g.textAlign = 'center'; var ww = g.measureText(warn).width + 44 * u; g.fillStyle = (now >= touchUntil && s.bump > 0) || s.stall || warn === T.nogear || warn === T.pull || warn === T.over || warn === T.crash || warn.indexOf(T.belly) === 0 ? 'rgba(190,30,40,.88)' : glass; box(g, W / 2 - ww / 2, 194 * u, ww, 46 * u, 12 * u); g.fill(); g.fillStyle = '#fff'; g.fillText(warn, W / 2, 218 * u); }
  }

  /* ---- sound, made here from noise and a few tones: the engines, the wind, the stall horn, the wheels ---- */
  var AC = null, au = null;
  function audio() {
    if (AC) { if (AC.state === 'suspended') AC.resume(); return; }
    try { AC = new (window.AudioContext || window.webkitAudioContext)(); } catch (e) { AC = null; return; }
    var buf = AC.createBuffer(1, AC.sampleRate * 2, AC.sampleRate), d = buf.getChannelData(0); for (var i = 0; i < d.length; i++) d[i] = Math.random() * 2 - 1;
    function noise() { var n = AC.createBufferSource(); n.buffer = buf; n.loop = true; n.start(); return n; }
    function chain(src, type, freq, q) { var f = AC.createBiquadFilter(); f.type = type; f.frequency.value = freq; if (q) f.Q.value = q; var g = AC.createGain(); g.gain.value = 0; src.connect(f); f.connect(g); g.connect(au.master); return { f: f, g: g }; }
    function tone(type, freq) { var o = AC.createOscillator(); o.type = type; o.frequency.value = freq; o.start(); return o; }
    au = { buf: buf, master: AC.createGain() }; au.master.gain.value = 0; au.master.connect(AC.destination);
    au.roar = chain(noise(), 'bandpass', 300, 0.6); au.rumble = chain(noise(), 'lowpass', 110); au.wind = chain(noise(), 'highpass', 1100);
    au.o1 = tone('sawtooth', 300); au.o2 = tone('sine', 450); au.whine = chain(au.o1, 'lowpass', 2600); au.o2.connect(au.whine.f);
    au.horn = chain(tone('square', 520), 'lowpass', 1800); au.motor = chain(tone('sawtooth', 84), 'lowpass', 520);
    if (AC.state === 'suspended') AC.resume();
  }
  function sound() {
    if (!au) { audio(); if (!au) return; }
    var t = AC.currentTime, k = 0.09, set = function (p, v) { p.setTargetAtTime(v, t, k); }, sp = F.clamp(s.v / F.VMAX, 0, 1.1);
    if (!!(RQ && RQ.cur) !== duckOn) { duckOn = !duckOn; duckAt = t; } au.master.gain.setTargetAtTime(sndOn && ready ? (speaking() ? 0.3 : duckOn ? 0.43 : 0.85) : 0, t, duckOn ? 0.05 : 0.1);          // under a radio call the engines and wind drop by half (6 dB) in about 150 ms, and come back in 300
    set(au.roar.f.frequency, 170 + s.thr * 560); set(au.roar.g.gain, 0.05 + s.thr * 0.24); set(au.rumble.g.gain, 0.12 + s.thr * 0.3 + (s.onGround ? Math.min(0.3, s.v / 250) : 0));
    set(au.o1.frequency, 190 + s.thr * 1250); set(au.o2.frequency, 290 + s.thr * 1900); set(au.whine.g.gain, 0.003 + s.thr * 0.018);
    set(au.wind.g.gain, sp * sp * 0.28 + (s.gear * 0.05 + s.flapPos * 0.03) * sp);
    au.horn.g.gain.setTargetAtTime(s.stall && performance.now() % 440 < 220 ? 0.05 : 0, t, 0.01);
    set(au.motor.g.gain, s.gear > 0.02 && s.gear < 0.98 ? 0.07 : 0);
  }
  /** The wheels meeting the ground: a thump, and the tyres' chirp; or the belly scraping. */
  function thud(belly, power) {
    if (!au || !sndOn) return; var t = AC.currentTime;
    function burst(type, freq, q, gain, secs) { var n = AC.createBufferSource(); n.buffer = au.buf; var f = AC.createBiquadFilter(); f.type = type; f.frequency.value = freq; f.Q.value = q; var g = AC.createGain();
      g.gain.setValueAtTime(gain, t); g.gain.exponentialRampToValueAtTime(0.001, t + secs); n.connect(f); f.connect(g); g.connect(au.master); n.start(t, Math.random()); n.stop(t + secs + 0.05); }
    burst('lowpass', 170, 0.7, Math.min(1, 0.45 + power * 0.4), 0.5);
    if (belly) burst('bandpass', 900, 0.8, 0.5, 2.2); else burst('bandpass', 2300, 5, 0.16, 0.22);
  }

  function sizeHud() { var h = $('hud'), r = L.pc ? Math.min(2, window.devicePixelRatio || 1) : 1; h.width = Math.round(innerWidth * r); h.height = Math.round(innerHeight * r); }          // as sharp as the screen on a computer
  sizeHud(); addEventListener('resize', sizeHud);
  window.FlySim = { partM: partM, parts: function () { return PIVS[craft]; }, craft: function () { return craft; }, F: F, D: D, T: T, conf: conf, Q: Q, AR: AR, SPOTS: SPOTS, RW: RW, onLine: onLine, say: say, tell: tell, tick: tick, L: L,
    /** An engine is ready to draw: the flight begins at the chosen place. */
    start: function (engine) { B = engine; started = performance.now(); ready = false; go(conf.spot == null ? 1 : conf.spot); },
    /** The engine has found out whether its land has real heights: without them the land is at sea level everywhere. */
    rebase: function () { if (B && B.flat && s) { s.alt -= SPOTS[spot].elev; groundH = 0; RW.elev = 0; } },
    drawn: function () { cpu = Math.round(cpu * 0.7 + (performance.now() - f0) * 0.3); },
    error: function (t) { lastErr = ('' + t).slice(0, 90); }, spot: function () { return spot; } };
  say(T.load);
})();

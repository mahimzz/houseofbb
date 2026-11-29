/* House of BB: Ottoman touches.
   1. Ebru (Ottoman paper-marbling) loading screen, once per visit
   2. A living Istanbul skyline above the footer, coloured by the real time in Istanbul
   3. A trail of evil-eye (nazar) beads that follows the cursor (or bursts on tap)
   Everything is skipped for visitors whose device asks for reduced motion. */
(function () {
  'use strict';
  var reduce = window.matchMedia && window.matchMedia('(prefers-reduced-motion: reduce)').matches;

  /* ------------------------------------------------------------------ 1. Ebru loader */
  function ebru() {
    var el = document.getElementById('ebru-loader');
    if (!el) return;
    var done = function () {
      el.classList.add('is-done');
      setTimeout(function () { el.remove(); }, 700);
      try { sessionStorage.setItem('hobb-ebru', '1'); } catch (e) {}
    };
    if (reduce || document.documentElement.classList.contains('ebru-seen')) { el.remove(); return; }

    var cv = el.querySelector('canvas');
    var ctx = cv.getContext('2d');
    var dpr = Math.min(window.devicePixelRatio || 1, 2);
    var W = window.innerWidth, H = window.innerHeight;
    cv.width = W * dpr; cv.height = H * dpr; ctx.scale(dpr, dpr);

    // Mathematical marbling: each ink drop pushes the earlier ink outwards (area-preserving),
    // then a comb (tine) is drawn through the bath, dragging the ink into feathered shapes.
    var N = 140, drops = [];
    var palette = ['#13306B', '#2A8FA8', '#C9A24E', '#B3302A', '#1F4FA0', '#F2E6D0', '#2A8FA8', '#13306B', '#C9A24E'];
    function circle(cx, cy, r) {
      var pts = [];
      for (var i = 0; i < N; i++) { var a = i / N * Math.PI * 2; pts.push([cx + r * Math.cos(a), cy + r * Math.sin(a)]); }
      return pts;
    }
    function dropInk(cx, cy, r, colour) {
      drops.forEach(function (d) {
        d.pts.forEach(function (p) {
          var dx = p[0] - cx, dy = p[1] - cy, m2 = dx * dx + dy * dy || 1e-6, k = Math.sqrt(1 + r * r / m2);
          p[0] = cx + dx * k; p[1] = cy + dy * k;
        });
      });
      drops.push({ pts: circle(cx, cy, r), c: colour });
    }
    function tine(x, strength, sharp) {              // vertical stroke of the comb at column x
      drops.forEach(function (d) {
        d.pts.forEach(function (p) {
          var dist = Math.abs(p[0] - x);
          p[1] += strength * sharp / (dist + sharp);
        });
      });
    }
    function draw(alpha) {
      ctx.clearRect(0, 0, W, H);
      ctx.globalAlpha = alpha;
      drops.forEach(function (d) {
        ctx.beginPath();
        d.pts.forEach(function (p, i) { i ? ctx.lineTo(p[0], p[1]) : ctx.moveTo(p[0], p[1]); });
        ctx.closePath(); ctx.fillStyle = d.c; ctx.fill();
      });
      ctx.globalAlpha = 1;
    }

    var cx = W / 2, cy = H / 2, R = Math.min(W, H);
    var plan = [];                                    // drops land one by one, then the comb passes
    palette.forEach(function (c, i) {
      plan.push(function () {
        var a = i * 2.4, off = i ? R * 0.06 : 0;
        dropInk(cx + Math.cos(a) * off, cy + Math.sin(a) * off, R * (0.2 - i * 0.012), c);
      });
    });
    var start = performance.now(), step = 0, combX = [];
    for (var t = -3; t <= 3; t++) combX.push(cx + t * R * 0.09);
    function frame(now) {
      var ms = now - start;
      while (step < plan.length && ms > step * 110) plan[step++]();
      if (ms > plan.length * 110 && combX.length) {   // comb strokes, alternating up and down
        var x = combX.shift(), dir = combX.length % 2 ? 1 : -1;
        tine(x, dir * R * 0.13, R * 0.025);
      }
      draw(Math.min(1, ms / 300));
      if (ms < 1900) requestAnimationFrame(frame);
      else el.classList.add('show-name');
    }
    requestAnimationFrame(frame);
    var minTime = new Promise(function (r) { setTimeout(r, 2500); });
    var loaded = new Promise(function (r) { if (document.readyState === 'complete') r(); else window.addEventListener('load', r); });
    var cap = new Promise(function (r) { setTimeout(r, 4000); });
    Promise.race([Promise.all([minTime, loaded]), cap]).then(done);
    el.addEventListener('click', done);               // tap to skip
  }

  /* ------------------------------------------------------------------ 2. Istanbul skyline */
  // The historic peninsula seen across the water: Galata Tower, Süleymaniye, the Blue Mosque,
  // Hagia Sophia, Topkapı's Tower of Justice, Maiden's Tower and the Bosphorus Bridge.
  // Colours follow the real time in Istanbul; at night the mosques are floodlit.
  var SKIES = {
    night:  { top: '#050B22', mid: '#0D1A3E', hor: '#24345E', sil: '#060B1D', wt: '#0E1B3C', wb: '#040A1C', sun: '#F2EBD3', cloud: '#3A4670', cop: 0.1 },
    dawn:   { top: '#3D4F8C', mid: '#A895BD', hor: '#F6C49C', sil: '#2A2F55', wt: '#9C94B8', wb: '#34406F', sun: '#FFE3B5', cloud: '#FAD3C4', cop: 0.7 },
    day:    { top: '#4F93D2', mid: '#8FC0E8', hor: '#DDEFF8', sil: '#1F3966', wt: '#5E95C4', wb: '#234E80', sun: '#FFF7DA', cloud: '#FFFFFF', cop: 0.85 },
    golden: { top: '#5D7CB5', mid: '#DDB07E', hor: '#FCE2AE', sil: '#33294A', wt: '#C9A07A', wb: '#3D4470', sun: '#FFD68E', cloud: '#FFE6C2', cop: 0.8 },
    sunset: { top: '#2A2860', mid: '#A9557C', hor: '#F59A5F', sil: '#1C1531', wt: '#9A5E70', wb: '#272246', sun: '#FFB373', cloud: '#F4A38A', cop: 0.75 },
    dusk:   { top: '#0B1335', mid: '#33386E', hor: '#9E6888', sil: '#0C0D25', wt: '#3B3762', wb: '#0D1230', sun: '#F2EBD3', cloud: '#5A4E7A', cop: 0.25 }
  };
  function hexRGB(c) { c = c.replace('#', ''); return [0, 2, 4].map(function (i) { return parseInt(c.substr(i, 2), 16); }); }
  function mix(a, b, t) {
    var x = hexRGB(a), y = hexRGB(b);
    return '#' + x.map(function (v, i) { var n = Math.round(v + (y[i] - v) * t).toString(16); return n.length < 2 ? '0' + n : n; }).join('');
  }
  function istanbulTime() {
    var parts = new Intl.DateTimeFormat('en-GB', { timeZone: 'Europe/Istanbul', hour: '2-digit', minute: '2-digit', hour12: false })
      .formatToParts(new Date());
    var h = +parts.find(function (p) { return p.type === 'hour'; }).value % 24;
    var m = +parts.find(function (p) { return p.type === 'minute'; }).value;
    return { h: h, m: m, label: (h < 10 ? '0' : '') + h + ':' + (m < 10 ? '0' : '') + m };
  }
  function skyFor(h) {
    if (h >= 21 || h < 5) return 'night';
    if (h < 7) return 'dawn';
    if (h < 16) return 'day';
    if (h < 17) return 'golden';
    if (h < 19) return 'sunset';
    return 'dusk';
  }

  // ---- drawing helpers (all coordinates in a 1600 x 300 scene, shoreline at y = B)
  var B = 232;
  function f(n) { return Math.round(n * 10) / 10; }
  function P(d, cls) { return '<path' + (cls ? ' class="' + cls + '"' : '') + ' d="' + d + '"/>'; }
  function rect(x, y, w, h, cls) { return P('M' + f(x) + ' ' + f(y) + 'h' + f(w) + 'v' + f(h) + 'h' + f(-w) + 'Z', cls); }
  function alem(x, y, s) {            // the brass finial with an upturned crescent on every dome and spire
    s = s || 1;
    return rect(x - 0.7 * s, y - 9 * s, 1.4 * s, 9 * s) + '<circle cx="' + f(x) + '" cy="' + f(y - 6 * s) + '" r="' + f(1.6 * s) + '"/>' +
      P('M' + f(x - 3.4 * s) + ' ' + f(y - 14 * s) + 'A' + f(3.6 * s) + ' ' + f(3.6 * s) + ' 0 0 0 ' + f(x + 3.4 * s) + ' ' + f(y - 14 * s) +
        'A' + f(3 * s) + ' ' + f(2.6 * s) + ' 0 0 1 ' + f(x - 3.4 * s) + ' ' + f(y - 14 * s) + 'Z');
  }
  function dome(cx, base, r, k, drum, fin) {
    var y = base - drum, s = drum ? rect(cx - r * 0.9, y, r * 1.8, drum + 1) : '';
    s += P('M' + f(cx - r) + ' ' + f(y + 0.5) + 'A' + f(r) + ' ' + f(r * k) + ' 0 0 1 ' + f(cx + r) + ' ' + f(y + 0.5) + 'Z');
    return s + (fin ? alem(cx, y - r * k + 1, r > 30 ? 1.3 : 0.8) : '');
  }
  function half(cx, base, r, k, side) {   // a semi-dome stepping down from the main dome
    return P('M' + f(cx) + ' ' + f(base) + 'V' + f(base - r * k) + 'A' + f(r) + ' ' + f(r * k) + ' 0 0 ' + (side > 0 ? 1 : 0) + ' ' + f(cx + side * r) + ' ' + f(base) + 'Z');
  }
  function minaret(x, base, h, w, n) {     // pencil minaret: plinth, shaft, balconies (şerefe), lead spire
    var top = base - h, s = rect(x - w * 0.8, base - h * 0.14, w * 1.6, h * 0.14) + rect(x - w / 2, top, w, h);
    for (var k = 0; k < n; k++) {
      var y = top + h * (0.12 + k * 0.17);
      s += P('M' + f(x - w / 2) + ' ' + f(y + 6) + 'L' + f(x - w * 1.15) + ' ' + f(y + 1) + 'V' + f(y - 1.5) + 'H' + f(x + w * 1.15) + 'V' + f(y + 1) + 'L' + f(x + w / 2) + ' ' + f(y + 6) + 'Z');
      s += rect(x - w * 1.08, y - 4.6, w * 2.16, 1.3);
    }
    s += P('M' + f(x - w * 0.62) + ' ' + f(top + 0.5) + 'L' + f(x) + ' ' + f(top - w * 5) + 'L' + f(x + w * 0.62) + ' ' + f(top + 0.5) + 'Z');
    return s + alem(x, top - w * 5 + 2, 0.6);
  }
  function cypress(x, base, h, w) {
    w = w || 6;
    return P('M' + f(x - w * 0.45) + ' ' + base + 'C' + f(x - w) + ' ' + f(base - h * 0.45) + ' ' + f(x - w * 0.3) + ' ' + f(base - h * 0.93) + ' ' + f(x) + ' ' + f(base - h) +
      'C' + f(x + w * 0.3) + ' ' + f(base - h * 0.93) + ' ' + f(x + w) + ' ' + f(base - h * 0.45) + ' ' + f(x + w * 0.45) + ' ' + base + 'Z');
  }
  function tree(x, base, r) {
    return rect(x - 1.2, base - r, 2.4, r) + '<circle cx="' + f(x) + '" cy="' + f(base - r * 1.5) + '" r="' + f(r) + '"/>' +
      '<circle cx="' + f(x - r * 0.75) + '" cy="' + f(base - r * 1.05) + '" r="' + f(r * 0.75) + '"/>' +
      '<circle cx="' + f(x + r * 0.8) + '" cy="' + f(base - r * 1.1) + '" r="' + f(r * 0.7) + '"/>';
  }
  var seed = 11;
  function rnd() { seed = (seed * 16807) % 2147483647; return (seed - 1) / 2147483646; }
  var wins = '';
  function house(x, ground, w, h, lit) {     // Ottoman-era townhouse with a hipped tile roof
    var top = ground - h, s = rect(x, top, w, B - top + 2);
    s += P('M' + f(x - 1.5) + ' ' + f(top + 0.5) + 'L' + f(x + w * 0.22) + ' ' + f(top - w * 0.28) + 'H' + f(x + w * 0.78) + 'L' + f(x + w + 1.5) + ' ' + f(top + 0.5) + 'Z');
    if (rnd() > 0.55) s += rect(x + w * 0.7, top - w * 0.28 - 5, 2.4, 7);
    if (lit) for (var fl = 0; fl < Math.floor(h / 11); fl++) for (var c = 0; c < Math.floor(w / 9); c++) {
      if (rnd() > 0.4) continue;
      wins += '<rect class="win" style="animation-delay:' + (rnd() * 6).toFixed(1) + 's" x="' + f(x + 3 + c * 9) + '" y="' + f(top + 4 + fl * 11) + '" width="3.2" height="4.4"/>';
    }
    return s;
  }
  function hillY(x) { return B - 8 - 54 * Math.exp(-Math.pow((x - 215) / 170, 2)); }

  function skylineSVG() {
    var far = '', mid = '', near = '', lm = '', i, x;
    wins = ''; seed = 11;

    // FAR: European ridge with Süleymaniye, Asian shore with the Bosphorus Bridge
    far += P('M0 ' + B + 'V' + (B - 46) + 'C150 ' + (B - 56) + ' 320 ' + (B - 66) + ' 470 ' + (B - 70) + 'C580 ' + (B - 70) + ' 660 ' + (B - 48) + ' 760 ' + (B - 22) + 'L800 ' + B + 'Z');
    x = 470;
    far += rect(x - 52, B - 92, 104, 26) + half(x - 30, B - 90, 30, 0.7, -1) + half(x + 30, B - 90, 30, 0.7, 1) + dome(x, B - 100, 34, 0.85, 8, true);
    [-62, -48, 48, 62].forEach(function (dx, j) { far += minaret(x + dx, B - 66, j % 3 ? 96 : 84, 6, j % 3 ? 3 : 2); });
    far += P('M1120 ' + B + 'C1210 ' + (B - 18) + ' 1300 ' + (B - 12) + ' 1380 ' + (B - 26) + 'C1460 ' + (B - 40) + ' 1540 ' + (B - 30) + ' 1600 ' + (B - 42) + 'V' + B + 'Z');
    for (i = 0; i < 26; i++) { x = 1140 + i * 17 + rnd() * 6; far += rect(x, B - 18 - rnd() * 16 - (x > 1380 ? 14 : 0), 10 + rnd() * 6, 40); }
    far += rect(1388, B - 96, 5, 82) + rect(1400, B - 96, 5, 82) + rect(1386, B - 70, 21, 3) + rect(1386, B - 40, 21, 3);
    far += rect(1350, B - 34, 260, 4);
    var cable = '<path class="bridge" d="M1300 ' + (B - 32) + ' Q1350 ' + (B - 60) + ' 1396 ' + (B - 96) + ' Q1500 ' + (B - 34) + ' 1606 ' + (B - 96) + '" fill="none" stroke-width="1.6"/>';
    for (i = 0; i < 18; i++) { x = 1404 + i * 11; var cy = B - 96 + 62 * (1 - Math.pow((x - 1501) / 101, 2)); cable += rect(x, cy, 0.8, (B - 34) - cy); }

    // MID: back row of Galata houses, the far minarets of each mosque
    for (x = -10; x < 430; x += 20 + rnd() * 12) { var w = 16 + rnd() * 12; mid += house(x, hillY(x + w / 2) - 16, w, 14 + rnd() * 16, true); }
    mid += minaret(640 - 242, B, 150, 8.5, 2) + minaret(640 - 128, B, 166, 9, 3) + minaret(640 + 128, B, 166, 9, 3);
    mid += minaret(990 - 150, B, 140, 9, 1) + minaret(990 + 190, B, 134, 8.5, 1);
    mid += tree(1190, B - 40, 12) + tree(1330, B - 30, 14) + tree(1268, B - 46, 11);

    // NEAR: Galata hill and tower
    var hill = 'M-10 ' + B;
    for (x = -10; x <= 470; x += 10) hill += 'L' + x + ' ' + f(hillY(x));
    near += P(hill + 'L470 ' + B + 'Z');
    for (x = -6; x < 440; x += 18 + rnd() * 10) {
      if (x > 186 && x < 240) continue;
      var hw = 15 + rnd() * 10; near += house(x, hillY(x + hw / 2) + 2, hw, 12 + rnd() * 14, true);
    }
    x = 215; var g = hillY(x) - 2;
    lm += P('M' + (x - 20) + ' ' + g + 'L' + (x - 17) + ' ' + (g - 92) + 'H' + (x + 17) + 'L' + (x + 20) + ' ' + g + 'Z');
    lm += rect(x - 22, g - 104, 44, 13) + rect(x - 24, g - 106, 48, 3) + rect(x - 16, g - 122, 32, 17);
    lm += P('M' + (x - 19) + ' ' + (g - 121) + 'L' + x + ' ' + (g - 168) + 'L' + (x + 19) + ' ' + (g - 121) + 'Z') + alem(x, g - 166, 0.9);
    for (i = 0; i < 4; i++) wins += '<rect class="win" x="' + (x - 2) + '" y="' + (g - 80 + i * 18) + '" width="4" height="7" rx="2"/>';
    for (i = 0; i < 5; i++) wins += '<rect class="win" x="' + (x - 13 + i * 6) + '" y="' + (g - 118) + '" width="3" height="8" rx="1.5"/>';

    // The Blue Mosque (Sultan Ahmed): cascading domes, six minarets
    x = 640;
    lm += rect(x - 252, B - 26, 112, 27);
    for (i = 0; i < 6; i++) lm += dome(x - 243 + i * 19, B - 26, 8, 0.8, 0, false);
    lm += rect(x - 130, B - 46, 260, 47) + dome(x - 110, B - 46, 15, 0.9, 5, true) + dome(x + 110, B - 46, 15, 0.9, 5, true);
    lm += rect(x - 98, B - 60, 196, 15) + dome(x - 82, B - 60, 15, 0.85, 3, true) + dome(x + 82, B - 60, 15, 0.85, 3, true);
    lm += rect(x - 46, B - 96, 92, 38) + half(x - 44, B - 60, 46, 0.76, -1) + half(x + 44, B - 60, 46, 0.76, 1);
    [-50, 50].forEach(function (dx) { lm += rect(x + dx - 5, B - 106, 10, 48) + dome(x + dx, B - 106, 6, 1.2, 0, true); });
    lm += dome(x, B - 92, 50, 0.9, 10, true);
    lm += minaret(x - 258, B, 150, 8.5, 2) + minaret(x - 142, B, 168, 9, 3) + minaret(x + 142, B, 168, 9, 3);
    for (i = 0; i < 9; i++) wins += '<rect class="win soft" x="' + (x - 40 + i * 10) + '" y="' + (B - 100) + '" width="3.4" height="6" rx="1.7"/>';

    // Hagia Sophia: low wide dome on a ribbed drum, massive buttresses, four minarets
    x = 990;
    lm += rect(x - 140, B - 58, 280, 59) + rect(x - 176, B - 30, 40, 31) + rect(x + 136, B - 36, 50, 37);
    lm += P('M' + (x - 116) + ' ' + B + 'V' + (B - 98) + 'L' + (x - 104) + ' ' + (B - 104) + 'H' + (x - 82) + 'V' + B + 'Z');
    lm += P('M' + (x + 82) + ' ' + B + 'V' + (B - 104) + 'H' + (x + 104) + 'L' + (x + 116) + ' ' + (B - 98) + 'V' + B + 'Z');
    lm += half(x - 40, B - 76, 74, 0.42, -1) + half(x + 40, B - 76, 74, 0.42, 1);
    lm += dome(x - 96, B - 58, 16, 0.6, 0, false) + dome(x + 96, B - 58, 16, 0.6, 0, false);
    lm += rect(x - 76, B - 100, 152, 30) + rect(x - 84, B - 74, 168, 18);
    for (i = 0; i < 11; i++) lm += rect(x - 67 + i * 13, B - 114, 4, 16);
    lm += rect(x - 64, B - 112, 128, 14) + dome(x, B - 112, 66, 0.46, 0, true);
    lm += minaret(x - 168, B, 152, 12, 2) + minaret(x + 166, B, 146, 10, 1);
    for (i = 0; i < 10; i++) wins += '<rect class="win soft" x="' + (x - 58 + i * 12.4) + '" y="' + (B - 108) + '" width="3.4" height="6" rx="1.7"/>';

    // Sultanahmet gardens
    near += cypress(800, B, 74) + cypress(814, B, 58) + cypress(1196, B, 66) + cypress(1210, B, 52) + tree(368, B, 9) + tree(862 - 50, B, 10);
    near += cypress(500, B, 46, 5) + cypress(388, B, 40, 5);

    // Topkapı Palace: the Tower of Justice, domed kitchens with their chimneys, cypress groves
    x = 1250;
    near += P('M1170 ' + B + 'V' + (B - 30) + 'C1230 ' + (B - 44) + ' 1300 ' + (B - 42) + ' 1340 ' + (B - 30) + 'L1372 ' + B + 'Z');
    lm += rect(x - 10, B - 128, 20, 96) + rect(x - 13, B - 140, 26, 13) + rect(x - 14, B - 141, 28, 2.5);
    lm += P('M' + (x - 14) + ' ' + (B - 140) + 'L' + x + ' ' + (B - 184) + 'L' + (x + 14) + ' ' + (B - 140) + 'Z') + alem(x, B - 182, 0.8);
    for (i = 0; i < 3; i++) wins += '<rect class="win" x="' + (x - 9 + i * 7) + '" y="' + (B - 137) + '" width="3" height="7" rx="1.5"/>';
    near += rect(1270, B - 52, 74, 20);
    for (i = 0; i < 5; i++) { near += dome(1278 + i * 15, B - 52, 7, 0.9, 0, false) + rect(1284 + i * 15, B - 68, 3.2, 14); }
    near += cypress(1226, B - 38, 50) + cypress(1294, B - 50, 40, 5) + cypress(1356, B - 6, 48);

    // the shore promenade with lamp posts
    near += rect(-10, B - 6, 1388, 8);
    var lamps = '';
    for (x = 30; x < 1360; x += 58) { near += rect(x - 0.7, B - 18, 1.4, 14) + rect(x - 2, B - 20, 4, 2.6); lamps += '<circle cx="' + x + '" cy="' + (B - 19) + '" r="7"/>'; }

    // Maiden's Tower, on its rock in the water
    var mt = P('M1404 ' + (B + 16) + 'Q1410 ' + (B + 4) + ' 1440 ' + (B + 4) + 'H1494 Q1512 ' + (B + 6) + ' 1518 ' + (B + 16) + 'Z');
    mt += rect(1424, B - 12, 76, 18) + rect(1430, B - 22, 22, 11) + dome(1441, B - 22, 8, 0.8, 0, false);
    mt += rect(1472, B - 72, 22, 62) + rect(1469, B - 80, 28, 8) + rect(1467, B - 82, 32, 2.5) + rect(1475, B - 96, 16, 15);
    mt += P('M1474 ' + (B - 95) + 'Q1483 ' + (B - 118) + ' 1492 ' + (B - 95) + 'Z') + alem(1483, B - 112, 0.6);
    mt += rect(1495, B - 30, 1, 22) + '<path class="flag" d="M1496 ' + (B - 30) + 'h9v6h-9z"/>';
    var mtWin = '<rect class="win" x="1478" y="' + (B - 76) + '" width="10" height="4"/><rect class="win" x="1479" y="' + (B - 92) + '" width="8" height="6" rx="3"/>' +
      '<rect class="win" x="1432" y="' + (B - 6) + '" width="4" height="5"/><rect class="win" x="1444" y="' + (B - 6) + '" width="4" height="5"/><rect class="win" x="1456" y="' + (B - 6) + '" width="4" height="5"/>';

    // sky details
    var stars = '';
    for (i = 0; i < 90; i++) stars += '<circle class="sky-star" style="animation-delay:' + (rnd() * 5).toFixed(1) + 's" cx="' + f(rnd() * 1600) + '" cy="' + f(6 + rnd() * 140) + '" r="' + (rnd() > 0.85 ? 1.5 : 0.8) + '"/>';
    var clouds = '';
    [[260, 52, 90], [720, 34, 120], [1120, 66, 80], [1420, 40, 110]].forEach(function (c, j) {
      clouds += '<g class="cloud c' + j + '"><ellipse cx="' + c[0] + '" cy="' + c[1] + '" rx="' + c[2] + '" ry="7"/><ellipse cx="' + (c[0] + c[2] * 0.25) + '" cy="' + (c[1] - 5) + '" rx="' + c[2] * 0.45 + '" ry="7"/><ellipse cx="' + (c[0] - c[2] * 0.3) + '" cy="' + (c[1] + 3) + '" rx="' + c[2] * 0.5 + '" ry="4"/></g>';
    });
    var gulls = '';
    for (i = 0; i < 4; i++) gulls += '<g class="gull g' + i + '"><path fill="none" stroke-width="1.6" stroke-linecap="round" d="M-9 0Q-5 -5 0 0Q5 -5 9 0">' +
      '<animate attributeName="d" dur="' + (0.7 + i * 0.12).toFixed(2) + 's" repeatCount="indefinite" values="M-9 0Q-5 -5 0 0Q5 -5 9 0;M-9 3Q-5 -1 0 0Q5 -1 9 3;M-9 0Q-5 -5 0 0Q5 -5 9 0"/></path></g>';
    var glints = '';
    for (i = 0; i < 16; i++) glints += '<rect class="glint" style="animation-delay:' + (rnd() * 3).toFixed(1) + 's" x="' + f((rnd() - 0.5) * (10 + i * 4) - (6 + i * 1.5)) + '" y="' + f(B + 4 + i * 4) + '" width="' + f(12 + i * 3 + rnd() * 10) + '" height="1.4" rx="0.7"/>';
    var ripples = '';
    for (i = 0; i < 34; i++) ripples += '<rect class="ripple" style="animation-delay:' + (rnd() * 6).toFixed(1) + 's" x="' + f(rnd() * 1600) + '" y="' + f(B + 6 + rnd() * 60) + '" width="' + f(20 + rnd() * 50) + '" height="1" rx="0.5"/>';

    // ---- vessels (drawn once in <defs>, reused with <use>; colours come from CSS variables so they follow the time of day)
    var V = 'style="fill:var(--';
    var ferryDef = '<g id="hobb-ferry"><path ' + V + 'hull)" d="M0 -3H132L126 12H9Z"/><rect ' + V + 'dark)" x="5" y="7" width="122" height="3"/>' +
      '<rect ' + V + 'deck)" x="12" y="-15" width="110" height="12"/><rect ' + V + 'deck)" x="30" y="-25" width="76" height="10"/>';
    for (i = 0; i < 12; i++) ferryDef += '<rect ' + V + 'win)" x="' + (16 + i * 8.6) + '" y="-12" width="5" height="5"/>';
    for (i = 0; i < 7; i++) ferryDef += '<rect ' + V + 'win)" x="' + (35 + i * 9.5) + '" y="-22" width="5" height="4"/>';
    ferryDef += '<path ' + V + 'dark)" d="M62 -25L64 -44H75L77 -25Z"/><rect ' + V + 'hull)" x="63.4" y="-40" width="12.2" height="3"/>' +
      '<rect ' + V + 'dark)" x="20" y="-36" width="1.2" height="21"/><rect ' + V + 'dark)" x="124" y="-30" width="1" height="15"/><path style="fill:#D0182F" d="M125 -30h8v5h-8z"/></g>';
    var cargoDef = '<g id="hobb-cargo"><path ' + V + 'far2)" d="M0 0H200L194 10H8Z"/>';
    for (i = 0; i < 13; i++) cargoDef += '<rect ' + V + 'far2)" x="' + (14 + i * 11) + '" y="' + (-7 - (i * 7) % 3 * 3) + '" width="10" height="' + (8 + (i * 7) % 3 * 3) + '"/>';
    cargoDef += '<rect ' + V + 'far2)" x="166" y="-24" width="22" height="25"/><rect ' + V + 'far2)" x="173" y="-32" width="7" height="9"/><rect ' + V + 'far2)" x="20" y="-22" width="1.2" height="16"/>' +
      '<circle ' + V + 'nav)" cx="20.6" cy="-23" r="1.4"/><circle ' + V + 'nav)" cx="176" cy="-34" r="1.4"/><rect ' + V + 'navw)" x="168" y="-20" width="18" height="2"/></g>';
    var taxiDef = '<g id="hobb-taxi"><path style="fill:#F2C230" d="M0 -3H48L43 7H7Z"/><rect ' + V + 'dark)" x="4" y="2" width="40" height="1.6"/>' +
      '<path ' + V + 'deck)" d="M14 -3V-11H32L36 -3Z"/><rect ' + V + 'win)" x="17" y="-9" width="14" height="4"/></g>';
    var boatDef = '<g id="hobb-boat"><path style="fill:#2D6E8E" d="M0 -6Q4 6 14 7H40Q50 5 55 -7L46 -3H7Z"/><path style="fill:#F3EEE2" d="M3 -3H47L45 0H5Z"/>' +
      '<rect ' + V + 'deck)" x="30" y="-13" width="12" height="10"/><rect ' + V + 'win)" x="33" y="-11" width="6" height="3"/><rect ' + V + 'dark)" x="18" y="-26" width="1" height="23"/>' +
      '<path style="fill:#D0182F" d="M19 -26h7v4h-7z"/><circle ' + V + 'nav)" cx="45" cy="-15" r="1.6"/></g>';
    function vessel(id, cls, sc, flip, wl, len, wakeN) {
      var w = '';
      for (var k = 0; k < wakeN; k++) w += '<rect class="wake" style="animation-delay:' + (k * 0.3).toFixed(1) + 's" x="' + (len + 2 + k * 13) + '" y="' + (wl - 5 + (k % 3) * 3) + '" width="' + (24 - k * 3) + '" height="1.3" rx="0.6"/>';
      return '<g class="v ' + cls + '"><g transform="scale(' + (flip ? -sc : sc) + ' ' + sc + ')">' +
        '<g class="ferry-reflect" transform="matrix(1 0 0 -1 0 ' + 2 * wl + ')"><use href="#' + id + '"/></g>' +
        '<g class="bob"><use href="#' + id + '"/></g>' + w + '</g></g>';
    }
    var shipsFar = vessel('hobb-cargo', 'v-cargo', 0.42, true, 10, 200, 0) + vessel('hobb-ferry', 'v-ferry3', 0.4, false, 12, 132, 3);
    var shipsNear = vessel('hobb-ferry', 'v-ferry2', 0.62, true, 12, 132, 4) + vessel('hobb-boat', 'v-boat', 0.85, false, 7, 55, 2) +
      vessel('hobb-ferry', 'v-ferry1', 1, false, 12, 132, 5) + vessel('hobb-taxi', 'v-taxi', 0.95, true, 7, 48, 6);

    // ---- more gulls: some cross the sky, some circle over the water
    gulls = '';
    var gullPlan = [['gullA', 38, 0, 1], ['gullB', 46, -14, 0.8], ['gullA', 52, -30, 0.7], ['gullB', 41, -6, 0.9], ['gullC', 14, 0, 0.8],
      ['gullC', 17, -6, 0.65], ['gullD', 16, -3, 0.75], ['gullD', 19, -11, 0.6], ['gullA', 60, -44, 0.55], ['gullB', 33, -20, 1.1], ['gullE', 24, -8, 0.7]];
    gullPlan.forEach(function (gp, j) {
      gulls += '<g style="animation:' + gp[0] + ' ' + gp[1] + 's linear infinite ' + gp[2] + 's"><g transform="scale(' + gp[3] + ')"><path fill="none" stroke-width="1.6" stroke-linecap="round" d="M-9 0Q-5 -5 0 0Q5 -5 9 0">' +
        '<animate attributeName="d" dur="' + (0.6 + (j % 4) * 0.13).toFixed(2) + 's" repeatCount="indefinite" values="M-9 0Q-5 -5 0 0Q5 -5 9 0;M-9 3Q-5 -1 0 0Q5 -1 9 3;M-9 0Q-5 -5 0 0Q5 -5 9 0"/></path></g></g>';
    });

    // ---- background lights: far shores, the bridge's colour-changing LEDs and traffic, a beacon, a plane
    var farLights = '';
    for (i = 0; i < 80; i++) {
      var lx = i < 50 ? 1130 + rnd() * 470 : rnd() * 760, base = lx > 1120 ? B - 4 - rnd() * (lx > 1380 ? 30 : 18) : B - 46 - rnd() * 18 * (1 - lx / 900);
      farLights += '<rect class="twk" style="animation-duration:' + (2 + rnd() * 5).toFixed(1) + 's;animation-delay:-' + (rnd() * 6).toFixed(1) + 's" x="' + f(lx) + '" y="' + f(base) + '" width="1.6" height="1.6"/>';
    }
    var bridgeLights = '';
    for (i = 0; i < 26; i++) { x = 1352 + i * 10; bridgeLights += '<circle class="led" style="animation-delay:-' + (i * 0.35).toFixed(2) + 's" cx="' + x + '" cy="' + (B - 31) + '" r="1.3"/>'; }
    for (i = 0; i < 12; i++) {
      x = 1408 + i * 16; var ly = B - 96 + 62 * (1 - Math.pow((x - 1501) / 101, 2));
      bridgeLights += '<circle class="led" style="animation-delay:-' + (i * 0.5).toFixed(2) + 's" cx="' + x + '" cy="' + f(ly) + '" r="1.1"/>';
    }
    bridgeLights += '<circle class="led" cx="1390" cy="' + (B - 97) + '" r="1.6"/><circle class="led" cx="1403" cy="' + (B - 97) + '" r="1.6"/>';
    for (i = 0; i < 7; i++) {
      bridgeLights += '<rect class="car" style="animation:carR ' + (8 + i * 1.7).toFixed(1) + 's linear infinite -' + (i * 2.3).toFixed(1) + 's" x="1340" y="' + (B - 36) + '" width="3" height="1.2" fill="#FFF4D6"/>';
      bridgeLights += '<rect class="car" style="animation:carL ' + (9 + i * 1.5).toFixed(1) + 's linear infinite -' + (i * 1.9).toFixed(1) + 's" x="1340" y="' + (B - 34.5) + '" width="3" height="1.2" fill="#FF5A4E"/>';
    }
    bridgeLights += '<circle class="beacon" cx="1483" cy="' + (B - 114) + '" r="2.2"/>';
    var plane = '<g class="plane"><circle r="1.3" fill="#FFFFFF"/><circle class="blink" cx="-5" r="1.3" fill="#FF4A3D"/></g>';

    return '<svg viewBox="0 0 1600 300" preserveAspectRatio="xMidYMax slice" role="img" aria-label="The Istanbul skyline: Galata Tower, the Blue Mosque, Hagia Sophia and Maiden’s Tower">' +
      '<defs>' +
        '<linearGradient id="hobbSky" x1="0" y1="0" x2="0" y2="1"><stop offset="0"/><stop offset="0.62"/><stop offset="1"/></linearGradient>' +
        '<linearGradient id="hobbWater" x1="0" y1="0" x2="0" y2="1"><stop offset="0"/><stop offset="1"/></linearGradient>' +
        '<linearGradient id="hobbHaze" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-opacity="0"/><stop offset="1" stop-opacity="0.55"/></linearGradient>' +
        '<linearGradient id="hobbFlood" gradientUnits="userSpaceOnUse" x1="0" y1="' + B + '" x2="0" y2="' + (B - 200) + '"><stop offset="0" stop-color="#E7AE62"/><stop offset="0.4" stop-color="#9A6A45"/><stop offset="1" stop-color="#3B2A33"/></linearGradient>' +
        '<radialGradient id="hobbGlow"><stop offset="0" stop-opacity="0.75"/><stop offset="0.35" stop-opacity="0.22"/><stop offset="1" stop-opacity="0"/></radialGradient>' +
        '<radialGradient id="hobbLamp"><stop offset="0" stop-color="#FFE2A0" stop-opacity="0.95"/><stop offset="1" stop-color="#FFB85C" stop-opacity="0"/></radialGradient>' +
        '<filter id="hobbBlur" x="-20%" y="-200%" width="140%" height="500%"><feGaussianBlur stdDeviation="5"/></filter>' +
        '<filter id="hobbRipple" filterUnits="userSpaceOnUse" x="0" y="' + B + '" width="1600" height="' + (300 - B) + '"><feTurbulence type="fractalNoise" baseFrequency="0.006 0.16" numOctaves="2" seed="4"/><feDisplacementMap in="SourceGraphic" scale="9" xChannelSelector="R" yChannelSelector="G"/></filter>' +
        '<mask id="hobbMoon"><circle r="15" fill="#fff"/><circle cx="7" cy="-5" r="13" fill="#000"/></mask>' +
        ferryDef + cargoDef + taxiDef + boatDef +
        '<clipPath id="hobbSea"><rect y="' + B + '" width="1600" height="' + (300 - B) + '"/></clipPath>' +
      '</defs>' +
      '<rect width="1600" height="300" fill="url(#hobbSky)"/>' +
      '<g class="sky-stars" fill="#FFF6DA">' + stars + '</g>' +
      '<g class="sky-sun"><circle class="sun-glow" r="130" fill="url(#hobbGlow)"/><circle class="sun-disc" r="17"/><circle class="moon" r="15" mask="url(#hobbMoon)"/></g>' +
      '<g class="sky-clouds" filter="url(#hobbBlur)">' + clouds + '</g>' +
      '<g class="sky-gulls">' + gulls + '</g>' + '<g class="night-sky">' + plane + '</g>' +
      '<g id="hobb-land"><g class="l-far">' + far + cable + '</g>' + '<g class="lights" fill="#FFE2A6">' + farLights + '</g>' +
        '<rect class="haze" y="' + (B - 90) + '" width="1600" height="90" fill="url(#hobbHaze)"/>' +
        '<g class="l-mid">' + mid + '</g><g class="l-near">' + near + '</g><g class="l-lm">' + lm + '</g></g>' +
      '<g class="lights" fill="#FFD58A">' + wins + '</g>' + '<g class="bridge-lights">' + bridgeLights + '</g>' +
      '<g class="lamps" fill="url(#hobbLamp)">' + lamps + '</g>' +
      '<rect class="sea" y="' + B + '" width="1600" height="' + (300 - B) + '" fill="url(#hobbWater)"/>' +
      '<g clip-path="url(#hobbSea)"><g class="reflection" filter="url(#hobbRipple)"><g transform="matrix(1 0 0 -1 0 ' + (2 * B) + ')"><use href="#hobb-land"/><g class="l-lm">' + mt + '</g></g></g></g>' +
      '<rect class="shoreline" y="' + (B - 1) + '" width="1600" height="1.5"/>' +
      '<g class="sky-glints">' + glints + '</g>' +
      '<g class="ripples">' + ripples + '</g>' +
      '<g class="vessels">' + shipsFar + '</g>' +
      '<g class="island"><g class="l-lm">' + mt + '</g><g class="lights" fill="#FFD58A">' + mtWin + '</g></g>' +
      '<g class="vessels">' + shipsNear + '</g>' +
      '</svg>';
  }
  function skyline() {
    var footer = document.querySelector('.site-footer');
    if (!footer) return;
    var wrap = document.createElement('div');
    wrap.className = 'istanbul' + (reduce ? ' is-still' : '');
    wrap.innerHTML = skylineSVG() + '<p class="istanbul-time"></p>';
    footer.parentNode.insertBefore(wrap, footer);
    var q = function (s) { return wrap.querySelectorAll(s); };
    var sky = q('#hobbSky stop'), water = q('#hobbWater stop'), haze = q('#hobbHaze stop'), glow = q('#hobbGlow stop');
    var sunG = wrap.querySelector('.sky-sun'), label = wrap.querySelector('.istanbul-time'), glints = wrap.querySelector('.sky-glints');
    function paint() {
      var t = istanbulTime(), mode = skyFor(t.h), c = SKIES[mode], lit = mode === 'night' || mode === 'dusk';
      sky[0].setAttribute('stop-color', c.top); sky[1].setAttribute('stop-color', c.mid); sky[2].setAttribute('stop-color', c.hor);
      water[0].setAttribute('stop-color', c.wt); water[1].setAttribute('stop-color', c.wb);
      haze[0].setAttribute('stop-color', c.hor); haze[1].setAttribute('stop-color', c.hor);
      glow.forEach(function (s) { s.setAttribute('stop-color', c.sun); });
      q('.l-far').forEach(function (g) { g.setAttribute('fill', mix(c.sil, c.hor, 0.6)); });
      q('.bridge').forEach(function (g) { g.setAttribute('stroke', mix(c.sil, c.hor, 0.6)); });
      q('.l-mid').forEach(function (g) { g.setAttribute('fill', mix(c.sil, c.hor, 0.3)); });
      q('.l-near').forEach(function (g) { g.setAttribute('fill', c.sil); });
      q('.l-lm').forEach(function (g) { g.setAttribute('fill', lit ? 'url(#hobbFlood)' : c.sil); });
      wrap.style.setProperty('--cloud', c.cloud); wrap.style.setProperty('--cloud-op', c.cop);
      wrap.style.setProperty('--sun', c.sun); wrap.style.setProperty('--sil', c.sil); wrap.style.setProperty('--hor', c.hor);
      var dark = lit, warm = mode === 'golden' || mode === 'sunset';
      var vc = { hull: dark ? '#2C3456' : warm ? '#E8C3A6' : '#F4F1EA', deck: dark ? '#2C3456' : warm ? '#E5BFA2' : '#EDE8DE',
        win: dark ? '#FFD58A' : '#2B3A55', dark: dark ? '#141829' : '#1E1E22', far2: mix(c.sil, c.hor, 0.5), nav: dark || mode === 'sunset' ? '#FFE9B0' : 'transparent', navw: dark ? '#FFD58A' : 'transparent' };
      for (var k in vc) wrap.style.setProperty('--' + k, vc[k]);
      wrap.setAttribute('data-sky', mode);
      // the sun (or crescent moon) arcs across the sky through the day
      var frac = lit ? (((t.h + 24 - 19) % 24) * 60 + t.m) / 600 : ((t.h - 5) * 60 + t.m) / 840;
      frac = Math.max(0.04, Math.min(0.96, frac));
      var sx = 140 + frac * 1320, sy = B - 14 - Math.sin(frac * Math.PI) * 190;
      sunG.setAttribute('transform', 'translate(' + f(sx) + ' ' + f(sy) + ')');
      glints.setAttribute('transform', 'translate(' + f(sx) + ' 0)');
      var greeting = { night: 'The city is asleep.', dawn: 'The first ferries are leaving.', day: 'The çay is fresh.',
        golden: 'The Bosphorus is turning gold.', sunset: 'Sunset over the Golden Horn.', dusk: 'The lamps are coming on.' }[mode];
      label.textContent = 'It’s ' + t.label + ' in Istanbul · ' + greeting;
    }
    paint();
    setInterval(paint, 30000);
  }

  /* ------------------------------------------------------------------ 2b. "Çay is brewing" footer */
  // FOOTER_SCENE: 'cay' = tea-glass scene (current) · 'skyline' = Istanbul Skyline V1 (also saved on branch istanbul-skyline-v1)
  var FOOTER_SCENE = 'skyline';
  function cayFooter() {
    var footer = document.querySelector('.site-footer');
    if (!footer) return;
    var tile = '';
    for (var r = 0; r < 4; r++) for (var c = 0; c < 18; c++) {
      var x = c * 96 + (r % 2) * 48, y = r * 80 + 20;
      tile += '<use href="#cayTulip" x="' + x + '" y="' + y + '"/>';
    }
    var tess = '', cols = ['#2A8FA8', '#C9A24E', '#B3302A', '#1F4FA0', '#F2E6D0', '#3FA36B'];
    for (var i = 0; i < 46; i++) {
      var a = i * 2.39996, rr = 4 + Math.sqrt(i) * 3.9;
      tess += '<circle cx="' + (Math.cos(a) * rr).toFixed(1) + '" cy="' + (Math.sin(a) * rr * 0.92).toFixed(1) + '" r="2.6" fill="' + cols[i % cols.length] + '"/>';
    }
    var glass = 'M112 88C110 118 127 148 130 163C133 176 118 192 120 208C121 221 133 229 150 229C167 229 179 221 180 208C182 192 167 176 170 163C173 148 190 118 188 88Z';
    var art =
      '<svg class="cay-art" viewBox="0 0 300 300" aria-hidden="true">' +
      '<defs>' +
        '<radialGradient id="cayWarm" cx="50%" cy="62%" r="55%"><stop offset="0" stop-color="#FFB35C" stop-opacity=".38"/><stop offset="1" stop-color="#FFB35C" stop-opacity="0"/></radialGradient>' +
        '<linearGradient id="cayTea" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="#D8662A"/><stop offset=".35" stop-color="#B3381A"/><stop offset="1" stop-color="#6E170B"/></linearGradient>' +
        '<linearGradient id="cayBrass" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="#E9C46A"/><stop offset=".55" stop-color="#B8862F"/><stop offset="1" stop-color="#7A5418"/></linearGradient>' +
        '<linearGradient id="caySaucer" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="#D23A3A"/><stop offset="1" stop-color="#8E1C22"/></linearGradient>' +
        '<clipPath id="cayGlass"><path d="' + glass + '"/></clipPath>' +
      '</defs>' +
      '<ellipse cx="150" cy="172" rx="146" ry="112" fill="url(#cayWarm)"/>' +
      // brass tray
      '<ellipse cx="150" cy="262" rx="138" ry="25" fill="#5E3F12"/><ellipse cx="150" cy="257" rx="138" ry="24" fill="url(#cayBrass)"/>' +
      '<ellipse cx="150" cy="257" rx="120" ry="18" fill="none" stroke="#F3D88E" stroke-opacity=".55" stroke-width="1.2" stroke-dasharray="2 4"/>' +
      '<path d="M40 252Q90 244 120 246" stroke="#FFF1C2" stroke-opacity=".5" stroke-width="2" fill="none" stroke-linecap="round"/>' +
      // Turkish delight on a little plate
      '<ellipse cx="62" cy="252" rx="34" ry="8" fill="#F4EEE2"/><ellipse cx="62" cy="250" rx="28" ry="5.5" fill="#E6DCCB"/>' +
      '<g fill="#E58AA0"><path d="M44 236l12-3 10 4v10l-12 3-10-4z"/><path d="M62 238l11-3 9 4v9l-11 3-9-4z"/><path d="M54 230l10-3 9 3v8l-10 3-9-3z" fill="#F2A7B8"/></g>' +
      '<g fill="#FFFFFF" opacity=".85"><circle cx="50" cy="236" r=".9"/><circle cx="58" cy="233" r=".9"/><circle cx="66" cy="238" r=".9"/><circle cx="74" cy="240" r=".9"/><circle cx="60" cy="230" r=".9"/><circle cx="68" cy="231" r=".9"/></g>' +
      // sugar cubes
      '<g><path d="M228 236l12-4 12 4-12 4z" fill="#FFFFFF"/><path d="M228 236v12l12 4v-12z" fill="#E7E2D6"/><path d="M252 236v12l-12 4v-12z" fill="#D2CCBE"/></g>' +
      '<g><path d="M244 246l10-3 10 3-10 3z" fill="#FFFFFF"/><path d="M244 246v10l10 3v-10z" fill="#E7E2D6"/><path d="M264 246v10l-10 3v-10z" fill="#D2CCBE"/></g>' +
      // saucer
      '<ellipse cx="150" cy="238" rx="64" ry="13" fill="#5A1015"/><ellipse cx="150" cy="235" rx="64" ry="12.5" fill="url(#caySaucer)"/>' +
      '<ellipse cx="150" cy="235" rx="64" ry="12.5" fill="none" stroke="#E9C46A" stroke-width="1.6"/>' +
      '<ellipse cx="150" cy="234" rx="40" ry="7" fill="none" stroke="#F7E7C6" stroke-opacity=".7" stroke-width="1" stroke-dasharray="1.5 3"/>' +
      // teaspoon resting on the saucer
      '<path d="M176 236L212 214" stroke="#D9DDE3" stroke-width="2.2" stroke-linecap="round"/><ellipse cx="172" cy="238.5" rx="6" ry="3" fill="#C9CED6" transform="rotate(-30 172 238.5)"/>' +
      // the tulip glass with tea
      '<g clip-path="url(#cayGlass)"><rect x="100" y="104" width="100" height="130" fill="url(#cayTea)"/>' +
        '<ellipse cx="150" cy="104" rx="38" ry="4" fill="#E98A47"/>' +
        '<path d="M126 120C124 150 136 170 134 190" stroke="#FFD9A8" stroke-opacity=".35" stroke-width="5" fill="none"/></g>' +
      '<path d="' + glass + '" fill="#FFFFFF" fill-opacity=".1" stroke="#FFFFFF" stroke-opacity=".6" stroke-width="1.4"/>' +
      '<ellipse cx="150" cy="88" rx="38" ry="4.5" fill="none" stroke="#FFFFFF" stroke-opacity=".75" stroke-width="1.4"/>' +
      '<path d="M120 96C120 118 132 146 136 160" stroke="#FFFFFF" stroke-opacity=".55" stroke-width="2.6" fill="none" stroke-linecap="round"/>' +
      '<path d="M128 196C127 208 132 218 140 222" stroke="#FFFFFF" stroke-opacity=".4" stroke-width="2" fill="none" stroke-linecap="round"/>' +
      // steam
      '<g class="cay-steam" fill="none" stroke="#FFFFFF" stroke-linecap="round">' +
        '<path class="st s1" d="M140 80C128 66 152 56 140 40C130 27 148 18 140 4" stroke-width="3"/>' +
        '<path class="st s2" d="M156 82C168 68 146 58 158 42C168 30 150 20 160 6" stroke-width="2.6"/>' +
        '<path class="st s3" d="M149 84C142 72 158 64 150 50C144 40 154 30 150 18" stroke-width="2.2"/>' +
      '</g>' +
      '</svg>';
    var wrap = document.createElement('div');
    wrap.className = 'cay' + (reduce ? ' is-still' : '');
    wrap.innerHTML =
      '<svg class="cay-bg" aria-hidden="true" preserveAspectRatio="xMidYMid slice" viewBox="0 0 1600 300"><defs>' +
        '<g id="cayTulip"><path d="M0 26C-9 18-10 6-5-4C-3 2 0 4 0 4C0 4 3 2 5-4C10 6 9 18 0 26Z"/><path d="M0 26V40M0 34C-6 30-10 30-13 33M0 36C6 32 10 32 13 35" fill="none" stroke-width="1.4"/></g></defs>' +
        '<g class="cay-tiles">' + tile + '</g>' +
        '<g class="cay-lamp"><path d="M0 0V58" stroke="#C9A24E" stroke-width="1.2"/><path d="M-6 58h12l-2 8h-8z" fill="#C9A24E"/>' +
          '<circle cy="96" r="44" fill="#FFB35C" opacity=".16"/><g transform="translate(0 96)"><circle r="30" fill="#1A2550"/>' + tess + '</g>' +
          '<path d="M-5 126h10l-2 7h-6z" fill="#C9A24E"/></g>' +
      '</svg>' +
      '<div class="cay-inner">' + art +
        '<div class="cay-text"><p class="cay-line">Pull up a cushion.<br><em>The çay is fresh.</em></p><p class="cay-time"></p></div>' +
      '</div>';
    footer.parentNode.insertBefore(wrap, footer);
    var t = wrap.querySelector('.cay-time');
    function tick() { t.textContent = 'It’s ' + istanbulTime().label + ' in Istanbul'; }
    tick(); setInterval(tick, 30000);
  }

  /* ------------------------------------------------------------------ 3. Evil-eye (nazar) cursor trail */
  function petals() {
    if (reduce) return;
    var cv = document.createElement('canvas');
    cv.className = 'petal-canvas'; cv.setAttribute('aria-hidden', 'true');
    document.body.appendChild(cv);
    var ctx = cv.getContext('2d'), dpr = Math.min(window.devicePixelRatio || 1, 2), list = [], last = 0, running = false;
    function size() { cv.width = innerWidth * dpr; cv.height = innerHeight * dpr; ctx.setTransform(dpr, 0, 0, dpr, 0, 0); }
    size(); addEventListener('resize', size);
    var shades = [];
    function spawn(x, y, n, burst) {
      for (var i = 0; i < n; i++) {
        if (list.length > 60) list.shift();
        list.push({ x: x, y: y, vx: (Math.random() - 0.5) * (burst ? 3 : 0.8), vy: burst ? -Math.random() * 2.5 : Math.random() * 0.4,
          r: 0, vr: 0, s: 5.5 + Math.random() * 4, life: 0,
          max: 60 + Math.random() * 35 });
      }
      if (!running) { running = true; requestAnimationFrame(tick); }
    }
    function petal(p) {               // a nazar boncuğu (evil eye bead): navy, white, light blue, black pupil
      var a = Math.max(0, 1 - p.life / p.max), r = p.s * Math.min(1, p.life / 8 + 0.4);
      ctx.save(); ctx.translate(p.x, p.y); ctx.globalAlpha = a;
      ctx.fillStyle = '#123A8C'; ctx.beginPath(); ctx.arc(0, 0, r, 0, 6.283); ctx.fill();
      ctx.fillStyle = '#FFFFFF'; ctx.beginPath(); ctx.arc(0, 0, r * 0.66, 0, 6.283); ctx.fill();
      ctx.fillStyle = '#5FB8E8'; ctx.beginPath(); ctx.arc(0, 0, r * 0.46, 0, 6.283); ctx.fill();
      ctx.fillStyle = '#0B0F1E'; ctx.beginPath(); ctx.arc(0, 0, r * 0.24, 0, 6.283); ctx.fill();
      ctx.globalAlpha = a * 0.8; ctx.fillStyle = '#FFFFFF';
      ctx.beginPath(); ctx.arc(-r * 0.42, -r * 0.45, r * 0.14, 0, 6.283); ctx.fill();
      ctx.restore();
    }
    function tick() {
      ctx.clearRect(0, 0, innerWidth, innerHeight);
      list = list.filter(function (p) { return p.life < p.max; });
      list.forEach(function (p) {
        p.life++; p.vy += 0.022; p.vx += Math.sin((p.life + p.s * 10) / 12) * 0.03;
        p.x += p.vx; p.y += p.vy; p.r += p.vr; petal(p);
      });
      if (list.length) requestAnimationFrame(tick); else { running = false; ctx.clearRect(0, 0, innerWidth, innerHeight); }
    }
    addEventListener('pointermove', function (e) {
      if (e.pointerType !== 'mouse') return;
      var now = performance.now();
      if (now - last > 45) { last = now; spawn(e.clientX, e.clientY, 1, false); }
    }, { passive: true });
    addEventListener('pointerdown', function (e) {
      if (e.pointerType !== 'mouse') spawn(e.clientX, e.clientY, 7, true);
    }, { passive: true });
  }

  ebru();
  if (FOOTER_SCENE === 'skyline') skyline(); else cayFooter();
  petals();
})();

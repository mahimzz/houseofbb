/* House of BB: Ottoman touches.
   1. Ebru (Ottoman paper-marbling) loading screen, once per visit
   2. A living Istanbul skyline above the footer, coloured by the real time in Istanbul
   3. A rose-petal trail that follows the cursor (or bursts on tap)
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
  var SKIES = {           // [top, horizon, water, silhouette]
    night: ['#08122C', '#1B2A57', '#0B1736', '#050B1E'],
    dawn: ['#6F86C2', '#F6B38A', '#5E78A8', '#1A2550'],
    day: ['#7DB9E3', '#D8EEF8', '#3F7FB0', '#13306B'],
    golden: ['#E9A15F', '#FBD9A0', '#5E7FA3', '#2A2450'],
    sunset: ['#5B3F7E', '#F08A5D', '#3E3E70', '#1A1638'],
    dusk: ['#1E2457', '#9B5C86', '#20295A', '#0B1030']
  };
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
  function minaret(x, base, h, w) {
    return '<rect x="' + (x - w / 2) + '" y="' + (base - h) + '" width="' + w + '" height="' + h + '"/>' +
      '<path d="M' + (x - w * 0.75) + ' ' + (base - h) + ' L' + x + ' ' + (base - h - w * 4.2) + ' L' + (x + w * 0.75) + ' ' + (base - h) + 'Z"/>' +
      '<rect x="' + (x - w * 0.9) + '" y="' + (base - h * 0.62) + '" width="' + w * 1.8 + '" height="5"/>' +
      '<rect x="' + (x - w * 0.9) + '" y="' + (base - h * 0.85) + '" width="' + w * 1.8 + '" height="4"/>';
  }
  function dome(x, base, r, finial) {
    return '<path d="M' + (x - r) + ' ' + base + ' A' + r + ' ' + r * 0.92 + ' 0 0 1 ' + (x + r) + ' ' + base + 'Z"/>' +
      (finial ? '<rect x="' + (x - 2) + '" y="' + (base - r * 0.92 - 16) + '" width="4" height="18"/>' : '') +
      '<rect x="' + (x - r - 6) + '" y="' + base + '" width="' + (2 * r + 12) + '" height="40"/>';
  }
  function skylineSVG() {
    var b = 176, s = '';
    // left: a grand mosque with six minarets and cascading domes
    [[300, 64], [240, 34], [360, 34], [205, 20], [395, 20]].forEach(function (d, i) { s += dome(d[0], b - (i ? 0 : 24), d[1], i === 0); });
    s += '<rect x="180" y="' + (b - 24) + '" width="240" height="30"/>';
    [130, 180, 245, 355, 420, 470].forEach(function (x, i) { s += minaret(x, b + 4, i === 0 || i === 5 ? 96 : 118, 9); });
    // centre: Galata-style tower with a conical cap
    s += '<rect x="700" y="' + (b - 112) + '" width="44" height="122"/>' +
         '<rect x="694" y="' + (b - 124) + '" width="56" height="14"/>' +
         '<path d="M692 ' + (b - 124) + ' L722 ' + (b - 170) + ' L752 ' + (b - 124) + 'Z"/>';
    // rooftops of the old city
    for (var i = 0; i < 26; i++) {
      var x = 520 + i * 34, h = 18 + ((i * 37) % 30);
      if (x > 680 && x < 760) continue;
      s += '<rect x="' + x + '" y="' + (b - h) + '" width="30" height="' + (h + 10) + '"/>' +
           '<path d="M' + (x - 2) + ' ' + (b - h) + ' L' + (x + 15) + ' ' + (b - h - 12) + ' L' + (x + 32) + ' ' + (b - h) + 'Z"/>';
    }
    // right: a great dome with four minarets
    s += dome(1180, b - 34, 86, true) + dome(1080, b - 6, 38, false) + dome(1280, b - 6, 38, false);
    s += '<rect x="1060" y="' + (b - 40) + '" width="240" height="44"/>';
    [1050, 1110, 1250, 1310].forEach(function (x) { s += minaret(x, b + 4, 112, 9); });
    for (i = 0; i < 6; i++) s += dome(1360 + i * 40, b, 14 + (i % 2) * 5, false);
    // lit windows (only visible at night)
    var win = '';
    for (i = 0; i < 40; i++) {
      var wx = 530 + ((i * 97) % 820), wy = b - 8 - ((i * 13) % 18);
      win += '<rect class="sky-win" style="animation-delay:' + ((i * 0.37) % 4).toFixed(2) + 's" x="' + wx + '" y="' + wy + '" width="5" height="6"/>';
    }
    var stars = '';
    for (i = 0; i < 60; i++) {
      stars += '<circle class="sky-star" style="animation-delay:' + ((i * 0.53) % 5).toFixed(2) + 's" cx="' + ((i * 241) % 1440) + '" cy="' + (8 + (i * 47) % 110) + '" r="' + (i % 4 ? 1.1 : 1.8) + '"/>';
    }
    var ripples = '';
    for (i = 0; i < 18; i++) ripples += '<rect class="sky-ripple" style="animation-delay:' + (i * 0.4).toFixed(1) + 's" x="' + ((i * 167) % 1400) + '" y="' + (196 + (i * 11) % 34) + '" width="' + (40 + (i * 23) % 60) + '" height="2" rx="1"/>';
    var gulls = '';
    for (i = 0; i < 3; i++) gulls += '<path class="sky-gull g' + i + '" d="M0 0 q7 -7 14 0 q7 -7 14 0" fill="none" stroke-width="2.2" stroke-linecap="round"/>';
    return '<svg viewBox="0 0 1440 240" preserveAspectRatio="xMidYMax slice" role="img" aria-label="Istanbul skyline">' +
      '<defs><linearGradient id="skyG" x1="0" y1="0" x2="0" y2="1"><stop offset="0" class="sky-top"/><stop offset="1" class="sky-hor"/></linearGradient></defs>' +
      '<rect width="1440" height="240" fill="url(#skyG)"/>' +
      '<g class="sky-stars" fill="#FFF6DA">' + stars + '</g>' +
      '<circle class="sky-sun" r="26"/>' +
      '<g class="sky-gulls">' + gulls + '</g>' +
      '<g class="sky-city">' + s + '</g>' +
      '<g class="sky-lights" fill="#FFD27A">' + win + '</g>' +
      '<rect class="sky-water" y="186" width="1440" height="54"/>' +
      '<g class="sky-ripples">' + ripples + '</g>' +
      '<g class="sky-ferry"><path d="M0 0 H86 L78 12 H8 Z" class="ferry-hull"/><rect x="14" y="-12" width="56" height="12" class="ferry-deck"/>' +
      '<rect x="22" y="-9" width="6" height="5" class="ferry-win"/><rect x="34" y="-9" width="6" height="5" class="ferry-win"/><rect x="46" y="-9" width="6" height="5" class="ferry-win"/>' +
      '<rect x="44" y="-26" width="9" height="14" class="ferry-funnel"/></g>' +
      '</svg>';
  }
  function skyline() {
    var footer = document.querySelector('.site-footer');
    if (!footer) return;
    var wrap = document.createElement('div');
    wrap.className = 'istanbul' + (reduce ? ' is-still' : '');
    wrap.innerHTML = skylineSVG() + '<p class="istanbul-time"></p>';
    footer.parentNode.insertBefore(wrap, footer);
    var stops = wrap.querySelectorAll('stop'), city = wrap.querySelector('.sky-city'), water = wrap.querySelector('.sky-water');
    var sun = wrap.querySelector('.sky-sun'), label = wrap.querySelector('.istanbul-time');
    function paint() {
      var t = istanbulTime(), mode = skyFor(t.h), c = SKIES[mode];
      stops[0].setAttribute('stop-color', c[0]); stops[1].setAttribute('stop-color', c[1]);
      water.setAttribute('fill', c[2]); city.setAttribute('fill', c[3]);
      wrap.setAttribute('data-sky', mode);
      // sun by day, moon by night, moving across the sky
      var night = mode === 'night' || mode === 'dusk';
      var frac = night ? (((t.h + 24 - 19) % 24) * 60 + t.m) / (10 * 60) : ((t.h - 5) * 60 + t.m) / (14 * 60);
      frac = Math.max(0, Math.min(1, frac));
      sun.setAttribute('cx', (120 + frac * 1200).toFixed(0));
      sun.setAttribute('cy', (150 - Math.sin(frac * Math.PI) * 110).toFixed(0));
      sun.setAttribute('fill', night ? '#F4ECD2' : mode === 'day' ? '#FFF3C4' : '#FFC27A');
      var greeting = mode === 'night' ? 'The city is asleep.' : mode === 'dawn' ? 'The first ferries are leaving.' :
        mode === 'day' ? 'The çay is fresh.' : mode === 'golden' ? 'The Bosphorus is turning gold.' :
        mode === 'sunset' ? 'Sunset over the Golden Horn.' : 'The lamps are coming on.';
      label.textContent = 'It’s ' + t.label + ' in Istanbul. ' + greeting;
    }
    paint();
    setInterval(paint, 30000);
  }

  /* ------------------------------------------------------------------ 3. Rose-petal cursor */
  function petals() {
    if (reduce) return;
    var cv = document.createElement('canvas');
    cv.className = 'petal-canvas'; cv.setAttribute('aria-hidden', 'true');
    document.body.appendChild(cv);
    var ctx = cv.getContext('2d'), dpr = Math.min(window.devicePixelRatio || 1, 2), list = [], last = 0, running = false;
    function size() { cv.width = innerWidth * dpr; cv.height = innerHeight * dpr; ctx.setTransform(dpr, 0, 0, dpr, 0, 0); }
    size(); addEventListener('resize', size);
    var shades = ['#E58AA0', '#F2A7B8', '#D96C86', '#F7C3CF'];
    function spawn(x, y, n, burst) {
      for (var i = 0; i < n; i++) {
        if (list.length > 60) list.shift();
        list.push({ x: x, y: y, vx: (Math.random() - 0.5) * (burst ? 3 : 0.8), vy: burst ? -Math.random() * 2.5 : Math.random() * 0.4,
          r: Math.random() * Math.PI * 2, vr: (Math.random() - 0.5) * 0.12, s: 5 + Math.random() * 5, life: 0,
          max: 70 + Math.random() * 40, c: shades[(Math.random() * shades.length) | 0] });
      }
      if (!running) { running = true; requestAnimationFrame(tick); }
    }
    function petal(p) {
      ctx.save(); ctx.translate(p.x, p.y); ctx.rotate(p.r);
      ctx.globalAlpha = Math.max(0, 1 - p.life / p.max) * 0.9;
      ctx.fillStyle = p.c; ctx.beginPath();
      ctx.moveTo(0, -p.s); ctx.bezierCurveTo(p.s, -p.s, p.s, p.s * 0.8, 0, p.s);
      ctx.bezierCurveTo(-p.s, p.s * 0.8, -p.s, -p.s, 0, -p.s); ctx.fill();
      ctx.globalAlpha *= 0.5; ctx.fillStyle = '#FFFFFF';
      ctx.beginPath(); ctx.ellipse(-p.s * 0.25, -p.s * 0.2, p.s * 0.18, p.s * 0.4, 0.3, 0, Math.PI * 2); ctx.fill();
      ctx.restore();
    }
    function tick() {
      ctx.clearRect(0, 0, innerWidth, innerHeight);
      list = list.filter(function (p) { return p.life < p.max; });
      list.forEach(function (p) {
        p.life++; p.vy += 0.035; p.vx += Math.sin((p.life + p.s * 10) / 12) * 0.03;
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
  skyline();
  petals();
})();

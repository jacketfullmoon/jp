/* ===== Jack's Portfolio — animated skyline ===== */
(function () {
  'use strict';

  var yearEl = document.getElementById('year');
  if (yearEl) yearEl.textContent = new Date().getFullYear();

  var canvas = document.getElementById('city');
  if (!canvas || !canvas.getContext) return;
  var ctx = canvas.getContext('2d');

  var reduced = window.matchMedia('(prefers-reduced-motion: reduce)').matches;
  var fine = window.matchMedia('(hover: hover) and (pointer: fine)').matches;

  var W = 0, H = 0, DPR = 1, PAD = 70;
  var layers = [], stars = [], meteor = null, nextMeteor = 3000;
  var px = 0, py = 0, tx = 0, ty = 0;      // parallax (current / target)
  var rafId = null, last = 0, flickerAt = 0;

  /* deterministic RNG so the skyline looks the same each load */
  function rng(seed) {
    return function () {
      seed |= 0; seed = (seed + 0x6D2B79F5) | 0;
      var t = Math.imul(seed ^ (seed >>> 15), 1 | seed);
      t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
      return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
    };
  }

  /* back -> front */
  var CFG = [
    { seed: 1337, body: '#231348', depth: 0.22, minW: 20, maxW: 42, minH: 0.11, maxH: 0.21,
      gap: 4, grid: 6, win: 2, lit: 0.16, alpha: 0.55 },
    { seed: 9021, body: '#150a2e', depth: 0.52, minW: 30, maxW: 62, minH: 0.14, maxH: 0.27,
      gap: 5, grid: 8, win: 2.5, lit: 0.26, alpha: 0.8 },
    { seed: 4455, body: '#08040f', depth: 1.0,  minW: 44, maxW: 96, minH: 0.17, maxH: 0.38,
      gap: 7, grid: 11, win: 3.4, lit: 0.34, alpha: 1 }
  ];

  function buildLayer(cfg) {
    var lw = W + PAD * 2;
    var c = document.createElement('canvas');
    c.width = Math.max(1, Math.ceil(lw * DPR));
    c.height = Math.max(1, Math.ceil(H * DPR));
    var g = c.getContext('2d');
    g.setTransform(DPR, 0, 0, DPR, 0, 0);

    var r = rng(cfg.seed);
    var windows = [];
    var capped = Math.min(H, 900);
    var x = 0;

    while (x < lw) {
      var bw = Math.round(cfg.minW + r() * (cfg.maxW - cfg.minW));
      var bh = Math.round(capped * (cfg.minH + r() * (cfg.maxH - cfg.minH)));
      var top = H - bh;

      g.globalAlpha = cfg.alpha;
      g.fillStyle = cfg.body;
      g.fillRect(x, top, bw, bh);

      /* occasional rooftop box, spire + red aircraft light */
      if (r() < 0.4) {
        var kw = Math.round(bw * (0.26 + r() * 0.3));
        var kh = Math.round(6 + r() * 16);
        g.fillRect(x + Math.round((bw - kw) / 2), top - kh, kw, kh);
      }
      if (cfg.depth > 0.4 && r() < 0.3) {
        var mastH = Math.round(14 + r() * 40);
        var mx = Math.round(x + bw / 2);
        g.fillRect(mx, top - mastH, 2, mastH);
        g.globalAlpha = 1;
        g.fillStyle = 'rgba(255,90,90,.85)';
        g.fillRect(mx - 1, top - mastH - 3, 4, 4);
        g.globalAlpha = cfg.alpha;
        g.fillStyle = cfg.body;
      }

      /* lit windows */
      var step = cfg.grid, ww = cfg.win, wh = Math.max(2, cfg.win * 1.35);
      var startX = x + Math.max(3, (bw % step) / 2 + 2);
      for (var wy = top + step + 2; wy < H - step; wy += step + 2) {
        for (var wx = startX; wx < x + bw - ww - 2; wx += step) {
          var on = r() < cfg.lit;
          var warm = r() < 0.3;
          windows.push({ x: wx, y: wy, w: ww, h: wh, on: on, warm: warm });
          if (on) paintWindow(g, cfg, windows[windows.length - 1]);
        }
      }

      x += bw + cfg.gap + Math.round(r() * cfg.gap * 2);
    }

    g.globalAlpha = 1;
    return { canvas: c, ctx: g, cfg: cfg, windows: windows, w: lw };
  }

  function paintWindow(g, cfg, win) {
    g.globalAlpha = 1;
    if (win.on) {
      g.fillStyle = win.warm
        ? 'rgba(255,221,160,' + (0.5 + cfg.depth * 0.45) + ')'
        : 'rgba(255,252,240,' + (0.42 + cfg.depth * 0.5) + ')';
    } else {
      g.fillStyle = cfg.body;
    }
    g.fillRect(win.x, win.y, win.w, win.h);
    g.globalAlpha = cfg.alpha;
  }

  function buildStars() {
    var count = Math.round(Math.min(230, Math.max(70, (W * H) / 8200)));
    var r = rng(24601);
    stars = [];
    for (var i = 0; i < count; i++) {
      stars.push({
        x: r() * W,
        y: r() * H * 0.62,
        s: 0.6 + r() * 1.6,
        a: 0.25 + r() * 0.65,
        sp: 0.0006 + r() * 0.0022,
        ph: r() * Math.PI * 2
      });
    }
  }

  function resize() {
    DPR = Math.min(window.devicePixelRatio || 1, 2);
    W = canvas.clientWidth || window.innerWidth;
    H = canvas.clientHeight || window.innerHeight;
    canvas.width = Math.max(1, Math.round(W * DPR));
    canvas.height = Math.max(1, Math.round(H * DPR));
    ctx.setTransform(DPR, 0, 0, DPR, 0, 0);
    layers = CFG.map(buildLayer);
    buildStars();
    render(performance.now());
  }

  function flicker(now) {
    for (var i = 0; i < layers.length; i++) {
      var L = layers[i];
      if (!L.windows.length) continue;
      var hits = 1 + Math.round(Math.random() * 3);
      for (var k = 0; k < hits; k++) {
        var win = L.windows[(Math.random() * L.windows.length) | 0];
        win.on = !win.on;
        paintWindow(L.ctx, L.cfg, win);
      }
    }
  }

  function render(now) {
    ctx.clearRect(0, 0, W, H);

    /* stars */
    for (var i = 0; i < stars.length; i++) {
      var st = stars[i];
      var tw = reduced ? 1 : 0.55 + 0.45 * Math.sin(now * st.sp + st.ph);
      ctx.globalAlpha = Math.min(1, st.a * tw);
      ctx.fillStyle = '#fff';
      ctx.fillRect(st.x + px * 5, st.y + py * 3, st.s, st.s);
    }

    /* shooting star */
    if (meteor) {
      ctx.globalAlpha = meteor.life;
      var grad = ctx.createLinearGradient(meteor.x, meteor.y, meteor.x - meteor.len, meteor.y - meteor.len * 0.42);
      grad.addColorStop(0, 'rgba(255,255,255,.95)');
      grad.addColorStop(1, 'rgba(255,255,255,0)');
      ctx.strokeStyle = grad;
      ctx.lineWidth = 1.6;
      ctx.beginPath();
      ctx.moveTo(meteor.x, meteor.y);
      ctx.lineTo(meteor.x - meteor.len, meteor.y - meteor.len * 0.42);
      ctx.stroke();
    }

    /* skyline layers, each drifting a different amount */
    ctx.globalAlpha = 1;
    for (var j = 0; j < layers.length; j++) {
      var L = layers[j];
      var ox = -PAD + px * PAD * 0.62 * L.cfg.depth;
      var oy = py * 9 * L.cfg.depth;
      ctx.drawImage(L.canvas, ox, oy, L.w, H);
    }
  }

  function tick(now) {
    var dt = Math.min(48, now - last || 16);
    last = now;

    px += (tx - px) * 0.055;
    py += (ty - py) * 0.055;

    if (now - flickerAt > 230) { flicker(now); flickerAt = now; }

    nextMeteor -= dt;
    if (!meteor && nextMeteor <= 0) {
      meteor = {
        x: W * (0.15 + Math.random() * 0.8),
        y: H * (0.04 + Math.random() * 0.3),
        len: 90 + Math.random() * 130,
        vx: 0.42 + Math.random() * 0.3,
        life: 1
      };
      nextMeteor = 7000 + Math.random() * 11000;
    }
    if (meteor) {
      meteor.x += meteor.vx * dt;
      meteor.y += meteor.vx * dt * 0.42;
      meteor.life -= dt / 1100;
      if (meteor.life <= 0) meteor = null;
    }

    render(now);
    rafId = requestAnimationFrame(tick);
  }

  function start() { if (!rafId && !reduced) { last = performance.now(); rafId = requestAnimationFrame(tick); } }
  function stop() { if (rafId) { cancelAnimationFrame(rafId); rafId = null; } }

  /* ---- parallax input ---- */
  if (fine) {
    window.addEventListener('pointermove', function (e) {
      tx = (e.clientX / window.innerWidth) * 2 - 1;
      ty = (e.clientY / window.innerHeight) * 2 - 1;
      var hero = document.querySelector('.hero');
      if (hero) hero.style.transform = 'translate3d(' + (tx * -7) + 'px,' + (ty * -5) + 'px,0)';
    }, { passive: true });
  }

  window.addEventListener('scroll', function () {
    var max = Math.max(1, document.body.scrollHeight - window.innerHeight);
    ty = Math.min(1, (window.scrollY / max) * 2 - (fine ? 0 : 0.2));
  }, { passive: true });

  /* ---- card tilt (mouse only) ---- */
  if (fine) {
    var cards = document.querySelectorAll('.card a, .card .panel');
    Array.prototype.forEach.call(cards, function (el) {
      el.addEventListener('pointermove', function (e) {
        var r = el.getBoundingClientRect();
        var cx = (e.clientX - r.left) / r.width;
        var cy = (e.clientY - r.top) / r.height;
        el.style.setProperty('--mx', (cx * 100) + '%');
        el.style.setProperty('--my', (cy * 100) + '%');
        el.style.transform =
          'perspective(1000px) rotateY(' + ((cx - 0.5) * 13) + 'deg) rotateX(' +
          ((0.5 - cy) * 11) + 'deg) translateY(-6px) scale(1.018)';
        el.style.transition = 'transform .12s linear, box-shadow .45s ease, border-color .45s ease';
      }, { passive: true });

      el.addEventListener('pointerleave', function () {
        el.style.transition = 'transform .6s cubic-bezier(.2,.8,.2,1), box-shadow .45s ease, border-color .45s ease';
        el.style.transform = '';
      });
    });
  }

  /* ---- lifecycle ---- */
  var rt = null;
  window.addEventListener('resize', function () {
    clearTimeout(rt);
    rt = setTimeout(resize, 180);
  });
  document.addEventListener('visibilitychange', function () {
    if (document.hidden) stop(); else start();
  });

  resize();
  start();
})();

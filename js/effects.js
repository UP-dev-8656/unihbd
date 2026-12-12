/* One canvas, nine effects. Particle counts are capped for phones. */
(function () {
  'use strict';
  var TAU = Math.PI * 2;
  var PALETTE = ['#ff5d8f', '#ffd166', '#06d6a0', '#4cc9f0', '#b388ff', '#ff8c42'];

  function rnd(a, b) { return a + Math.random() * (b - a); }
  function pick(list) { return list[(Math.random() * list.length) | 0]; }

  function heart(g, s) {
    g.beginPath();
    g.moveTo(0, s * 0.35);
    g.bezierCurveTo(-s, -s * 0.3, -s * 0.45, -s, 0, -s * 0.45);
    g.bezierCurveTo(s * 0.45, -s, s, -s * 0.3, 0, s * 0.35);
    g.fill();
  }
  function star4(g, s) {
    g.beginPath();
    g.moveTo(0, -s);
    g.quadraticCurveTo(0, 0, s, 0);
    g.quadraticCurveTo(0, 0, 0, s);
    g.quadraticCurveTo(0, 0, -s, 0);
    g.quadraticCurveTo(0, 0, 0, -s);
    g.fill();
  }

  /* count = particles at intensity 1; make(w,h,color,first) ; draw returns false when dead */
  var TYPES = {
    confetti: {
      count: 14,
      make: function (w, h, c, first) { return { x: rnd(0, w), y: first ? rnd(-h, h) : rnd(-40, -10), w: rnd(5, 9), h: rnd(8, 14), v: rnd(40, 100), r: rnd(0, TAU), vr: rnd(-4, 4), c: c || pick(PALETTE), p: rnd(0, TAU) }; },
      draw: function (g, p, dt, t, w, h) {
        p.y += p.v * dt; p.x += Math.sin(t * 2 + p.p) * 30 * dt; p.r += p.vr * dt;
        g.save(); g.translate(p.x, p.y); g.rotate(p.r); g.scale(1, Math.cos(t * 3 + p.p)); g.fillStyle = p.c;
        g.fillRect(-p.w / 2, -p.h / 2, p.w, p.h); g.restore();
        return p.y < h + 20;
      }
    },
    balloons: {
      count: 2,
      make: function (w, h, c, first) { return { x: rnd(0, w), y: first ? rnd(h * 0.3, h * 1.6) : h + rnd(40, 120), s: rnd(16, 28), v: rnd(22, 48), c: c || pick(PALETTE), p: rnd(0, TAU) }; },
      draw: function (g, p, dt, t) {
        p.y -= p.v * dt;
        var x = p.x + Math.sin(t + p.p) * 12;
        g.save(); g.translate(x, p.y); g.globalAlpha = 0.78; g.fillStyle = p.c;
        g.beginPath(); g.ellipse(0, 0, p.s * 0.8, p.s, 0, 0, TAU); g.fill();
        g.beginPath(); g.moveTo(-4, p.s + 5); g.lineTo(0, p.s - 1); g.lineTo(4, p.s + 5); g.fill();
        g.strokeStyle = p.c; g.lineWidth = 1; g.beginPath(); g.moveTo(0, p.s + 5);
        g.quadraticCurveTo(8, p.s * 1.8, -2, p.s * 2.8); g.stroke();
        g.fillStyle = '#fff'; g.globalAlpha = 0.35; g.beginPath(); g.ellipse(-p.s * 0.3, -p.s * 0.4, p.s * 0.14, p.s * 0.28, 0.5, 0, TAU); g.fill();
        g.restore();
        return p.y > -p.s * 4;
      }
    },
    flowers: {
      count: 5,
      make: function (w, h, c, first) { return { x: rnd(0, w), y: first ? rnd(-h, h) : rnd(-40, -10), s: rnd(6, 12), v: rnd(24, 55), r: rnd(0, TAU), c: c || pick(['#ff8fab', '#ffc2d1', '#f9a8d4', '#fde68a']), p: rnd(0, TAU) }; },
      draw: function (g, p, dt, t, w, h) {
        p.y += p.v * dt; p.x += Math.sin(t + p.p) * 22 * dt; p.r += dt;
        g.save(); g.translate(p.x, p.y); g.rotate(p.r); g.fillStyle = p.c;
        for (var i = 0; i < 5; i++) { g.rotate(TAU / 5); g.beginPath(); g.ellipse(0, -p.s * 0.6, p.s * 0.4, p.s * 0.62, 0, 0, TAU); g.fill(); }
        g.fillStyle = '#f6b93b'; g.beginPath(); g.arc(0, 0, p.s * 0.28, 0, TAU); g.fill(); g.restore();
        return p.y < h + 20;
      }
    },
    hearts: {
      count: 4,
      make: function (w, h, c, first) { return { x: rnd(0, w), y: first ? rnd(0, h * 1.4) : h + 20, s: rnd(7, 15), v: rnd(24, 58), c: c || pick(['#ff4d6d', '#ff758f', '#ffb3c1']), p: rnd(0, TAU) }; },
      draw: function (g, p, dt, t) {
        p.y -= p.v * dt;
        g.save(); g.translate(p.x + Math.sin(t * 1.4 + p.p) * 14, p.y); g.globalAlpha = 0.8; g.fillStyle = p.c; heart(g, p.s); g.restore();
        return p.y > -20;
      }
    },
    sparkles: {
      count: 9,
      make: function (w, h, c) { return { x: rnd(0, w), y: rnd(0, h), s: rnd(3, 10), life: 0, max: rnd(1, 2.6), c: c }; },
      draw: function (g, p, dt, t, w, h, colors) {
        p.life += dt;
        var a = Math.sin(Math.PI * Math.min(1, p.life / p.max));
        g.save(); g.translate(p.x, p.y); g.globalAlpha = a; g.fillStyle = p.c || colors.secondary; star4(g, p.s * a); g.restore();
        return p.life < p.max;
      }
    },
    stars: {
      count: 22,
      make: function (w, h, c) { return { x: rnd(0, w), y: rnd(0, h), s: rnd(0.5, 1.8), p: rnd(0, TAU), c: c }; },
      draw: function (g, p, dt, t, w, h, colors) {
        g.globalAlpha = 0.35 + 0.6 * Math.abs(Math.sin(t * 1.3 + p.p));
        g.fillStyle = p.c || (colors.light ? colors.primary : '#ffffff');
        g.beginPath(); g.arc(p.x, p.y, p.s, 0, TAU); g.fill(); g.globalAlpha = 1;
        return true;
      }
    },
    particles: {
      count: 10,
      make: function (w, h, c) { return { x: rnd(0, w), y: rnd(0, h), s: rnd(1.5, 4), vx: rnd(-12, 12), vy: rnd(-16, -3), c: c }; },
      draw: function (g, p, dt, t, w, h, colors) {
        p.x = (p.x + p.vx * dt + w) % w; p.y = (p.y + p.vy * dt + h) % h;
        g.globalAlpha = 0.45; g.fillStyle = p.c || colors.primary; g.beginPath(); g.arc(p.x, p.y, p.s, 0, TAU); g.fill(); g.globalAlpha = 1;
        return true;
      }
    },
    background: {
      count: 0.4,
      make: function (w, h, c) { return { x: rnd(0, w), y: rnd(0, h), s: rnd(0.3, 0.55) * Math.max(w, h), p: rnd(0, TAU), c: c, alt: Math.random() < 0.5 }; },
      draw: function (g, p, dt, t, w, h, colors) {
        var x = p.x + Math.cos(t * 0.25 + p.p) * w * 0.15, y = p.y + Math.sin(t * 0.2 + p.p) * h * 0.1;
        var grad = g.createRadialGradient(x, y, 0, x, y, p.s);
        grad.addColorStop(0, p.c || (p.alt ? colors.primary : colors.secondary)); grad.addColorStop(1, 'rgba(0,0,0,0)');
        g.globalAlpha = 0.13; g.fillStyle = grad; g.fillRect(x - p.s, y - p.s, p.s * 2, p.s * 2); g.globalAlpha = 1;
        return true;
      }
    }
  };

  function Engine(canvas, effects, colors, options) {
    var g = canvas.getContext('2d');
    var w = 0, h = 0, raf = 0, last = 0, clock = 0, fireClock = 0, sparks = [], layers = [], alive = true;
    var still = U.reducedMotion() || (options && options.motion === 'none');
    var mobile = Math.min(window.innerWidth, window.innerHeight) < 600;
    var factor = (mobile && options && options.mobileReduce !== false ? 0.55 : 1) * (options && options.motion === 'calm' ? 0.5 : 1);

    function size() {
      var dpr = Math.min(1.5, window.devicePixelRatio || 1);
      w = canvas.clientWidth || window.innerWidth;
      h = canvas.clientHeight || window.innerHeight;
      canvas.width = w * dpr; canvas.height = h * dpr;
      g.setTransform(dpr, 0, 0, dpr, 0, 0);
    }
    size();
    window.addEventListener('resize', size);

    var fire = null;
    (effects || []).forEach(function (e) {
      if (!e.enabled) return;
      if (e.effect_id === 'fireworks') { fire = e; return; }
      var type = TYPES[e.effect_id];
      if (!type) return;
      var n = Math.max(1, Math.round(type.count * e.intensity * factor)), list = [];
      for (var i = 0; i < n; i++) list.push(type.make(w, h, e.color, true));
      layers.push({ type: type, list: list, speed: Number(e.speed) || 1, color: e.color, id: e.effect_id });
    });
    layers.sort(function (a, b) { return (a.id === 'background' ? -1 : 0) - (b.id === 'background' ? -1 : 0); });

    function explode(x, y, color, n, gravity) {
      for (var i = 0; i < n; i++) {
        var a = rnd(0, TAU), v = rnd(40, 240);
        sparks.push({ x: x, y: y, vx: Math.cos(a) * v, vy: Math.sin(a) * v, life: rnd(0.8, 1.6), c: color || pick(PALETTE), g: gravity || 90, s: rnd(1.6, 3.2) });
      }
      if (sparks.length > 700) sparks.splice(0, sparks.length - 700);
    }

    function frame(now) {
      if (!alive) return;
      raf = requestAnimationFrame(frame);
      var dt = Math.min(0.05, (now - last) / 1000 || 0.016);
      last = now; clock += dt;
      g.clearRect(0, 0, w, h);
      layers.forEach(function (l) {
        for (var i = 0; i < l.list.length; i++) {
          if (!l.type.draw(g, l.list[i], dt * l.speed, clock * l.speed, w, h, colors)) l.list[i] = l.type.make(w, h, l.color, false);
        }
      });
      if (fire) {
        fireClock -= dt * (Number(fire.speed) || 1);
        if (fireClock <= 0) {
          fireClock = Math.max(0.35, 2.8 - fire.intensity * 0.25);
          explode(rnd(w * 0.12, w * 0.88), rnd(h * 0.1, h * 0.5), fire.color, Math.round(46 * factor));
        }
      }
      for (var j = sparks.length - 1; j >= 0; j--) {
        var s = sparks[j];
        s.life -= dt;
        if (s.life <= 0) { sparks.splice(j, 1); continue; }
        s.vx *= 0.97; s.vy = s.vy * 0.97 + s.g * dt; s.x += s.vx * dt; s.y += s.vy * dt;
        g.globalAlpha = Math.min(1, s.life); g.fillStyle = s.c; g.beginPath(); g.arc(s.x, s.y, s.s, 0, TAU); g.fill();
      }
      g.globalAlpha = 1;
    }

    var paused = false;
    function visibility() {
      cancelAnimationFrame(raf);
      if (!document.hidden && alive && !still && !paused) { last = performance.now(); raf = requestAnimationFrame(frame); }
    }
    document.addEventListener('visibilitychange', visibility);
    visibility();

    return {
      pause: function () { paused = true; visibility(); g.clearRect(0, 0, w, h); },
      resume: function () { paused = false; visibility(); },
      burst: function () {
        if (still || paused) return;
        [[0.5, 0.35], [0.2, 0.55], [0.8, 0.5]].forEach(function (p, i) {
          setTimeout(function () { if (alive) explode(w * p[0], h * p[1], null, Math.round(90 * factor), 260); }, i * 220);
        });
      },
      stop: function () {
        alive = false;
        cancelAnimationFrame(raf);
        window.removeEventListener('resize', size);
        document.removeEventListener('visibilitychange', visibility);
        g.clearRect(0, 0, w, h);
      }
    };
  }

  window.Effects = { create: Engine };
})();

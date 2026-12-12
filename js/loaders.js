/* The ten loading animations. */
(function () {
  'use strict';
  function many(n, cls) {
    var out = [];
    for (var i = 0; i < n; i++) out.push(U.el('i', { class: cls, style: '--i:' + i + ';--n:' + n }));
    return out;
  }
  function shape(paths, cls) {
    return U.svg('svg', { viewBox: '0 0 100 100', class: cls, 'aria-hidden': 'true' },
      paths.map(function (p) { return U.svg(p[0], p[1]); }));
  }

  var BUILD = {
    'golden-particles': function () { return many(14, 'gp'); },
    'birthday-cake': function () {
      return [shape([
        ['rect', { x: 18, y: 58, width: 64, height: 28, rx: 5, class: 'c-base' }],
        ['rect', { x: 26, y: 40, width: 48, height: 20, rx: 5, class: 'c-top' }],
        ['path', { d: 'M26 48q6 9 12 0t12 0t12 0t12 0', class: 'c-icing' }],
        ['rect', { x: 48, y: 24, width: 4, height: 17, class: 'c-candle' }],
        ['path', { d: 'M50 8q9 11 0 15q-9-4 0-15', class: 'c-flame' }],
        ['rect', { x: 12, y: 86, width: 76, height: 4, rx: 2, class: 'c-plate' }]
      ], 'cake-svg')];
    },
    'gift-box': function () {
      return [U.el('div', { class: 'gift' }, [U.el('div', { class: 'gift-glow' }), U.el('div', { class: 'gift-lid' }), U.el('div', { class: 'gift-body' })])];
    },
    heartbeat: function () {
      return [shape([['path', { d: 'M50 86C10 58 6 36 18 22c10-12 26-8 32 5c6-13 22-17 32-5c12 14 8 36-32 64z', class: 'hb' }]], 'heart-svg'),
        shape([['path', { d: 'M0 50h28l7-20l12 42l9-32l6 10h38', class: 'ecg' }]], 'ecg-svg')];
    },
    balloons: function () { return [U.el('div', { class: 'balloons' }, many(5, 'bl'))]; },
    sparkle: function () { return [U.el('div', { class: 'sparks' }, many(7, 'sp'))]; },
    circular: function () {
      return [shape([['circle', { cx: 50, cy: 50, r: 40, class: 'ring-track' }], ['circle', { cx: 50, cy: 50, r: 40, class: 'ring' }]], 'ring-svg')];
    },
    typewriter: function (text) {
      var line = U.el('p', { class: 'type' });
      var chars = Array.from(text), i = 0;
      if (U.reducedMotion()) line.textContent = text;
      else {
        var timer = setInterval(function () {
          if (!line.isConnected && i > 0) return clearInterval(timer);
          i = (i + 1) % (chars.length + 14);
          line.textContent = chars.slice(0, i).join('') || ' ';
        }, 85);
      }
      return [line];
    },
    welcome: function (text) { return [U.el('div', { class: 'curtain l' }), U.el('div', { class: 'curtain r' }), U.el('p', { class: 'welcome-word', text: text })]; },
    confetti: function () { return many(24, 'cf'); },
    plain: function () { return [U.el('i', { class: 'plain' })]; }
  };

  window.Loaders = {
    ids: Object.keys(BUILD).filter(function (k) { return k !== 'plain'; }),
    render: function (id, speed, label, title) {
      var build = BUILD[id] || BUILD.plain;
      var stage = U.el('div', { class: 'loader-stage' }, build(title || label));
      return U.el('div', { class: 'loader loader-' + (BUILD[id] ? id : 'plain'), role: 'status', style: '--speed:' + (Number(speed) || 1) },
        [stage, U.el('p', { class: 'loader-label', text: label })]);
    }
  };
})();

/* Applies a theme row (+ the admin's overrides) to a container, and draws decorations. */
(function () {
  'use strict';
  var LIGHT = { 'romantic-pink': 1, 'dreamy-purple': 1, 'pastel-dream': 1, 'luxury-white': 1, 'floral-garden': 1 };

  function luminance(hex) {
    var h = String(hex || '#000').replace('#', '');
    if (h.length === 3) h = h.replace(/./g, '$&$&');
    var c = [0, 2, 4].map(function (i) {
      var v = parseInt(h.substr(i, 2), 16) / 255;
      return v <= 0.03928 ? v / 12.92 : Math.pow((v + 0.055) / 1.055, 2.4);
    });
    return 0.2126 * c[0] + 0.7152 * c[1] + 0.0722 * c[2];
  }

  function resolve(theme, style) {
    theme = theme || {};
    style = style || {};
    var id = theme.theme_id || 'royal-gold';
    var light = !!LIGHT[id];
    var primary = style.primary_color || theme.primary_color || '#d9b45b';
    return {
      id: id, light: light, primary: primary,
      secondary: style.secondary_color || theme.secondary_color || '#f6e3a8',
      background: style.background || theme.background || '#0d0a06',
      surface: style.surface_color || (light ? 'rgba(255,255,255,.78)' : 'rgba(255,255,255,.06)'),
      text: style.text_color || (light ? '#2b2130' : '#f6f2ea'),
      muted: style.muted_color || (light ? '#53465a' : '#b9b2a8'),
      /* whichever of dark or white reads better on the button colour */
      onPrimary: (luminance(primary) + 0.05) / (luminance('#17110a') + 0.05) > 1.05 / (luminance(primary) + 0.05) ? '#17110a' : '#ffffff',
      font: style.font_family || theme.typography || 'Playfair Display',
      scale: (Number(style.font_size) || 100) / 100,
      button: style.button_style || theme.button_style || 'solid',
      decoration: style.decoration || theme.decoration || 'none',
      shadow: style.shadow || 'soft',
      border: style.border || 'thin',
      motion: style.animation_preference || 'full'
    };
  }

  function apply(node, theme, style) {
    var t = resolve(theme, style);
    var vars = {
      '--primary': t.primary, '--secondary': t.secondary, '--bg': t.background, '--surface': t.surface,
      '--text': t.text, '--muted': t.muted, '--on-primary': t.onPrimary,
      '--heading': '"' + t.font + '"', '--scale': t.scale
    };
    Object.keys(vars).forEach(function (k) { node.style.setProperty(k, vars[k]); });
    node.className = node.className.replace(/\s*\b(theme|btn|shadow|border|motion|tone)-[\w-]+/g, '') +
      ' theme-' + t.id + ' btn-' + t.button + ' shadow-' + t.shadow + ' border-' + t.border +
      ' motion-' + t.motion + ' tone-' + (t.light ? 'light' : 'dark');
    return t;
  }

  function flower(cx, cy, r, fill) {
    var g = U.svg('g', { transform: 'translate(' + cx + ' ' + cy + ')' });
    for (var i = 0; i < 6; i++) {
      g.appendChild(U.svg('ellipse', { cx: 0, cy: -r * 0.62, rx: r * 0.38, ry: r * 0.62, fill: fill, opacity: '.9', transform: 'rotate(' + i * 60 + ')' }));
    }
    g.appendChild(U.svg('circle', { r: r * 0.28, fill: '#f6c445' }));
    return g;
  }

  function corner(kind) {
    var s = U.svg('svg', { viewBox: '0 0 160 160', 'aria-hidden': 'true' });
    if (kind === 'floral') {
      s.appendChild(U.svg('path', { d: 'M0 150C30 90 60 50 150 0', fill: 'none', stroke: 'var(--primary)', 'stroke-width': 2 }));
      [[28, 104, -50], [52, 74, 30], [80, 50, -40], [112, 26, 35]].forEach(function (l) {
        s.appendChild(U.svg('ellipse', { cx: l[0], cy: l[1], rx: 16, ry: 7, fill: 'var(--primary)', opacity: '.65', transform: 'rotate(' + l[2] + ' ' + l[0] + ' ' + l[1] + ')' }));
      });
      s.appendChild(flower(38, 42, 26, 'var(--secondary)'));
      s.appendChild(flower(86, 22, 17, 'var(--secondary)'));
      s.appendChild(flower(18, 90, 14, 'var(--secondary)'));
    } else {
      ['M6 154V6H154', 'M16 120V16H120', 'M16 52C46 52 52 46 52 16', 'M26 26C70 30 58 70 36 62C22 54 34 38 46 46', 'M26 26C30 70 70 58 62 36C54 22 38 34 46 46']
        .forEach(function (d) { s.appendChild(U.svg('path', { d: d, fill: 'none', stroke: 'var(--primary)', 'stroke-width': 1.6 })); });
      s.appendChild(U.svg('circle', { cx: 16, cy: 16, r: 5, fill: 'var(--secondary)' }));
    }
    return s;
  }

  function decorate(node, kind) {
    U.clear(node);
    node.className = 'deco deco-' + kind;
    if (kind === 'filigree' || kind === 'floral') {
      ['tl', 'tr', 'bl', 'br'].forEach(function (p) {
        var c = corner(kind);
        c.setAttribute('class', 'corner ' + p);
        node.appendChild(c);
      });
    } else if (kind === 'hearts' || kind === 'bubbles' || kind === 'clouds') {
      for (var i = 0; i < 7; i++) node.appendChild(U.el('i', { class: 'blob b' + i }));
    }
  }

  window.Theme = { resolve: resolve, apply: apply, decorate: decorate };
})();

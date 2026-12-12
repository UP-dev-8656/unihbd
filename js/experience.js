/* The birthday website engine: section builders + eight layout structures. */
(function () {
  'use strict';
  var el = U.el, svg = U.svg;
  var ICONS = { gallery: '▦', memories: '❦', message: '✉', poetry: '❝', surprise: '✦', cake: '♨', final: '♥', welcome: '⌂', countdown: '◷' };

  function byId(list, key, id) { return (list || []).filter(function (r) { return r[key] === id; })[0] || null; }
  function paragraphs(text, cls) {
    return String(text).split(/\n\s*\n/).filter(function (p) { return p.trim(); })
      .map(function (p) { return el('p', { class: cls || 'prose', text: p.trim() }); });
  }

  function mount(root, opts) {
    var cfg = opts.config, profile = opts.profile;
    var lang = opts.lang || cfg.birthday.language || cfg.global.default_language || 'en';
    var offset = (opts.serverNow || Date.now()) - Date.now();
    var objectUrls = [], mediaCache = {};
    var current = null, destroyed = false, motionPaused = false;

    function now() { return Date.now() + offset; }

    /* Private Drive files come through the authenticated API as data. */
    function resolveMedia(url, kind) {
      if (url.indexOf('private:') !== 0) return Promise.resolve(U.publicMediaUrl(url, kind));
      if (!mediaCache[url]) {
        mediaCache[url] = opts.fetchPrivate(url.slice(8)).then(function (m) {
          var bytes = Uint8Array.from(atob(m.base64), function (c) { return c.charCodeAt(0); });
          var o = URL.createObjectURL(new Blob([bytes], { type: m.mime }));
          objectUrls.push(o);
          return o;
        });
        mediaCache[url].catch(function () { delete mediaCache[url]; });
      }
      return mediaCache[url];
    }

    function build() {
      var T = I18n.dict(lang, cfg.language);
      var timers = [], observers = [], listeners = [];
      var themeId = cfg.birthday.theme_id || cfg.global.default_theme;
      var layoutId = cfg.birthday.layout_id || cfg.global.default_layout;
      var themeRow = byId(cfg.themes, 'theme_id', themeId);
      var styleRow = byId(cfg.themeStyles, 'theme_id', themeId);

      var canvas = el('canvas', { class: 'fx', 'aria-hidden': 'true' });
      var deco = el('div');
      var stage = el('main', { class: 'stage' });
      var bar = el('div', { class: 'topbar' });
      var backdrop = el('div', { class: 'backdrop', 'aria-hidden': 'true' });
      document.documentElement.lang = lang;
      document.documentElement.dir = T.direction;
      var app = el('div', { class: 'experience layout-' + layoutId, dir: T.direction, lang: lang }, [backdrop, deco, canvas, bar, stage]);
      var theme = Theme.apply(app, themeRow, styleRow);
      if (window.Fonts) { Fonts.use(theme.font); Fonts.language(lang); }
      Theme.decorate(deco, theme.decoration);
      U.clear(root).appendChild(app);

      if (cfg.birthday.background_image_url) {
        resolveMedia(cfg.birthday.background_image_url, 'image').then(function (src) {
          backdrop.style.backgroundImage = 'url(' + JSON.stringify(src) + ')';
          backdrop.style.opacity = String(1 - cfg.birthday.background_overlay / 100);
        }).catch(function () {});
      }

      var effects = Effects.create(canvas, cfg.effects, theme, { motion: theme.motion, mobileReduce: cfg.global.reduce_effects_on_mobile });
      var player = null;

      function text(k) {
        var row = cfg.content.filter(function (r) { return r.content_key === k && r.language === lang && r.visibility !== false; })[0];
        return row ? String(row.content_value).split('{name}').join(profile.person_name).trim() : '';
      }
      function buttons(action) {
        return cfg.buttons.filter(function (b) { return b.language === lang && b.visibility !== false && (!action || b.action === action); })
          .sort(function (a, b) { return a.display_order - b.display_order; });
      }
      function label(action, fallback) {
        var b = buttons(action)[0];
        return b && b.button_text ? b.button_text : fallback;
      }
      function evaluate() {
        return Countdown.evaluate(profile, now(), { enabled: cfg.countdown.enabled, leapRule: cfg.global.leap_day_rule });
      }
      var status = evaluate();
      var celebrating = status.mode === 'celebration';
      if (celebrating) app.classList.add('celebrating');

      function sound() { if (cfg.birthday.sound_effects) Sound.chime(); }
      function heading(k, id) { return el('h2', { class: 'heading', text: text(k) || T['sec_' + id] }); }

      function photo(item) {
        var caption = lang === 'ur' ? item.caption_ur : item.caption_en;
        var img = el('img', { alt: caption || '', loading: 'lazy', decoding: 'async', referrerpolicy: 'no-referrer' });
        var open = el('button', { type: 'button', class: 'photo-open', 'aria-label': caption || T.sec_gallery, onclick: function () { if (img.src) lightbox(img.src, caption); } }, img);
        var frame = el('figure', { class: 'photo' }, [open, caption ? el('figcaption', { text: caption }) : null]);
        /* keep the place and the caption, and say what happened */
        function broken() {
          if (frame.classList.contains('broken')) return;
          frame.classList.add('broken');
          frame.replaceChild(el('div', { class: 'photo-missing', text: T.photo_unavailable }), open);
        }
        img.addEventListener('error', broken);
        resolveMedia(item.image_url, 'image').then(function (s) { img.src = s; }).catch(broken);
        return frame;
      }
      function images(section) {
        return cfg.gallery.filter(function (g) { return g.section === section && g.visibility !== false && g.image_url; })
          .sort(function (a, b) { return a.display_order - b.display_order; });
      }

      function overlay(content, cls, name) {
        var close = el('button', { type: 'button', class: 'overlay-close', 'aria-label': T.close, text: '×' });
        var panel = el('div', { class: 'overlay-panel', role: 'dialog', 'aria-modal': 'true', 'aria-label': name }, [close, content]);
        var back = el('div', { class: 'overlay ' + (cls || '') }, panel);
        var release = null;
        function shut() {
          if (!release) return;
          var undo = release;
          release = null;
          back.remove();
          if (back.onshut) back.onshut();
          undo();
        }
        close.addEventListener('click', shut);
        back.addEventListener('click', function (e) { if (e.target === back) shut(); });
        app.appendChild(back);
        release = U.modal(back, shut);
        listeners.push(function () { if (release) release(true); });
        return back;
      }
      function lightbox(src, caption) {
        overlay(el('figure', { class: 'lightbox' }, [el('img', { src: src, alt: caption || '' }), caption ? el('figcaption', { text: caption }) : null]), 'dim', caption || T.sec_gallery);
      }

      /* ---- countdown (ticks locally; no further server calls) ---- */
      function countdownSection() {
        if (!cfg.countdown.enabled || status.mode !== 'countdown') return null;
        var c = cfg.countdown;
        var show = { days: c.show_days, hours: c.show_hours, minutes: c.show_minutes, seconds: c.show_seconds };
        var units = Object.keys(show).filter(function (k) { return show[k]; });
        if (!units.length) return null;
        var cells = {};
        var row = el('div', { class: 'cd cd-' + c.style + ' cd-anim-' + c.animation, role: 'timer' }, units.map(function (u) {
          cells[u] = el('strong', { text: '0' });
          return el('div', { class: 'cd-unit', 'data-unit': u }, [cells[u], el('span', { text: T[u] })]);
        }));
        if (c.number_color) row.style.setProperty('--cd-number', c.number_color);
        if (c.box_color) row.style.setProperty('--cd-box', c.box_color);
        function tick() {
          var s = evaluate();
          var parts = Countdown.breakdown(s.remainingMs, show);
          var max = { days: 31, hours: 24, minutes: 60, seconds: 60 };
          units.forEach(function (u) {
            var v = String(parts[u]).padStart(2, '0');
            if (cells[u].textContent !== v) cells[u].textContent = v;
            cells[u].parentNode.style.setProperty('--p', Math.min(1, parts[u] / max[u]));
          });
        }
        tick();
        timers.push(setInterval(tick, 1000));
        var head = lang === 'ur' ? c.heading_ur : c.heading_en;
        var desc = lang === 'ur' ? c.description_ur : c.description_en;
        return [el('h2', { class: 'heading', text: head || T.sec_countdown }), desc ? el('p', { class: 'sub', text: desc }) : null, row];
      }

      function cakeSection() {
        var cake = svg('svg', { viewBox: '0 0 240 200', class: 'cake', role: 'img', 'aria-label': T.sec_cake });
        function add(tag, a) { cake.appendChild(svg(tag, a)); }
        add('ellipse', { cx: 120, cy: 182, rx: 104, ry: 10, class: 'plate' });
        add('rect', { x: 34, y: 122, width: 172, height: 56, rx: 10, class: 'tier1' });
        add('path', { d: 'M34 138q14 16 28 0t29 0t29 0t29 0t29 0t28 0V132q0-10-10-10H44q-10 0-10 10z', class: 'icing' });
        add('rect', { x: 62, y: 82, width: 116, height: 42, rx: 9, class: 'tier2' });
        add('path', { d: 'M62 96q12 13 23 0t23 0t24 0t23 0t23 0V91q0-9-9-9H71q-9 0-9 9z', class: 'icing' });
        [80, 100, 120, 140, 160].forEach(function (x, i) {
          add('rect', { x: x - 3, y: 54, width: 6, height: 28, rx: 2, class: 'candle' });
          add('path', { d: 'M' + x + ' 30q10 13 0 21q-10-8 0-21', class: 'flame', style: '--d:' + (i * 0.13) + 's' });
          add('circle', { cx: x, cy: 46, r: 3, class: 'smoke', style: '--d:' + (i * 0.1) + 's' });
        });
        var wrap = el('div', { class: 'cake-wrap' }, cake);
        var children = [heading('cake_heading', 'cake'), wrap];
        if (cfg.birthday.candle_blow) {
          var blow = el('button', { type: 'button', class: 'btn', text: label('blow_candles', T.sec_cake) });
          blow.addEventListener('click', function () {
            var out = wrap.classList.toggle('blown');
            blow.textContent = out ? T.relight : label('blow_candles', T.sec_cake);
            if (out) {
              if (cfg.birthday.sound_effects) { Sound.blow(); timers.push(setTimeout(Sound.chime, 650)); }
              effects.burst();
            }
          });
          children.push(blow);
        }
        return children;
      }

      function actionButton(b) {
        if (b.action === 'link') {
          if (!/^https:\/\//i.test(b.destination)) return null;
          return el('a', { class: 'btn', href: b.destination, target: '_blank', rel: 'noopener noreferrer', text: b.button_text });
        }
        if (b.action === 'scroll') return el('button', { type: 'button', class: 'btn', text: b.button_text, onclick: function () { current.goto(b.destination); } });
        if (b.action === 'play_music') return cfg.music.length ? el('button', { type: 'button', class: 'btn', text: b.button_text, onclick: function () { if (player) player.play(); } }) : null;
        if (b.action === 'share') return shareButton(b.button_text);
        return null;
      }
      function shareButton(name) {
        var btn = el('button', { type: 'button', class: 'btn ghost', text: name || T.share });
        btn.addEventListener('click', function () {
          var url = location.origin + location.pathname;
          if (navigator.share) navigator.share({ title: document.title, url: url }).catch(function () {});
          else if (navigator.clipboard) navigator.clipboard.writeText(url).then(function () { btn.textContent = T.copied; });
        });
        return btn;
      }

      var BUILDERS = {
        welcome: function () {
          var enter = el('button', { type: 'button', class: 'btn enter', text: label('enter', T.enter), onclick: function () {
            sound();
            if (celebrating) effects.burst();
            if (player && cfg.music[0] && cfg.music[0].autoplay) player.play();
            current.enter();
          } });
          return [
            celebrating ? el('p', { class: 'badge', text: T.today_is }) : null,
            text('welcome_heading') ? el('p', { class: 'eyebrow', text: text('welcome_heading') }) : null,
            el('h1', { class: 'title', text: text('birthday_title') || profile.person_name }),
            text('welcome_subtitle') ? el('p', { class: 'sub', text: text('welcome_subtitle') }) : null,
            enter
          ];
        },
        countdown: countdownSection,
        gallery: function () {
          var list = images('gallery');
          if (!list.length) return null;
          return [heading('gallery_heading', 'gallery'), text('gallery_caption') ? el('p', { class: 'sub', text: text('gallery_caption') }) : null,
            el('div', { class: 'photos' }, list.map(photo))];
        },
        memories: function () {
          var list = images('memories'), body = text('memories_text');
          if (!list.length && !body) return null;
          return [heading('memories_heading', 'memories')].concat(paragraphs(body), list.length ? [el('div', { class: 'photos' }, list.map(photo))] : []);
        },
        message: function () {
          var out = [];
          if (text('main_message')) out = out.concat(paragraphs(text('main_message'), 'prose lead'));
          if (text('personal_wishes')) out = out.concat(paragraphs(text('personal_wishes')));
          if (text('personal_message')) out = out.concat(paragraphs(text('personal_message')));
          return out.length ? [el('h2', { class: 'heading', text: T.sec_message })].concat(out) : null;
        },
        poetry: function () {
          var poem = text('poetry'), quotes = text('quotes');
          if (!poem && !quotes) return null;
          return [el('h2', { class: 'heading', text: T.sec_poetry })].concat(
            paragraphs(poem, 'verse'),
            quotes ? quotes.split(/\n\s*\n/).map(function (q) { return el('blockquote', { text: q.trim() }); }) : []);
        },
        surprise: function () {
          var body = text('surprise_message');
          if (!body) return null;
          var hidden = el('div', { class: 'reveal', hidden: true, tabindex: '-1' }, paragraphs(body, 'prose lead'));
          var btn = el('button', { type: 'button', class: 'btn', text: label('reveal_surprise', T.reveal) });
          btn.addEventListener('click', function () { hidden.hidden = false; btn.hidden = true; hidden.focus({ preventScroll: true }); sound(); effects.burst(); });
          return [heading('surprise_heading', 'surprise'), btn, hidden];
        },
        cake: cakeSection,
        final: function () {
          var body = text('final_message');
          var extra = cfg.buttons.length ? buttons().map(actionButton).filter(Boolean) : [];
          if (cfg.birthday.share_button && !buttons('share').length) extra.push(shareButton());
          if (!body && !extra.length) return null;
          return [el('h2', { class: 'sr-only', text: T.sec_final })].concat(paragraphs(body, 'prose lead'), [el('p', { class: 'signoff', text: text('birthday_title') || profile.person_name }),
            extra.length ? el('div', { class: 'actions' }, extra) : null]);
        }
      };

      /* Optional per-layout override typed into Layouts.section_config: {"order":[ids],"hidden":[ids]} */
      var own = {};
      try { own = JSON.parse((byId(cfg.layouts, 'layout_id', layoutId) || {}).section_config || '{}') || {}; } catch (e) { /* ignore */ }
      function rank(s) {
        var i = Array.isArray(own.order) ? own.order.indexOf(s.section_id) : -1;
        return i >= 0 ? i : 1000 + s.display_order;
      }
      var sections = cfg.sections.filter(function (s) { return s.enabled && !(Array.isArray(own.hidden) && own.hidden.indexOf(s.section_id) !== -1); })
        .sort(function (a, b) { return rank(a) - rank(b); })
        .map(function (s) {
          var children = BUILDERS[s.section_id] && BUILDERS[s.section_id]();
          if (!children) return null;
          var conf = {};
          try { conf = JSON.parse(s.layout_config || '{}') || {}; } catch (e) { /* ignore */ }
          var anim = theme.motion === 'none' ? 'none' : (s.animation || cfg.birthday.section_transition);
          var node = el('section', {
            class: 'sec sec-' + s.section_id + ' anim-' + anim + ' width-' + (conf.width || 'normal') + ' align-' + (conf.align || 'center'),
            'data-section': s.section_id
          }, el('div', { class: 'sec-inner' }, children));
          var title = node.querySelector('.heading');
          return { id: s.section_id, node: node, title: title ? title.textContent : T['sec_' + s.section_id] };
        }).filter(Boolean);

      /* Reveal on scroll. */
      function observe(nodes) {
        if (!('IntersectionObserver' in window)) { nodes.forEach(function (n) { n.classList.add('seen'); }); return; }
        var io = new IntersectionObserver(function (entries) {
          entries.forEach(function (e) { if (e.isIntersecting) { e.target.classList.add('seen'); io.unobserve(e.target); } });
        }, { threshold: 0.08 });
        nodes.forEach(function (n) { io.observe(n); });
        observers.push(io);
      }
      function nodes() { return sections.map(function (s) { return s.node; }); }
      function find(id) { return byId(sections, 'id', id); }
      function scrollTo(node) { if (node) node.scrollIntoView({ behavior: U.reducedMotion() ? 'auto' : 'smooth', block: 'start' }); }
      function scrolling() {
        return {
          goto: function (id) { var s = find(id); if (s) scrollTo(s.node); },
          enter: function () { scrollTo(sections[1] && sections[1].node); }
        };
      }

      var LAYOUTS = {
        cinematic: function () {
          var dots = el('nav', { class: 'dots', 'aria-label': T.sections }, sections.map(function (s) {
            return el('button', { type: 'button', 'aria-label': s.title, onclick: function () { scrollTo(s.node); } });
          }));
          stage.append.apply(stage, nodes());
          app.append(el('div', { class: 'letterbox top' }), el('div', { class: 'letterbox bottom' }), dots);
          observe(nodes());
          var io = new IntersectionObserver(function (es) {
            es.forEach(function (e) {
              if (!e.isIntersecting) return;
              var i = nodes().indexOf(e.target);
              Array.prototype.forEach.call(dots.children, function (d, j) {
                d.classList.toggle('on', i === j);
                if (i === j) d.setAttribute('aria-current', 'true'); else d.removeAttribute('aria-current');
              });
            });
          }, { rootMargin: '-45% 0px -45% 0px' });
          nodes().forEach(function (n) { io.observe(n); });
          observers.push(io);
          return scrolling();
        },
        memories: function () {
          var line = el('div', { class: 'timeline' });
          sections.forEach(function (s, i) {
            if (s.id === 'welcome') { s.node.classList.add('cover'); stage.appendChild(s.node); return; }
            s.node.classList.add(i % 2 ? 'left' : 'right');
            s.node.insertBefore(el('span', { class: 'pin', 'aria-hidden': 'true', text: ICONS[s.id] }), s.node.firstChild);
            line.appendChild(s.node);
          });
          stage.appendChild(line);
          observe(nodes());
          return scrolling();
        },
        letter: function () {
          var paper = el('article', { class: 'paper' }, nodes());
          var envelope = el('div', { class: 'envelope-screen' }, [
            el('h1', { class: 'sr-only', text: text('birthday_title') || profile.person_name }),
            el('div', { class: 'envelope' }, [el('div', { class: 'flap' }), el('p', { class: 'to', text: profile.person_name }), el('div', { class: 'seal', text: '♥' })]),
            el('button', { type: 'button', class: 'btn', text: T.open_letter, onclick: function () { open(); sound(); } })
          ]);
          paper.hidden = true;
          function open() {
            if (!paper.hidden) return;
            envelope.classList.add('opening');
            timers.push(setTimeout(function () { envelope.remove(); paper.hidden = false; paper.setAttribute('tabindex', '-1'); paper.focus({ preventScroll: true }); observe(nodes()); }, U.reducedMotion() ? 0 : 700));
          }
          stage.append(envelope, paper);
          return {
            goto: function (id) { var s = find(id); if (s) scrollTo(s.node); },
            enter: function () { scrollTo(sections[1] && sections[1].node); }
          };
        },
        surprise: function () {
          var inline = el('div', { class: 'surprise-top' });
          var grid = el('div', { class: 'boxes' });
          var vault = el('div', { class: 'vault', hidden: true });
          var openers = {};
          sections.forEach(function (s) {
            s.node.classList.add('seen');
            if (s.id === 'welcome' || s.id === 'countdown') { inline.appendChild(s.node); return; }
            vault.appendChild(s.node);
            var box = el('button', { type: 'button', class: 'box' }, [
              el('span', { class: 'box-art', 'aria-hidden': 'true' }, [el('i', { class: 'lid' }), el('i', { class: 'base' })]),
              el('span', { class: 'box-name', text: s.title }),
              el('span', { class: 'box-hint', text: T.open_gift })
            ]);
            openers[s.id] = function () {
              box.classList.add('opened');
              sound();
              var o = overlay(s.node, 'modal', s.title);
              o.onshut = function () { vault.appendChild(s.node); };
            };
            box.addEventListener('click', openers[s.id]);
            grid.appendChild(box);
          });
          stage.append(inline, grid, vault);
          return {
            goto: function (id) { if (openers[id]) openers[id](); else if (find(id)) scrollTo(find(id).node); },
            enter: function () { scrollTo(grid); }
          };
        },
        celebration: function () {
          var flags = svg('svg', { class: 'bunting', viewBox: '0 0 1600 40', preserveAspectRatio: 'xMidYMin slice', 'aria-hidden': 'true' });
          flags.appendChild(svg('path', { d: 'M0 4Q100 22 200 4T400 4T600 4T800 4T1000 4T1200 4T1400 4T1600 4', fill: 'none', stroke: 'var(--muted)' }));
          for (var i = 0; i < 64; i++) {
            var x = 8 + i * 25, y = 4 + 9 * Math.sin((x / 200) * Math.PI);
            flags.appendChild(svg('path', { d: 'M' + (x - 8) + ' ' + y + 'L' + (x + 8) + ' ' + y + 'L' + x + ' ' + (y + 20) + 'z', fill: ['var(--primary)', 'var(--secondary)', '#ffd166', '#06d6a0'][i % 4] }));
          }
          var board = el('div', { class: 'board' }, nodes());
          stage.append(flags, board);
          observe(nodes());
          return scrolling();
        },
        minimal: function () {
          stage.append(el('header', { class: 'masthead' }, [el('span', { text: profile.person_name })]));
          stage.append.apply(stage, nodes());
          observe(nodes());
          return scrolling();
        },
        story: function () {
          var index = 0;
          var progress = el('div', { class: 'progress', 'aria-hidden': 'true' }, sections.map(function () { return el('i'); }));
          var back = el('button', { type: 'button', class: 'btn ghost', text: T.back, onclick: function () { show(index - 1); } });
          var next = el('button', { type: 'button', class: 'btn', text: T.next, onclick: function () { show(index + 1); } });
          var deck = el('div', { class: 'deck' }, nodes());
          var announce = el('p', { class: 'sr-only', role: 'status' });
          var started = false;
          function show(i) {
            index = Math.max(0, Math.min(sections.length - 1, i));
            sections.forEach(function (s, j) { s.node.hidden = j !== index; s.node.classList.toggle('seen', j === index); });
            Array.prototype.forEach.call(progress.children, function (p, j) { p.classList.toggle('on', j <= index); });
            back.disabled = index === 0;
            next.disabled = index === sections.length - 1;
            deck.scrollTop = 0;
            if (started && sections[index]) announce.textContent = sections[index].title + ' (' + (index + 1) + '/' + sections.length + ')';
            /* never leave keyboard focus on a button that just became disabled */
            if (document.activeElement === next && next.disabled) back.focus();
            else if (document.activeElement === back && back.disabled) next.focus();
            started = true;
          }
          var startX = null, startY = null;
          deck.addEventListener('touchstart', function (e) { startX = e.touches[0].clientX; startY = e.touches[0].clientY; }, { passive: true });
          deck.addEventListener('touchend', function (e) {
            if (startX === null) return;
            var dx = e.changedTouches[0].clientX - startX, dy = e.changedTouches[0].clientY - startY;
            startX = null;
            if (Math.abs(dx) < 60 || Math.abs(dx) < Math.abs(dy) * 1.5) return;
            var forward = T.direction === 'rtl' ? dx > 0 : dx < 0;
            show(index + (forward ? 1 : -1));
          }, { passive: true });
          function onKey(e) {
            if (/INPUT|TEXTAREA|SELECT/.test(e.target.tagName)) return;
            var fwd = T.direction === 'rtl' ? 'ArrowLeft' : 'ArrowRight', bwd = T.direction === 'rtl' ? 'ArrowRight' : 'ArrowLeft';
            if (e.key === fwd) show(index + 1);
            if (e.key === bwd) show(index - 1);
          }
          document.addEventListener('keydown', onKey);
          listeners.push(function () { document.removeEventListener('keydown', onKey); });
          stage.append(progress, deck, announce, el('nav', { class: 'story-nav', 'aria-label': T.sections }, [back, next]));
          show(0);
          return {
            goto: function (id) { var i = sections.indexOf(find(id)); if (i >= 0) show(i); },
            enter: function () { show(index + 1); }
          };
        },
        fullscreen: function () {
          var hero = el('div', { class: 'hero' }), vault = el('div', { class: 'vault', hidden: true });
          var dock = el('nav', { class: 'dock', 'aria-label': T.sections }), openers = {}, order = [];
          sections.forEach(function (s) {
            s.node.classList.add('seen');
            if (s.id === 'welcome' || s.id === 'countdown') { hero.appendChild(s.node); return; }
            vault.appendChild(s.node);
            openers[s.id] = function () {
              var old = app.querySelector('.overlay.sheet .overlay-close');
              if (old) old.click();
              var o = overlay(s.node, 'sheet', s.title);
              o.onshut = function () { vault.appendChild(s.node); };
            };
            order.push(s.id);
            dock.appendChild(el('button', { type: 'button', onclick: openers[s.id] }, [el('span', { 'aria-hidden': 'true', text: ICONS[s.id] }), el('small', { text: T['sec_' + s.id] })]));
          });
          stage.append(hero, vault, dock);
          return {
            goto: function (id) { if (openers[id]) openers[id](); },
            enter: function () { if (order[0]) openers[order[0]](); }
          };
        }
      };

      current = (LAYOUTS[layoutId] || LAYOUTS.cinematic)();

      if (cfg.global.allow_language_switch) {
        bar.appendChild(el('button', { type: 'button', class: 'chip lang-switch', lang: lang === 'ur' ? 'en' : 'ur', text: lang === 'ur' ? 'English' : 'اردو', onclick: function () {
          lang = lang === 'ur' ? 'en' : 'ur';
          teardown();
          build();
        } }));
      }
      /* anything that moves by itself can be stopped (WCAG 2.2.2) */
      if (theme.motion !== 'none' && !U.reducedMotion()) {
        var pause = el('button', { type: 'button', class: 'chip motion-switch' });
        var paintMotion = function () {
          app.classList.toggle('motion-paused', motionPaused);
          pause.textContent = motionPaused ? '▶' : '❚❚';
          pause.setAttribute('aria-label', motionPaused ? T.resume_motion : T.pause_motion);
          pause.setAttribute('title', pause.getAttribute('aria-label'));
          if (motionPaused) effects.pause(); else effects.resume();
        };
        pause.addEventListener('click', function () { motionPaused = !motionPaused; paintMotion(); });
        paintMotion();
        bar.appendChild(pause);
      }
      if (opts.onLogout) bar.appendChild(el('button', { type: 'button', class: 'chip logout', text: T.logout, onclick: opts.onLogout }));

      if (cfg.birthday.music_enabled) {
        var tracks = cfg.music.filter(function (m) { return m.enabled && m.music_url; }).sort(function (a, b) { return a.display_order - b.display_order; });
        if (tracks.length) {
          player = MusicPlayer(tracks, resolveMedia, { play: T.play_music, pause: T.pause_music, volume: T.volume, next: T.next });
          app.appendChild(player.node);
        }
      }
      if (celebrating && cfg.birthday.celebration_burst) timers.push(setTimeout(effects.burst, 700));

      /* Midnight (or the window opening) changes the mode: rebuild once. */
      timers.push(setInterval(function () {
        var s = evaluate();
        if (s.mode !== status.mode) {
          var wasHidden = status.mode;
          teardown();
          build();
          if (s.mode === 'celebration' && wasHidden !== 'celebration') root.dispatchEvent(new CustomEvent('uhbd:celebrate'));
        }
      }, 1000));

      function teardown() {
        timers.forEach(function (t) { clearInterval(t); clearTimeout(t); });
        observers.forEach(function (o) { o.disconnect(); });
        listeners.forEach(function (off) { off(); });
        effects.stop();
        if (player) player.destroy();
        window.scrollTo(0, 0);
      }
      current.teardown = teardown;
    }

    build();
    return {
      destroy: function () {
        if (destroyed) return;
        destroyed = true;
        current.teardown();
        objectUrls.forEach(function (u) { URL.revokeObjectURL(u); });
        U.clear(root);
      }
    };
  }

  window.Experience = { mount: mount };
})();

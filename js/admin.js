/* Admin dashboard. Every setting lives in Google Sheets; this file only keeps the
   unsaved working copy in memory until "Save Draft". */
(function () {
  'use strict';
  var el = U.el;

  var PAGES = [
    ['overview', 'Overview', '◧'], ['themes', 'Theme Studio', '◐'], ['layouts', 'Layout Studio', '▤'],
    ['content', 'Content Manager', '✎'], ['animations', 'Animation Studio', '◌'], ['countdown', 'Countdown Manager', '◷'],
    ['media', 'Media Manager', '▦'], ['effects', 'Effects Manager', '✦'], ['language', 'Language Manager', 'A'],
    ['access', 'Access Manager', '⚿'], ['preview', 'Preview Manager', '▶'], ['publish', 'Save & Publish', '⇪']
  ];
  var FONTS = ['', 'Cinzel', 'Great Vibes', 'Playfair Display', 'Quicksand', 'Orbitron', 'Fredoka', 'Cormorant Garamond', 'Bodoni Moda', 'Dancing Script', 'Righteous', 'Poppins', 'Lora'];
  var CONTENT_LABELS = {
    welcome_heading: 'Welcome heading', welcome_subtitle: 'Welcome subtitle', birthday_title: 'Birthday title',
    main_message: 'Main birthday message', personal_wishes: 'Birthday wishes', personal_message: 'Personal message',
    poetry: 'Poetry', quotes: 'Quotes', gallery_heading: 'Gallery heading', gallery_caption: 'Gallery caption',
    memories_heading: 'Memories heading', memories_text: 'Memories text', surprise_heading: 'Surprise heading',
    surprise_message: 'Surprise message', cake_heading: 'Cake heading', final_message: 'Final message'
  };
  var LONG = { main_message: 1, personal_wishes: 1, personal_message: 1, poetry: 1, quotes: 1, memories_text: 1, surprise_message: 1, final_message: 1 };

  function mount(root, opts) {
    var data = opts.data;
    var draft = U.clone(data.config);
    var dirty = {};
    var page = 'overview';
    var lang = opts.lang || U.store('localStorage', 'uhbd_admin_lang') || 'en'; /* dashboard display preference only */
    var focusMemory = null;
    var contentLang = 'en';
    var cleanup = [];
    var destroyed = false;
    var busy = false;
    var main, statusNode, saveBtn, publishBtn, nav, shellNode;

    function t(s, params) {
      var out = lang === 'ur' ? (window.AdminUrdu[s] || s) : s;
      Object.keys(params || {}).forEach(function (k) { out = out.split('{' + k + '}').join(params[k]); });
      return out;
    }
    /* A server message, in the dashboard's language. Unknown keys fall back to the server's English. */
    function serverText(key, params, fallback) {
      var m = window.AdminErrors[key];
      if (!m) return fallback || '';
      return t(m[lang === 'ur' ? 1 : 0], params);
    }
    function partName(path) {
      /* "gallery.image_url" -> friendly part; the identifier itself is kept apart in LTR */
      var parts = { global: 'Website settings', birthday: 'Birthday settings', countdown: 'Countdown Manager', seo: 'Search and sharing (SEO)',
        themes: 'Theme Studio', layouts: 'Layout Studio', themeStyles: 'Theme Studio', content: 'Content Manager', sections: 'Sections',
        animations: 'Animation Studio', gallery: 'Gallery images', music: 'Music', effects: 'Effects Manager', buttons: 'Buttons', language: 'Language Manager' };
      return t(parts[String(path).split('.')[0]] || 'Dashboard');
    }
    function fieldMessage(key, params, fallback) {
      var body = serverText(key, params, fallback);
      return params && params.field ? partName(params.field) + ' (\u2066' + params.field + '\u2069): ' + body : body;
    }
    /* Built-in names are shown in the dashboard language; a name the owner typed is shown as typed. */
    function label(kind, id, r) {
      var n = window.AdminNames[kind + ':' + id];
      var shown = r ? r.name : '';
      if (lang === 'ur' && n && (!shown || shown === n[0])) return n[1];
      return shown || id;
    }
    function describe(kind, id, r) {
      var n = window.AdminNames[kind + ':' + id];
      if (lang === 'ur' && n && n[2] && r && r.name === n[0]) return n[2];
      return r ? r.description : '';
    }
    function mark(part) {
      dirty[part] = true;
      paintStatus();
    }
    function isDirty() { return Object.keys(dirty).length > 0; }
    function row(list, key, id) { return list.filter(function (r) { return r[key] === id; })[0]; }
    function themeId() { return draft.birthday.theme_id || draft.global.default_theme; }
    function layoutId() { return draft.birthday.layout_id || draft.global.default_layout; }
    function loaderId() { return draft.birthday.loader_id || draft.global.default_loader; }
    function nameOf(kind, list, key, id) { return label(kind, id, row(list, key, id)); }
    function actionName(a) {
      var k = String(a).replace(/_/g, ' '), m = window.AdminActions[k];
      return m ? m[lang === 'ur' ? 1 : 0] : k;
    }
    function actorName(a) { return lang === 'ur' && window.AdminActors[a] ? window.AdminActors[a] : a; }
    function when(iso) {
      if (!iso) return t('Never');
      var d = new Date(iso);
      return isNaN(d) ? iso : d.toLocaleString(lang === 'ur' ? 'ur-PK' : 'en-GB', { dateStyle: 'medium', timeStyle: 'short', hourCycle: 'h23' });
    }

    /* ---------- feedback ---------- */
    function toast(message, bad) { U.toast(message, bad); }
    function confirmBox(message, action, danger, okLabel) {
      var back = el('div', { class: 'overlay adm-modal', dir: lang === 'ur' ? 'rtl' : 'ltr', lang: lang });
      var release;
      function shut() { if (!release) return; var undo = release; release = null; back.remove(); undo(); }
      var id = 'dlg' + Date.now();
      back.appendChild(el('div', { class: 'adm-dialog', role: 'alertdialog', 'aria-modal': 'true', 'aria-labelledby': id }, [
        el('p', { id: id, text: message }),
        el('div', { class: 'row end' }, [
          el('button', { type: 'button', class: 'a-btn', text: t('Cancel'), onclick: shut }),
          el('button', { type: 'button', class: 'a-btn ' + (danger ? 'danger' : 'primary'), text: okLabel || t('Confirm'), onclick: function () { shut(); action(); } })
        ])
      ]));
      back.addEventListener('click', function (e) { if (e.target === back) shut(); });
      document.body.appendChild(back);
      release = U.modal(back, shut);
    }
    function handle(e) {
      if (e && e.code === 'CANCELLED') return;
      if (Api.isAuthError(e)) return opts.onAuthLost();
      var text;
      if (e.code === 'NETWORK') text = t('The server could not be reached. Your changes are still here.');
      else if (e.code === 'TIMEOUT') text = t('The server took too long. Check the sheet before retrying.');
      else if (e.code === 'BAD_RESPONSE') text = t('The server sent an unreadable answer. Check the sheet before retrying.');
      else if (e.code === 'NOT_CONFIGURED') text = t('The server address is missing in config.js.');
      else if (e.code === 'RATE_LIMITED') text = t('Too many tries. Wait {n} seconds.', { n: e.retryAfter || 20 });
      else if (e.code === 'CONFLICT') {
        text = t('The sheet changed while you were working. The dashboard was reloaded; make your change again.');
        Api.call('getAdminData', {}, opts.token(), 60000).then(function (st) { absorb(st); render(true); }).catch(function () {});
      } else text = e.key ? fieldMessage(e.key, e.params, e.message) : (window.AdminErrors['server.generic'] && e.code === 'SERVER_ERROR' ? serverText('server.generic') : e.message);
      toast(text, true);
    }

    /* ---------- save / publish ---------- */
    function changes() {
      var out = {};
      Object.keys(dirty).forEach(function (k) { out[k] = draft[k]; });
      return out;
    }
    function lock(on) { busy = on; paintStatus(); }
    var acceptedPublic = {};
    function publicUrls(cfg) {
      var out = [cfg.birthday.background_image_url, cfg.seo.og_image_url]
        .concat(cfg.gallery.map(function (g) { return g.image_url; }), cfg.music.map(function (m) { return m.music_url; }));
      return out.filter(function (u) { return u && u.indexOf('private:') !== 0; });
    }
    /* Resolves true when every newly added public link was acknowledged. */
    function confirmPublic() {
      var known = publicUrls(data.config);
      var added = publicUrls(draft).filter(function (u) { return known.indexOf(u) === -1 && !acceptedPublic[u]; });
      if (!added.length) return Promise.resolve(true);
      return new Promise(function (resolve) {
        confirmBox(t('This link is public. Anyone who gets the link can open the file, even without the password. Use it anyway?') + '\n' + added.slice(0, 3).join('\n'),
          function () { added.forEach(function (u) { acceptedPublic[u] = true; }); resolve(true); }, false, t('Save anyway'));
        document.querySelector('.adm-dialog .a-btn').addEventListener('click', function () { resolve(false); });
      });
    }
    function save() {
      if (!isDirty()) return Promise.resolve();
      return confirmPublic().then(function (ok) { if (ok) return saveNow(); throw Object.assign(new Error('cancelled'), { code: 'CANCELLED' }); });
    }
    function saveNow() {
      var sent = changes(), snapshot = JSON.stringify(sent);
      lock(true);
      return Api.call('saveDraft', { changes: sent, baseRevision: data.system.draftRevision }, opts.token(), 90000).then(function (res) {
        data.system.draftRevision = res.draftRevision;
        data.system.lastUpdate = new Date().toISOString();
        data.config = res.config;
        /* Keep anything typed while the request was in flight. */
        if (JSON.stringify(changes()) === snapshot) { draft = U.clone(res.config); dirty = {}; }
        lock(false);
        toast(t('Draft saved to Google Sheets.'));
      }, function (e) { lock(false); throw e; });
    }
    function absorb(state) {
      var logs = data.logs;
      data = state;
      data.logs = state.logs || logs;
      draft = U.clone(state.config);
      dirty = {};
    }
    function publish() {
      confirmBox(t('Publish the draft? Birthday visitors will see it immediately.'), function () {
        save().then(function () {
          if (isDirty()) throw new Error(t('You made more changes while saving. Publish again.'));
          lock(true);
          return Api.call('publish', { baseRevision: data.system.draftRevision }, opts.token(), 90000);
        }).then(function (state) {
          absorb(state);
          lock(false);
          render();
          toast(t('Published. The birthday website now shows these settings.'));
        }).catch(function (e) { lock(false); handle(e); });
      });
    }
    function serverAction(action, payload, success) {
      lock(true);
      return Api.call(action, payload, opts.token(), 90000).then(function (state) {
        if (state.config) absorb(state);
        else Object.assign(data, state);
        lock(false);
        render();
        toast(success);
      }).catch(function (e) { lock(false); handle(e); });
    }

    /* ---------- form building ---------- */
    function field(label, control, hint) {
      return el('label', { class: 'field' + (control.type === 'checkbox' ? ' check' : '') },
        control.type === 'checkbox' ? [control, el('span', { text: t(label) })] :
          [el('span', { text: t(label) }), control, hint ? el('small', { text: t(hint) }) : null]);
    }
    function bind(obj, key, part, o) {
      o = o || {};
      var node;
      if (o.options) {
        node = el('select', {}, o.options.map(function (op) {
          var pair = Array.isArray(op) ? op : [op, op === '' ? 'Default' : op];
          return el('option', { value: pair[0], text: t(pair[1]) });
        }));
        node.value = obj[key] === undefined ? '' : obj[key];
      } else if (o.type === 'checkbox') {
        node = el('input', { type: 'checkbox', checked: obj[key] === true });
      } else if (o.type === 'textarea') {
        node = el('textarea', { rows: o.rows || 3, dir: o.dir || 'auto', maxlength: o.max || 20000 });
        node.value = obj[key] || '';
      } else {
        node = el('input', { type: o.type || 'text', dir: o.dir || (o.type === 'url' || o.type === 'number' ? 'ltr' : 'auto'), min: o.min, max: o.max, step: o.step, maxlength: o.maxlength, placeholder: o.placeholder });
        node.value = obj[key] === undefined ? '' : obj[key];
      }
      node.addEventListener(o.options || o.type === 'checkbox' ? 'change' : 'input', function () {
        obj[key] = o.type === 'checkbox' ? node.checked : (o.type === 'number' || o.type === 'range' ? Number(node.value) : node.value);
        mark(part);
        if (o.then) o.then(node);
      });
      return node;
    }
    function f(label, obj, key, part, o, hint) { return field(label, bind(obj, key, part, o), hint); }
    function color(label, obj, key, part, fallback) {
      var picker = el('input', { type: 'color', 'aria-label': t(label), value: /^#[0-9a-f]{6}$/i.test(obj[key] || fallback) ? (obj[key] || fallback) : '#888888' });
      var state = el('small', { text: obj[key] ? obj[key] : t('Theme default') });
      var reset = el('button', { type: 'button', class: 'a-link', text: t('Reset'), onclick: function (e) {
        e.preventDefault(); obj[key] = ''; state.textContent = t('Theme default'); picker.value = /^#[0-9a-f]{6}$/i.test(fallback) ? fallback : '#888888'; mark(part);
      } });
      picker.addEventListener('input', function () { obj[key] = picker.value; state.textContent = picker.value; mark(part); });
      return el('div', { class: 'field color' }, [el('span', { text: t(label) }), el('div', { class: 'row' }, [picker, state, reset])]);
    }
    function card(title, children, cls) {
      return el('section', { class: 'a-card ' + (cls || '') }, [title ? el('h2', { text: t(title) }) : null].concat(children));
    }
    function grid(children) { return el('div', { class: 'a-grid' }, children); }
    function button(label, onclick, cls) { return el('button', { type: 'button', class: 'a-btn ' + (cls || ''), text: t(label), onclick: onclick }); }
    function ordered(list) { return list.slice().sort(function (a, b) { return a.display_order - b.display_order; }); }
    function move(list, item, delta, part) {
      var sorted = ordered(list), i = sorted.indexOf(item), j = i + delta;
      if (j < 0 || j >= sorted.length) return;
      sorted.splice(i, 1);
      sorted.splice(j, 0, item);
      sorted.forEach(function (r, n) { r.display_order = (n + 1) * 10; });
      mark(part);
      render(true);
    }
    function movers(list, item, part) {
      return el('div', { class: 'movers' }, [
        el('button', { type: 'button', class: 'a-btn small', 'aria-label': t('Move up'), text: '↑', onclick: function () { move(list, item, -1, part); } }),
        el('button', { type: 'button', class: 'a-btn small', 'aria-label': t('Move down'), text: '↓', onclick: function () { move(list, item, 1, part); } })
      ]);
    }
    function newId(prefix) { return prefix + Date.now().toString(36) + Math.floor(Math.random() * 1296).toString(36); }

    function checkUrl(url) {
      if (!url) return '';
      if (/^private:[A-Za-z0-9_\-]{20,100}$/.test(url)) return '';
      if (!/^https:\/\/[^\s"'<>\\]+$/i.test(url)) return t('Must start with https:// (or private:DRIVE_FILE_ID).');
      return '';
    }
    function mediaField(label, obj, key, part, kind, suffix) {
      var note = el('small', { class: 'media-note' });
      var badge = el('span', { class: 'badge-vis' });
      var holder = el('div', { class: 'media-preview' });
      var input = el('input', { type: 'url', dir: 'ltr', placeholder: 'https://…', 'aria-label': t(label) + (suffix ? ' ' + suffix : '') });
      input.value = obj[key] || '';
      var timer;
      function preview() {
        U.clear(holder);
        note.className = 'media-note';
        var url = input.value.trim(), problem = checkUrl(url);
        badge.textContent = !url || problem ? '' : (url.indexOf('private:') === 0 ? '🔒 ' + t('Private') : '🌐 ' + t('Public'));
        badge.className = 'badge-vis ' + (url.indexOf('private:') === 0 ? 'priv' : 'pub');
        badge.title = url.indexOf('private:') === 0 ? t('Private file: only signed-in birthday visitors and admins can see it.') : t('Public link: anyone who has the link can open the file.');
        note.textContent = problem;
        if (problem) { note.className += ' bad'; return; }
        if (!url) return;
        var node = kind === 'audio' ? el('audio', { controls: true, preload: 'metadata' }) : el('img', { alt: '', referrerpolicy: 'no-referrer' });
        function fail() { note.className = 'media-note bad'; note.textContent = t('This link could not be loaded. Check that it is public.'); U.clear(holder); }
        node.addEventListener('error', fail);
        node.addEventListener(kind === 'audio' ? 'loadedmetadata' : 'load', function () { note.className = 'media-note good'; note.textContent = t('Link works.'); });
        holder.appendChild(node);
        if (url.indexOf('private:') === 0) {
          note.textContent = t('Loading private file…');
          Api.call('getMedia', { id: url.slice(8) }, opts.token(), 60000).then(function (m) {
            node.src = 'data:' + m.mime + ';base64,' + m.base64;
          }).catch(function (e) {
            if (e.code === 'FORBIDDEN') { note.textContent = t('Save the draft to preview this private file.'); U.clear(holder); }
            else fail();
          });
        } else node.src = U.publicMediaUrl(url, kind);
      }
      input.addEventListener('input', function () {
        obj[key] = input.value.trim();
        mark(part);
        clearTimeout(timer);
        timer = setTimeout(preview, 600);
      });
      preview();
      return el('div', { class: 'field' }, [el('span', { text: t(label) + (suffix ? ' ' + suffix : '') }), el('div', { class: 'row' }, [input, badge]), note, holder]);
    }

    /* ---------- pages ---------- */
    var VIEWS = {
      overview: function () {
        var p = data.profile, s = data.system, pub = data.published;
        var profileText = { ok: 'Ready', missing: 'Not entered yet', invalid: 'Needs fixing', multiple: 'More than one record' }[p.status];
        var pending = !pub ? t('Not published yet') : (s.draftRevision !== s.publishedRevision || isDirty() ? t('Draft has unpublished changes') : t('Up to date'));
        function stat(label, value, tone) { return el('div', { class: 'stat ' + (tone || '') }, [el('span', { text: t(label) }), el('strong', { dir: 'auto', text: value })]); }
        return [
          el('div', { class: 'stats' }, [
            stat('Website status', t(draft.global.website_status === 'live' ? 'Live' : 'Maintenance')),
            stat('Birthday profile', t(profileText), p.status === 'ok' ? 'good' : 'warn'),
            stat('Selected theme', nameOf('theme', draft.themes, 'theme_id', themeId())),
            stat('Selected layout', nameOf('layout', draft.layouts, 'layout_id', layoutId())),
            stat('Selected language', (draft.birthday.language || draft.global.default_language) === 'ur' ? 'اردو' : 'English'),
            stat('Published configuration', pending, pub && pending === t('Up to date') ? 'good' : 'warn'),
            stat('Last update', when(s.lastUpdate)),
            stat('Last publish', when(s.lastPublish))
          ]),
          data.publishedDamaged ? el('p', { class: 'problems', role: 'alert', text: t('The published copy is damaged. Publish again to repair it.') }) : null,
          (data.sheetWarnings || []).length ? card('Problems found in the Google Sheet', [
            el('p', { class: 'muted', text: t('These cells were replaced by safe defaults on screen. Fix them in the sheet.') }),
            el('ul', { class: 'problems' }, data.sheetWarnings.map(function (w) {
              var q = w.params || {};
              return el('li', {}, [
                el('span', { text: partName(q.field || '') + (q.row ? ' · ' + t('Row {row}', { row: q.row }) : '') + ' · ' }),
                el('bdi', { dir: 'ltr', text: q.field || '' }), el('span', { text: ': ' + serverText(w.key, q, w.message) })
              ]);
            }))
          ]) : null,
          card('Birthday profile', [
            el('p', { class: 'muted', text: t('The name and date are typed directly into the Birthday_Profile tab. They update on the website without publishing.') }),
            el('dl', { class: 'profile' }, [['Name', p.person_name], ['Date', p.birthday_date], ['Time', p.birthday_time], ['Time zone', p.timezone]].reduce(function (a, r) {
              return a.concat([el('dt', { text: t(r[0]) }), el('dd', { dir: 'auto', text: r[1] || '—' })]);
            }, [])),
            (p.issues || []).length ? el('ul', { class: 'problems' }, p.issues.map(function (x, n) { return el('li', { text: serverText(x.key, x.params, p.problems[n]) }); })) : null,
            el('a', { class: 'a-btn', href: data.spreadsheetUrl, target: '_blank', rel: 'noopener noreferrer', text: t('Open Google Sheet') })
          ]),
          card('Website settings', [grid([
            f('Website title', draft.global, 'website_title', 'global', { maxlength: 120 }),
            f('Website status', draft.global, 'website_status', 'global', { options: [['live', 'Live'], ['maintenance', 'Maintenance']] }),
            f('Default theme', draft.global, 'default_theme', 'global', { options: draft.themes.map(function (r) { return [r.theme_id, label('theme', r.theme_id, r)]; }) }),
            f('Default layout', draft.global, 'default_layout', 'global', { options: draft.layouts.map(function (r) { return [r.layout_id, label('layout', r.layout_id, r)]; }) }),
            f('Default loading animation', draft.global, 'default_loader', 'global', { options: draft.animations.map(function (r) { return [r.animation_id, label('loader', r.animation_id, r)]; }) }),
            f('Server cache (seconds)', draft.global, 'cache_seconds', 'global', { type: 'number', min: 0, max: 21600 }),
            f('29 February birthdays in other years', draft.global, 'leap_day_rule', 'global', { options: [['feb28', '28 February'], ['mar1', '1 March']] })
          ]), f('Fewer effects on phones', draft.global, 'reduce_effects_on_mobile', 'global', { type: 'checkbox' })]),
          card('Search and sharing (SEO)', [
            el('p', { class: 'muted', text: t('These show on the browser tab. Link previews in chat apps use the fixed text in index.html.') }),
            grid([
              f('Page title', draft.seo, 'page_title', 'seo', { maxlength: 120 }),
              f('Meta description', draft.seo, 'meta_description', 'seo', { maxlength: 300 }),
              f('Open Graph title', draft.seo, 'og_title', 'seo', { maxlength: 120 }),
              f('Open Graph description', draft.seo, 'og_description', 'seo', { maxlength: 300 })
            ]), mediaField('Social preview image', draft.seo, 'og_image_url', 'seo', 'image')
          ]),
          card('Recent activity', [el('ul', { class: 'log' }, (data.logs || []).slice(0, 10).map(function (l) {
            return el('li', {}, [el('span', { text: when(l.timestamp) }), el('b', { text: actionName(l.action) }), el('span', { text: actorName(l.actor) })]);
          }))])
        ];
      },

      themes: function () {
        var id = themeId();
        var theme = row(draft.themes, 'theme_id', id);
        var style = row(draft.themeStyles, 'theme_id', id);
        if (!style) { style = { theme_id: id, font_size: 100, animation_preference: 'full' }; draft.themeStyles.push(style); }
        var cards = draft.themes.filter(function (r) { return r.status === 'active' || r.theme_id === id; }).map(function (r) {
          var sample = el('div', { class: 'swatch' });
          var applied = Theme.apply(sample, r, row(draft.themeStyles, 'theme_id', r.theme_id));
          var deco = el('div');
          Theme.decorate(deco, applied.decoration);
          sample.append(deco, el('span', { class: 'title', text: 'Aa' }), el('i'), el('i'));
          return el('button', { type: 'button', class: 'pick' + (r.theme_id === id ? ' on' : ''), 'aria-pressed': String(r.theme_id === id), onclick: function () {
            draft.birthday.theme_id = r.theme_id; mark('birthday'); render(true);
          } }, [sample, el('b', { text: label('theme', r.theme_id, r) }), el('small', { text: describe('theme', r.theme_id, r) })]);
        });
        var base = Theme.resolve(theme, {});
        return [
          el('div', { class: 'picks' }, cards),
          card('Customize this theme', [
            grid([
              color('Primary color', style, 'primary_color', 'themeStyles', theme.primary_color),
              color('Secondary color', style, 'secondary_color', 'themeStyles', theme.secondary_color),
              color('Text color', style, 'text_color', 'themeStyles', base.text),
              color('Muted text color', style, 'muted_color', 'themeStyles', base.muted),
              color('Card color', style, 'surface_color', 'themeStyles', base.light ? '#ffffff' : '#1c1a22'),
              f('Heading font', style, 'font_family', 'themeStyles', { options: FONTS }),
              f('Text size (%)', style, 'font_size', 'themeStyles', { type: 'number', min: 80, max: 140 }),
              f('Button style', style, 'button_style', 'themeStyles', { options: ['', 'solid', 'outline', 'pill', 'glow', 'soft'] }),
              f('Shadows', style, 'shadow', 'themeStyles', { options: ['', 'none', 'soft', 'deep', 'glow'] }),
              f('Borders', style, 'border', 'themeStyles', { options: ['', 'none', 'thin', 'double', 'glow'] }),
              f('Decorations', style, 'decoration', 'themeStyles', { options: ['', 'none', 'filigree', 'hearts', 'velvet', 'clouds', 'starfield', 'bubbles', 'lines', 'frame', 'floral', 'neon'] }),
              f('Motion', style, 'animation_preference', 'themeStyles', { options: [['full', 'Full'], ['calm', 'Calm'], ['none', 'None']] })
            ]),
            f('Background (CSS color or gradient)', style, 'background', 'themeStyles', { dir: 'ltr', maxlength: 600, placeholder: theme.background }, 'Leave empty to use the theme background.')
          ]),
          card('Background image', [
            mediaField('Image URL', draft.birthday, 'background_image_url', 'birthday', 'image'),
            f('Darken or fade the image (%)', draft.birthday, 'background_overlay', 'birthday', { type: 'range', min: 0, max: 95 })
          ])
        ];
      },

      layouts: function () {
        var id = layoutId();
        var cards = draft.layouts.filter(function (r) { return r.status === 'active' || r.layout_id === id; }).map(function (r) {
          var mini = el('div', { class: 'mini mini-' + r.layout_id, 'aria-hidden': 'true' }, [el('i'), el('i'), el('i'), el('i'), el('i')]);
          return el('button', { type: 'button', class: 'pick' + (r.layout_id === id ? ' on' : ''), 'aria-pressed': String(r.layout_id === id), onclick: function () {
            draft.birthday.layout_id = r.layout_id; mark('birthday'); render(true);
          } }, [mini, el('b', { text: label('layout', r.layout_id, r) }), el('small', { text: describe('layout', r.layout_id, r) })]);
        });
        var rows = ordered(draft.sections).map(function (s) {
          var conf = {};
          try { conf = JSON.parse(s.layout_config || '{}') || {}; } catch (e) { /* ignore */ }
          var proxy = { width: conf.width || 'normal', align: conf.align || 'center' };
          function writeConf() { s.layout_config = JSON.stringify(proxy); mark('sections'); }
          return el('div', { class: 'list-row' }, [
            movers(draft.sections, s, 'sections'),
            el('div', { class: 'grow' }, [
              f(label('section', s.section_id, s), s, 'enabled', 'sections', { type: 'checkbox' }),
              grid([
                f('Entrance animation', s, 'animation', 'sections', { options: ['', 'none', 'fade', 'rise', 'zoom', 'slide'] }),
                f('Width', proxy, 'width', 'sections', { options: [['narrow', 'Narrow'], ['normal', 'Normal'], ['wide', 'Wide']], then: writeConf }),
                f('Alignment', proxy, 'align', 'sections', { options: [['center', 'Center'], ['start', 'Start']], then: writeConf })
              ])
            ])
          ]);
        });
        return [
          el('div', { class: 'picks' }, cards),
          card('Sections', [
            el('p', { class: 'muted', text: t('Order and visibility apply to every layout. A section with no content stays hidden.') }),
            f('Default entrance animation', draft.birthday, 'section_transition', 'birthday', { options: ['none', 'fade', 'rise', 'zoom', 'slide'] })
          ].concat(rows))
        ];
      },

      content: function () {
        var tabs = el('div', { class: 'tabs' }, [['en', 'English'], ['ur', 'اردو']].map(function (l) {
          return el('button', { type: 'button', class: contentLang === l[0] ? 'on' : '', lang: l[0], 'aria-pressed': String(contentLang === l[0]), text: l[1], onclick: function () { contentLang = l[0]; render(true); } });
        }));
        var dir = contentLang === 'ur' ? 'rtl' : 'ltr';
        var fields = Object.keys(CONTENT_LABELS).map(function (key, i) {
          var r = draft.content.filter(function (c) { return c.content_key === key && c.language === contentLang; })[0];
          if (!r) { r = { content_key: key, language: contentLang, content_value: '', visibility: true, display_order: (i + 1) * 10 }; draft.content.push(r); }
          var input = bind(r, 'content_value', 'content', LONG[key] ? { type: 'textarea', rows: 5, dir: dir } : { dir: dir, maxlength: 500 });
          input.setAttribute('lang', contentLang);
          return el('div', { class: 'content-item' }, [field(CONTENT_LABELS[key], input), f('Visible', r, 'visibility', 'content', { type: 'checkbox' })]);
        });
        var buttons = draft.buttons.filter(function (b) { return b.language === contentLang; });
        var rows = ordered(buttons).map(function (b) {
          var builtin = ['enter', 'reveal', 'blow'].indexOf(b.button_id) !== -1;
          return el('div', { class: 'list-row' }, [el('div', { class: 'grow' }, [
            grid([
              f('Button text', b, 'button_text', 'buttons', { dir: dir, maxlength: 80 }),
              builtin ? null : f('Action', b, 'action', 'buttons', { options: [['scroll', 'Go to a section'], ['link', 'Open a link'], ['share', 'Share'], ['play_music', 'Play music']], then: function () { render(true); } }),
              !builtin && b.action === 'scroll' ? f('Destination', b, 'destination', 'buttons', { options: draft.sections.map(function (s) { return [s.section_id, label('section', s.section_id, s)]; }) }) : null,
              !builtin && b.action === 'link' ? f('Destination', b, 'destination', 'buttons', { type: 'url', placeholder: 'https://…' }) : null
            ]),
            el('div', { class: 'row' }, [
              f('Visible', b, 'visibility', 'buttons', { type: 'checkbox' }),
              builtin ? null : button('Remove', function () { draft.buttons.splice(draft.buttons.indexOf(b), 1); mark('buttons'); render(true); }, 'small danger')
            ])
          ])]);
        });
        return [
          tabs,
          card('Text', [el('p', { class: 'muted', text: t('Write {name} where the birthday person’s name should appear.') })].concat(fields)),
          card('Buttons', rows.concat([button('Add button', function () {
            draft.buttons.push({ button_id: newId('btn'), button_text: '', language: contentLang, action: 'scroll', destination: 'final', visibility: true, display_order: 90 });
            mark('buttons'); render(true);
          })])),
          el('p', { class: 'muted', text: t('Photo captions are edited next to each photo in the Media Manager.') })
        ];
      },

      animations: function () {
        var id = loaderId();
        var current = row(draft.animations, 'animation_id', id);
        var cards = draft.animations.map(function (a) {
          var sample = el('div', { class: 'loader-sample' }, Loaders.render(a.animation_id, a.speed, '', '♥ HBD'));
          Theme.apply(sample, row(draft.themes, 'theme_id', themeId()), row(draft.themeStyles, 'theme_id', themeId()));
          return el('div', { class: 'pick' + (a.animation_id === id ? ' on' : '') }, [
            sample, el('b', { text: label('loader', a.animation_id, a) }),
            el('div', { class: 'row' }, [
              button(a.animation_id === id ? 'Selected' : 'Select', function () { draft.birthday.loader_id = a.animation_id; mark('birthday'); render(true); }, 'small' + (a.animation_id === id ? ' primary' : '')),
              button('Preview', function () { previewLoader(a); }, 'small')
            ]),
            f('Enabled', a, 'enabled', 'animations', { type: 'checkbox' })
          ]);
        });
        return [
          card('Selected loading animation', [
            f('Show the loading animation', draft.birthday, 'loader_enabled', 'birthday', { type: 'checkbox' }),
            grid([
              f('Duration (milliseconds)', current, 'duration_ms', 'animations', { type: 'number', min: 500, max: 8000, step: 100 }),
              f('Speed (0.25 to 3)', current, 'speed', 'animations', { type: 'number', min: 0.25, max: 3, step: 0.25 })
            ])
          ]),
          el('div', { class: 'picks' }, cards)
        ];
      },

      countdown: function () {
        var c = draft.countdown;
        var info = null;
        if (data.profile.status === 'ok') {
          var s = Countdown.evaluate(data.profile, Date.now(), { enabled: c.enabled, leapRule: draft.global.leap_day_rule });
          var pad = function (d) { return d.y + '-' + String(d.m).padStart(2, '0') + '-' + String(d.d).padStart(2, '0'); };
          info = el('p', { class: 'muted', text: t('Next birthday') + ': ' + pad(s.next) + ' · ' + t('Countdown appears from') + ': ' + pad(s.showFrom) + ' · ' + t('Today') + ': ' +
            t({ celebration: 'Celebration mode', countdown: 'Countdown visible', hidden: 'Countdown hidden' }[s.mode]) });
        }
        return [
          card('Visibility', [
            el('p', { class: 'muted', text: t('Shown only during the last calendar month before the birthday. On the day itself it is replaced by celebration mode.') }),
            info, f('Countdown enabled', c, 'enabled', 'countdown', { type: 'checkbox' })
          ]),
          card('Display', [
            grid([
              f('Style', c, 'style', 'countdown', { options: [['cards', 'Cards'], ['rings', 'Rings'], ['flip', 'Flip board'], ['minimal', 'Minimal']] }),
              f('Animation', c, 'animation', 'countdown', { options: [['none', 'None'], ['pulse', 'Pulse'], ['glow', 'Glow'], ['bounce', 'Bounce']] }),
              color('Number color', c, 'number_color', 'countdown', '#d9b45b'),
              color('Box color', c, 'box_color', 'countdown', '#222222')
            ]),
            el('div', { class: 'row wrap' }, [['show_days', 'Days'], ['show_hours', 'Hours'], ['show_minutes', 'Minutes'], ['show_seconds', 'Seconds']].map(function (u) {
              return f(u[1], c, u[0], 'countdown', { type: 'checkbox' });
            }))
          ]),
          card('Text', [grid([
            f('Heading (English)', c, 'heading_en', 'countdown', { dir: 'ltr', maxlength: 200 }),
            f('Heading (Urdu)', c, 'heading_ur', 'countdown', { dir: 'rtl', maxlength: 200 }),
            f('Description (English)', c, 'description_en', 'countdown', { dir: 'ltr', maxlength: 500 }),
            f('Description (Urdu)', c, 'description_ur', 'countdown', { dir: 'rtl', maxlength: 500 })
          ])])
        ];
      },

      media: function () {
        var photos = ordered(draft.gallery).map(function (g) {
          return el('div', { class: 'list-row' }, [
            movers(draft.gallery, g, 'gallery'),
            el('div', { class: 'grow' }, [
              mediaField('Image URL', g, 'image_url', 'gallery', 'image', String(ordered(draft.gallery).indexOf(g) + 1)),
              grid([
                f('Caption (English)', g, 'caption_en', 'gallery', { dir: 'ltr', maxlength: 500 }),
                f('Caption (Urdu)', g, 'caption_ur', 'gallery', { dir: 'rtl', maxlength: 500 }),
                f('Show in', g, 'section', 'gallery', { options: [['gallery', 'Photo Gallery'], ['memories', 'Memories']] })
              ]),
              el('div', { class: 'row' }, [
                f('Visible', g, 'visibility', 'gallery', { type: 'checkbox' }),
                button('Remove', function () { draft.gallery.splice(draft.gallery.indexOf(g), 1); mark('gallery'); render(true); }, 'small danger')
              ])
            ])
          ]);
        });
        var tracks = ordered(draft.music).map(function (m) {
          return el('div', { class: 'list-row' }, [
            movers(draft.music, m, 'music'),
            el('div', { class: 'grow' }, [
              mediaField('Music URL', m, 'music_url', 'music', 'audio', String(ordered(draft.music).indexOf(m) + 1)),
              grid([
                f('Track title', m, 'track_title', 'music', { maxlength: 150 }),
                f('Default volume', m, 'default_volume', 'music', { type: 'range', min: 0, max: 100 }),
                f('Button style', m, 'button_style', 'music', { options: [['round', 'Round'], ['pill', 'Pill'], ['vinyl', 'Vinyl']] })
              ]),
              el('div', { class: 'row wrap' }, [
                f('Enabled', m, 'enabled', 'music', { type: 'checkbox' }),
                f('Try to autoplay', m, 'autoplay', 'music', { type: 'checkbox' }),
                button('Remove', function () { draft.music.splice(draft.music.indexOf(m), 1); mark('music'); render(true); }, 'small danger')
              ])
            ])
          ]);
        });
        return [
          card(null, [el('p', { class: 'muted', text: t('Paste public https links or Google Drive share links. For a file that should stay private in Drive, write private: followed by its file ID.') })]),
          card('Gallery images', photos.concat([button('Add image', function () {
            draft.gallery.push({ image_id: newId('img'), image_url: '', caption_en: '', caption_ur: '', display_order: (draft.gallery.length + 1) * 10, visibility: true, section: 'gallery' });
            mark('gallery'); render(true);
          }, 'primary')])),
          card('Background image', [mediaField('Image URL', draft.birthday, 'background_image_url', 'birthday', 'image')]),
          card('Music', [f('Background music enabled', draft.birthday, 'music_enabled', 'birthday', { type: 'checkbox' })].concat(
            el('p', { class: 'muted', text: t('The first track decides autoplay and button style. Browsers may block autoplay until the visitor taps.') }),
            tracks, [button('Add track', function () {
              draft.music.push({ track_id: newId('trk'), music_url: '', track_title: '', enabled: true, default_volume: 60, autoplay: false, button_style: 'round', display_order: (draft.music.length + 1) * 10 });
              mark('music'); render(true);
            }, 'primary')])),
          card('Extras', [
            f('Celebration sound effects', draft.birthday, 'sound_effects', 'birthday', { type: 'checkbox' }),
            f('Candle blowing', draft.birthday, 'candle_blow', 'birthday', { type: 'checkbox' }),
            f('Confetti burst on the birthday', draft.birthday, 'celebration_burst', 'birthday', { type: 'checkbox' }),
            f('Share button', draft.birthday, 'share_button', 'birthday', { type: 'checkbox' })
          ])
        ];
      },

      effects: function () {
        var box = el('div', { class: 'fx-preview', role: 'img', 'aria-label': t('Live effects preview') });
        var canvas = el('canvas');
        box.appendChild(canvas);
        var theme = Theme.apply(box, row(draft.themes, 'theme_id', themeId()), row(draft.themeStyles, 'theme_id', themeId()));
        var engine = null, timer;
        function restart() {
          clearTimeout(timer);
          timer = setTimeout(function () {
            if (engine) engine.stop();
            if (canvas.isConnected) engine = Effects.create(canvas, draft.effects, theme, { mobileReduce: false });
          }, 150);
        }
        restart();
        cleanup.push(function () { clearTimeout(timer); if (engine) engine.stop(); });
        var cards = draft.effects.map(function (e) {
          var c = card(null, [
            f(label('fx', e.effect_id, e), e, 'enabled', 'effects', { type: 'checkbox' }),
            f('Intensity (1 to 10)', e, 'intensity', 'effects', { type: 'range', min: 1, max: 10 }),
            f('Speed', e, 'speed', 'effects', { type: 'range', min: 0.25, max: 3, step: 0.25 }),
            color('Color', e, 'color', 'effects', '#ff6699')
          ]);
          c.addEventListener('input', restart);
          c.addEventListener('change', restart);
          c.addEventListener('click', restart);
          return c;
        });
        return [box, el('div', { class: 'a-grid wide' }, cards)];
      },

      language: function () {
        var strings = draft.language.filter(function (r) { return r.key !== 'direction'; }).map(function (r) {
          var en = bind(r, 'en', 'language', { dir: 'ltr', maxlength: 500 }), ur = bind(r, 'ur', 'language', { dir: 'rtl', maxlength: 500 });
          en.setAttribute('aria-label', r.key + ' (' + t('English') + ')');
          ur.setAttribute('aria-label', r.key + ' (' + t('Urdu') + ')');
          return el('div', { class: 'lang-row' }, [el('code', { dir: 'ltr', text: r.key }), en, ur]);
        });
        var L = [['en', 'English'], ['ur', 'اردو']];
        return [
          card('Website language', [grid([
            f('Selected language', draft.birthday, 'language', 'birthday', { options: [['', 'Use default']].concat(L) }),
            f('Default language', draft.global, 'default_language', 'global', { options: L })
          ]), f('Let visitors switch language', draft.global, 'allow_language_switch', 'global', { type: 'checkbox' }),
          el('p', { class: 'muted', text: t('English reads left to right and Urdu right to left, automatically.') })]),
          card('Interface text', strings)
        ];
      },

      access: function () {
        function passwordCard(role, title) {
          var current = el('input', { type: 'password', autocomplete: 'current-password', dir: 'ltr', required: true });
          var next = el('input', { type: 'password', autocomplete: 'new-password', dir: 'ltr', required: true, maxlength: 200 });
          var again = el('input', { type: 'password', autocomplete: 'new-password', dir: 'ltr', required: true, maxlength: 200 });
          var form = el('form', { novalidate: true }, [
            field('Current admin password', current),
            field(role === 'admin' ? 'New admin password (8+ characters)' : 'New birthday password (6+ characters)', next),
            field('Repeat the new password', again),
            el('button', { type: 'submit', class: 'a-btn primary', text: t('Change password') })
          ]);
          form.addEventListener('submit', function (e) {
            e.preventDefault();
            if (next.value !== again.value) return toast(t('The two new passwords do not match.'), true);
            lock(true);
            Api.call('changePassword', { role: role, currentAdminPassword: current.value, newPassword: next.value, device: opts.device() }, opts.token(), 90000).then(function (res) {
              lock(false);
              if (res.session) opts.replaceSession(res.session);
              form.reset();
              toast(t('Password changed. Older sessions for it are signed out.'));
            }).catch(function (err) { lock(false); handle(err); });
          });
          return card(title, [form]);
        }
        var s = data.security;
        var sec = { admin_session_minutes: s.admin_session_minutes, birthday_session_minutes: s.birthday_session_minutes, max_attempts: s.max_attempts, global_max_attempts: s.global_max_attempts, lockout_minutes: s.lockout_minutes };
        function num(label, key, min, max) {
          var n = el('input', { type: 'number', min: min, max: max, value: sec[key], dir: 'ltr' });
          n.addEventListener('input', function () { sec[key] = Number(n.value); });
          return field(label, n);
        }
        return [
          s.birthdayPasswordSet ? null : el('p', { class: 'problems', text: t('No birthday password is set yet.') }),
          el('div', { class: 'a-grid wide' }, [passwordCard('admin', 'Admin password'), passwordCard('birthday', 'Birthday password')]),
          card('Sessions and login protection', [
            grid([
              num('Admin session (minutes)', 'admin_session_minutes', 5, 1440),
              num('Birthday session (minutes)', 'birthday_session_minutes', 5, 1440),
              num('Failed tries per browser', 'max_attempts', 3, 20),
              num('Failed tries for new visitors combined', 'global_max_attempts', 10, 200),
              num('Lockout (minutes)', 'lockout_minutes', 1, 1440)
            ]),
            button('Save security settings', function () {
              lock(true);
              Api.call('saveSecurity', sec, opts.token(), 60000).then(function (res) { data.security = res; lock(false); toast(t('Security settings saved.')); })
                .catch(function (e) { lock(false); handle(e); });
            }, 'primary'),
            el('p', { class: 'muted', text: t('These apply immediately, without publishing. Session length applies to new sign-ins.') })
          ])
        ];
      },

      preview: function () {
        var device = 'phone', plang = draft.birthday.language || draft.global.default_language, day = 'today';
        var frame = el('iframe', { class: 'preview-frame', title: t('Preview'), src: 'index.html?preview=1' });
        var holder = el('div', { class: 'preview-holder' }, frame);
        var sizes = { phone: [360, 800], tablet: [768, 1024], desktop: [1366, 768] };
        function fit() {
          var s = sizes[device];
          var avail = holder.clientWidth - 2 || s[0];
          var scale = Math.min(1, avail / s[0], (window.innerHeight * 0.75) / s[1]);
          frame.style.width = s[0] + 'px';
          frame.style.height = s[1] + 'px';
          frame.style.transform = 'scale(' + scale + ')';
          frame.style.left = Math.max(0, (avail - s[0] * scale) / 2) + 'px';
          holder.style.height = Math.ceil(s[1] * scale) + 'px';
        }
        function send() {
          var profile = data.profile.status === 'ok' ? data.profile : null;
          var shown = profile || { person_name: t('Name from sheet'), birthday_date: isoDay(0), birthday_time: '00:00', timezone: 'Asia/Karachi' };
          var now = Date.now();
          if (profile && day !== 'today') {
            var s = Countdown.evaluate(profile, now, { leapRule: draft.global.leap_day_rule });
            now = Countdown.zonedToUtc(s.next.y, s.next.m, s.next.d, 12, 0, profile.timezone) - (day === 'countdown' ? 10 * 86400000 : 0);
          }
          frame.contentWindow.postMessage({ type: 'uhbd-preview', config: draft, profile: shown, now: now, lang: plang, token: opts.token() }, location.origin);
        }
        function isoDay(offset) { return new Date(Date.now() + offset * 86400000).toISOString().slice(0, 10); }
        function ready(e) { if (e.origin === location.origin && e.source === frame.contentWindow && e.data && e.data.type === 'uhbd-preview-ready') send(); }
        window.addEventListener('message', ready);
        window.addEventListener('resize', fit);
        cleanup.push(function () { window.removeEventListener('message', ready); window.removeEventListener('resize', fit); });
        function select(label, options, value, change) {
          var s = el('select', {}, options.map(function (o) { return el('option', { value: o[0], text: t(o[1]) }); }));
          s.value = value;
          s.addEventListener('change', function () { change(s.value); });
          return field(label, s);
        }
        setTimeout(fit, 0);
        return [
          card(null, [
            el('p', { class: 'muted', text: t('This shows your current draft, including unsaved edits. Visitors cannot see it.') }),
            data.profile.status === 'ok' ? null : el('p', { class: 'problems', text: t('Enter the name and date in the sheet to preview them.') }),
            grid([
              select('Screen', [['phone', 'Phone'], ['tablet', 'Tablet'], ['desktop', 'Desktop']], device, function (v) { device = v; fit(); }),
              select('Language', [['en', 'English'], ['ur', 'اردو']], plang, function (v) { plang = v; send(); }),
              select('Pretend today is', [['today', 'Today'], ['countdown', '10 days before the birthday'], ['birthday', 'The birthday']], day, function (v) { day = v; send(); })
            ]),
            button('Reload preview', function () { send(); })
          ]),
          holder
        ];
      },

      publish: function () {
        var includeContent = { on: false };
        var box = el('input', { type: 'checkbox' });
        box.addEventListener('change', function () { includeContent.on = box.checked; });
        var backups = data.backups.map(function (b) {
          return el('li', {}, [
            el('span', { text: when(b.created_at) }), el('small', { text: t(b.reason) }),
            button('Restore', function () {
              confirmBox(t('Replace the draft with this backup? Publish afterwards to make it live.'), function () {
                serverAction('restoreBackup', { id: b.id, baseRevision: data.system.draftRevision }, t('Backup restored to the draft.'));
              });
            }, 'small')
          ]);
        });
        return [
          card('Draft and publish', [
            el('p', { class: 'muted', text: t('Save Draft stores settings in Google Sheets. Publish makes the saved settings live.') }),
            el('div', { class: 'row wrap' }, [
              button('Save Draft', function () { save().then(function () { render(true); }).catch(handle); }, ''),
              button('Publish', publish, 'primary')
            ])
          ]),
          card('Backups', [
            el('p', { class: 'muted', text: t('A backup is made before every publish, restore and reset. The newest 20 are kept.') }),
            data.backups.length ? button('Restore Previous Backup', function () {
              confirmBox(t('Replace the draft with this backup? Publish afterwards to make it live.'), function () {
                serverAction('restoreBackup', { id: data.backups[0].id, baseRevision: data.system.draftRevision }, t('Backup restored to the draft.'));
              });
            }) : null,
            button('Create backup now', function () { serverAction('createBackup', {}, t('Backup created.')); }),
            el('ul', { class: 'log' }, backups.length ? backups : [el('li', { text: t('No backups yet.') })])
          ]),
          card('Reset to Defaults', [
            el('p', { class: 'muted', text: t('Resets themes, layouts, animations and effects in the draft. Passwords and the birthday profile are never touched.') }),
            field('Also remove my text, photos, music and buttons', box),
            button('Reset to Defaults', function () {
              confirmBox(includeContent.on ? t('Reset everything, including text, photos and music?') : t('Reset the design settings?'), function () {
                serverAction('resetDefaults', { includeContent: includeContent.on, baseRevision: data.system.draftRevision }, t('Defaults restored in the draft.'));
              }, true);
            }, 'danger')
          ])
        ];
      }
    };

    function previewLoader(a) {
      var back = el('div', { class: 'gate loader-full gate-loading', role: 'dialog', 'aria-modal': 'true', 'aria-label': t('Preview') });
      var release = null;
      back.appendChild(Loaders.render(a.animation_id, a.speed, t('Tap to close'), draft.global.website_title));
      Theme.apply(back, row(draft.themes, 'theme_id', themeId()), row(draft.themeStyles, 'theme_id', themeId()));
      var timer = setTimeout(close, a.duration_ms + 600);
      function close() { clearTimeout(timer); back.remove(); if (release) { var u = release; release = null; u(); } }
      back.addEventListener('click', close);
      document.body.appendChild(back);
      release = U.modal(back, close);
    }

    /* ---------- shell ---------- */
    function paintStatus() {
      if (!statusNode) return;
      statusNode.textContent = busy ? t('Working…') : (isDirty() ? t('Unsaved changes') : t('All changes saved'));
      statusNode.className = 'save-state' + (isDirty() ? ' warn' : '');
      saveBtn.disabled = busy || !isDirty();
      publishBtn.disabled = busy;
      shellNode.classList.toggle('busy', busy);
    }

    function render(keepScroll) {
      if (destroyed) return;
      var y = keepScroll ? window.scrollY : 0;
      var here = document.activeElement, spot = -1;
      if (keepScroll && main && here && main.contains(here)) spot = Array.prototype.indexOf.call(main.querySelectorAll('button, input, select, textarea, a[href]'), here);
      cleanup.splice(0).forEach(function (fn) { fn(); });
      var title = PAGES.filter(function (p) { return p[0] === page; })[0][1];
      U.clear(main).append.apply(main, [el('h1', { text: t(title) })].concat(VIEWS[page]()).filter(Boolean));
      Array.prototype.forEach.call(nav.children, function (b) {
        var on = b.getAttribute('data-page') === page;
        b.classList.toggle('on', on);
        if (on) b.setAttribute('aria-current', 'page'); else b.removeAttribute('aria-current');
      });
      paintStatus();
      window.scrollTo(0, y);
      if (spot >= 0) { var again = main.querySelectorAll('button, input, select, textarea, a[href]')[spot]; if (again) again.focus({ preventScroll: true }); }
      else if (!keepScroll && main.querySelector('h1')) { main.querySelector('h1').setAttribute('tabindex', '-1'); if (focusMemory === 'page') main.querySelector('h1').focus({ preventScroll: true }); }
      focusMemory = null;
    }

    function build() {
      nav = el('nav', { class: 'a-nav', 'aria-label': t('Dashboard') }, PAGES.map(function (p) {
        return el('button', { type: 'button', 'data-page': p[0], onclick: function () {
          page = p[0]; focusMemory = 'page'; render();
          var b = nav.querySelector('.on'); if (b && b.scrollIntoView) b.scrollIntoView({ block: 'nearest', inline: 'center' });
        } }, [el('span', { 'aria-hidden': 'true', text: p[2] }), el('b', { text: t(p[1]) })]);
      }));
      statusNode = el('span', { class: 'save-state', role: 'status' });
      saveBtn = button('Save Draft', function () { save().then(function () { render(true); }).catch(handle); });
      publishBtn = button('Publish', publish, 'primary');
      main = el('main', { class: 'a-main' });
      shellNode = el('div', { class: 'admin', dir: lang === 'ur' ? 'rtl' : 'ltr', lang: lang }, [
        el('aside', { class: 'a-side' }, [el('div', { class: 'brand', dir: 'ltr', lang: 'en', text: 'Universal HBD' }), nav]),
        el('div', { class: 'a-body' }, [
          el('header', { class: 'a-top' }, [
            statusNode,
            el('div', { class: 'row' }, [
              el('button', { type: 'button', class: 'a-btn lang-toggle', lang: lang === 'ur' ? 'en' : 'ur', 'aria-label': t(lang === 'ur' ? 'Switch to English' : 'Switch to Urdu'), text: lang === 'ur' ? 'English' : 'اردو', onclick: function () {
                lang = lang === 'ur' ? 'en' : 'ur';
                U.store('localStorage', 'uhbd_admin_lang', lang);
                if (opts.onLanguage) opts.onLanguage(lang);
                build();
                var again = shellNode.querySelector('.lang-toggle'); if (again) again.focus();
              } }),
              saveBtn, publishBtn,
              button('Log out', function () {
                if (isDirty()) confirmBox(t('You have unsaved changes. Log out anyway?'), opts.onLogout, true);
                else opts.onLogout();
              })
            ])
          ]),
          main
        ])
      ]);
      U.clear(root).appendChild(shellNode);
      render();
    }

    document.title = 'Universal HBD';
    window.onbeforeunload = function (e) { if (isDirty()) { e.preventDefault(); e.returnValue = ''; } };
    build();

    return {
      destroy: function () {
        destroyed = true;
        window.onbeforeunload = null;
        cleanup.splice(0).forEach(function (fn) { fn(); });
        document.querySelectorAll('.loader-full, .adm-modal').forEach(function (n) { n.remove(); });
        U.clear(root);
      }
    };
  }

  window.Admin = { mount: mount };
})();

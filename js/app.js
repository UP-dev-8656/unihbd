/* One URL, one password screen, two destinations. */
(function () {
  'use strict';
  var el = U.el;
  var root = document.getElementById('root');
  var boot = null, session = null, mounted = null, expiryTimer = null, warnTimer = null;
  var lang = 'en';

  function T() { return I18n.dict(lang); }
  function adminPreference() { return U.store('localStorage', 'uhbd_admin_lang'); }
  /* A server-signed ticket that lets login limits tell browsers apart. Not a credential. */
  function device() { return U.store('localStorage', 'uhbd_device') || undefined; }
  function keepDevice(value) { if (value) U.store('localStorage', 'uhbd_device', value); }
  function pageLanguage(l) {
    document.documentElement.lang = l;
    document.documentElement.dir = l === 'ur' ? 'rtl' : 'ltr';
    if (window.Fonts) Fonts.language(l);
  }

  function leave() {
    if (mounted) { mounted.destroy(); mounted = null; }
    document.querySelectorAll('.overlay').forEach(function (n) { n.remove(); });
    document.querySelectorAll('body > [inert], #root [inert]').forEach(function (n) { n.inert = false; });
    U.clearToasts();
  }

  function shell(children, cls) {
    leave();
    pageLanguage(lang);
    var box = el('main', { class: 'gate ' + (cls || ''), dir: T().direction, lang: lang });
    var deco = el('div');
    box.appendChild(deco);
    [].concat(children).forEach(function (c) { if (c) box.appendChild(c); });
    var theme = Theme.apply(box, boot && boot.theme, boot && boot.themeStyle);
    Theme.decorate(deco, theme.decoration);
    U.clear(root).appendChild(box);
    return box;
  }

  function loading(minimal) {
    var l = (boot && boot.loader) || {};
    var id = minimal || l.enabled === false ? 'plain' : l.id;
    shell(Loaders.render(id, l.speed, T().loading, boot ? boot.title : 'Universal HBD'), 'gate-loading');
  }

  function errorKey(e) {
    var map = { NETWORK: 'network', TIMEOUT: 'timeout', NOT_CONFIGURED: 'not_configured', SETUP_REQUIRED: 'setup_required' };
    return map[e && e.code] || 'server';
  }

  function message(text, retry, extra) {
    shell(el('div', { class: 'card notice', role: 'alert' }, [
      el('p', { text: text }),
      retry ? el('button', { type: 'button', class: 'btn', text: T().retry, onclick: retry }) : null,
      extra || null
    ]));
  }

  function applySeo(seo, title) {
    document.title = seo.page_title || title || 'Universal HBD';
    function meta(selector, value) { var m = document.querySelector(selector); if (m && value) m.setAttribute('content', value); }
    meta('meta[name="description"]', seo.meta_description);
    meta('meta[property="og:title"]', seo.og_title);
    meta('meta[property="og:description"]', seo.og_description);
    if (seo.og_image_url && /^https:\/\//.test(seo.og_image_url)) {
      var m = document.querySelector('meta[property="og:image"]') || document.head.appendChild(el('meta', { property: 'og:image' }));
      m.setAttribute('content', seo.og_image_url);
    }
  }

  function setSession(s) {
    session = s;
    clearTimeout(expiryTimer);
    clearTimeout(warnTimer);
    if (!s) { U.store('sessionStorage', 'uhbd_session', null); return; }
    U.store('sessionStorage', 'uhbd_session', JSON.stringify(s));
    expiryTimer = setTimeout(function () { signedOut('expired'); }, Math.max(0, s.expiresAt - Date.now()));
    if (s.role === 'admin') {
      warnTimer = setTimeout(function () { U.toast(T().expiring, true, 0); }, Math.max(0, s.expiresAt - Date.now() - 3 * 60000));
    }
  }

  function signedOut(reason) {
    setSession(null);
    window.onbeforeunload = null;
    login(reason ? T()[reason] : '');
  }

  function logout() {
    var token = session && session.token;
    loading(true);
    var done = token ? Api.call('logout', {}, token, 15000).catch(function () {}) : Promise.resolve();
    done.then(function () { signedOut(); });
  }

  function login(notice) {
    var t = T();
    var input = el('input', { type: 'password', id: 'password', name: 'password', autocomplete: 'current-password', required: true, maxlength: 200, dir: 'ltr', 'aria-describedby': 'login-msg' });
    var toggle = el('button', { type: 'button', class: 'reveal-pw', text: t.show, onclick: function () {
      var hidden = input.type === 'password';
      input.type = hidden ? 'text' : 'password';
      toggle.textContent = hidden ? T().hide : T().show;
    } });
    var msg = el('div', { id: 'login-msg', class: 'login-msg', role: 'alert' }, notice ? el('p', { text: notice }) : null);
    var submit = el('button', { type: 'submit', class: 'btn wide', text: t.enter });
    var form = el('form', { class: 'card login', novalidate: true }, [
      el('div', { class: 'lock-art', 'aria-hidden': 'true' }, [el('span', { class: 'flame-dot' }), el('span', { class: 'wick' })]),
      el('h1', { class: 'title', text: (boot && boot.title) || 'Universal HBD' }),
      el('p', { class: 'sub', text: t.enter_password }),
      el('label', { for: 'password', class: 'sr-only', text: t.password }),
      el('div', { class: 'pw-row' }, [input, toggle]),
      submit, msg
    ]);
    form.addEventListener('submit', function (e) {
      e.preventDefault();
      if (!input.value) { input.focus(); return; }
      submit.disabled = true;
      submit.textContent = T().checking;
      U.clear(msg);
      form.classList.remove('denied');
      input.removeAttribute('aria-invalid');
      Api.call('login', { password: input.value, device: device() }, null, 45000).then(function (s) {
        input.value = '';
        keepDevice(s.device);
        delete s.device;
        setSession(s);
        open();
      }).catch(function (err) {
        submit.disabled = false;
        submit.textContent = T().enter;
        void form.offsetWidth;
        form.classList.add('denied');
        var wait = Number(err.retryAfter) || 0;
        if (err.code === 'ACCESS_DENIED') {
          input.setAttribute('aria-invalid', 'true');
          msg.append(el('strong', { text: T().access_denied }), el('p', { text: T().access_denied_text }));
          if (wait) msg.append(el('p', { text: T().wait_s.replace('{n}', wait) }));
          input.select();
        } else if (err.code === 'RATE_LIMITED') {
          wait = wait || 900;
          msg.append(el('strong', { text: T().access_denied }), el('p', {
            text: wait < 90 ? T().rate_limited_s.replace('{n}', wait) : T().rate_limited.replace('{n}', Math.ceil(wait / 60))
          }));
        } else {
          msg.append(el('p', { text: T()[errorKey(err)] }));
        }
      });
    });
    var other = el('button', { type: 'button', class: 'chip gate-lang', text: lang === 'ur' ? 'English' : 'اردو', onclick: function () {
      lang = lang === 'ur' ? 'en' : 'ur';
      login(notice);
    } });
    shell([other, form]);
    input.focus({ preventScroll: true });
  }

  function open() {
    if (session.role === 'admin') return openAdmin();
    return openBirthday();
  }

  function openAdmin() {
    lang = adminPreference() || lang;
    loading(true);
    Api.call('getAdminData', {}, session.token, 60000).then(function (data) {
      leave();
      mounted = Admin.mount(root, {
        data: data,
        lang: lang,
        onLanguage: function (l) { lang = l; pageLanguage(l); },
        device: device,
        keepDevice: keepDevice,
        token: function () { return session.token; },
        replaceSession: function (s) { keepDevice(s.device); delete s.device; setSession(s); },
        onLogout: logout,
        onAuthLost: function () { signedOut('expired'); }
      });
    }).catch(failure(openAdmin));
  }

  function openBirthday() {
    loading(false);
    var started = Date.now();
    Api.call('getBirthdayData', {}, session.token, 45000).then(function (data) {
      if (data.state !== 'ready') {
        return message(data.state === 'maintenance' ? T().maintenance : T().not_ready, openBirthday,
          el('button', { type: 'button', class: 'chip', text: T().logout, onclick: logout }));
      }
      var cfg = data.config;
      lang = cfg.birthday.language || cfg.global.default_language || lang;
      var loaderId = cfg.birthday.loader_id || cfg.global.default_loader;
      var anim = cfg.animations.filter(function (a) { return a.animation_id === loaderId; })[0];
      var minimum = cfg.birthday.loader_enabled && anim && anim.enabled && !U.reducedMotion() ? anim.duration_ms : 0;
      return U.wait(Math.max(0, minimum - (Date.now() - started))).then(function () {
        if (!session) return;
        leave();
        mounted = Experience.mount(root, {
          config: cfg,
          profile: data.profile,
          serverNow: data.serverNow,
          onLogout: logout,
          fetchPrivate: function (id) { return Api.call('getMedia', { id: id }, session.token, 60000); }
        });
      });
    }).catch(failure(openBirthday));
  }

  function failure(retry) {
    return function (e) {
      if (Api.isAuthError(e)) return signedOut('expired');
      if (window.console) console.warn('Load failed:', e.code || e.message);
      message(T()[errorKey(e)], retry, el('button', { type: 'button', class: 'chip', text: T().logout, onclick: logout }));
    };
  }

  /* Inside the dashboard's preview frame: render what the parent sends. Nothing is fetched or published. */
  function previewMode() {
    window.addEventListener('message', function (e) {
      if (e.origin !== location.origin || e.source !== window.parent || !e.data || e.data.type !== 'uhbd-preview') return;
      var d = e.data;
      leave();
      mounted = Experience.mount(root, {
        config: d.config, profile: d.profile, serverNow: d.now, lang: d.lang,
        fetchPrivate: function (id) { return Api.call('getMedia', { id: id }, d.token, 60000); }
      });
    });
    window.parent.postMessage({ type: 'uhbd-preview-ready' }, location.origin);
  }

  function start() {
    shell(Loaders.render('plain', 1, T().loading), 'gate-loading');
    Api.call('publicBootstrap', { device: device() }, null, 25000).then(function (data) {
      boot = data;
      keepDevice(data.device);
      lang = data.language || 'en';
      applySeo(data.seo || {}, data.title);
      var saved = null;
      try { saved = JSON.parse(U.store('sessionStorage', 'uhbd_session')); } catch (e) { /* ignore */ }
      if (!saved || saved.expiresAt <= Date.now()) return signedOut();
      if (saved.role === 'admin') lang = adminPreference() || lang;
      loading(true);
      return Api.call('session', {}, saved.token).then(function () { setSession(saved); open(); }, function (e) {
        if (Api.isAuthError(e)) return signedOut('expired');
        throw e;
      });
    }).catch(function (e) { message(T()[errorKey(e)], e.code === 'NOT_CONFIGURED' ? null : start); });
  }

  U.toast('', false, 1); /* create the live regions before they are first needed */
  U.clearToasts();
  if (/[?&]preview=1/.test(location.search) && window.parent !== window) previewMode();
  else start();
})();

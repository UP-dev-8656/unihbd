/* DOM helpers. All data is inserted as text, never as HTML. */
(function () {
  'use strict';
  var SVGNS = 'http://www.w3.org/2000/svg';

  function apply(node, attrs, children) {
    Object.keys(attrs || {}).forEach(function (k) {
      var v = attrs[k];
      if (v === null || v === undefined || v === false) return;
      if (k.slice(0, 2) === 'on') node.addEventListener(k.slice(2), v);
      else if (k === 'text') node.textContent = v;
      else if (k === 'value') node.value = v;
      else if (k === 'checked') node.checked = !!v;
      else node.setAttribute(k, v === true ? '' : v);
    });
    [].concat(children === undefined ? [] : children).forEach(function (c) {
      if (c === null || c === undefined || c === false) return;
      node.appendChild(typeof c === 'object' ? c : document.createTextNode(String(c)));
    });
    return node;
  }

  window.U = {
    el: function (tag, attrs, children) {
      var node = apply(document.createElement(tag), attrs, children);
      if (attrs && attrs.value !== undefined) node.value = attrs.value; /* selects: after options exist */
      return node;
    },
    svg: function (tag, attrs, children) { return apply(document.createElementNS(SVGNS, tag), attrs, children); },
    clear: function (n) { while (n.firstChild) n.removeChild(n.firstChild); return n; },
    clone: function (o) { return JSON.parse(JSON.stringify(o)); },
    reducedMotion: function () { return window.matchMedia('(prefers-reduced-motion: reduce)').matches; },
    wait: function (ms) { return new Promise(function (r) { setTimeout(r, ms); }); },
    store: function (area, key, value) {
      try {
        var s = window[area];
        if (value === undefined) return s.getItem(key);
        if (value === null) s.removeItem(key); else s.setItem(key, value);
      } catch (e) { return null; }
    },
    driveId: function (url) {
      var m = /drive\.google\.com\/(?:file\/d\/|open\?id=|uc\?(?:export=\w+&)?id=|thumbnail\?id=)([A-Za-z0-9_\-]{20,})/.exec(url || '');
      return m ? m[1] : null;
    },
    /* Modal behaviour: focus moves in, Tab stays in, Escape closes, the page behind
       is inert, and focus returns to where it was. Returns the function that undoes it. */
    modal: function (overlay, close) {
      var previous = document.activeElement;
      var silenced = [];
      for (var n = overlay; n && n !== document.body; n = n.parentNode) {
        Array.prototype.forEach.call(n.parentNode.children, function (s) {
          if (s !== n && !s.inert && !s.classList.contains('toast-region') && s.tagName !== 'SCRIPT') { s.inert = true; silenced.push(s); }
        });
      }
      function focusable() {
        return Array.prototype.filter.call(overlay.querySelectorAll('button, [href], input, select, textarea, [tabindex]:not([tabindex="-1"])'),
          function (e) { return !e.disabled && e.getClientRects().length; });
      }
      function key(e) {
        if (e.key === 'Escape') { e.preventDefault(); close(); return; }
        if (e.key !== 'Tab') return;
        var list = focusable();
        if (!list.length) { e.preventDefault(); return; }
        var i = list.indexOf(document.activeElement);
        if (e.shiftKey && i <= 0) { e.preventDefault(); list[list.length - 1].focus(); }
        else if (!e.shiftKey && (i === -1 || i === list.length - 1)) { e.preventDefault(); list[0].focus(); }
      }
      document.addEventListener('keydown', key, true);
      var first = focusable()[0];
      if (first) first.focus();
      return function (keepFocus) {
        document.removeEventListener('keydown', key, true);
        silenced.forEach(function (s) { s.inert = false; });
        if (!keepFocus && previous && previous.isConnected && previous.focus) previous.focus();
      };
    },
    /* Messages go into live regions that already exist, so screen readers announce them. */
    toast: function (message, bad, ms) {
      var region = document.querySelector('.toast-region');
      if (!region) {
        region = document.body.appendChild(window.U.el('div', { class: 'toast-region' }, [
          window.U.el('div', { role: 'status' }), window.U.el('div', { role: 'alert' })
        ]));
      }
      window.U.clearToasts();
      var note = window.U.el('div', { class: 'toast' + (bad ? ' bad' : ''), dir: 'auto', text: message, onclick: function () { note.remove(); } });
      region.children[bad ? 1 : 0].appendChild(note);
      if (ms !== 0) setTimeout(function () { note.remove(); }, ms || (bad ? 8000 : 3500));
    },
    clearToasts: function () { document.querySelectorAll('.toast').forEach(function (n) { n.remove(); }); },
    /* Turn a pasted Drive share link into something an <img> or <audio> can load. */
    publicMediaUrl: function (url, kind) {
      var id = window.U.driveId(url);
      if (!id) return url;
      return kind === 'audio'
        ? 'https://drive.google.com/uc?export=download&id=' + id
        : 'https://drive.google.com/thumbnail?id=' + id + '&sz=w1600';
    }
  };
})();

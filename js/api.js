/* Backend client. POST + text/plain keeps requests "simple" for Apps Script CORS. */
(function () {
  'use strict';
  var RETRY = { publicBootstrap: 1, getBirthdayData: 1, getAdminData: 1, getMedia: 1, session: 1 };

  function ApiError(code, message, retryAfter, key, params) {
    var e = new Error(message);
    e.code = code;
    e.retryAfter = retryAfter;
    e.key = key;
    e.params = params;
    return e;
  }

  function once(action, payload, token, timeout) {
    var url = (window.UHBD_CONFIG || {}).API_URL;
    if (!url) return Promise.reject(ApiError('NOT_CONFIGURED', 'API_URL is empty in config.js'));
    var ctrl = new AbortController();
    var timer = setTimeout(function () { ctrl.abort(); }, timeout);
    return fetch(url, {
      method: 'POST',
      headers: { 'Content-Type': 'text/plain;charset=utf-8' },
      body: JSON.stringify({ action: action, token: token || undefined, payload: payload || {} }),
      signal: ctrl.signal,
      credentials: 'omit',
      cache: 'no-store',
      redirect: 'follow',
      referrerPolicy: 'no-referrer'
    }).then(function (res) {
      if (!res.ok) throw ApiError('NETWORK', 'HTTP ' + res.status);
      return res.json().catch(function () { throw ApiError('BAD_RESPONSE', 'The server did not return JSON.'); });
    }).then(function (body) {
      if (body && body.ok) return body.data;
      var err = (body && body.error) || {};
      throw ApiError(err.code || 'SERVER_ERROR', err.message || 'Server error', err.retryAfter, err.key, err.params);
    }).catch(function (e) {
      if (e.code && typeof e.code === 'string') throw e;
      throw ApiError(e.name === 'AbortError' ? 'TIMEOUT' : 'NETWORK', e.message);
    }).finally(function () { clearTimeout(timer); });
  }

  window.Api = {
    call: function (action, payload, token, timeout) {
      var limit = timeout || 45000;
      return once(action, payload, token, limit).catch(function (e) {
        if (RETRY[action] && (e.code === 'NETWORK' || e.code === 'BUSY')) {
          return window.U.wait(1200).then(function () { return once(action, payload, token, limit); });
        }
        throw e;
      });
    },
    isAuthError: function (e) { return e && (e.code === 'UNAUTHORIZED' || e.code === 'SESSION_EXPIRED' || e.code === 'FORBIDDEN'); }
  };
})();

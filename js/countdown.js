/* Countdown engine: pure functions, shared by the browser and the tests. */
(function (root) {
  'use strict';

  function formatter(tz) {
    return new Intl.DateTimeFormat('en-US', {
      timeZone: tz, hourCycle: 'h23', year: 'numeric', month: '2-digit', day: '2-digit',
      hour: '2-digit', minute: '2-digit', second: '2-digit'
    });
  }
  var cache = {};

  function zonedParts(ms, tz) {
    var f = cache[tz] || (cache[tz] = formatter(tz));
    var o = {};
    f.formatToParts(new Date(ms)).forEach(function (p) { if (p.type !== 'literal') o[p.type] = Number(p.value); });
    return { y: o.year, m: o.month, d: o.day, h: o.hour % 24, mi: o.minute, s: o.second };
  }

  function zonedToUtc(y, m, d, h, mi, tz) {
    var wall = Date.UTC(y, m - 1, d, h, mi, 0), guess = wall;
    for (var i = 0; i < 3; i++) {
      var p = zonedParts(guess, tz);
      guess += wall - Date.UTC(p.y, p.m - 1, p.d, p.h, p.mi, p.s);
    }
    return guess;
  }

  function daysInMonth(y, m) { return new Date(Date.UTC(y, m, 0)).getUTCDate(); }
  function key(d) { return d.y * 10000 + d.m * 100 + d.d; }

  /* The calendar date the birthday is celebrated on in `year`. */
  function birthdayIn(year, month, day, leapRule) {
    if (month === 2 && day === 29 && daysInMonth(year, 2) === 28) {
      return leapRule === 'mar1' ? { y: year, m: 3, d: 1 } : { y: year, m: 2, d: 28 };
    }
    return { y: year, m: month, d: day };
  }

  /* One calendar month earlier; the day is clamped to the shorter month. */
  function minusOneMonth(date) {
    var y = date.y, m = date.m - 1;
    if (m === 0) { m = 12; y--; }
    return { y: y, m: m, d: Math.min(date.d, daysInMonth(y, m)) };
  }

  function evaluate(profile, nowMs, options) {
    options = options || {};
    var tz = profile.timezone || 'Asia/Karachi';
    var bd = String(profile.birthday_date).split('-').map(Number);
    var time = String(profile.birthday_time || '00:00').split(':').map(Number);
    var today = zonedParts(nowMs, tz);
    var next = birthdayIn(today.y, bd[1], bd[2], options.leapRule);
    if (key(today) > key(next)) next = birthdayIn(today.y + 1, bd[1], bd[2], options.leapRule);
    var target = zonedToUtc(next.y, next.m, next.d, time[0] || 0, time[1] || 0, tz);
    var showFrom = minusOneMonth(next);
    var mode;
    if (key(today) === key(next)) mode = 'celebration';
    else if (options.enabled !== false && key(today) >= key(showFrom)) mode = 'countdown';
    else mode = 'hidden';
    return {
      mode: mode, next: next, showFrom: showFrom, targetMs: target,
      remainingMs: Math.max(0, target - nowMs), age: next.y - bd[0]
    };
  }

  /* Hidden larger units roll down into the next visible one. */
  function breakdown(ms, show) {
    var rest = Math.floor(ms / 1000), out = {};
    [['days', 86400], ['hours', 3600], ['minutes', 60], ['seconds', 1]].forEach(function (u) {
      if (show[u[0]] === false) return;
      out[u[0]] = Math.floor(rest / u[1]);
      rest -= out[u[0]] * u[1];
    });
    return out;
  }

  var api = { evaluate: evaluate, breakdown: breakdown, zonedParts: zonedParts, zonedToUtc: zonedToUtc, minusOneMonth: minusOneMonth };
  if (typeof module !== 'undefined' && module.exports) module.exports = api;
  else root.Countdown = api;
})(this);

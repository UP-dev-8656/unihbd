/* Background music (multiple tracks) and synthesised celebration sounds. */
(function () {
  'use strict';
  var ctx = null;
  function context() {
    var AC = window.AudioContext || window.webkitAudioContext;
    if (!AC) return null;
    if (!ctx) ctx = new AC();
    if (ctx.state === 'suspended') ctx.resume();
    return ctx;
  }

  function tone(freq, start, length, volume) {
    var c = context(); if (!c) return;
    var o = c.createOscillator(), g = c.createGain(), t = c.currentTime + start;
    o.type = 'triangle'; o.frequency.value = freq;
    g.gain.setValueAtTime(0.0001, t);
    g.gain.exponentialRampToValueAtTime(volume, t + 0.02);
    g.gain.exponentialRampToValueAtTime(0.0001, t + length);
    o.connect(g); g.connect(c.destination); o.start(t); o.stop(t + length + 0.05);
  }

  var Sound = {
    chime: function () { [523, 659, 784, 1047].forEach(function (f, i) { tone(f, i * 0.11, 0.7, 0.12); }); },
    blow: function () {
      var c = context(); if (!c) return;
      var len = Math.floor(c.sampleRate * 0.7), buf = c.createBuffer(1, len, c.sampleRate), d = buf.getChannelData(0);
      for (var i = 0; i < len; i++) d[i] = (Math.random() * 2 - 1) * Math.sin(Math.PI * i / len);
      var src = c.createBufferSource(), filter = c.createBiquadFilter(), g = c.createGain();
      filter.type = 'lowpass'; filter.frequency.value = 900; g.gain.value = 0.35;
      src.buffer = buf; src.connect(filter); filter.connect(g); g.connect(c.destination); src.start();
    }
  };

  /* tracks: [{music_url, track_title, default_volume, autoplay, button_style}] */
  function Player(tracks, resolve, labels) {
    var audio = new Audio(), index = 0, failures = 0, wanted = false, loaded = -1, destroyed = false;
    var first = tracks[0];
    audio.preload = 'none';

    var icon = U.el('span', { class: 'music-icon', 'aria-hidden': 'true', text: '♫' });
    var text = U.el('span', { class: 'music-label', text: labels.play });
    var button = U.el('button', { type: 'button', class: 'music-toggle', 'aria-label': labels.play, 'aria-pressed': 'false' }, [icon, text]);
    var title = U.el('span', { class: 'music-title', text: first.track_title || '' });
    var volume = U.el('input', { type: 'range', min: 0, max: 100, value: first.default_volume, 'aria-label': labels.volume });
    var next = tracks.length > 1 ? U.el('button', { type: 'button', class: 'music-next', 'aria-label': labels.next, text: '⏭' }) : null;
    var panel = U.el('div', { class: 'music-panel' }, [title, volume, next]);
    var node = U.el('div', { class: 'music music-' + (first.button_style || 'round') }, [panel, button]);

    function paint(playing) {
      var label = playing ? labels.pause : labels.play;
      node.classList.toggle('playing', playing);
      button.setAttribute('aria-pressed', String(playing));
      button.setAttribute('aria-label', label);
      text.textContent = label;
    }

    function load() {
      var i = index, track = tracks[i];
      title.textContent = track.track_title || '';
      volume.value = track.default_volume;
      audio.volume = track.default_volume / 100;
      return Promise.resolve(resolve(track.music_url, 'audio')).then(function (src) {
        if (destroyed || i !== index) return;
        audio.src = src; loaded = i;
      });
    }

    function play() {
      wanted = true;
      var ready = loaded === index ? Promise.resolve() : load();
      return ready.then(function () {
        if (destroyed || !wanted) return;
        return audio.play().then(function () { failures = 0; paint(true); });
      }).catch(function (e) {
        paint(false);
        if (e && e.name !== 'NotAllowedError' && e.name !== 'AbortError') failed();
      });
    }
    function pause() { wanted = false; audio.pause(); paint(false); }

    /* A broken URL skips ahead; if every track fails the control is removed. */
    function failed() {
      if (destroyed) return;
      failures++;
      if (failures >= tracks.length) { wanted = false; node.hidden = true; return; }
      index = (index + 1) % tracks.length;
      loaded = -1;
      if (wanted) play();
    }
    audio.addEventListener('error', function () { if (loaded >= 0) failed(); });
    audio.addEventListener('ended', function () { index = (index + 1) % tracks.length; loaded = -1; play(); });
    button.addEventListener('click', function () { if (audio.paused) play(); else pause(); });
    volume.addEventListener('input', function () { audio.volume = volume.value / 100; });
    if (next) next.addEventListener('click', function () { index = (index + 1) % tracks.length; loaded = -1; if (wanted) play(); else load(); });

    /* Browsers may refuse this; the button stays as the clear way to start. */
    if (first.autoplay) play();

    return {
      node: node, play: play,
      destroy: function () { destroyed = true; wanted = false; audio.pause(); audio.removeAttribute('src'); node.remove(); }
    };
  }

  window.Sound = Sound;
  window.MusicPlayer = Player;
})();

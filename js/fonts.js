/* Loads web fonts without blocking the page. Only the families in use are requested,
   and every text stack has a system fallback, so a slow or blocked font host never
   leaves the page empty. */
(function () {
  'use strict';
  var SPEC = {
    'Inter': 'Inter:wght@400;500;600;700', 'Cinzel': 'Cinzel:wght@400;700', 'Great Vibes': 'Great+Vibes',
    'Playfair Display': 'Playfair+Display:wght@400;700', 'Quicksand': 'Quicksand:wght@500;700', 'Orbitron': 'Orbitron:wght@500;700',
    'Fredoka': 'Fredoka:wght@400;600', 'Cormorant Garamond': 'Cormorant+Garamond:wght@400;600', 'Bodoni Moda': 'Bodoni+Moda:wght@400;600',
    'Dancing Script': 'Dancing+Script:wght@600', 'Righteous': 'Righteous', 'Poppins': 'Poppins:wght@400;600', 'Lora': 'Lora:wght@400;600',
    'Noto Nastaliq Urdu': 'Noto+Nastaliq+Urdu:wght@400;700'
  };
  var asked = {};
  function use(family) {
    if (!SPEC[family] || asked[family]) return;
    asked[family] = true;
    var link = document.createElement('link');
    link.rel = 'stylesheet';
    link.href = 'https://fonts.googleapis.com/css2?family=' + SPEC[family] + '&display=swap';
    link.addEventListener('error', function () { link.remove(); delete asked[family]; });
    document.head.appendChild(link);
  }
  window.Fonts = { use: use, language: function (l) { if (l === 'ur') use('Noto Nastaliq Urdu'); } };
  use('Inter');
})();

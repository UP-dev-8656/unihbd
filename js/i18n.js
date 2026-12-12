/* System strings. Visitor-facing words can be overridden from the Language tab. */
(function () {
  'use strict';
  var EN = {
    direction: 'ltr', days: 'Days', hours: 'Hours', minutes: 'Minutes', seconds: 'Seconds', next: 'Next', back: 'Back',
    close: 'Close', open_gift: 'Tap to open', play_music: 'Play music', pause_music: 'Pause music', logout: 'Log out',
    share: 'Share', today_is: 'Today is the day', open_letter: 'Open the letter', volume: 'Volume', copied: 'Link copied',
    password: 'Password', enter: 'Enter', enter_password: 'Enter your password to continue', show: 'Show', hide: 'Hide',
    checking: 'Checking…', loading: 'Loading', access_denied: 'Access denied', access_denied_text: 'That password is not recognised.',
    rate_limited: 'Too many attempts. Try again in {n} minutes.', expired: 'Your session ended. Please sign in again.',
    expiring: 'Your session ends in 3 minutes. Save your draft now.', network: 'The server could not be reached. Check your connection.', timeout: 'The server took too long to answer.',
    server: 'Something went wrong on the server.', retry: 'Try again', not_configured: 'Setup needed: add your Apps Script URL to config.js.',
    setup_required: 'Setup needed: run initializeDatabase and set the passwords in Apps Script.',
    not_ready: 'This surprise is still being prepared. Please come back soon.', maintenance: 'The website is paused for a little while.',
    sec_welcome: 'Welcome', sec_countdown: 'Countdown', sec_gallery: 'Gallery', sec_memories: 'Memories', sec_message: 'Message',
    sec_poetry: 'Poetry', sec_surprise: 'Surprise', sec_cake: 'Cake', sec_final: 'Wish', relight: 'Light the candles again', reveal: 'Reveal',
    rate_limited_s: 'Too many attempts. Try again in {n} seconds.', wait_s: 'Please wait {n} seconds before the next try.', sections: 'Sections',
    pause_motion: 'Pause animations', resume_motion: 'Resume animations', photo_unavailable: 'This photo is unavailable'
  };
  var UR = {
    direction: 'rtl', days: 'دن', hours: 'گھنٹے', minutes: 'منٹ', seconds: 'سیکنڈ', next: 'اگلا', back: 'پیچھے',
    close: 'بند کریں', open_gift: 'کھولنے کے لیے دبائیں', play_music: 'موسیقی چلائیں', pause_music: 'موسیقی روکیں', logout: 'لاگ آؤٹ',
    share: 'شیئر کریں', today_is: 'آج وہ خاص دن ہے', open_letter: 'خط کھولیں', volume: 'آواز', copied: 'لنک کاپی ہو گیا',
    password: 'پاس ورڈ', enter: 'داخل ہوں', enter_password: 'جاری رکھنے کے لیے پاس ورڈ لکھیں', show: 'دکھائیں', hide: 'چھپائیں',
    checking: 'جانچ ہو رہی ہے…', loading: 'لوڈ ہو رہا ہے', access_denied: 'رسائی مسترد', access_denied_text: 'یہ پاس ورڈ درست نہیں۔',
    rate_limited: 'بہت زیادہ کوششیں۔ {n} منٹ بعد دوبارہ کوشش کریں۔', expired: 'آپ کا سیشن ختم ہو گیا۔ دوبارہ داخل ہوں۔',
    expiring: 'آپ کا سیشن 3 منٹ میں ختم ہوگا۔ ابھی مسودہ محفوظ کریں۔', network: 'سرور تک رسائی نہیں ہو سکی۔ انٹرنیٹ چیک کریں۔', timeout: 'سرور نے جواب دینے میں بہت دیر کی۔',
    server: 'سرور پر کوئی خرابی ہوئی۔', retry: 'دوبارہ کوشش کریں', not_configured: 'سیٹ اپ درکار: config.js میں Apps Script کا لنک لکھیں۔',
    setup_required: 'سیٹ اپ درکار: Apps Script میں ڈیٹا بیس اور پاس ورڈ بنائیں۔',
    not_ready: 'یہ سرپرائز ابھی تیار ہو رہا ہے۔ تھوڑی دیر بعد آئیں۔', maintenance: 'ویب سائٹ کچھ دیر کے لیے بند ہے۔',
    sec_welcome: 'خوش آمدید', sec_countdown: 'الٹی گنتی', sec_gallery: 'تصاویر', sec_memories: 'یادیں', sec_message: 'پیغام',
    sec_poetry: 'شاعری', sec_surprise: 'سرپرائز', sec_cake: 'کیک', sec_final: 'دعا', relight: 'موم بتیاں دوبارہ جلائیں', reveal: 'ظاہر کریں',
    rate_limited_s: 'بہت زیادہ کوششیں۔ {n} سیکنڈ بعد دوبارہ کوشش کریں۔', wait_s: 'اگلی کوشش سے پہلے {n} سیکنڈ انتظار کریں۔', sections: 'حصے',
    pause_motion: 'اینیمیشن روکیں', resume_motion: 'اینیمیشن چلائیں', photo_unavailable: 'یہ تصویر دستیاب نہیں'
  };
  window.I18n = {
    dict: function (lang, rows) {
      var base = Object.assign({}, EN, lang === 'ur' ? UR : {});
      (rows || []).forEach(function (r) { if (r.key && r[lang]) base[r.key] = r[lang]; });
      base.direction = lang === 'ur' ? 'rtl' : 'ltr';
      return base;
    }
  };
})();

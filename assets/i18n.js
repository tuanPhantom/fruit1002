/**
 * @file Interface translations and language switching.
 * To add a language, add a block to MESSAGES with the same keys, then extend I18n.next().
 */
'use strict';

/**
 * All interface text, by language and key. {name} marks a value filled in by I18n.t().
 * @type {Object<string, Object<string, string>>}
 */
const MESSAGES = {
  vi: {
    title: 'Chuyển EQ Poweramp',
    chartLabel: 'Đường đáp ứng EQ',
    chartSplit: 'Trái: nét liền, phải: nét đứt',
    fileLabel: 'Preset xuất từ Poweramp',
    pickLabel: 'Preset trong file',
    jsonLabel: 'Nội dung JSON của preset',
    inputHelp: 'Nội dung ban đầu là preset mẫu. Thả file của bạn vào đây, chọn file, hoặc dán JSON vào ô trên. Mọi tính toán chạy trong trình duyệt.',
    outputTitle: 'Đưa vào foobar2000',
    cutLabel: 'Giảm thêm (dB)',
    toneLabel: 'Gồm Bass/Treble',
    copyButton: 'Chép EQ',
    saveButton: 'Lưu file .txt',
    outputHelp: 'Dán bằng Ctrl+V vào Parametric EQ Panel trong foobar2000. Preset chứa tần số, gain và Q, không gắn với sample rate nào.',
    bandsTitle: 'Các band đọc được',
    colType: 'Loại',
    colChannel: 'Kênh',
    statBands: 'band đang dùng',
    statPreamp: 'preamp',
    statPeak: 'đỉnh sau preamp',
    unnamed: 'Preset {n}',
    warnClip: 'Có thể bị clip. Hãy đặt "Giảm thêm" từ {db} dB.',
    warnTooMany: 'Preset có {n} band, nhưng Parametric EQ Panel chỉ nhận tối đa {max}.',
    warnSplit: 'Preset có band riêng cho trái hoặc phải. Sau khi dán, hãy kiểm tra kênh của các band đó trong panel.',
    warnGuessedQ: 'Preset không ghi Q (thường là chế độ Graphic). Q đang được ước lượng, nên đường EQ chỉ gần đúng.',
    warnUnsureType: 'Có band loại 0, 1 hoặc 2. Poweramp không công bố công thức của các loại này, nên có thể lệch nhẹ so với app gốc.',
    warnSkipped: 'Bỏ qua band {n}: không đọc được.',
    errTitle: 'Không đọc được preset',
    errJson: 'Nội dung không phải JSON hợp lệ.',
    errNoBands: 'Không thấy danh sách "bands" trong file.',
    copied: 'Đã chép. Bấm vào panel EQ trong foobar2000 rồi nhấn Ctrl+V.',
    copyFailed: 'Trình duyệt không cho chép. Hãy bôi đen đoạn EQ ở trên.',
    saved: 'Đã tạo {file}.',
    saveFailed: 'File chưa được lưu: {reason}',
    saveUnavailable: 'Chưa lưu được ở chế độ xem này. Hãy bấm Chép EQ.'
  },
  en: {
    title: 'Poweramp EQ converter',
    chartLabel: 'EQ response curve',
    chartSplit: 'Left: solid, right: dashed',
    fileLabel: 'Preset exported from Poweramp',
    pickLabel: 'Preset in this file',
    jsonLabel: 'Preset JSON',
    inputHelp: 'The box starts with a sample preset. Drop your file here, choose a file, or paste JSON into the box above. Everything runs in your browser.',
    outputTitle: 'Use it in foobar2000',
    cutLabel: 'Extra cut (dB)',
    toneLabel: 'Include Bass/Treble',
    copyButton: 'Copy EQ',
    saveButton: 'Save .txt file',
    outputHelp: 'Paste with Ctrl+V into Parametric EQ Panel in foobar2000. The preset holds frequency, gain and Q, and is not tied to a sample rate.',
    bandsTitle: 'Bands found',
    colType: 'Type',
    colChannel: 'Channel',
    statBands: 'bands in use',
    statPreamp: 'preamp',
    statPeak: 'peak after preamp',
    unnamed: 'Preset {n}',
    warnClip: 'This may clip. Set "Extra cut" to at least {db} dB.',
    warnTooMany: 'This preset has {n} bands, but Parametric EQ Panel accepts at most {max}.',
    warnSplit: 'Some bands apply to the left or right channel only. After pasting, check their channel in the panel.',
    warnGuessedQ: 'The preset has no Q values (usual for Graphic mode). Q is estimated, so the curve is approximate.',
    warnUnsureType: 'Some bands have type 0, 1 or 2. Poweramp does not document their formulas, so they may differ slightly from the app.',
    warnSkipped: 'Skipped band {n}: it could not be read.',
    errTitle: 'Could not read the preset',
    errJson: 'This is not valid JSON.',
    errNoBands: 'The file has no "bands" list.',
    copied: 'Copied. Click the EQ panel in foobar2000, then press Ctrl+V.',
    copyFailed: 'The browser blocked copying. Select the EQ text above instead.',
    saved: 'Created {file}.',
    saveFailed: 'The file was not saved: {reason}',
    saveUnavailable: 'Saving is not available in this view. Use Copy EQ instead.'
  }
};

/** Holds the current language, translates text and formats numbers. */
class I18n {
  /** @param {string} [fallback='vi'] Language used when no choice has been saved. */
  constructor(fallback = 'vi') {
    /** @private Key used in localStorage. */
    this.storageKey = 'poweramp-eq-lang';
    let saved = null;
    // Storage can be blocked or empty; the page must still work.
    try { saved = localStorage.getItem(this.storageKey); } catch { /* use the fallback */ }
    /** @type {string} Current language code. */
    this.lang = Object.hasOwn(MESSAGES, saved ?? '') ? saved : fallback;
  }

  /**
   * Returns the language the switch button leads to.
   * @returns {{code: string, label: string}} Language code and its own name.
   */
  next() {
    return this.lang === 'vi' ? { code: 'en', label: 'English' } : { code: 'vi', label: 'Tiếng Việt' };
  }

  /**
   * Changes the language and remembers it in this browser.
   * @param {string} lang Language code. Unknown codes are ignored.
   * @returns {void}
   */
  set(lang) {
    if (!Object.hasOwn(MESSAGES, lang)) return;
    this.lang = lang;
    try { localStorage.setItem(this.storageKey, lang); } catch { /* not remembered, still applied */ }
  }

  /**
   * Translates a key.
   * @param {string} key Key in MESSAGES.
   * @param {Object<string, string|number>} [values] Values for the {name} markers.
   * @returns {string} Translated plain text, or the key itself when it is missing.
   */
  t(key, values = {}) {
    const text = MESSAGES[this.lang][key] ?? key;
    return text.replace(/\{(\w+)\}/g, (marker, name) => String(values[name] ?? marker));
  }

  /**
   * Formats a number with the decimal sign of the current language.
   * @param {number} value Number to show.
   * @param {number} [digits=1] Digits after the decimal sign.
   * @returns {string} Formatted number with a true minus sign.
   */
  num(value, digits = 1) {
    const text = value.toFixed(digits).replace('-', '−');
    return this.lang === 'vi' ? text.replace('.', ',') : text;
  }

  /**
   * Writes the current language into every marked element.
   * data-i18n sets the text; data-i18n-label sets aria-label.
   * @param {Document} doc Document to update.
   * @returns {void}
   */
  apply(doc) {
    doc.documentElement.lang = this.lang;
    doc.title = this.t('title');
    for (const el of doc.querySelectorAll('[data-i18n]')) el.textContent = this.t(el.dataset.i18n);
    for (const el of doc.querySelectorAll('[data-i18n-label]')) el.setAttribute('aria-label', this.t(el.dataset.i18nLabel));
  }
}

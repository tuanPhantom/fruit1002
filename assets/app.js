/**
 * @file Connects the page's controls to the preset, the chart and the translations.
 */
'use strict';

/** The page controller. One instance is created when the page loads. */
class App {
  /** Most bands that Parametric EQ Panel for foobar2000 accepts. */
  static MAX_BANDS = 24;

  constructor() {
    /** @type {I18n} */
    this.i18n = new I18n();
    /** @type {Object<string, HTMLElement>} Page elements by id. */
    this.el = Object.fromEntries([...document.querySelectorAll('[id]')].map(e => [e.id, e]));
    /** @type {ResponseChart} */
    this.chart = new ResponseChart(this.el.chart, this.i18n);
    /** @type {EqPreset|null} Preset on screen, or null when the input is invalid. */
    this.preset = null;
    /** @type {PresetError|null} Why the input could not be read. */
    this.error = null;
    /** @type {{key: string, values?: Object}|null} Last status message, kept for language changes. */
    this.status = null;
    /** @type {Object|null} Claude's download service, when the page runs as an artifact. */
    this.downloads = null;
  }

  /**
   * Binds events, shows the first preset and connects the optional Claude services.
   * @returns {void}
   */
  start() {
    this.bindEvents();
    this.setLanguage(this.i18n.lang);
    this.load();
    // Both services exist only inside a Claude artifact; elsewhere these lines do nothing.
    window.claude?.use?.('downloads').then(service => { this.downloads = service; });
    window.claude?.hot?.ready?.(state => this.restore(state));
  }

  /**
   * Attaches all event listeners.
   * @returns {void}
   */
  bindEvents() {
    const { el } = this;
    el.lang.addEventListener('click', () => this.setLanguage(this.i18n.next().code));
    el.src.addEventListener('input', () => { this.status = null; this.load(); this.keep(); });
    el.pick.addEventListener('change', () => { this.load(); this.keep(); });
    el.tone.addEventListener('change', () => { this.load(); this.keep(); });
    el.cut.addEventListener('input', () => { this.render(); this.keep(); });
    el.file.addEventListener('change', () => this.readFile(el.file.files[0]));
    el.copy.addEventListener('click', () => this.copy());
    el.save.addEventListener('click', () => this.save());

    // Files may be dropped anywhere on the page.
    addEventListener('dragover', e => { e.preventDefault(); el.drop.classList.add('on'); });
    addEventListener('dragleave', () => el.drop.classList.remove('on'));
    addEventListener('drop', e => {
      e.preventDefault();
      el.drop.classList.remove('on');
      this.readFile(e.dataTransfer.files[0]);
    });
    new ResizeObserver(() => this.render()).observe(el.chart);
  }

  /** @returns {number} Extra attenuation in dB, never negative. */
  get cut() {
    return Math.max(0, Number(this.el.cut.value) || 0);
  }

  /**
   * Switches the interface language and redraws all text.
   * @param {string} lang Language code.
   * @returns {void}
   */
  setLanguage(lang) {
    this.i18n.set(lang);
    this.i18n.apply(document);
    const next = this.i18n.next();
    this.el.lang.textContent = next.label;
    this.el.lang.lang = next.code;
    this.render();
  }

  /**
   * Loads a chosen or dropped file into the text box.
   * @param {File|undefined} file File to read; nothing happens without one.
   * @returns {Promise<void>}
   */
  async readFile(file) {
    if (!file) return;
    this.el.src.value = await file.text();
    this.el.src.dispatchEvent(new Event('input'));
  }

  /**
   * Parses the text box and shows the result or the error.
   * @returns {void}
   */
  load() {
    const { src, pick, pickbox, tone } = this.el;
    try {
      const list = EqPreset.parseFile(src.value);
      const index = Math.min(Math.max(0, pick.selectedIndex), list.length - 1);
      pick.replaceChildren(...list.map((p, i) => new Option(p.name || this.i18n.t('unnamed', { n: i + 1 }))));
      pick.selectedIndex = index;
      pickbox.hidden = list.length < 2;
      this.preset = EqPreset.fromRaw(list[index], tone.checked);
      this.error = null;
    } catch (e) {
      if (!(e instanceof PresetError)) throw e; // a bug, not bad input
      this.preset = null;
      this.error = e;
    }
    this.render();
  }

  /**
   * Redraws everything that depends on the preset, the cut or the language.
   * @returns {void}
   */
  render() {
    const { el, i18n, preset } = this;
    el.copy.disabled = el.save.disabled = !preset;
    el.msg.textContent = this.status ? i18n.t(this.status.key, this.status.values) : '';
    if (!preset) {
      this.chart.clear();
      el.stats.replaceChildren();
      el.bands.replaceChildren();
      el.out.textContent = '';
      el.name.textContent = i18n.t(this.error ? 'errTitle' : 'title');
      el.warn.replaceChildren(...(this.error ? [App.item(i18n.t(this.error.code), true)] : []));
      return;
    }
    const peak = this.chart.draw(preset, this.cut);
    el.name.textContent = preset.name || i18n.t('title');
    el.out.textContent = preset.toApoText(this.cut);
    this.renderStats(peak);
    this.renderWarnings(peak);
    this.renderBands();
  }

  /**
   * Shows the number of bands, the preamp and the peak.
   * @param {number} peak Peak gain in dB.
   * @returns {void}
   */
  renderStats(peak) {
    const { i18n, preset } = this;
    const stats = [
      [String(preset.bands.length), 'statBands'],
      [`${i18n.num(preset.preamp)} dB`, 'statPreamp'],
      [`${peak > 0 ? '+' : ''}${i18n.num(peak)} dB`, 'statPeak']
    ];
    this.el.stats.replaceChildren(...stats.map(([value, key]) => {
      const box = document.createElement('span');
      const figure = document.createElement('b');
      figure.textContent = value;
      box.append(figure, i18n.t(key));
      return box;
    }));
  }

  /**
   * Shows warnings, the most serious first.
   * @param {number} peak Peak gain in dB.
   * @returns {void}
   */
  renderWarnings(peak) {
    const { i18n, preset } = this;
    const items = [];
    if (preset.bands.length > App.MAX_BANDS) {
      items.push(App.item(i18n.t('warnTooMany', { n: preset.bands.length, max: App.MAX_BANDS }), true));
    }
    if (peak > 0.05) {
      // Round up to 0.1 dB so that following the advice is always enough.
      const needed = Math.ceil((peak + this.cut) * 10) / 10;
      items.push(App.item(i18n.t('warnClip', { db: i18n.num(needed) }), true));
    }
    for (const note of preset.notes) items.push(App.item(i18n.t(note.key, note.values)));
    if (preset.isSplit) items.push(App.item(i18n.t('warnSplit')));
    this.el.warn.replaceChildren(...items);
  }

  /**
   * Fills the band table.
   * @returns {void}
   */
  renderBands() {
    const { i18n, preset } = this;
    const kinds = { peak: 'Peak', low: 'Low shelf', high: 'High shelf' };
    this.el.bands.replaceChildren(...preset.bands.map(b => {
      const row = document.createElement('tr');
      const type = b.tone ? (b.kind === 'low' ? 'Bass' : 'Treble') : kinds[b.kind];
      for (const text of [type, ['L+R', 'L', 'R'][b.ch], i18n.num(b.f, 0), i18n.num(b.g), i18n.num(b.q, 2)]) {
        row.insertCell().textContent = text;
      }
      return row;
    }));
  }

  /**
   * Shows a status message under the output.
   * @param {string} key Key in MESSAGES.
   * @param {Object<string, string>} [values] Values for the message.
   * @returns {void}
   */
  say(key, values) {
    this.status = { key, values };
    this.el.msg.textContent = this.i18n.t(key, values);
  }

  /**
   * Copies the exported preset to the clipboard.
   * @returns {Promise<void>}
   */
  async copy() {
    try {
      await navigator.clipboard.writeText(this.preset.toApoText(this.cut));
      this.say('copied');
    } catch {
      this.say('copyFailed');
    }
  }

  /**
   * Saves the exported preset as a text file.
   * Inside Claude the download service is required; elsewhere a normal browser download is used.
   * @returns {Promise<void>}
   */
  async save() {
    const data = this.preset.toApoText(this.cut);
    // Keep letters and digits of any language; replace characters that file names cannot hold.
    const base = this.preset.name.replace(/[^\p{L}\p{M}\p{N} ._-]+/gu, ' ').trim() || 'eq';
    const filename = `${base} ParametricEQ.txt`;
    try {
      if (this.downloads) {
        await this.downloads.save({ filename, data });
      } else if (!window.claude) {
        const link = document.createElement('a');
        link.href = URL.createObjectURL(new Blob([data], { type: 'text/plain' }));
        link.download = filename;
        link.click();
        setTimeout(() => URL.revokeObjectURL(link.href), 1000);
      } else {
        this.say('saveUnavailable');
        return;
      }
      this.say('saved', { file: filename });
    } catch (e) {
      this.say('saveFailed', { reason: e?.message || String(e) });
    }
  }

  /**
   * Hands the user's input to Claude, so that it survives an update of the artifact.
   * @returns {void}
   */
  keep() {
    const { src, pick, tone, cut } = this.el;
    window.claude?.hot?.snapshot?.(() => ({ src: src.value, pick: pick.selectedIndex, tone: tone.checked, cut: cut.value }));
  }

  /**
   * Puts back input saved by keep().
   * @param {Object|undefined} state Saved state; ignored when it has no preset text.
   * @returns {void}
   */
  restore(state) {
    if (typeof state?.src !== 'string') return;
    const { src, pick, tone, cut } = this.el;
    src.value = state.src;
    tone.checked = state.tone !== false;
    cut.value = state.cut ?? '0';
    this.load(); // fills the preset list, so the choice below can be applied
    if (state.pick > 0) { pick.selectedIndex = state.pick; this.load(); }
  }

  /**
   * Creates one warning.
   * @param {string} text Plain text to show.
   * @param {boolean} [serious=false] Whether to highlight it.
   * @returns {HTMLLIElement} The list item.
   */
  static item(text, serious = false) {
    const li = document.createElement('li');
    li.textContent = text;
    if (serious) li.className = 'bad';
    return li;
  }
}

new App().start();

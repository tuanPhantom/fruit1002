/**
 * @file Poweramp preset parsing, filter maths and text export. No DOM access.
 */
'use strict';

/**
 * One active EQ band.
 * @typedef {Object} Band
 * @property {'peak'|'low'|'high'} kind Peaking, low shelf or high shelf.
 * @property {number} f Centre or corner frequency in Hz.
 * @property {number} g Gain in dB.
 * @property {number} q Quality factor.
 * @property {0|1|2} ch 0 = both channels, 1 = left, 2 = right.
 * @property {boolean} tone True for Poweramp's Bass or Treble control.
 */

/**
 * A remark about the preset, translated by the interface.
 * @typedef {Object} Note
 * @property {string} key Key in MESSAGES.
 * @property {Object<string, number>} [values] Values for the message.
 */

/** Error whose code is a key in MESSAGES, so that it can be translated. */
class PresetError extends Error {
  /** @param {string} code Key in MESSAGES. */
  constructor(code) {
    super(code);
    this.name = 'PresetError';
    /** @type {string} */
    this.code = code;
  }
}

/** A Poweramp EQ preset, reduced to the bands that change the sound. */
class EqPreset {
  /**
   * Poweramp type codes. They are undocumented; this mapping is inferred from public presets:
   * 0/1 = tone controls or shelves, 2/3 = peaking, 4/5 = shelves.
   * @type {Object<number, 'peak'|'low'|'high'>}
   */
  static KINDS = { 0: 'low', 1: 'high', 2: 'peak', 3: 'peak', 4: 'low', 5: 'high' };

  /**
   * @param {string} name Preset name; may be empty.
   * @param {number} preamp Preamp in dB.
   * @param {Band[]} bands Active bands.
   * @param {Note[]} notes Remarks to show to the user.
   */
  constructor(name, preamp, bands, notes) {
    this.name = name;
    this.preamp = preamp;
    this.bands = bands;
    this.notes = notes;
  }

  /** @returns {boolean} True when any band applies to one channel only. */
  get isSplit() {
    return this.bands.some(b => b.ch !== 0);
  }

  /**
   * Reads the text of an exported file.
   * @param {string} text JSON holding one preset or an array of presets.
   * @returns {Object[]} Raw presets, each with a bands array.
   * @throws {PresetError} errJson for invalid JSON, errNoBands when bands are missing.
   */
  static parseFile(text) {
    let data;
    try { data = JSON.parse(text.replace(/^\uFEFF/, '')); } catch { throw new PresetError('errJson'); }
    const list = Array.isArray(data) ? data : [data];
    if (!list.length || !list.every(p => p && Array.isArray(p.bands))) throw new PresetError('errNoBands');
    return list;
  }

  /**
   * Builds a preset from its raw JSON object.
   * Bands with 0 dB gain are dropped because they do nothing.
   * @param {Object} raw One item from parseFile().
   * @param {boolean} includeTone Whether to keep the Bass and Treble controls.
   * @returns {EqPreset} The usable preset with its remarks.
   */
  static fromRaw(raw, includeTone) {
    const notes = [];
    const bands = [];
    // Slider frequencies, needed to estimate Q for graphic presets.
    const sliders = raw.bands.filter(b => b?.type === 2).map(b => Number(b.frequency)).sort((a, b) => a - b);
    let guessedQ = false;
    let unsureType = false;

    raw.bands.forEach((b, i) => {
      const f = Number(b?.frequency);
      const g = Number(b?.gain);
      const type = b?.type;
      const ch = b?.channels ?? 0;
      let q = Number(b?.q);

      // The first two entries, with types 0 and 1, are the Bass and Treble controls.
      const tone = i < 2 && type === i && ch === 0;
      if (tone && !includeTone) return;

      if (!Number.isFinite(g) || !Number.isFinite(f) || f <= 0 || !Object.hasOwn(EqPreset.KINDS, type) || ![0, 1, 2].includes(ch)) {
        notes.push({ key: 'warnSkipped', values: { n: i + 1 } });
        return;
      }
      if (Math.abs(g) < 1e-6) return;
      if (!(q > 0)) {
        guessedQ = true;
        q = EqPreset.estimateQ(type, f, sliders);
      }
      if (type < 3) unsureType = true;
      bands.push({ kind: EqPreset.KINDS[type], f, g, q, ch, tone });
    });

    if (guessedQ) notes.push({ key: 'warnGuessedQ' });
    if (unsureType) notes.push({ key: 'warnUnsureType' });
    const preamp = Number(raw.preamp);
    return new EqPreset(String(raw.name ?? ''), Number.isFinite(preamp) ? preamp : 0, bands, notes);
  }

  /**
   * Estimates Q for a band that has none.
   * A graphic slider gets the Q whose bandwidth equals the distance to its neighbour.
   * @param {number} type Poweramp type code.
   * @param {number} f Band frequency in Hz.
   * @param {number[]} sliders Sorted slider frequencies.
   * @returns {number} Estimated Q.
   */
  static estimateQ(type, f, sliders) {
    if (type === 2 && sliders.length > 1) {
      const i = sliders.indexOf(f);
      const ratio = i > 0 ? f / sliders[i - 1] : sliders[1] / f;
      if (ratio > 1.001) return Math.sqrt(ratio) / (ratio - 1);
    }
    // Defaults seen in Poweramp exports for the Bass (0.8) and Treble (0.6) controls.
    return type === 0 ? 0.8 : type === 1 ? 0.6 : Math.SQRT1_2;
  }

  /**
   * Computes the total gain of one channel at the given frequencies.
   * @param {1|2} channel 1 = left, 2 = right.
   * @param {number[]} freqs Frequencies in Hz.
   * @param {number} fs Sample rate in Hz.
   * @param {number} [cut=0] Extra attenuation in dB.
   * @returns {number[]} Gain in dB, preamp included, one value per frequency.
   */
  response(channel, freqs, fs, cut = 0) {
    const filters = this.bands
      .filter(b => (b.ch === 0 || b.ch === channel) && b.f < fs / 2)
      .map(b => new Biquad(b, fs));
    return freqs.map(f => filters.reduce((sum, q) => sum + q.gainDb(f), this.preamp - cut));
  }

  /**
   * Exports the preset in the Equalizer APO / AutoEq parametric format.
   * Channel lines are written only when the channels differ.
   * @param {number} [cut=0] Extra attenuation in dB.
   * @returns {string} Preset text ending with a line break.
   */
  toApoText(cut = 0) {
    const codes = { peak: 'PK', low: 'LSC', high: 'HSC' };
    const lines = [`Preamp: ${(this.preamp - cut).toFixed(2)} dB`];
    let n = 0;
    for (const [ch, name] of [[0, 'all'], [1, 'L'], [2, 'R']]) {
      const bands = this.bands.filter(b => b.ch === ch);
      if (!bands.length) continue;
      if (this.isSplit) lines.push(`Channel: ${name}`);
      for (const b of bands) {
        lines.push(`Filter ${++n}: ON ${codes[b.kind]} Fc ${Number(b.f.toFixed(2))} Hz Gain ${b.g.toFixed(2)} dB Q ${b.q.toFixed(3)}`);
      }
    }
    return lines.join('\n') + '\n';
  }
}

/** Second-order filter designed with the Audio EQ Cookbook formulas. */
class Biquad {
  /**
   * @param {Band} band Band to design; its frequency must be below fs / 2.
   * @param {number} fs Sample rate in Hz.
   */
  constructor(band, fs) {
    const A = 10 ** (band.g / 40);
    const w = 2 * Math.PI * band.f / fs;
    const cos = Math.cos(w);
    const alpha = Math.sin(w) / (2 * band.q);
    const s = 2 * Math.sqrt(A) * alpha;
    let c; // b0, b1, b2, a0, a1, a2

    if (band.kind === 'peak') {
      c = [1 + alpha * A, -2 * cos, 1 - alpha * A, 1 + alpha / A, -2 * cos, 1 - alpha / A];
    } else if (band.kind === 'low') {
      c = [
        A * (A + 1 - (A - 1) * cos + s), 2 * A * (A - 1 - (A + 1) * cos), A * (A + 1 - (A - 1) * cos - s),
        A + 1 + (A - 1) * cos + s, -2 * (A - 1 + (A + 1) * cos), A + 1 + (A - 1) * cos - s
      ];
    } else {
      c = [
        A * (A + 1 + (A - 1) * cos + s), -2 * A * (A - 1 + (A + 1) * cos), A * (A + 1 + (A - 1) * cos - s),
        A + 1 - (A - 1) * cos + s, 2 * (A - 1 - (A + 1) * cos), A + 1 - (A - 1) * cos - s
      ];
    }
    /** @type {number} Sample rate in Hz. */
    this.fs = fs;
    // Normalise so that a0 is 1.
    [this.b0, this.b1, this.b2, , this.a1, this.a2] = c.map(x => x / c[3]);
  }

  /**
   * Computes the filter's gain at one frequency.
   * @param {number} f Frequency in Hz.
   * @returns {number} Gain in dB.
   */
  gainDb(f) {
    const w = 2 * Math.PI * f / this.fs;
    const c1 = Math.cos(w), s1 = Math.sin(w), c2 = Math.cos(2 * w), s2 = Math.sin(2 * w);
    const num = (this.b0 + this.b1 * c1 + this.b2 * c2) ** 2 + (this.b1 * s1 + this.b2 * s2) ** 2;
    const den = (1 + this.a1 * c1 + this.a2 * c2) ** 2 + (this.a1 * s1 + this.a2 * s2) ** 2;
    return 10 * Math.log10(num / den);
  }
}

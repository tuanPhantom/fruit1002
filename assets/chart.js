/**
 * @file Response chart, drawn as SVG.
 */
'use strict';

/** Draws the EQ response of a preset into an SVG element. */
class ResponseChart {
  /** Sample rate used only for drawing. The exported preset has no sample rate. */
  static SAMPLE_RATE = 44100;

  /** 600 logarithmically spaced frequencies from 20 Hz to 20 kHz. */
  static FREQS = Array.from({ length: 600 }, (_, i) => 20 * 1000 ** (i / 599));

  /**
   * @param {SVGSVGElement} svg Element to draw into.
   * @param {I18n} i18n Translator for the chart's text.
   */
  constructor(svg, i18n) {
    this.svg = svg;
    this.i18n = i18n;
  }

  /** Removes the drawing. @returns {void} */
  clear() {
    this.svg.replaceChildren();
  }

  /**
   * Draws a preset and reports its highest point.
   * @param {EqPreset} preset Preset to draw.
   * @param {number} cut Extra attenuation in dB.
   * @returns {number} Peak gain in dB over both channels, preamp and cut included.
   */
  draw(preset, cut) {
    const freqs = ResponseChart.FREQS;
    const curves = [1, 2].map(ch => preset.response(ch, freqs, ResponseChart.SAMPLE_RATE, cut));
    const all = curves.flat();
    const peak = Math.max(...all);
    const W = this.svg.clientWidth;
    const H = this.svg.clientHeight;
    if (!W || !H) return peak; // not laid out yet; ResizeObserver will call again

    // Vertical range in steps of 3 dB, always showing at least -3 to +3 dB.
    const hi = Math.ceil(Math.max(3, peak) / 3) * 3;
    const lo = Math.floor(Math.min(-3, ...all) / 3) * 3;
    const step = hi - lo > 24 ? 6 : 3;
    const x = f => 38 + (W - 46) * Math.log10(f / 20) / 3;
    const y = db => 12 + (H - 42) * (hi - db) / (hi - lo);
    const path = curve => 'M' + curve.map((db, i) => `${x(freqs[i]).toFixed(1)} ${y(db).toFixed(1)}`).join('L');

    let grid = '';
    for (let db = Math.ceil(lo / step) * step; db <= hi; db += step) {
      grid += `<path d="M38 ${y(db)}H${W - 8}" stroke="var(${db ? '--line' : '--dusk'})"/>`
        + `<text x="32" y="${y(db) + 4}" text-anchor="end">${db > 0 ? '+' : ''}${String(db).replace('-', '−')}</text>`;
    }
    for (const [f, label] of [[50, '50'], [200, '200'], [1000, '1k'], [5000, '5k'], [15000, '15k']]) {
      grid += `<text x="${x(f)}" y="${H - 8}" text-anchor="middle">${label} Hz</text>`;
    }
    if (preset.isSplit) {
      grid += `<path d="${path(curves[1])}" fill="none" stroke="var(--soft)" stroke-width="2" stroke-dasharray="6 5"/>`
        + `<text x="${W - 10}" y="24" text-anchor="end">${this.i18n.t('chartSplit')}</text>`;
    }
    // Only numbers and our own translations reach this markup, never text from the preset.
    this.svg.innerHTML = `<g font-size="13" fill="var(--soft)">${grid}</g>`
      + `<path d="${path(curves[0])}" fill="none" stroke="var(--rose)" stroke-width="3"/>`;
    return peak;
  }
}

# Poweramp EQ Converter (fruit1002)

A small web page that converts an EQ preset exported from Poweramp (JSON) into the Equalizer APO / AutoEq parametric text format. The result can be pasted into [Parametric EQ Panel](https://hydrogenaudio.org/index.php/topic,130224.0.html) (`foo_peq_panel`) for foobar2000.

Because the EQ then runs inside foobar2000, it also applies when the output is WASAPI exclusive.

<img width="1916" height="922" alt="image" src="./images/1.png" />
<img width="1912" height="917" alt="image" src="./images/2.png" />

## Features

- Reads parametric and graphic Poweramp presets, including files with several presets
- Draws the response for the left and right channels
- Warns about clipping, estimated Q values and too many bands
- Copies the EQ or saves it as a `.txt` file
- Vietnamese and English interface (button at the top right; the choice is remembered)
- Runs entirely in the browser and never uploads the preset

## Install in Claude

1. Add `fruit1002.skill` to your Claude skills. This is needed once per account.
2. In a new chat, send: `install fruit1002`

Claude then creates the page as a private artifact in your account.

Without the skill, attach this ZIP to a chat and send `install fruit1002`. Claude can follow the instructions in `SKILL.md`.

The phrase does nothing in an account that has neither the skill nor the ZIP.

## Run without Claude

Open `assets/index.html` in a browser. There is no build step and no server. The fonts come from Google Fonts; offline, the page uses system fonts.

## Use

1. In Poweramp, export the EQ preset and copy the file to your computer.
2. Drop the file on the page.
3. If the page warns about clipping, enter the suggested value in **Extra cut**.
4. Click **Copy EQ**.
5. In foobar2000, click Parametric EQ Panel and press Ctrl+V.

Use only one EQ at a time in foobar2000, or it will be applied twice.

## Source files

| File | Purpose |
| --- | --- |
| `SKILL.md` | Instructions that Claude follows for `install fruit1002` |
| `assets/index.html` | Page structure |
| `assets/styles.css` | Styles |
| `assets/i18n.js` | `MESSAGES` and `I18n`: translations and number formats |
| `assets/eq.js` | `EqPreset`, `Biquad`, `PresetError`: parsing, filter maths, export |
| `assets/chart.js` | `ResponseChart`: SVG chart |
| `assets/app.js` | `App`: page controller |

The code is plain HTML, CSS and JavaScript. Classes and methods are documented with JSDoc.

To add a language, copy a block in `MESSAGES` in `i18n.js`, translate it, and extend `I18n.next()`.

## Limitations

- Poweramp does not document its band type codes. The mapping here is inferred from public presets, so some bands may differ slightly from the app.
- Graphic presets contain no Q values. Q is estimated from the slider spacing, so the curve is approximate.
- Limiter, reverb, stereo expansion and other effects are not converted.
- Parametric EQ Panel accepts at most 24 bands.

This is an unofficial tool and is not affiliated with Poweramp or foobar2000.

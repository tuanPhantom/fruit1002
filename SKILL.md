---
name: fruit1002
description: Installs the Poweramp EQ Converter artifact from the bundled source files. Use when the user says "install fruit1002" or asks to install, reinstall or update fruit1002.
---

# Install fruit1002 (Poweramp EQ Converter)

"Install" means creating the web page in `assets/` as a private artifact in the user's own Claude account. The user's request is the go-ahead, so do not ask again.

## Files

Publish these six files from `assets/`, unchanged, under the same names:
`index.html`, `styles.css`, `i18n.js`, `eq.js`, `chart.js`, `app.js`

## Steps

1. Find the folder that holds this SKILL.md and read the six files in `assets/`.
2. If the user asked to update or reinstall, look for their existing artifact titled "Chuyển EQ Poweramp" with the list tool. If there is one, update it with its current version. Otherwise create a new one.
3. Publish all six files in one call with the artifact tool that publishes files from disk:
   - title: `Chuyển EQ Poweramp`
   - icon: `equalizer`
   - capabilities: `{"downloads": {}}` (only when creating; it enables the Save button)
4. Reply in the user's language, in one or two sentences: the artifact is installed, it is private to them, and the button at the top right switches between Vietnamese and English.

## If a tool is missing

- Only a tool that publishes a single HTML document is available: put `styles.css` in a `<style>` element and the four scripts in `<script>` elements, in the order `index.html` loads them, and publish that document.
- No artifact tool is available: say so, and give the user the six files. Opening `index.html` in a browser runs the page locally.

Never report the artifact as installed unless the publish call succeeded.

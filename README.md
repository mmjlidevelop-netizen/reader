# Reader — Text Filter Workspace

A lightweight, client-side web workspace for cleaning and transforming text with ordered find-and-replace rules, complete with one-click export for browser Reader mode.

**Live Demo (GitHub Pages):** https://mmjlidevelop-netizen.github.io/reader/

## Features

- **Live Before / After / Filters workspace** — Edit your source text (`Before`), stack ordered rules (`Filters`), and preview results in real time (`After`). Toggle any pane on desktop or switch tabs on mobile.
- **Plain text & JavaScript regex filtering** — Choose between literal text matching (with optional case sensitivity) or JavaScript regular expressions with custom flags (such as `g` and `i`), `/pattern/flags` syntax, and capture group replacements (`$1`, etc.). Leave replacement empty to remove matches.
- **Rule management** — Add, reorder (top-to-bottom execution), toggle on/off, or delete individual filter rules.
- **Browser Reader mode snapshot** — Open the filtered text in a clean article tab optimized for Edge (`F9`) or Safari Reader view.
- **Shareable filter links** — Generate a URL containing your filter rules (`?filters=...`) without including your source text.
- **Local auto-save** — Automatically saves your text, rules, and panel visibility in `localStorage`.

## Project Structure

- `index.html` — Workspace markup, rule template, and share dialog.
- `style.css` — Responsive desktop/mobile layout and Reader document styling.
- `script.js` — Filter engine, Web Worker processing, `localStorage` persistence, URL sharing, and Reader snapshot rendering.

## Running Locally

No build step or dependencies are required. You can open `index.html` directly in a browser, or serve the folder over a local static server (recommended if testing Edge Reader mode):

```bash
npx serve .
```

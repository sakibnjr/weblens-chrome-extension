# WebLens – All-in-One Website Inspector

**WebLens** is a production-ready Manifest V3 Google Chrome Extension built with **TypeScript, React, Vite, and Tailwind CSS**. It combines a pixel & DOM **Color Inspector**, interactive **Font Inspector**, 7-tab **Detailed SEO Analyzer**, DevTools-style **CSS Box-Model Inspector**, **Page & Performance Analyzer**, and **Visual / Screenshot Tools** into a single fast, dark-first extension with both a compact **Toolbar Popup** and a persistent **Side Panel Workspace**.

---

## Features

- **Toolbar Popup Dashboard**: Current domain, favicon, title, SEO score badge, 8-action Quick Actions bar (Pick Color, Inspect Font, Inspect CSS, Analyze SEO, Copy CSS, Copy URL, Screenshot, Refresh), module launcher cards, and recent picked colors.
- **Persistent Side Panel Workspace**: Full-height workspace synced in real time with the active webpage and `chrome.storage.local`.
- **Color Inspector**:
  - Native pixel-accurate `EyeDropper` API + interactive DOM hover/click color picker (with `:hover` state support)
  - HEX, RGB, HSL values with one-click copy, WCAG AA/AAA contrast ratios against white & black, and 7-step shade/tint ramp
  - Page color analysis: Dominant, Background, Text, Border colors, `:root` CSS Custom Properties, and CSS Gradient detection
  - Local color history, custom Saved Palettes (with CSS `:root` export), and an interactive **CSS Gradient Generator**
- **Font Inspector**:
  - Interactive hover/click webpage font overlay card (font family, size, weight, line-height, letter-spacing, color, transform, style)
  - Full list of detected fonts with custom live preview text, Web Font vs System Font badge, `document.fonts` loaded faces, typography hierarchy (`h1`–`h6`, `p`, `a`, `button`, `small`, `code`), saved font collections, and one-click CSS copy
- **Detailed SEO Analyzer (7 Tabs)**:
  - **Overview**: Title & meta description length checks, canonical, robots, indexability, lang, viewport, charset, word count, health score & audit issues
  - **Headings**: H1–H6 outline tree, missing/multiple H1 detection, empty headings, skipped hierarchy level warnings, click-to-scroll & highlight on page
  - **Links**: Internal, external, nofollow, sponsored, UGC, empty anchor filtering, search, copy URL, and CSV export
  - **Images**: Thumbnails, missing/empty `alt` warnings, natural vs rendered dimensions, `loading` attribute, oversized image detection
  - **Schema**: JSON-LD (with syntax error flagging), Microdata, and RDFa extraction & formatted JSON viewer
  - **Social**: Live Open Graph & Twitter/X share card preview, missing recommended tags, complete OG/Twitter/Facebook metadata tables
  - **Advanced**: Robots directives, canonicalization status, `hreflang`, sitemaps, RSS/Atom feeds, HTTPS, referrer policy, manifest/AMP, and technical warnings
- **CSS Inspector**:
  - Shadow DOM isolated hover box-model overlay (margin, border, padding, content) and click-to-lock inspection
  - Visual Box Model diagram, categorized computed styles (Layout, Flex/Grid, Typography, BG & Border, Effects), search filter, and one-click copy of selectors, rules, or properties
- **Page Analyzer**: DOM node count, max depth, top HTML tags, semantic landmarks, viewport dimensions & responsive breakpoint badge, and `PerformanceNavigationTiming` / `PerformancePaintTiming` indicators (TTFB, FCP, DCL, Load, resources, transfer size)
- **Visual & Screenshot Tools**:
  - Visible-page PNG capture and scroll-and-stitch **Full-Page Screenshot** capture (respects Chrome's `captureVisibleTab` rate limits and temporarily hides sticky/fixed elements during stitching)
  - Interactive 2-point Distance & Element Dimension Measurement Ruler
  - Toggleable Element Highlighting Overlays (Layout Landmarks, Flex & Grid, Headings, Links, Images & Alt Check)
- **Settings & Privacy**: Dark/Light/System theme, default color & CSS copy formats, history limits, keyboard shortcuts (`Alt+Shift+C/F/E/W`, `Esc` to exit), JSON backup export/import, and **100% local processing with zero telemetry**.

---

## Project Structure

```text
weblens/
├── manifest.json                 # Chrome Manifest V3 configuration
├── popup.html                    # Popup entry point
├── sidepanel.html                # Side Panel workspace entry point
├── options.html                  # Settings & History entry point
├── vite.config.ts                # Vite build for UI pages
├── vite.content.config.ts        # Standalone IIFE build for content.js
├── vite.background.config.ts     # ES module build for background.js
├── scripts/
│   ├── generate-icons.mjs        # Pure-Node PNG icon generator (16/32/48/128)
│   ├── copy-manifest.mjs         # Copies manifest.json into dist/
│   └── package-zip.mjs           # Packages dist/ into Chrome Web Store ZIP
└── src/
    ├── background/index.ts       # Service worker (context menus, commands, capture)
    ├── content/
    │   ├── index.ts              # Idempotent content script router
    │   ├── analyzers/            # colorAnalyzer, fontAnalyzer, seoAnalyzer, cssExtractor, pageAnalyzer
    │   └── overlay/OverlayManager.ts  # Shadow DOM isolated interactive overlays
    ├── components/               # CommonUI, SettingsPanel, Toast
    ├── popup/                    # PopupApp + main
    ├── sidepanel/                # SidePanelApp + 6 inspector tabs
    ├── options/                  # OptionsApp + main
    └── shared/                   # types, colorUtils, storage, chromeApi, styles.css
```

---

## Installation & Build

```bash
# 1. Install dependencies
npm install

# 2. Typecheck and build the production extension into dist/
npm run build

# 3. (Optional) Create Chrome Web Store submission ZIP
npm run package
```

---

## Loading Unpacked in Google Chrome

1. Open Chrome and navigate to `chrome://extensions/`.
2. Enable **Developer mode** (top-right toggle).
3. Click **Load unpacked** and select the `dist/` folder inside this project.
4. Pin **WebLens** from the Extensions puzzle icon for one-click access.

---

## Permissions & Chrome API Notes

WebLens requests only the minimum permissions necessary:
- `activeTab` & `scripting`: Injects the content analyzer/overlay on the active tab when invoked. *(Note: When switching to a new tab while the Side Panel is already open, click the WebLens toolbar icon once on that tab to grant temporary `activeTab` access.)*
- `storage`: Persists user settings, color history, saved palettes, font collections, and inspection history locally in `chrome.storage.local`.
- `tabs`: Reads active tab metadata and captures visible viewport screenshots.
- `contextMenus`: Adds right-click quick actions for Color, Font, CSS, and SEO inspection.
- `sidePanel`: Provides the persistent Chrome Side Panel workspace.

**Known Browser Limitations (Handled Gracefully):**
- Browser-internal pages (`chrome://`, `edge://`, `about:`) and the Chrome Web Store cannot be inspected by any Chrome extension; WebLens displays a clear notice.
- Server-only HTTP response headers (e.g., `X-Robots-Tag`, raw HTTP status codes) are not exposed to page DOM scripts without broad network interception permissions; WebLens clearly notes this in the Advanced SEO tab.
- Full-page screenshots use scroll-and-stitch on the document scroll container (capped at 16,000px canvas height for browser memory safety). Sites that lock body scroll inside a nested overflow container will capture the visible viewport cleanly.

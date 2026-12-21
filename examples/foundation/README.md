# Zevarix Themes + Foundation for Sites Qualification Example

Reproducible local qualification example for the `foundation` platform adapter,
compiled against **`foundation-sites` 6.9.0** using pure-JS **`sass` 1.109.0**.

> **Scope:** Foundation for Sites 6.9.0 only. Foundation for Emails is out of scope.

## Build and test

With Node.js 24 or newer, from `examples/foundation/`:

```sh
npm ci --ignore-scripts
npm run build
npm test
```

`npm run build` invokes `../../shared/theme-adapters.js` directly, writes the
exported `_foundation-settings.scss` and `theme.css` into `dist/`, compiles full
Foundation for Sites 6.9.0 CSS (`dist/foundation.css` and
`dist/fixed-dark/foundation-dark.css`), and generates runtime `theme.css` files
for 6 representative qualification palettes plus fixed light-only and dark-only
exports.

## Browser & contrast qualification

With an existing Playwright + `axe-core` installation:

```sh
PLAYWRIGHT_MODULE=/path/to/playwright/index.mjs \
AXE_MODULE=/path/to/axe-core/axe.min.js \
node check-browser.mjs
```

Set `TEST_BROWSER=chromium`, `firefox`, or `webkit` to target a specific engine.
The script verifies computed colors, hover, keyboard focus outlines, disabled
and Abide invalid form states, buttons (solid and hollow), callouts, top-bar
and menu navigation, cards, striped/hover tables, runtime light/dark switching,
fixed single-mode omission of controls, responsive layouts (1440px, 768px, and
390px), WCAG 2.2 AA contrast ratios, and `axe-core` checks across all 6
qualification palettes (`sonoran-dusk`, `arcade-midnight`, `nessy`,
`aged-copper`, `amber-screen`, `wiid`).

## Licensing and notices

- Zevarix Themes adapter code and example files use the repository's [MIT License](../../LICENSE).
- `foundation-sites` 6.9.0 is licensed under the MIT License (Copyright © 2011-2020 ZURB, Inc.);
  see [`LICENSE-FOUNDATION.txt`](LICENSE-FOUNDATION.txt).

# Zevarix Themes + UIkit Qualification Example

Reproducible local qualification example for the `uikit` platform adapter, compiled
against **`uikit` 3.25.33** using pure-JS **`sass` 1.109.0**.

## Build and test

With Node.js 24 or newer, from `examples/uikit/`:

```sh
npm ci --ignore-scripts
npm run build
npm test
```

`npm run build` invokes `../../shared/theme-adapters.js` directly, writes the
exported `_uikit-theme.scss` and `theme.css` into `dist/`, compiles full UIkit
3.25.33 CSS (`dist/uikit.css` and `dist/fixed-dark/uikit-dark.css`) in UIkit's
documented Sass import order, and generates runtime `theme.css` files for 6
representative qualification palettes plus fixed light-only and dark-only exports.

## Browser & contrast qualification

With an existing Playwright + `axe-core` installation:

```sh
PLAYWRIGHT_MODULE=/path/to/playwright/index.mjs \
AXE_MODULE=/path/to/axe-core/axe.min.js \
node check-browser.mjs
```

Set `TEST_BROWSER=chromium`, `firefox`, or `webkit` to target a specific engine,
and optionally `SCREENSHOT_DIR=/path/to/dir` to save light/dark full-page captures.
The script verifies computed colors, hover, keyboard focus outlines, disabled and
error states, cards, navigation, alerts, form controls, inverse sections
(`.uk-light`, `.uk-section-primary`, `.uk-section-secondary`, `.uk-card-primary`,
`.uk-card-secondary`), runtime light/dark switching, fixed single-mode omission of
controls, responsive layout (1440px, 768px, and 390px), WCAG 2.2 AA contrast
ratios, and `axe-core` checks across all 6 qualification palettes
(`sonoran-dusk`, `arcade-midnight`, `nessy`, `aged-copper`, `amber-screen`, `wiid`).

## Licensing and notices

- Zevarix Themes adapter code and example files use the repository's [MIT License](../../LICENSE).
- `uikit` 3.25.33 is licensed under the MIT License; see [`LICENSE-UIKIT.txt`](LICENSE-UIKIT.txt).

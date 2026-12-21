# Zevarix Themes + USWDS Qualification Example

Reproducible local qualification example for the `uswds` platform adapter, compiled
against **`@uswds/uswds` 3.14.0** using pure-JS **`sass` 1.109.0**.

> **Important:** This example and adapter are independent community tooling. They do
> not imply U.S. federal endorsement, GSA approval, Section 508 conformance, or
> complete WCAG 2.2 AA site accessibility compliance.

## Build and test

With Node.js 24 or newer, from `examples/uswds/`:

```sh
npm ci --ignore-scripts
npm run build
npm test
```

`npm run build` invokes `../../shared/theme-adapters.js` directly, writes the
exported `_uswds-theme.scss` and `theme.css` into `dist/`, compiles full USWDS
3.14.0 CSS (`dist/uswds.css` and `dist/fixed-dark/uswds-dark.css`), and generates
runtime `theme.css` files for 6 representative qualification palettes plus fixed
light-only and dark-only exports.

## Browser & contrast qualification

With an existing Playwright + `axe-core` installation:

```sh
PLAYWRIGHT_MODULE=/path/to/playwright/index.mjs \
AXE_MODULE=/path/to/axe-core/axe.min.js \
node check-browser.mjs
```

Set `TEST_BROWSER=chromium`, `firefox`, or `webkit` to target a specific engine.
The script verifies computed colors, hover, keyboard focus outlines, disabled and
error states, runtime light/dark switching, fixed single-mode omission of controls,
responsive layout (1440px and 390px), WCAG 2.2 AA contrast ratios, and `axe-core`
checks across all 6 qualification palettes (`sonoran-dusk`, `arcade-midnight`,
`nessy`, `aged-copper`, `amber-screen`, `wiid`).

## Licensing and notices

- Zevarix Themes adapter code and example files use the repository's [MIT License](../../LICENSE).
- `@uswds/uswds` 3.14.0 is dedicated to the worldwide public domain (CC0-1.0) with
  bundled third-party fonts/icons under SIL OFL 1.1, Apache 2.0, and MIT licenses;
  see [`LICENSE-USWDS.txt`](LICENSE-USWDS.txt).

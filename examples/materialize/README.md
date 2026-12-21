# Zevarix Themes + Materialize Qualification Example

Reproducible local qualification example for the `materialize` platform adapter,
targeting **`@materializecss/materialize` 2.4.0** (the maintained Materialize CSS v2
fork at `https://materializecss.github.io/materialize/` / `https://materializeweb.com`).

> **Package Identity:** This adapter targets **`@materializecss/materialize` 2.4.0**
> (MIT), which uses Material 3 CSS custom properties (`--md-sys-color-*`) and root
> `theme="light"` / `theme="dark"` attributes. It does **not** target the abandoned
> `materialize-css` 1.0.0 package, Material UI (MUI), or Material Components Web (MDC).

## Build and test

With Node.js 24 or newer, from `examples/materialize/`:

```sh
npm ci --ignore-scripts
npm run build
npm test
```

`npm run build` copies the pinned `@materializecss/materialize` 2.4.0 stylesheet and
JavaScript (`dist/materialize.min.css`, `dist/materialize.min.js`) without any network
or CDN requests, invokes `../../shared/theme-adapters.js` directly, and emits runtime
`theme.css` files for 6 representative qualification palettes plus fixed light-only
and dark-only exports.

## Browser & contrast qualification

With an existing Playwright + `axe-core` installation:

```sh
PLAYWRIGHT_MODULE=/path/to/playwright/index.mjs \
AXE_MODULE=/path/to/axe-core/axe.min.js \
node check-browser.mjs
```

Set `TEST_BROWSER=chromium`, `firefox`, or `webkit` to target a specific engine, and
optional `SCREENSHOT_DIR=/path/to/dir` to capture representative desktop screenshots.
The script verifies computed colors, floating labels, filled and outlined text fields,
validation (`.valid`, `.invalid`, `.input-field.error`, `.helper-text`, `.supporting-text`),
buttons (filled, tonal, elevated, outlined, flat, and disabled states), cards,
interactive Materialize tabs (`M.Tabs`), navigation bar, hover and keyboard focus
outlines, runtime light/dark switching, fixed single-mode omission of controls (even
under opposite `prefers-color-scheme`), responsive layout (`1440px`, `768px`, `390px`),
WCAG 2.2 AA contrast ratios, and `axe-core` checks across all 6 qualification palettes
(`sonoran-dusk`, `arcade-midnight`, `nessy`, `aged-copper`, `amber-screen`, `wiid`).

## Licensing and notices

- Zevarix Themes adapter code and example files use the repository's [MIT License](../../LICENSE).
- `@materializecss/materialize` 2.4.0 is licensed under the MIT License; see
  [`LICENSE-MATERIALIZE.txt`](LICENSE-MATERIALIZE.txt).

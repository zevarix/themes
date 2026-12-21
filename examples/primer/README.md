# Zevarix Themes + Primer Qualification Example

Reproducible local qualification example for the `primer` platform adapter, verified
against **`@primer/css` 22.3.5** and compatible **`@primer/primitives` 11.10.1**
(satisfying `@primer/css`'s `peerDependencies` range `10.x || 11.x`).

> **Important:** This example and adapter are independent community tooling. They do
> not imply GitHub affiliation, endorsement, sponsorship, or complete WCAG 2.2 AA
> site accessibility compliance.

## Build and test

With Node.js 24 or newer, from `examples/primer/`:

```sh
npm ci --ignore-scripts
npm run build
npm test
```

`npm run build` invokes `../../shared/theme-adapters.js` directly, stages
`@primer/css@22.3.5` (`dist/primer.css`) and `@primer/primitives@11.10.1`
(`dist/primitives-themes.css`), and generates runtime `theme.css` files for 6
representative qualification palettes plus fixed light-only and dark-only exports.

## Browser & contrast qualification

With an existing Playwright + `axe-core` installation:

```sh
PLAYWRIGHT_MODULE=/path/to/playwright/index.mjs \
AXE_MODULE=/path/to/axe-core/axe.min.js \
node check-browser.mjs
```

Set `TEST_BROWSER=chromium`, `firefox`, or `webkit` to target a specific engine,
and optionally `SCREENSHOT_DIR=/path/to/dir` to save full-page screenshots.
The script verifies:

- Computed colors, hover, keyboard focus outlines, disabled, and validation error
  states across all 6 qualification palettes (`sonoran-dusk`, `arcade-midnight`,
  `nessy`, `aged-copper`, `amber-screen`, `wiid`)
- Native Primer `data-color-mode="light"`, `"dark"`, and `"auto"` (both
  `prefers-color-scheme: light` and `prefers-color-scheme: dark`)
- Preservation of host `data-light-theme` / `data-dark-theme` preferences and
  non-interference with native `light_high_contrast` / `dark_high_contrast` themes
- Fixed Light-only and Dark-only exports omitting mode controls and remaining fixed
  even under `data-color-mode="auto"` with opposite system preference
- Responsive layouts at desktop (`1440×900`), tablet (`768×1024`), and mobile
  (`390×844`), WCAG 2.2 AA contrast ratios, and `axe-core` checks

## Licensing and notices

- Zevarix Themes adapter code and example files use the repository's [MIT License](../../LICENSE).
- `@primer/css` 22.3.5 and `@primer/primitives` 11.10.1 are licensed under the MIT
  License (Copyright GitHub Inc.); see [`LICENSE-PRIMER.txt`](LICENSE-PRIMER.txt).

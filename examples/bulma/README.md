# Zevarix Themes + Bulma Qualification Example

Reproducible local qualification example for the `bulma` platform adapter,
verified against **`bulma` 1.0.4** using native Bulma v1 CSS custom properties,
HSL tokens, and theme selectors (`[data-theme="light"]`, `[data-theme="dark"]`,
`.theme-light`, `.theme-dark`, and `@media (prefers-color-scheme: dark)`).

## Build and test

With Node.js 24 or newer, from `examples/bulma/`:

```sh
npm ci --ignore-scripts
npm run build
npm test
```

`npm run build` copies the pinned `bulma@1.0.4` stylesheet to `dist/bulma.css`,
invokes `../../shared/theme-adapters.js` directly, and writes deterministic
`theme.css` exports for all 6 qualification palettes plus fixed light-only and
dark-only exports into `dist/`.

## Browser & contrast qualification

With an existing Playwright + `axe-core` installation:

```sh
PLAYWRIGHT_MODULE=/path/to/playwright/index.mjs \
AXE_MODULE=/path/to/axe-core/axe.min.js \
node check-browser.mjs
```

Set `TEST_BROWSER=chromium`, `firefox`, or `webkit` to target a specific engine,
and optional `SCREENSHOT_DIR=/path/to/dir` to save full-page light and dark
screenshots. The script verifies:

- Computed colors, hover, keyboard focus outlines, disabled, and validation states
  across buttons, notifications (solid and `.is-light`), inputs/selects/textareas,
  cards, and navbar (including `.navbar-burger` mobile menu).
- Explicit `data-theme` and `.theme-*` overrides taking precedence over opposite
  OS `prefers-color-scheme`, plus automatic OS fallback when no root theme hook is set.
- Fixed light-only exports remaining light under OS `prefers-color-scheme: dark`
  (even with stale `data-theme="dark"` or `.theme-dark`), and fixed dark-only
  exports remaining dark under OS `prefers-color-scheme: light`.
- Desktop (1440×900), tablet (768×1024), and mobile (390×844) layouts across all
  6 qualification palettes (`sonoran-dusk`, `arcade-midnight`, `nessy`,
  `aged-copper`, `amber-screen`, `wiid`) with `axe-core` WCAG 2.2 AA scans.

## Licensing and notices

- Zevarix Themes adapter code and example files use the repository's
  [MIT License](../../LICENSE).
- `bulma` 1.0.4 is licensed under the MIT License; see
  [`LICENSE-BULMA.txt`](LICENSE-BULMA.txt).

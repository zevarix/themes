# Platform adapter exports

Use a selected Zevarix Themes palette with a documentation generator or CSS framework.
The canonical palette JSON, interface roles, shared semantic colors and decorative
swatches remain the only color source. A platform export translates existing roles;
it does not add another palette format.

## Export from the browser

Select a palette in the explorer, then choose **Export → Platform adapter · ZIP**.
Choose from the grouped **Documentation** (Zensical, Astro + Starlight) or
**CSS Frameworks** (Tailwind CSS, Bootstrap, USWDS, Foundation for Sites, UIkit,
Materialize, Bulma, Primer) targets, and optionally include the shared
appearance assets. The platform version, delivery format, mode hook, scope
notes, and generated file list (with on-demand file preview and copy) are shown
before downloading. Choose **Light and dark**, **Light only**, or **Dark only**.
Both appearances remain the default. Fixed exports omit the appearance control
and include the matching native platform setup.

The archive contains the platform files, original embedded collection snapshot
(source.json), integration instructions, MIT license, collection credits and a
SHA-256 manifest. Temporary experiments and saved preferences are not included.
A fixed export's manifest lists only the emitted appearance; source.json still
preserves the complete original collection for attribution and future editing.
The browser export identifies its embedded snapshot by its content hash; it
does not claim to know the Git revision containing the HTML. Use the reviewed
checkout command below when a precise committed source revision is required.

The export also works from a downloaded standalone preview without network
access, provided the browser exposes secure checksum calculation. If that is
unavailable, use the local export command.

### Export an adapted palette from Workbench

In the [browser workbench](WORKBENCH.md), once a custom or adapted palette
passes validation, choose **Platform adapter · ZIP** in the export panel. The
dialog supports all ten targets, both-mode or fixed light/dark exports,
optional shared mode-control assets, and live file preview. The resulting ZIP
records `provenance: "workbench-adapted-palette"` and `basePalette` in
`manifest.json`, preserves your adaptation notes in `CREDITS.md`, and bundles
your validated workbench pack as `source.json` so you can reopen it in the
workbench later.

## Export from a reviewed checkout

With Node.js 24 or newer, from a clean committed checkout:

```sh
node scripts/export-adapter.mjs --palette arcade-midnight --target zensical --output /tmp/arcade-midnight-zensical
```

Choose a globally unique existing palette ID from the catalog, a supported
target, and a new directory outside the checkout. The exporter will not overwrite
an existing destination. Both light and dark modes are included by default. Use
`--appearance light` or `--appearance dark` for a fixed appearance. Use
`--no-mode-control` to omit the optional shared mode-control assets.

The result contains theme.css, a target-specific config or build-input snippet
where applicable, a setup guide, the MIT license, original collection credits,
and a manifest with exact source commit and SHA-256 file hashes. No npm
installation or network request is necessary to generate the export. Use a pinned
commit when reproducing or updating it.

| Target | CLI ID | Tested version | Delivery | Mode hook & integration |
| --- | --- | --- | --- | --- |
| Zensical | `zensical` | `0.1.6` | CSS + Config | `data-md-color-scheme` (`default`/`slate`) and `extra_css` |
| Astro + Starlight | `starlight` | `0.43.2` | CSS | `data-theme` and `customCss` (plus fixed Astro overrides) |
| Tailwind CSS | `tailwind` | `4.3.5` | CSS + `@theme` | `data-theme` plus `@theme inline` aliases in `tailwind.css` |
| Bootstrap | `bootstrap` | `5.3.9` | CSS | `data-bs-theme` and scoped common component overrides |
| USWDS | `uswds` | `3.14.0` | CSS + Sass | `data-theme`, `_uswds-theme.scss`, and scoped component overrides |
| Foundation for Sites | `foundation` | `6.9.0` | CSS + Sass | `data-theme`, `_foundation-settings.scss`, and scoped component overrides |
| UIkit | `uikit` | `3.25.33` | CSS + Sass | `data-theme`, `_uikit-theme.scss`, and component + inverse overrides |
| Materialize | `materialize` | `2.4.0` | CSS | `theme` attribute and `@materializecss/materialize` 2.4 MD3 variables |
| Bulma | `bulma` | `1.0.4` | CSS | `data-theme` / `.theme-*`, Bulma v1 HSL variables, and system media query |
| Primer | `primer` | `22.3.5` | CSS | `data-color-mode`, `@primer/primitives` `11.10.1` tokens, and lightweight rules |

Bootstrap support is deliberately limited to shared colors, primary buttons, cards,
form controls, selects, tables, alerts and navigation. Some components and
Sass-derived colors need additional host styling. The optional shared appearance
control stylesheet does not replace platform-owned theme state or storage.

Check actual text, backgrounds, focus, disabled controls and semantic states in
your consuming application. Palette exports do not certify application accessibility.
See the integration guide for the token and shared appearance-control contract.

The role mappings were exercised in local real consumers using Zensical 0.1.6,
Starlight 0.43.2, Tailwind 4.3.5, compiled Bootstrap 5.3.9, compiled
`@uswds/uswds` 3.14.0, compiled `foundation-sites` 6.9.0, compiled `uikit` 3.25.33, `@materializecss/materialize` 2.4.0, `bulma` 1.0.4, and `@primer/css` 22.3.5 with `@primer/primitives` 11.10.1. This is limited
qualification, not an exhaustive platform-component or cross-browser support
guarantee.

## Fixed appearance integration

For Light-only or Dark-only exports, apply the provided platform setup and
remove old mode-switching controls. The CSS emits only the selected appearance
and includes fixed-mode role mappings even if an old root mode attribute is
present. Framework-native mode behavior is controlled by the host configuration,
not by the CSS alone.

- Zensical: replace its palette configuration with the supplied single native
  scheme and remove previous bridge scripts and styles.
- Starlight: use the included FixedThemeProvider.astro and FixedThemeSelect.astro
  components as ThemeProvider and ThemeSelect overrides.
- Tailwind / Bootstrap: set the corresponding root mode attribute and remove
  old mode-switching logic. Do not introduce nested opposite-mode scopes.
- USWDS: recompile USWDS Sass with the emitted single-mode `_uswds-theme.scss`,
  load `theme.css` after the compiled stylesheet, set `data-theme="light"` or
  `data-theme="dark"` on `html`, and remove any host mode switch.
- Foundation for Sites: recompile Foundation Sass with the emitted single-mode
  `_foundation-settings.scss`, load `theme.css` after the compiled stylesheet,
  set `data-theme="light"` or `data-theme="dark"` on `html`, and remove any host
  mode switch.
- UIkit: recompile UIkit Sass with the emitted single-mode `_uikit-theme.scss`,
  load `theme.css` after the compiled stylesheet, set `data-theme="light"` or
  `data-theme="dark"` on `html`, and remove any host mode switch.
- Materialize: load `theme.css` after `@materializecss/materialize` 2.4.0
  `dist/css/materialize.min.css`, set `theme="light"` or `theme="dark"` on
  `html`, and remove any host mode switch. The fixed `:root, :root[theme]` rule
  overrides Materialize's `@media (prefers-color-scheme: dark)` fallback.
- Bulma: load `theme.css` after compiled `bulma@1.0.4`, set `data-theme="light"`
  or `data-theme="dark"` on `html`, and remove any host mode switch. Fixed
  exports omit the `@media (prefers-color-scheme: dark)` block and override
  `:root`, `[data-theme]`, `.theme-light`, and `.theme-dark` so OS dark/light
  preferences or stale attributes cannot flip the page.
- Primer: load `theme.css` after `@primer/css` and `@primer/primitives`, set
  `data-color-mode="light"` with `data-light-theme="light"` (or `dark` with
  `data-dark-theme="dark"`) on `html`, and remove any host mode switch. Fixed
  exports lock `[data-color-mode]` scopes to the single emitted appearance even
  if `data-color-mode="auto"` or an opposite `prefers-color-scheme` is active.

The original source snapshot still includes both appearances. This is not a
single-mode source format or a complete accessibility certification.

## USWDS integration

The `uswds` target is qualified against **`@uswds/uswds` 3.14.0** compiled with
pure-JS **`sass` 1.109.0**. See [`examples/uswds/`](../examples/uswds/README.md)
for the reproducible compiled example and browser contrast check.

### Generated files and host setup

- `_uswds-theme.scss`: native USWDS 3.x Sass settings using
  `@forward "uswds-core" with (... !default);`. Theme and state color variables
  use unquoted canonical hex values (accepted directly by USWDS
  `set-theme-color()` and `calculate-grade()`); general color settings
  (`$theme-body-background-color`, `$theme-text-color`, `$theme-link-*`,
  `$theme-focus-color`) use quoted USWDS token strings.
- `theme.css`: canonical custom properties, `--usa-*` aliases, contrast-aware
  mode variables (`--usa-error-text`, `--usa-success-text`,
  `--usa-emergency-bg`, `--usa-emergency-text`), and scoped USWDS component
  overrides.
- `mode-control.css` (optional, dual-mode exports only): shared Light/Dark
  segmented control styling; the host owns mode state and persistence.

In your Sass entry point (with `@uswds/uswds/packages` on your Sass load path):

```scss
@use "uswds-theme" with (
  $theme-image-path: "@uswds/uswds/img",
  $theme-font-path: "@uswds/uswds/fonts"
);
@use "uswds";
```

Then load `theme.css` **after** the compiled USWDS stylesheet and set
`data-theme="light"` or `data-theme="dark"` on `<html>`.

### Build-time Sass vs runtime CSS

USWDS compiles static color values in Sass and has no native runtime dark mode:

- **Works at runtime without recompiling Sass:** toggling `data-theme="light"`
  and `data-theme="dark"` (or swapping `theme.css`) updates document colors,
  links (`.usa-link`, `.usa-prose a`, `.usa-link--alt`), keyboard focus
  outlines, buttons (`.usa-button`, `--secondary`, `--base`, `--outline`,
  `--inverse`, `:disabled`), form controls and validation states (`.usa-label`,
  `.usa-hint`, `.usa-input`, `.usa-textarea`, `.usa-select` including its
  `var(--ink)` chevron, `.usa-form-group--error`, `.usa-error-message`,
  `.usa-input--error`, `.usa-input--success`, `:disabled`), alerts
  (`.usa-alert`, `--info`, `--warning`, `--success`, `--error`, `--emergency`,
  body text, icon mask, and alert links), header/navigation (`.usa-header`,
  `.usa-nav`, `.usa-logo`, `.usa-menu-btn`), cards (`.usa-card__container`),
  `.usa-section--light`, `.usa-summary-box`, `.usa-tag`, and `.usa-table`.
- **Requires recompiling Sass:** changing `_uswds-theme.scss` for static Sass
  utility classes (such as `bg-primary` or `text-base-dark`), changing the
  compiled single-mode baseline in fixed exports, or styling USWDS components
  not in the runtime override set.

### Role mappings, grade choices, fallbacks, and gaps

- **Base:** `lightest`=`ground`, `lighter`=`panel`, `light`=`line`,
  `base`=`ink-3`, `dark`=`ink-2`, `darker`=`sidebar-2`, `darkest`/`ink`=`ink`.
  Runtime `.usa-hint` and form control borders use `ink-2` rather than `ink-3`
  or `line-2` so helper text and control boundaries retain readability across
  the 135-palette catalog.
- **Primary & links:** `primary`=`ink`, `primary-dark`=`ink-hover`,
  `primary-darker`=`sidebar`, `primary-vivid`=`detail`, `primary-light`=`line-2`,
  `primary-lighter`=`panel`; `lightest`/`darkest` remain `false`. Links follow
  USWDS's `$theme-link-color: "primary"` convention (`ink` / `ink-hover` with
  underline) instead of decorative `detail`, which falls below 4.5:1 on light
  grounds in many palettes.
- **Secondary:** `secondary`=`sidebar`, `secondary-dark`=`sidebar-2`,
  `secondary-vivid`=`detail`, `secondary-darker`=`ink`, paired at runtime with
  `side-strong` and a `side-line` border so secondary buttons stay legible on
  both dark and pale sidebars. `lightest`/`darkest` remain `false`.
- **Accents & state grades:** Zevarix provides 3 tokens per semantic status
  family (`red`/`red-dark`/`red-soft`, `amber`/`amber-line`/`amber-bg`,
  `green`/`green-dark`/`green-bg`, `info`/`info-line`/`info-bg`), mapped across
  USWDS's 5-grade state scales (reusing the dark/default grade where USWDS has
  extra steps) and `accent-warm` / `accent-cool`. At runtime, `--usa-error-text`
  uses the first of `red-dark` and `red` that meets 4.5:1 on both `ground` and
  `card`, falling back to `ink`. Success text uses the higher-contrast green
  on `card`. Alert body text uses `ink` on status surfaces.
- **Disabled & emergency:** `disabled-lighter`=`track` and
  `disabled-dark`=`ink-2` match USWDS `u-disabled()`. Zevarix has no separate
  emergency role: Sass falls back to `red-dark`, while runtime
  `.usa-alert--emergency` uses `red-dark` with `on-ink`/`ink` when >= 4.5:1 and
  falls back to `red-soft` with `ink` otherwise.
- **Unsupported components & limitations:** USWDS components outside the
  runtime list above (including accordion, banner, breadcrumb, character count,
  checkbox/radio custom tiles, combo box, date/time pickers, file input, footer,
  hero, identifier, in-page navigation, modal, pagination, process list, range
  slider, search bar, sidenav, site alert, step indicator, and tooltip) rely on
  compile-time Sass and may require additional host CSS in dark mode.
- **No certification or endorsement:** This adapter is independent community
  tooling. It does not imply U.S. federal endorsement, GSA approval, Section
  508 conformance, or complete WCAG 2.2 AA compliance. Automated contrast checks
  verify exported role pairs and example states only.

## Foundation for Sites integration

The `foundation` target is qualified against **`foundation-sites` 6.9.0**
compiled with pure-JS **`sass` 1.109.0**. Foundation for Sites only;
**Foundation for Emails is out of scope**. See
[`examples/foundation/`](../examples/foundation/README.md) for the reproducible
compiled example and browser contrast check.

### Generated files and host setup

- `_foundation-settings.scss`: Foundation 6.9 Sass variables using `!default`
  mapping canonical roles to `$foundation-palette` (`primary`, `secondary`,
  `success`, `warning`, `alert`), `$light-gray`, `$medium-gray`, `$dark-gray`,
  `$black`, `$white`, `$body-background`, `$body-font-color`, `$anchor-color`,
  `$anchor-color-hover`, `$global-weight-normal`, button/menu contrast text
  colors, and default input/card borders.
- `theme.css`: canonical custom properties, `--zf-*` aliases, contrast-aware
  mode variables (`--zf-success-bg/fg/hover/text`, `--zf-warning-bg/fg/hover/text`,
  `--zf-alert-bg/fg/hover/text`), and scoped Foundation component overrides.
- `mode-control.css` (optional, dual-mode exports only): shared Light/Dark
  segmented control styling; the host owns mode state and persistence.

In your Sass entry point (with `foundation-sites/scss` on your Sass load path):

```scss
@import 'foundation-settings';
@import 'foundation';
@include foundation-everything;
```

Then load `theme.css` **after** the compiled Foundation stylesheet and set
`data-theme="light"` or `data-theme="dark"` on `<html>`.

### Build-time Sass vs runtime CSS

Foundation for Sites compiles static color expressions in Sass (`scale-color`,
`mix`, `smart-scale`, `color-pick-contrast`) and does not ship a native runtime
dark mode:

- **Works at runtime without recompiling Sass:** toggling `data-theme="light"`
  and `data-theme="dark"` (or swapping `theme.css`) updates page surfaces,
  text, links, `hr`/`code`/`kbd`, keyboard focus outlines, buttons (`.button`,
  `.primary`, `.secondary`, `.success`, `.warning`, `.alert`, `.hollow`, hover,
  and `:disabled`/`.disabled`), callouts (`.callout` and all 5 palette
  variants plus inner links), navigation (`.top-bar`, `.menu`, `.is-active`),
  forms (labels, `.help-text`, text inputs, `textarea`, `select` with a dynamic
  `var(--ink)` chevron, `:focus`, `:disabled`/`[readonly]`, and Abide invalid
  states `.is-invalid-input`, `.is-invalid-label`, `.form-error`), cards
  (`.card`, `.card-divider`, `.card-section`), and tables (`table`, `thead`,
  `tbody`, `tfoot`, striped rows, `.unstriped`, `.hover`).
- **Requires recompiling Sass:** changing Sass-derived color functions or
  mixins (`callout-style`, `button-style`, `smart-scale`), changing the
  compiled single-mode baseline in fixed exports, or styling Foundation
  components outside the runtime override set.

### Role mappings, semantic contrast, and limitations

- **Palette map (`$foundation-palette`):** `primary`=`ink`, `secondary`=`sidebar`,
  `success`=`green-dark`/`green` (highest-contrast solid button pair with
  `on-ink`/`ink`), `warning`=`amber`, `alert`=`red-dark`/`red`. Across all 135
  catalog palettes in both light and dark modes, solid semantic buttons achieve
  >= 4.91:1 (`alert`), >= 5.65:1 (`warning`), and >= 6.23:1 (`success`), and
  hover states mix 14% toward the opposing contrast token (`ink` or `on-ink`)
  to preserve or increase contrast.
- **Callouts & semantic surfaces:** All `.callout` variants render body text
  and callout links in `var(--ink)` on canonical semantic surfaces (`card`,
  `info-bg`, `panel`, `green-bg`, `amber-bg`, `red-soft`) with semantic borders,
  achieving >= 8.78:1 across all 135 palettes and avoiding dark-mode
  `red-dark`/`green-dark` text contrast drops on tinted surfaces.
- **Semantic text:** Hollow warning and alert buttons and validation messages
  fall back to `ink` when their semantic colors miss 4.5:1 on `ground` or `card`.
  Keep the status explicit in the text.
- **Reported unsupported/borderline pairings:** A small subset of palettes have
  palette-inherent semantic text contrast below 4.5:1 when used as foreground
  text directly on `ground` or `card` (for example, `c64gs` light `amber` on
  `ground` at 3.87:1 and `red-dark` on `ground` at 4.22:1; `arcade-midnight`
  dark `red` on `card` at 4.40:1, though `red` on `ground` is 4.93:1). Decorative
  `detail` and subtle `line-2` tokens fall below AA thresholds in low-contrast
  palettes such as `wiid` and `nessy`, so links and form control borders map to
  `ink` and `ink-2` instead. Verify hollow semantic buttons and inline form
  errors on your selected palette and surface.
- **Unsupported components:** Foundation components outside the runtime set
  above (including accordion, badge, breadcrumbs, close button, drilldown,
  dropdown, label, media object, off-canvas, orbit, pagination, progress bar,
  reveal modal, slider, switch, tabs, thumbnail, title bar, and tooltip) rely
  on compile-time Sass and may require additional host CSS in dark mode.

## UIkit integration

The `uikit` target is qualified against **`uikit` 3.25.33** compiled with
pure-JS **`sass` 1.109.0**. See [`examples/uikit/`](../examples/uikit/README.md)
for the reproducible compiled example and browser contrast check.

### Generated files and host setup

- `_uikit-theme.scss`: UIkit 3 global and component Sass variable overrides
  (`$global-background`, `$global-muted-background`,
  `$global-primary-background`, `$global-secondary-background`, `$global-color`,
  `$global-emphasis-color`, `$global-muted-color`, `$global-link-color`,
  `$global-link-hover-color`, `$global-border`, `$global-danger-background`,
  `$global-warning-background`, `$global-success-background`,
  `$global-inverse-color`, plus card, navbar, form, alert, and base code/em
  variables, all using `!default`).
- `theme.css`: canonical custom properties, `--uk-*` aliases, contrast-aware
  mode variables (`--uk-danger-text`, `--uk-success-text`, `--uk-danger-bg`,
  `--uk-danger-fg`, `--uk-danger-hover-bg`), scoped component overrides, and
  inverse-section styling.
- `mode-control.css` (optional, dual-mode exports only): shared Light/Dark
  segmented control styling; the host owns mode state and persistence.

In your Sass entry point (with `node_modules` on your Sass load path), import in
UIkit's exact required order:

```scss
@import "uikit-theme";
@import "uikit/src/scss/variables-theme.scss";
@import "uikit/src/scss/mixins-theme.scss";
@import "uikit/src/scss/uikit-theme.scss";
```

UIkit 3.25.33's Sass entry files still rely on `@import`, so compile with Dart
Sass 1.x (such as `sass` 1.109.0) rather than Dart Sass 2.0. Load `theme.css`
**after** the compiled UIkit stylesheet and set `data-theme="light"` or
`data-theme="dark"` on `<html>`.

### Build-time Sass vs runtime CSS

UIkit compiles static colors in Sass (including `@extend .uk-light` inverse
selectors) and has no native runtime dark mode:

- **Works at runtime without recompiling Sass:** toggling `data-theme="light"`
  and `data-theme="dark"` (or swapping `theme.css`) updates page/section
  surfaces (`.uk-section-default`, `.uk-section-muted`, `.uk-section-primary`,
  `.uk-section-secondary`), typography, links, inline code, keyboard
  `:focus-visible` outlines, cards (`.uk-card-default`, `.uk-card-primary`,
  `.uk-card-secondary`, `.uk-card-badge`), navigation (`.uk-navbar-container`,
  `.uk-navbar-nav`, `.uk-nav-default`, `.uk-nav-primary`, `.uk-nav-secondary`),
  buttons (`.uk-button-default`, `.uk-button-primary`, `.uk-button-secondary`,
  `.uk-button-danger`, `.uk-button-text`, `.uk-button-link`, `:disabled`),
  alerts (`.uk-alert`, `.uk-alert-primary`, `.uk-alert-success`,
  `.uk-alert-warning`, `.uk-alert-danger`), form controls (`.uk-input`,
  `.uk-select` including its `var(--ink)` chevron, `.uk-textarea`,
  `.uk-checkbox`, `.uk-radio`, `.uk-form-danger`, `.uk-form-success`,
  `:disabled`), tables (`.uk-table`, `.uk-table-striped`), and contrasting
  inverse scopes (`.uk-light`, `.uk-section-primary`, `.uk-section-secondary`,
  `.uk-card-primary`, `.uk-card-secondary`, plus `.uk-card-default` nested
  inside inverse sections).
- **Requires recompiling Sass:** changing `_uikit-theme.scss` for static Sass
  utility classes or compiled single-mode fixed baselines, or styling UIkit
  components outside the runtime override set.

### Role mappings, inverse styling, and limitations

- **Surfaces & typography:** `ground` maps to `$global-background` and default
  sections; `card` maps to `.uk-card-default` and form inputs; `panel` maps to
  `$global-muted-background` and `.uk-section-muted`; `ink` maps to body text,
  headings, primary actions, and links (with underline); `ink-2` maps to muted
  text, inactive `.uk-nav` links, placeholders, and form borders so text and
  control boundaries stay readable across the 135-palette catalog.
- **Inverse sections across light and dark modes:** UIkit statically extends
  `.uk-light` onto `.uk-section-primary`, `.uk-section-secondary`,
  `.uk-card-primary`, and `.uk-card-secondary`. Because `ink` becomes light in
  dark mode (and `sidebar` can be pale in palettes such as `wiid` light),
  `theme.css` defines surface-scoped `--uk-inv-*` tokens: primary inverse
  surfaces pair `ink` with `on-ink`, secondary inverse surfaces and `.uk-light`
  pair `sidebar` with `side-ink`/`side-strong`, and a `.uk-card-default` nested
  inside an inverse section resets back to `card`/`ink`.
- **Alerts & danger controls:** Alerts pair `ink` body text with tinted status
  surfaces (`info-bg`, `green-bg`, `amber-bg`, `red-soft`) and accented left
  borders (`info`, `green`, `amber`, `red`), avoiding low-contrast dark-mode
  semantic text. `.uk-button-danger` selects the highest-contrast pair from
  `red-dark`/`red` with `on-ink`/`ink` (falling back to `red-soft`/`ink` if
  needed), achieving >= 4.91:1 across all 135 palettes in both modes. The adapter
  falls back to `ink` for `--uk-danger-text` when neither red meets 4.5:1 on
  both `ground` and `card`.
- **Unsupported components & limitations:** UIkit components outside the runtime
  list above (including accordion, breadcrumb, comment, countdown, description
  list, dotnav, drop/dropbar/dropdown, iconnav, lightbox, modal, notification,
  offcanvas, overlay, pagination, progress, range slider, search, slidenav,
  slider/slideshow, sortable, subnav, tab, tile, and tooltip) rely on
  compile-time Sass and may require additional host CSS in dark mode. Automated
  contrast checks cover exported role pairs and example states only.

## Materialize integration

The `materialize` target is qualified against **`@materializecss/materialize` 2.4.0**
(the maintained Materialize CSS v2 fork at `https://materializecss.github.io/materialize/`
and `https://materializeweb.com`). It does **not** target the abandoned
`materialize-css` 1.0.0 package, Material UI (MUI), or Material Components Web (MDC).
See [`examples/materialize/`](../examples/materialize/README.md) for the reproducible
example and browser contrast qualification.

### Native theming mechanism and host setup

Unlike legacy `materialize-css` 1.x (which required Sass variable overrides),
`@materializecss/materialize` 2.4.0 is driven at runtime by Material Design 3 CSS
custom properties (`--md-sys-color-*`) and root `theme="light"` / `theme="dark"`
attributes (`:root[theme=light]` / `:root[theme=dark]` in upstream `merge-light-dark.css`).
The published npm package omits component `src/**/*.css` and `src/**/*.scss` files
forwarded by `sass/materialize.scss` and ships prebuilt `dist/css/materialize.min.css`
and `dist/js/materialize.min.js`, so no Sass recompilation step is emitted or needed.

Load `theme.css` **after** `@materializecss/materialize` 2.4.0 `dist/css/materialize.min.css`
and set `theme="light"` or `theme="dark"` on `<html>`:

```html
<html lang="en" theme="light">
  <head>
    <link rel="stylesheet" href="path/to/materialize.min.css">
    <link rel="stylesheet" href="path/to/theme.css">
  </head>
```

### Role mappings and upstream hard-coded overrides

- **Primary, secondary & surfaces:** `--md-sys-color-background`=`ground`,
  `--md-sys-color-on-background`=`ink`, `--md-sys-color-surface`=`card`,
  `--md-sys-color-on-surface`=`ink`, `--md-sys-color-surface-variant`=`panel`,
  `--md-sys-color-on-surface-variant`=`ink-2`, `--md-sys-color-primary`=`ink`,
  `--md-sys-color-on-primary`=`on-ink`, `--md-sys-color-secondary`=`sidebar`,
  `--md-sys-color-on-secondary`=`side-strong`, `--md-sys-color-tertiary`=`detail`,
  `--md-sys-color-outline`=`ink-2`, and `--md-sys-color-outline-variant`=`line`.
  Setting `--md-sys-color-surface-tint`=`card` prevents Materialize's 17% `.card`
  surface-tint `color-mix()` from muddying card surfaces across modes.
- **Validation & semantic contrast:** `--md-sys-color-error` prefers `red-dark`,
  then `red`, and falls back to `ink` to maintain 4.5:1 on both `ground` and
  `card`. `--mz-success` selects the higher-contrast green on `ground`.
  The error container (`red-soft`)
  pairs with `--md-sys-color-on-error-container` (`ink`) so dark-mode error
  surfaces stay readable across all 135 palettes. Invalid filled fields apply a
  `red-soft` surface with `ink` text/labels and a `var(--md-sys-color-error)`
  border, while supporting/helper error text uses `var(--md-sys-color-error)`.
- **Hard-coded active, disabled, and focus fixes verified in 2.4.0:**
  - Uncompiled `a { color: colorFunc("light-blue", "darken-1"); }` in upstream
    `materialize.css` is overridden with `var(--ink)` / `var(--ink-hover)` and
    underline on `a:not(.btn)`.
  - Hard-coded `--mw-disabled-color: #8886` on `fieldset.form-field`, low-opacity
    `color-mix(..., 38% / 12%)` disabled buttons and inputs, and upstream's
    missing-comma typo on `.btn-flat:disabled` are replaced with canonical
    `panel` / `ink-2` / `line-2` rules.
  - `.tabs .tab a:focus` / `.active` had `outline: none` in upstream CSS; the
    adapter restores visible `3px solid var(--ink)` `:focus-visible` outlines and
    replaces undefined `--font-on-primary-color-medium` and hard-coded
    `rgba(255, 255, 255, 0.38)` / `rgba(0, 0, 0, 0.04)` in `.tabs.tabs-transparent`.
  - `.input-field.error` collides with Materialize's `.error` utility class
    (`background-color: var(--md-sys-color-error)`), which turns error helper
    text invisible (1:1 contrast) unless `.input-field.error` resets
    `background-color: transparent`.
  - Hover/active buttons use `var(--ink-hover)` and `var(--panel)` rather than
    untested `color-mix()` blends, and striped/highlight table rows override
    hard-coded `rgba(0, 0, 0, 0.08)` / `rgba(0, 0, 0, 0.04)`.

### Scoped coverage and unsupported components

- **Covered at runtime:** document ground/ink, links, navbar (`nav`, `.appbar`,
  `.navbar`, `.nav-wrapper`), buttons (`.btn`, `.btn-filled`, `.btn-tonal`,
  `.btn-elevated`, `.btn-outlined`, `.btn-flat`, `:disabled` / `.disabled`),
  cards (`.card`, `.card-panel`, `.card-action`, `.card-reveal`), tabs (`.tabs`,
  `.tab a`, `.tab a.active`, `.tab.disabled`, `.indicator`, `.tabs-transparent`),
  floating labels and text fields (`.input-field`, `.input-field.outlined`,
  `textarea.materialize-textarea`, `fieldset.form-field`, `.valid`, `.invalid`,
  `.input-field.error`, `.helper-text`, `.supporting-text`, `:disabled`),
  striped/highlight tables, and `.page-footer`.
- **Not specifically styled / host responsibility:** Materialize components
  outside the scoped set (including carousel, slider, chips, datepicker,
  timepicker, dialog/modal, popover dropdowns, tooltips, collapsible, collection,
  sidenav, preloaders/spinners, switches, range sliders, and utility color classes
  from `materialize.colors.min.css`) may contain hard-coded upstream hex/rgba
  values and require additional host CSS.

## Bulma integration

The `bulma` target is qualified against **`bulma` 1.0.4** using Bulma v1's
native CSS custom properties, HSL color channel variables, and native theme
selectors. See [`examples/bulma/`](../examples/bulma/README.md) for the
reproducible example and browser contrast check.

### Generated files and host setup

- `theme.css`: canonical Zevarix tokens, Bulma v1 scheme and HSL channel
  variables (`--bulma-scheme-*`, `--bulma-text-*`, `--bulma-border*`,
  `--bulma-focus-h/s/l`, and `--bulma-<family>-h/s/l/rgb/invert-l/on-scheme`
  for `primary`, `link`, `info`, `success`, `warning`, and `danger`), and
  scoped overrides for links, buttons, notifications, forms, cards, and navbar.
- `mode-control.css` (optional, dual-mode exports only): shared Light/Dark
  segmented control styling; the host owns mode state and persistence.

Load `theme.css` **after** the compiled Bulma 1.0.4 stylesheet:

```html
<link rel="stylesheet" href="bulma.min.css">
<link rel="stylesheet" href="theme.css">
```

### Theme precedence and fixed exports

Bulma v1 applies dark tokens via `@media (prefers-color-scheme: dark)` on
`:root` as well as explicit `[data-theme="dark"]` / `.theme-dark` hooks:

- **Dual-mode exports (`appearance: "both"`):** Without a root theme attribute
  or class, `:root` uses the light palette and `@media (prefers-color-scheme: dark)`
  applies the dark palette on `:root:not([data-theme="light"]):not(.theme-light)`.
  Explicit `data-theme="light"` / `.theme-light` and `data-theme="dark"` /
  `.theme-dark` always take precedence over OS `prefers-color-scheme`, and nested
  `[data-theme]` / `.theme-*` containers are supported.
- **Fixed Light-only / Dark-only exports:** Emit only the chosen appearance's
  tokens on `:root, :root[data-theme], :root.theme-light, :root.theme-dark, [data-theme], .theme-light, .theme-dark`
  and omit `@media (prefers-color-scheme: dark)`. Explicitly resetting Bulma's
  scheme brightness, lightness, delta, and `*-on-scheme` variables ensures a
  fixed Light-only page stays light even under OS `prefers-color-scheme: dark`
  and even if a stale `data-theme="dark"` or `.theme-dark` attribute remains;
  fixed Dark-only exports stay dark under OS `prefers-color-scheme: light`.

### Role mappings, contrast safeguards, and limitations

- **Surfaces, borders & text:** `--bulma-scheme-main`=`ground`,
  `--bulma-scheme-main-bis`=`card`, `--bulma-scheme-main-ter` /
  `--bulma-background`=`panel`, `--bulma-text` / `--bulma-text-strong`=`ink`,
  `--bulma-text-weak`=`ink-2`, `--bulma-border`=`ink-2` (for >= 3:1 control
  boundaries), and `--bulma-border-weak`=`line`.
- **Action & semantic HSL families:** `primary`=`ink`, `info`=`info`,
  `success`=`green`, `warning`=`amber`, and `danger`=`red-dark` (light) /
  `red` (dark). `link` uses `detail` when it meets >= 4.5:1 on both `ground`
  and `card`, otherwise falling back to `info` or `ink` so links,
  `.button.is-link`, `--bulma-focus-h/s/l` focus outlines, and select arrows
  stay legible across all 135 palettes. Each family computes
  `--bulma-<family>-invert-l` (`100%` or `0%`) and a contrast-preserving hover
  lightness delta (`--bulma-<family>-hover-delta`) so solid buttons and
  notifications maintain >= 4.5:1 in both resting and hovered states.
- **Soft notifications & validation text:** Bulma's `.notification.is-*.is-light`
  variants map to canonical soft semantic surfaces (`info-bg`, `green-bg`,
  `amber-bg`, `red-soft`) paired with `ink` text, avoiding Bulma's fixed 90%
  lightness in dark mode and low-contrast dark semantic text. Validation helper
  classes (`.help.is-danger`, `.help.is-success`, `.help.is-warning`,
  `.help.is-info`) use verified `*-on-scheme` roles with `ink` fallback.
- **Navigation & cards:** `.navbar` maps to `sidebar` / `sidebar-2` with
  `side-ink` / `side-strong` text, `.navbar-burger` icon, and high-contrast
  `side-strong` keyboard focus outlines. `.card` uses elevated `card` surface
  with `line` borders.
- **Unsupported components & limitations:** Runtime CSS covers global tokens,
  links, buttons (`.button`, `.is-primary/link/info/success/warning/danger`,
  `:disabled`), notifications (solid and `.is-light`), form inputs/selects/textareas
  (`.is-danger`, `.is-success`, `.help`, `:disabled`), cards, and navbar
  (including `.navbar-burger` mobile menu). Other Bulma components or custom
  Sass extensions (such as `.table`, `.tabs`, `.pagination`, `.modal`,
  `.dropdown`, `.breadcrumb`, `.hero`, `.message`, `.panel`, `.progress`, or
  color-shade utility classes `.has-background-*-XX`) inherit global Bulma
  variables where applicable but are not individually qualified and may need
  additional host CSS. Automated contrast checks verify exported role pairs and
  representative example states only; verify your final application in a browser.

## Primer integration

The `primer` target is qualified against **`@primer/css` 22.3.5** paired with
**`@primer/primitives` 11.10.1** (satisfying `@primer/css`'s `peerDependencies`
range `10.x || 11.x`). See [`examples/primer/`](../examples/primer/README.md)
for the reproducible qualification example and browser contrast check.

### Host setup and native color-mode attributes

Load `theme.css` **after** `@primer/css` (and any `@primer/primitives` theme
stylesheets), and configure Primer's native root attributes on `<html>`:

```html
<html lang="en" data-color-mode="auto" data-light-theme="light" data-dark-theme="dark">
```

- **Explicit light / dark:** set `data-color-mode="light"` (with
  `data-light-theme="light"`) or `data-color-mode="dark"` (with
  `data-dark-theme="dark"`).
- **System auto mode:** set `data-color-mode="auto"` with
  `data-light-theme="light"` and `data-dark-theme="dark"`. The exported
  `theme.css` mirrors `@primer/primitives`'s `(0,3,0)` `@media
  (prefers-color-scheme: dark)` selector (`[data-color-mode][data-color-mode="auto"][data-dark-theme="dark"]`)
  so system preference switching works automatically without custom JS.
- **Host preference preservation:** host code owns `data-color-mode`,
  `data-light-theme`, `data-dark-theme`, and storage. Changing `data-color-mode`
  does not overwrite host theme variant selections.

### High-contrast theme scope and limitations

- **Dual-mode exports (`appearance: "both"`):** selectors deliberately match only
  standard `data-light-theme="light"` and `data-dark-theme="dark"` themes. If a
  host or user selects Primer's native `light_high_contrast`,
  `dark_high_contrast`, `dark_dimmed`, `*_colorblind`, or `*_tritanopia` themes,
  the custom palette does not override them. Component rules in `theme.css`
  reference Primer functional custom properties (`--bgColor-*`, `--fgColor-*`,
  `--borderColor-*`) so native high-contrast tokens remain intact.
- **Fixed single-mode exports (`appearance: "light"` or `"dark"`):** emit
  `:root, [data-color-mode][data-color-mode][data-color-mode]` so the fixed
  appearance stays locked even when `data-color-mode="auto"` or an opposite OS
  `prefers-color-scheme` is active. Do not combine fixed exports with host
  high-contrast theme switching.

### Token architecture, component scope, and gaps

- **Functional v11 + legacy v8 custom properties:** `@primer/css` 22.3.5
  consumes `@primer/primitives` v10/v11 functional tokens (`--bgColor-*`,
  `--fgColor-*`, `--borderColor-*`, `--button-*`, `--control-*`, `--header-*`,
  `--focus-outlineColor`, `--sideNav-bgColor-selected`,
  `--underlineNav-borderColor-active`) first with legacy `--color-*` fallbacks.
  The adapter emits the functional custom properties plus key legacy `--color-*`
  aliases (including `--color-danger-subtle`, `--color-attention-subtle`, and
  `--color-success-subtle`, which `@primer/css` 22.3.5 still references in
  `.form-group` validation gradients).
- **Status roles & contrast-aware fallbacks:** maps `accent`, `success`,
  `attention`, `danger`, `severe`, and `neutral` roles. Zevarix has no separate
  `severe` palette family, so `severe` reuses `amber` / `red-dark` tokens.
  Flash banners (`.flash`, `.flash-warn`, `.flash-error`, `.flash-success`),
  status labels (`.Label--*`), and inline errored form callouts render body text
  with `--fgColor-default` (`ink`) on tinted semantic surfaces to avoid dark-mode
  semantic contrast traps, while `--fgColor-accent`, `--fgColor-danger`,
  `--fgColor-success`, `--fgColor-attention`, `--control-borderColor-rest`, and
  `--button-danger-*-hover` select contrast-verified existing palette roles per
  mode.
- **v22 component coverage & unsupported components:** `@primer/css` 22.3.5
  ships native rules for base typography/links, `.btn` variants, `.IssueLabel`,
  `.form-control` / `.form-select` / `.form-group.errored` / `.note`,
  `.Header`, `.subnav`, `.SideNav`, `.filter-list`, `.Toast`, `.pagination`,
  `.branch-name`, `.Box--overlay` / `.Box-header`, and `.color-*` utilities, but
  removed legacy `.Label`, `.flash`, `.UnderlineNav`, and `.Box` / `.Box-row`
  stylesheets (migrated upstream to Primer React / ViewComponents). The adapter
  includes lightweight token-driven rules for `.Link`, `.Label`, `.flash`,
  `.UnderlineNav`, and `.Box` plus a theme-aware `.form-select` chevron and
  `.Header-input::placeholder` fix. Other Primer React, ViewComponent, markdown
  syntax (`--prettylights-*`), ANSI terminal (`--ansi-*`), and marketing
  components remain outside this adapter's scope.
- **No affiliation or certification:** This adapter is independent community
  tooling. It does not imply GitHub affiliation, endorsement, or complete
  WCAG 2.2 AA compliance.

## Zensical appearance control

For the qualified Zensical 0.1.6 two-scheme configuration, the default export
includes the shared sliding mode-control stylesheet and a small Zensical bridge.
The configuration fragment uses native media-query defaults: system preference
on first visit, then the platform's saved Light/Dark choice. No third Auto
option or independent storage key is introduced.

Copy the included CSS files to docs/stylesheets and the bridge script to
docs/javascripts. Merge the exported palette, extra_css and extra_javascript
entries into the existing configuration. The bridge subscribes to Zensical's
document lifecycle and delegates mode changes to the native palette inputs.
Only the qualified two-scheme native control is enhanced; unsupported markup
or unavailable script retains the original controls. Use --no-mode-control
for the native control alone. See the upstream
[color configuration](https://zensical.org/docs/setup/colors/) and
[JavaScript customization](https://zensical.org/docs/customization/).

The actual-browser regression helper is `scripts/check-zensical-mode.mjs`.
Set `DOCS_SITE` to a generated consumer site with the bridge, mounted at
`/docs/`, and `PLAYWRIGHT_MODULE` to an existing Playwright installation.
The current qualification uses PLT documentation with an article link to
`doctor/`. Set `TEST_BROWSER` to select one engine; by default the script
runs Chromium, Firefox, and WebKit. Tests cover fresh system preferences,
explicit mode changes, persistence, keyboard activation, 320/390/1440px
layouts, navigation and native fallback when the bridge cannot load.

The browser and command-line exports use the same dependency-free adapter
renderer. The browser archive is tested against the original source, platform
bytes, credits and every manifest checksum. The optional real-browser test is
scripts/check-platform-export.mjs, using an existing Playwright installation
(PLAYWRIGHT_MODULE and optional TEST_BROWSER). No npm package is published and
the existing release archive contracts remain unchanged.

## Troubleshooting

- **Colors do not change or partially revert to framework defaults:** Verify
  `theme.css` is loaded **after** the framework's compiled stylesheet, and check
  that `<html>` sets the exact root attribute for that platform
  (`data-md-color-scheme` for Zensical, `data-bs-theme` for Bootstrap, `theme`
  for Materialize, `data-color-mode` + `data-light-theme`/`data-dark-theme` for
  Primer, and `data-theme` for Starlight, Tailwind, USWDS, Foundation, UIkit,
  and Bulma).
- **Sass compilation errors on `@import` or legacy color functions:**
  Foundation for Sites 6.9.0 and UIkit 3.25.33 still rely on Sass `@import` and
  legacy global color functions removed in Dart Sass 2.0. Compile Sass-based
  targets with Dart Sass 1.x (such as pure-JS `sass` `1.109.0`). For USWDS,
  pass `@uswds/uswds/packages` on your Sass load path and keep unquoted hex
  values in `$theme-color-*` settings.
- **Package mismatches:** The `materialize` target requires the maintained
  `@materializecss/materialize` `2.4.0` package (not legacy `materialize-css`
  `1.0.0`). The `foundation` target covers `foundation-sites` `6.9.0` only
  (Foundation for Emails is out of scope).
- **Fixed export flips under OS dark mode:** Remove old mode-switching scripts
  and confirm you exported with `--appearance light` or `--appearance dark`
  (or selected **Light only** / **Dark only** in the explorer).
- **Browser ZIP export reports missing checksum support:** `crypto.subtle`
  requires a secure context (`https:`, `localhost`, or supported `file:`
  origins). Use `scripts/export-adapter.mjs` from a local checkout when your
  browser disables Web Crypto.
- **CLI exporter refuses to run:** `scripts/export-adapter.mjs` requires a
  clean Git checkout (no modified or untracked files) and a new `--output`
  directory outside the repository so provenance hashes stay exact.

## Adding a new platform adapter

Platform adapters are declarative and registry-driven so the explorer UI,
browser ZIP bundler, CLI exporter, and generic contract tests pick up new
targets automatically without hardcoded platform lists:

1. **Register the target in [`shared/theme-adapters.js`](../shared/theme-adapters.js):**
   Add a single `registerTarget(id, { meta, aliases, modeDeclarations, componentRules, extraFiles, guide })`
   block right above `// __REGISTER_ADAPTERS_END__`. Supply complete frozen
   `meta` fields (`version`, `label`, `category`, `delivery`, `modeHook`,
   `summary`, `compatibilityNote`, `controlAssets`, `selectors`,
   `primaryCheckVar`). Reuse the shared zero-dependency `ThemeAdapters.colors`
   helpers (`expandHex`, `parseHex`, `hexToRgb`, `hexToHsl`,
   `relativeLuminance`, `contrastRatio`, `pickContrast`, `colorDistance`) to
   derive RGB/HSL channels or select contrast-safe foreground roles without
   per-palette overrides. Keep emitted CSS concise to protect the standalone
   `index.html` size budget.
2. **Keep `shared/theme-adapter-bundle.js`, `scripts/export-adapter.mjs`, and `preview/` data-driven:**
   Standard targets need no edits to those files. Idiomatic Sass partial
   filenames starting with `_` (such as `_uswds-theme.scss`) are already
   accepted by the ZIP bundler.
3. **Add an isolated qualification example under `examples/<target>/`:**
   Pin the exact tested framework version in `package.json` and
   `package-lock.json` (never add root dependencies), ignore `/dist/` in
   `.gitignore` so compiled vendor CSS is not committed to Git or bundled into
   release archives (`scripts/build-release.mjs` stays unchanged), import
   `../../shared/theme-adapters.js` directly in `build.mjs`, and include
   `index.html`, `example.test.mjs`, `README.md`, and upstream license notices.
4. **Wire CI and documentation:**
   Add `examples/<target>` to the `examples` matrix in
   [`.github/workflows/validate.yml`](../.github/workflows/validate.yml)
   (`npm ci --ignore-scripts`, `npm run build`, `npm test`, and
   `npm audit --audit-level=moderate` with zero moderate+ vulnerabilities),
   add target-specific assertions in
   [`scripts/theme-adapters.test.mjs`](../scripts/theme-adapters.test.mjs),
   and document the pinned version, host setup, fixed-mode behavior, and
   limitations in `docs/ADAPTERS.md`.
5. **Verify before opening a PR:**
   Run `node scripts/build-themes.mjs`, `node scripts/build-themes.mjs --check`,
   `node --test scripts/*.test.mjs`, `npm --prefix examples/<target> run build && npm --prefix examples/<target> test`,
   and real-browser checks (`scripts/check-platform-export.mjs` plus contrast,
   hover, focus, disabled, error, and fixed-mode checks across representative
   catalog palettes and viewports).

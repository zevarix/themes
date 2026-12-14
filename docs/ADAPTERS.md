# Platform adapter exports

Use a selected Zevarix Themes palette with a documentation generator or CSS framework.
The canonical palette JSON, interface roles, shared semantic colors and decorative
swatches remain the only color source. A platform export translates existing roles;
it does not add another palette format.

## Export from the browser

Select a palette in the explorer, then choose **Export → Platform adapter · ZIP**.
Choose Zensical, Astro + Starlight, Tailwind CSS or Bootstrap, and optionally
include the shared appearance assets. The file list and platform version are
shown before downloading. Choose **Light and dark**, **Light only**, or
**Dark only**. Both appearances remain the default. Fixed exports omit the
appearance control and include the matching native platform setup.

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

## Export from a reviewed checkout

With Node.js 24 or newer, from a clean committed checkout:

```sh
node scripts/export-adapter.mjs --collection gaming/arcade --palette arcade-midnight --target zensical --output /tmp/arcade-midnight-zensical
```

Choose an existing collection path and palette ID from the catalog, a supported
target, and a new directory outside the checkout. The exporter will not overwrite
an existing destination. Both light and dark modes are included by default. Use
`--appearance light` or `--appearance dark` for a fixed appearance. Use
`--no-mode-control` to omit the optional shared mode-control assets.

The result contains theme.css, a target-specific config or build-input snippet
where applicable, a setup guide, the MIT license, original collection credits,
and a manifest with exact source commit and SHA-256 file hashes. No npm
installation or network request is necessary to generate the export. Use a pinned
commit when reproducing or updating it.

| Target | Intended version | Integration |
| --- | --- | --- |
| Zensical | 0.1.6 | Native default/slate scheme attributes and extra_css |
| Astro + Starlight | 0.43.2 | Native data-theme attributes and customCss |
| Tailwind CSS | 4.3.5 | Runtime theme.css plus @theme inline aliases in build input |
| Bootstrap | 5.3.9 | Root data-bs-theme and scoped common component overrides |

Bootstrap support is deliberately limited to shared colors, primary buttons, cards,
form controls, selects, tables, alerts and navigation. Some components and
Sass-derived colors need additional host styling. The optional shared appearance
control stylesheet does not replace platform-owned theme state or storage.

Check actual text, backgrounds, focus, disabled controls and semantic states in
your consuming application. Palette exports do not certify application accessibility.
See the integration guide for the token and shared appearance-control contract.

The role mappings were exercised in local real consumers using Zensical 0.1.6,
Starlight 0.43.2, Tailwind 4.3.5, and compiled Bootstrap 5.3.9 in Chromium.
This is limited qualification, not an exhaustive platform-component or
cross-browser support guarantee.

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

The original source snapshot still includes both appearances. This is not a
single-mode source format or a complete accessibility certification.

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

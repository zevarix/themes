# Platform adapter exports

Use a selected Zevarix Themes palette with a documentation generator or CSS framework.
The canonical palette JSON, interface roles, shared semantic colors and decorative
swatches remain the only color source. A platform export translates existing roles;
it does not add another palette format.

## Export from a reviewed checkout

With Node.js 24 or newer, from a clean committed checkout:

```sh
node scripts/export-adapter.mjs --collection gaming/arcade --palette arcade-midnight --target zensical --output /tmp/arcade-midnight-zensical
```

Choose an existing collection path and palette ID from the catalog, a supported
target, and a new directory outside the checkout. The exporter will not overwrite
an existing destination. Both light and dark modes are included. Use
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

The export command is the first consumer-facing interface. A browser export UI
can reuse the same dependency-free shared renderer after coordination with the
active explorer and Workbench workstreams. This change does not publish an npm
package or modify existing release archive contracts.

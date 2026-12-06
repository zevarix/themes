# Import the DTCG export with Style Dictionary

This isolated example imports the generated Zevarix Themes **DTCG 2025.10**
color documents into **Style Dictionary 5.8.0** and produces CSS custom
properties. The exact dependency version and its transitive dependencies are
recorded in `package-lock.json`. The main repository build and the plain web
starter do not depend on this package.

## Run it

Use Node.js 24 or newer. From the repository root:

```sh
node scripts/build-themes.mjs
npm --prefix examples/dtcg-import ci --ignore-scripts
npm --prefix examples/dtcg-import run build
npm --prefix examples/dtcg-import test
```

The build reads `nature/landscapes/themes.tokens.json` directly and writes
`examples/dtcg-import/dist/tokens.css`. To try another pack, change `source`
in [config.mjs](config.mjs) to its generated `themes.tokens.json` path.
Import one pack at a time: separate packs share the `status` namespace and may
reuse palette IDs.

Style Dictionary's built-in `name/kebab` and `color/hex` transforms and
`css/variables` format perform the import. There is no custom DTCG parser,
reference resolver, color transform, or intermediate conversion. Warnings and
broken references are errors. File headers with build timestamps are disabled
to keep the CSS output deterministic.

## Use the CSS

Both modes remain available as distinct variables in `:root`. Your app chooses
which mode's variables to use; this import does not generate mode-switching
selectors. Status colors and decorative colors keep distinct names:

| Exported token path | CSS custom property | Landscapes value |
| --- | --- | --- |
| `palettes.sonoran-dusk.light.interface.ink` | `--palettes-sonoran-dusk-light-interface-ink` | `#3e2838` |
| `palettes.sonoran-dusk.dark.interface.ink` | `--palettes-sonoran-dusk-dark-interface-ink` | `#f4e4d2` |
| `palettes.sonoran-dusk.light.interface.accent` | `--palettes-sonoran-dusk-light-interface-accent` | `#3e2838` (resolved alias) |
| `status.light.red` | `--status-light-red` | `#a92a25` |
| `status.dark.red` | `--status-dark-red` | `#ffa59d` |
| `palettes.sonoran-dusk.decorative.pop-1` | `--palettes-sonoran-dusk-decorative-pop-1` | `#c66b48` (shared across modes) |

For example, after loading `tokens.css`:

```css
.card {
  background: var(--palettes-sonoran-dusk-light-interface-card);
  color: var(--palettes-sonoran-dusk-light-interface-ink);
}

[data-theme="dark"] .card {
  background: var(--palettes-sonoran-dusk-dark-interface-card);
  color: var(--palettes-sonoran-dusk-dark-interface-ink);
}
```

The `accent` and `accent-hover` references resolve to literal hex values in this
example (`outputReferences: false`). A decorative pop color has no error,
warning, success, or information meaning. Use the `status` colors for those
roles. The format emits CSS variables; it does not translate the input's
`$extensions` attribution metadata into CSS. Preserve the source token
document and the repository's [MIT license](../../LICENSE) when distributing
generated assets.

## What the acceptance test proves

[consumer.test.mjs](consumer.test.mjs) loads every registered, validated source
pack and passes each corresponding generated token file directly to Style
Dictionary. It compares every resulting CSS declaration against the original
source pack, including all interface colors in both modes, all shared status
colors in both modes, all decorative colors, and both aliases in each mode.
The comparisons require exact six-digit hex values, unique names, no missing
or extra tokens, and actual reference expressions for the aliases in the input.

The test's diagnostic reports the number of packs, palettes, CSS values, and
resolved aliases verified against the current catalog. It formats output in
memory, so it does not overwrite any source or generated repository files.

## Maintaining dependencies

The example temporarily overrides the Glob dependency beneath
`@bundled-es-modules/glob` to **14.0.7** and its Minimatch dependency to
**11.0.10**. These versions address the published
[Glob](https://github.com/advisories/GHSA-qxr8-q827-836c) and
[Minimatch](https://github.com/advisories/GHSA-c859-jr93-m5j4) advisories while
keeping the tested Style Dictionary version. The override crosses the
wrapper's declared Glob major range, so the build and all-pack consumer test
must pass when updating it. This example uses the wrapper's Node entry point;
it does not test or patch the wrapper's prebuilt browser bundle.

Remove the override when Style Dictionary and its wrapper select patched
dependencies without it. Regenerate the lockfile, then verify the replacement:

```sh
npm --prefix examples/dtcg-import ci --ignore-scripts
npm --prefix examples/dtcg-import run build
npm --prefix examples/dtcg-import test
npm --prefix examples/dtcg-import audit
```

## Compatibility scope

This verifies **Zevarix Themes' exported opaque sRGB color subset**:
`$type: "color"`, structured `$value` objects with `colorSpace: "srgb"`, three
normalized components, `alpha: 1`, a matching six-digit `hex`, ordinary nested
groups, and whole-token curly-brace aliases. It does not claim full DTCG
2025.10 compatibility for Style Dictionary or test non-color tokens, other
color spaces, transparency, JSON Pointer references, group inheritance,
resolver documents, or automatic mode discovery by a design tool.

Style Dictionary's [official DTCG documentation](https://styledictionary.com/info/dtcg/)
still identifies complete 2025.10 support as work in progress. Its
[changelog](https://github.com/style-dictionary/style-dictionary/blob/v5.8.0/CHANGELOG.md#530)
records structured color support from 5.3.0. This example pins and tests 5.8.0;
other versions and consumer configurations need their own verification.
See the [export specification and mapping](../../docs/DESIGN_TOKENS.md) for the
source-to-token contract and credit metadata, and the upstream
[CSS format documentation](https://styledictionary.com/reference/hooks/formats/predefined/#cssvariables)
for options beyond this tested configuration.

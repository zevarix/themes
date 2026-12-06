# Export design tokens

Every registered theme pack has a generated DTCG file alongside its canonical
JSON, CSS, and SVG preview. For example:

- Source: [`nature/landscapes/themes.json`](../nature/landscapes/themes.json)
- Design tokens: [`nature/landscapes/themes.tokens.json`](../nature/landscapes/themes.tokens.json)
- Discovery: the pack's `assets.dtcg` reference in [`catalog.json`](../catalog.json)

Use the explorer's **Selected palette · DTCG** action to download one palette.
That download includes **both light and dark modes**, the pack's original shared
status colors, decorative swatches, source notes, credit links, and the complete
MIT license. The current preview mode does not limit the exported data.

The files target the stable **DTCG 2025.10 Format and Color Modules**:

- [Format Module 2025.10](https://www.designtokens.org/tr/2025.10/format/)
- [Color Module 2025.10](https://www.designtokens.org/tr/2025.10/color/)

They are ordinary JSON documents with explicit color tokens and groups.
`.tokens.json` is a recommended file extension. The preferred MIME type is
`application/design-tokens+json`; `application/json` is also allowed by the
Format Module. No unofficial `$schema` or top-level specification-version field
is added.

## Paths, roles, and modes

Paths are relative to one exported pack. A period below separates group names;
it is not part of a token name.

| Path | Meaning |
| --- | --- |
| `status.light.<name>` | The pack's original `semantic.light` status colors. |
| `status.dark.<name>` | The pack's original `semantic.dark` status colors. |
| `palettes.<id>.light.interface.<name>` | A palette's light interface colors. |
| `palettes.<id>.dark.interface.<name>` | A palette's dark interface colors. |
| `palettes.<id>.decorative.pop-1`, `pop-2`, … | Decorative swatches in their original array order, shared by both modes. |

Select a palette and mode in your consuming application. For a dark NES
interface, combine `palettes.nessy.dark.interface` with `status.dark`, and use
`palettes.nessy.decorative` only where decorative colors are wanted. Every token
has an explicit `$type: "color"`; descriptions explain the role of the token or
group. Status colors are stored once per mode because they belong to the whole
pack.

The canonical interface and status names stay unchanged. Error colors remain
`red`, `red-dark`, and `red-soft`; a red decorative swatch remains `pop-N` with
its original human-readable label. Optional interface/status tokens are kept
where supplied. A palette with one or seven swatches exports exactly that
number. Missing optional colors are not filled with colors from other palettes
or modes.

Palette IDs are stable machine names, such as `sonoran-dusk`; labels and source
notes remain metadata. Identify a palette by its collection path **and** ID.
Import one pack at a time, or add a collection namespace in your consumer when
combining packs: different collections can reuse palette IDs and the `status`
root group.

These light/dark groups are an explicit organization chosen by Zevarix Themes.
They do not automatically select an application mode or create native design
tool modes. The separate
[DTCG Resolver Module](https://www.designtokens.org/tr/2025.10/resolver/)
defines context resolution; this exporter does not emit a resolver document,
modifiers, or resolution order.

### Aliases

Each interface group also contains these convenience aliases:

| Token | `$value` example for NES in light mode |
| --- | --- |
| `accent` | `{palettes.nessy.light.interface.ink}` |
| `accent-hover` | `{palettes.nessy.light.interface.ink-hover}` |

These are whole-token aliases using the Format Module's curly-brace syntax.
They resolve within the same document and mode. If a consumer extracts or
renames a group, it must resolve or rewrite its alias paths too.

The CSS-only `accent-soft` expression is omitted. It uses
`color-mix(in srgb, var(--ink) 9%, var(--card))`; the canonical pack has no
corresponding color value, and this export does not invent a rounded blend or
encode a CSS expression as a DTCG color. Consumers that need it can keep that
expression in their application stylesheet.

## Exact colors

Canonical `#RGB` and `#RRGGBB` colors become opaque sRGB color objects. For
example, a source value of `#aBc` becomes:

```json
{
  "$type": "color",
  "$value": {
    "colorSpace": "srgb",
    "components": [0.6666666666666666, 0.7333333333333333, 0.8],
    "alpha": 1,
    "hex": "#aabbcc"
  }
}
```

The Color Module requires `colorSpace` and `components`; it permits `alpha`
and a six-digit `hex` fallback. This exporter includes both optional fields.
Components are the original red, green, and blue bytes divided by 255, without
decimal truncation. Multiplying each component by 255 and rounding restores
the original byte. The lowercase, expanded `hex` fallback represents the same
color. Original shorthand and letter case are not retained in token values;
the canonical source file remains unchanged.

The source format currently contains opaque sRGB colors only. This export adds
no transparency, wide-gamut conversion, gradients, typography, spacing, or
computed color expressions.

## Source notes, credits, and license

Additional data lives under the vendor extension key
`$extensions["io.github.zevarix.themes"]`. It does not become a token or change
how the color resolves.

| Location | Extension contents |
| --- | --- |
| Document root | `specifications` links to the exact Format/Color versions; `collectionPath`; normalized source `path` and `url`; collection/project credit links; the MIT license identifier, link, and complete `text`; `pack` metadata. |
| Document root, selected export | `selectedPalette` identifies the exported palette. |
| `palettes.<id>` | `palette` preserves all original palette properties except its `light`, `dark`, and `pop` color containers, including `id`, `label`, `inspiration`, `source`, and extra metadata. |
| `palettes.<id>.decorative.pop-N` | `swatch` preserves the original label and any additional swatch metadata. |
| `status` | `semantic` preserves any additional properties outside the original `light` and `dark` color maps. |

The root `pack` metadata preserves all original properties except `semantic`
and `colorations`. This includes the original pack version and defaults. A
selected-palette download records its selection separately, so an original
`defaultColoration` may name a palette outside that download. It describes the
source pack, not an instruction to select a missing token group.

Keep the embedded license and relevant palette credits when redistributing
the tokens. The collection README link carries collection-level attribution;
individual `source` notes preserve palette-specific attribution. GitHub links
point to `main` and may change; the embedded notes, license text, and pack
metadata travel with the download. For a release's exact source revision, use
its `release-manifest.json` as described in [Releases](RELEASES.md).

## Generate or call the renderer

Edit the canonical pack's `themes.json`, then run the normal build:

```sh
node scripts/build-themes.mjs
node scripts/build-themes.mjs --check
```

The generated filename is `<source-base>.tokens.json` in the source directory:
`themes.json` produces `themes.tokens.json`, and `custom.json` produces
`custom.tokens.json`. Do not edit generated token files directly. The same
dependency-free renderer powers the Node build and explorer download, with
the same shared source-pack validator.

For a custom Node integration, run from the repository root:

```js
import { readFile, writeFile } from 'node:fs/promises';
import designTokens from './shared/design-tokens.js';

const pack = JSON.parse(await readFile('nature/landscapes/themes.json', 'utf8'));
const licenseText = await readFile('LICENSE', 'utf8');
const text = designTokens.serializeDesignTokens(pack, {
  sourcePath: 'nature/landscapes/themes.json',
  collectionPath: 'nature/landscapes',
  licenseText,
  paletteId: 'sonoran-dusk',
});
await writeFile('sonoran-dusk.tokens.json', text, 'utf8');
```

Omit `paletteId` to export every palette. `renderDesignTokens(pack, options)`
returns the plain JSON object instead of serialized text. Both functions
validate the whole source pack before exporting, and neither mutates it.
`sourcePath`, `collectionPath`, and a nonempty `licenseText` are required. Supply
the complete repository `LICENSE` verbatim; there is no fallback notice.
Safe relative `.` and internal `..` source-path segments are normalized, while
absolute paths and paths escaping the repository are rejected. Collection
paths use slash-separated collection IDs.

For a browser integration, load `shared/theme-validation.js` before
`shared/design-tokens.js`, then call the same functions on
`globalThis.ThemeDesignTokens`. The serialized result is JSON text for a
download; if embedding any JSON in HTML yourself, escape it for that context.

Object keys and palette IDs have deterministic ordering. Decorative arrays
retain their original order, and generated files contain no timestamps. Source
metadata is copied, including nested extra JSON properties, so modifying the
returned object cannot modify the input pack.

## Verified importer and limits

The [Style Dictionary example](../examples/dtcg-import/README.md) verifies these
files with **Style Dictionary 5.8.0**, using its built-in `name/kebab`,
`color/hex`, and `css/variables` support. It reads the actual generated token
files without a custom parser or color conversion hook. The initial check
covered 46 packs, 121 palettes in both modes, and 6,912 exact CSS values,
including 484 alias resolutions, with warnings treated as errors.

Run it after the normal theme build:

```sh
npm --prefix examples/dtcg-import ci --ignore-scripts
npm --prefix examples/dtcg-import run build
npm --prefix examples/dtcg-import test
```

The example produces separately named light/dark CSS variables. Applications
still choose the appropriate mode. Extension metadata is not emitted as CSS,
so keep the token document or its license and credits with redistributed
output.

This verifies the exported subset: opaque structured sRGB colors, nested
groups, and whole-token aliases. Style Dictionary's
[DTCG documentation](https://styledictionary.com/info/dtcg/) notes that full
2025.10 support is still incomplete. Other importers may support an older
draft, ignore metadata, or require a mode mapping. No Figma, Tokens Studio, or
other design-tool import is claimed without a separate verification.

The repository's dependency-free tests additionally compare every source
palette with Node and browser output, check normalized components and alias
targets against the chosen specification subset, exercise all 256 byte values,
and cover optional tokens, varied pop counts, hostile metadata, deterministic
serialization, invalid inputs, and absence of source mutation:

```sh
node --test scripts/design-tokens.test.mjs
```

These focused structural checks are not a general-purpose DTCG schema or
conformance certification.

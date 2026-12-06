# Theme preview

The preview is a general theme showcase. **Gaming**, **Nature**, **Materials**,
and **Retro** have their own branches. Gaming includes manufacturer groups such
as **Gaming → Consoles → Nintendo**; Nature includes **Landscapes**, Materials
includes **Wood**, **Stone**, and **Metals**, and Retro starts with **Audio**.
Collection depth and palette counts come from the catalog. The
[collection directory](../COLLECTIONS.md) links every current family.

For your first contribution, start with [Contributing](../CONTRIBUTING.md).
For palette design and a complete submission walkthrough, see the
[theme guide](../docs/THEME_GUIDE.md). This document covers the preview's source
files and catalog structure.

## Files and building

| File | Responsibility |
| --- | --- |
| [collections.json](../collections.json) | Collection hierarchy and palette source paths. |
| [index.html](index.html) | Editable document structure. |
| [showcase.css](showcase.css) | Preview layout and component styles. |
| [showcase.js](showcase.js) | Tree navigation, theme selection, and sample interactions. |
| [build-themes.mjs](../scripts/build-themes.mjs) | Builds or checks all registered theme assets, the explorer, and discovery files. |
| [build-preview.mjs](../scripts/build-preview.mjs) | Validates the catalog and embeds the sources. |
| [build-discovery.mjs](../scripts/build-discovery.mjs) | Renders collection pages, the JSON index, sitemap, and agent directory from the validated catalog. |
| [Web starter](../starter/README.md) | Small, editable app demonstrating palette and mode switching without a build step. |
| [build-starter.mjs](../scripts/build-starter.mjs) | Generates the starter's selected colors and metadata from authoritative theme packs. |
| [Published index.html](../index.html) | Generated, self-contained page and offline document. |
| [Browse directory](https://zevarix.github.io/themes/browse/) | Generated HTML pages for every collection, usable without JavaScript. |
| [catalog.json](https://zevarix.github.io/themes/catalog.json) | Generated discovery index with palette IDs and public asset URLs. |
| [sitemap.xml](https://zevarix.github.io/themes/sitemap.xml) | Generated canonical HTML URL list. |
| [llms.txt](https://zevarix.github.io/themes/llms.txt) | Generated navigation summary for tools that use this convention. |

From the repository root, using Node.js 24 or newer:

```sh
node scripts/build-themes.mjs
node scripts/build-themes.mjs --check
```

No package install is needed. The first command generates collection CSS, SVG
overviews, the root `index.html`, browse pages, `catalog.json`, `sitemap.xml`,
`llms.txt`, and the starter's colors. The second validates all registered data
and reports whether generated files match their sources, without changing them.
Edit the source files, then rebuild; do not edit generated files directly.

The lower-level `node scripts/build-preview.mjs` command only rebuilds the HTML
document. Use the all-assets command above for a contribution so collection CSS,
SVG overviews, browse pages, and discovery files stay current too. After changing
build or validation code, run `node --test scripts/*.test.mjs` as well.

All palette data, styles, scripts, and icons are embedded in that one HTML file.
It opens directly in a browser without a server or network access. GitHub Pages
publishes the same file from the root of `main`; the root `.nojekyll` file keeps
it as ordinary static content. Commit the generated page with its source changes
so subsequent Pages deployments include the update.

## Discovery pages and integrations

The explorer keeps its interactive hash links. The generated `browse/` directory
provides ordinary HTML URLs for the same collection tree, with palette names,
light/dark samples, and direct asset links available without running JavaScript.
Every collection has one page at `browse/<collection-path>/index.html`; palettes
are anchored sections on their collection page. A node can contain both a pack
and child collections.

The builder derives these pages, the JSON discovery index, sitemap, and
`llms.txt` from the same catalog and theme packs. Add or edit the source data and
rebuild; do not maintain a second palette list. Keep titles, descriptions,
structured data, and canonical URLs consistent with the visible page content.
The [integration and discovery guide](../docs/DISCOVERY.md) documents the public
index and the GitHub Pages hosting boundary.

Keep source packs outside the generated `browse/` directory, `starter/`, and root
`catalog.json`. If a collection is removed or renamed, build and check report
any leftover browse files by path. Review and remove those obsolete generated
files, then rebuild; the builder does not silently delete them.

## Add a collection or subcollection

1. Add a theme pack in an appropriate folder. Use the existing
   [Landscapes data](../nature/landscapes/themes.json) as a schema example.
2. Register its path in [collections.json](../collections.json).
3. Rebuild and open the page. Verify its tree branch, both modes, and sample
   component colors before committing.

This shortened example shows a maker pack under Consoles, the Computers and
Arcade packs, and Nature / Landscapes. The full catalog also contains more
console makers, Materials, and Retro; preserve those entries when extending it:

```json
{
  "version": 1,
  "collections": [
    {
      "id": "gaming",
      "name": "Gaming",
      "children": [
        {
          "id": "consoles",
          "name": "Consoles",
          "children": [
            {
              "id": "nintendo",
              "name": "Nintendo",
              "source": "gaming/consoles/nintendo/themes.json"
            }
          ]
        },
        {
          "id": "computers",
          "name": "Computers",
          "source": "gaming/computers/themes.json"
        },
        {
          "id": "arcade",
          "name": "Arcade",
          "source": "gaming/arcade/themes.json"
        }
      ]
    },
    {
      "id": "nature",
      "name": "Nature",
      "children": [
        {
          "id": "landscapes",
          "name": "Landscapes",
          "source": "nature/landscapes/themes.json"
        }
      ]
    }
  ]
}
```

Each collection has a stable `id` and display `name`, with an optional
`description`. It can have a palette `source`, nested `children`, or both.
Sibling collection IDs must be unique. IDs use lowercase letters, digits, and
single separating hyphens. Source paths are relative to the repository and must
resolve to JSON files inside it.

The build derives a collection path from its ancestor IDs, such as
`gaming/consoles/nintendo`. Palette IDs are unique within their pack and may repeat in
other collections. A selection is identified by its collection path and palette
ID together. Keep these IDs stable when changing display names.

Use a pack's complete path in explorer links and file references. For example,
NES uses collection `gaming/consoles/nintendo` and palette `nessy`; Sonoran Dusk
uses `nature/landscapes` and `sonoran-dusk`. The
[collection directory](../COLLECTIONS.md) links the current packs and ID lists.
For theme archives, see the
[import guidance](../docs/THEME_GUIDE.md#import-a-theme-archive).

## Theme pack contract

A pack has `name`, `version`, `defaultColoration`, `defaultTheme`, `semantic`,
and a nonempty `colorations` array. Each coloration has a stable `id`, display
`label`, `light` and `dark` colors, and a nonempty `pop` array of `label`/`hex`
entries. `inspiration` and `source` notes are optional. Pop palettes need not
contain exactly four colors.

Both modes provide the shared interface vocabulary documented in the
[theme token guide](../docs/THEME_GUIDE.md#understand-the-colors): 20 required
tokens including `detail`. `semantic.light` and `semantic.dark` each provide
the 12 shared status tokens. Extra color tokens are allowed, but an interface
token must not also be defined as a semantic token in either mode.

Color values are plain `#RGB` or `#RRGGBB`. CSS expressions, transparent colors,
and gradients are outside this schema. Palette data is kept unchanged when
embedded; the preview applies it without rewriting the source files.

The build rejects missing tokens, invalid colors, duplicate IDs, invalid
defaults, and sources outside the repository. It escapes embedded JSON so
palette labels or notes cannot terminate the document's data script.

## Extend the showcase

Keep sample content independent of any collection. New component examples belong
in the preview source files and should use the shared tokens. When adding a
component, include useful interaction states and keyboard behavior so it helps
evaluate a theme in use. Collection and palette navigation should continue to
come from the catalog, without hard-coded names or counts.

Try affected interactions with a pointer and keyboard in both modes and at a
narrow viewport. Preserve sample state when changing palettes, and check that an
exported standalone document still opens from disk when changing export or
startup behavior. Include screenshots for visual changes and describe the
checks you ran in your pull request.

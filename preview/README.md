# Theme preview

The preview is a general theme showcase. **Retro** is its first collection and
**Consoles** is a subcollection. Collection depth and palette counts come from
the catalog; the interface does not assume a console-only or two-level library.

## Files and building

| File | Responsibility |
| --- | --- |
| [collections.json](../collections.json) | Collection hierarchy and palette source paths. |
| [index.html](index.html) | Editable document structure. |
| [showcase.css](showcase.css) | Preview layout and component styles. |
| [showcase.js](showcase.js) | Tree navigation, theme selection, and sample interactions. |
| [build-preview.mjs](../scripts/build-preview.mjs) | Validates the catalog and embeds the sources. |
| [Published index.html](../index.html) | Generated, self-contained page and offline document. |

From the repository root, using a current Node.js LTS release:

```sh
node scripts/build-preview.mjs
node scripts/build-preview.mjs --check
```

No package install is needed. The first command writes the root `index.html`.
The second validates all registered data and reports whether the generated file
matches its sources, without changing it. Edit the source files, then rebuild;
do not edit the generated root page directly.

All palette data, styles, scripts, and icons are embedded in that one HTML file.
It opens directly in a browser without a server or network access. GitHub Pages
publishes the same file from the root of `main`; the root `.nojekyll` file keeps
it as ordinary static content. Commit the generated page with its source changes
so subsequent Pages deployments include the update.

## Add a collection or subcollection

1. Add a theme pack in an appropriate folder. Use the existing
   [console data](../retro/consoles/themes.json) as a schema example.
2. Register its path in [collections.json](../collections.json).
3. Rebuild and open the page. Verify its tree branch, both modes, and sample
   component colors before committing.

For example, this catalog retains Consoles, adds Computers under Retro, and
adds Nature as a separate top-level collection. The example source files must
exist before building:

```json
{
  "version": 1,
  "collections": [
    {
      "id": "retro",
      "name": "Retro",
      "children": [
        {
          "id": "consoles",
          "name": "Consoles",
          "source": "retro/consoles/themes.json"
        },
        {
          "id": "computers",
          "name": "Computers",
          "source": "retro/computers/themes.json"
        }
      ]
    },
    {
      "id": "nature",
      "name": "Nature",
      "source": "nature/themes.json"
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
`retro/consoles`. Palette IDs are unique within their pack and may repeat in
other collections. A selection is identified by its collection path and palette
ID together. Keep these IDs stable when changing display names.

## Theme pack contract

A pack has `name`, `version`, `defaultColoration`, `defaultTheme`, `semantic`,
and a nonempty `colorations` array. Each coloration has a stable `id`, display
`label`, `light` and `dark` colors, and a nonempty `pop` array of `label`/`hex`
entries. `inspiration` and `source` notes are optional. Pop palettes need not
contain exactly four colors.

Both modes provide the shared interface vocabulary documented in the
[console token guide](../retro/consoles/README.md#interface-tokens): 20 required
tokens including `detail`. `semantic.light` and `semantic.dark` each provide
the 12 shared status tokens. Extra color tokens are allowed, but an interface
token must not also be defined as a semantic token in the same mode.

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

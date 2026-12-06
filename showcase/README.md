# Zevarix Themes showcase

**[Visit the showcase](https://zevarix.github.io/themes/showcase/)** ·
[Share your project](https://github.com/zevarix/themes/discussions/new?category=show-and-tell) ·
[Submission and curation guide](../docs/SHOWCASE.md)

The showcase brings selected catalog palettes together with reviewed projects
that use the themes. Featured palette specimens are generated from their
original packs. Community project cards are added after a real submission and
its screenshot permission have been reviewed; an empty project list is valid.

## Source files

| File | Purpose |
| --- | --- |
| [data.json](data.json) | Featured palette references, editorial notes, credits, and approved project metadata. |
| `images/` | Local screenshots for approved projects, added when a project is accepted. |
| `index.html` | Generated public gallery; edit the sources and rebuild. |

Palette IDs, labels, colors, and inspiration notes belong in each pack's
`themes.json`. The showcase metadata references those palettes without copying
their color values. Preserve the original palette credits when changing the
featured selection.

From the repository root, rebuild and check the generated page:

```sh
node scripts/build-themes.mjs
node scripts/build-themes.mjs --check
```

The [maintainer guide](../docs/SHOWCASE.md#maintaining-the-gallery) describes the
project metadata, image requirements, permission evidence, and removal process.
Project screenshots retain their creators' ownership and recorded permissions;
the palette and code license does not automatically license those images.

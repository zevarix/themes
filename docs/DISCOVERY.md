# Find and use a theme

Zevarix Themes publishes the same palette data for people, applications,
scripts, and coding assistants. No API key, package installation, or browser
automation is needed to read the public files.

| Start here | Use it for |
| --- | --- |
| [Theme explorer](https://themes.zevarix.com/) | Try a palette in an interactive interface and inspect contrast pairs. |
| [Theme workbench](https://themes.zevarix.com/workbench/) | Edit a palette in the browser, save a local draft, and export contribution-ready JSON. |
| [Web starter](https://themes.zevarix.com/starter/) | Adapt a small, working interface that also opens offline. |
| [Tailwind example](https://themes.zevarix.com/examples/tailwind/) | Use generated theme variables through Tailwind utilities, with palette and mode switching. |
| [DTCG design tokens](DESIGN_TOKENS.md) | Import color tokens into a compatible design-token pipeline. |
| [Integration walkthrough](INTEGRATION.md) | Download, adapt, and use themes in a project. |
| [Browse catalog](https://themes.zevarix.com/browse/) | Read every collection and palette without JavaScript. |
| [JSON catalog](https://themes.zevarix.com/catalog.json) | Discover stable IDs, live previews, and original JSON/CSS assets programmatically. |
| [Theme guide](https://themes.zevarix.com/docs/THEME_GUIDE.md) | Understand token roles and design or adapt a palette. |
| [llms.txt](https://themes.zevarix.com/llms.txt) | Find a concise directory for tools that use this convention. |
| [Repository](https://github.com/zevarix/themes) | Review source, history, licensing, and contributions. |

## Read the JSON catalog

`catalog.json` is a generated discovery index. The original theme packs remain
the source of color values; the index links to them rather than duplicating
their colors.

The top level has `schemaVersion: 2`, project information (`name`, `description`,
`homepage`, `repository`, `license`, and `licenseUrl`), `paletteCount`,
`packCount`, and a `collections` array. Treat counts as information about the
current catalog, not a fixed limit.

Each collection has an `id`, full `path`, display `name`, optional `description`,
and a browse-page `url`. Walk its `children` recursively when present. A
collection can have a palette pack, children, or both; do not assume a fixed
tree depth.

Collections containing a pack also provide:

| Field | Meaning |
| --- | --- |
| `assets.json` | Original theme pack, including all palette and shared semantic colors. |
| `assets.css` | Generated stylesheet for that pack. |
| `assets.dtcg` | Generated DTCG 2025.10 color-token JSON for the complete pack, with both modes and source credits. |
| `assets.preview` | Generated SVG swatch sheet. |
| `defaultPalette`, `defaultMode` | Pack defaults. |
| `palettes` | Palette entries with `id`, display `name`, optional `description`, anchored browse `url`, and `preview.light` / `preview.dark` explorer URLs. When the workbench is present, `edit` opens that palette as a starting point. |

URLs are absolute. Identify a selection by its **globally unique palette ID**.
Collection paths are locations, not palette identities. Tags describe classification; inherited collection tags and palette-specific tags are exposed in the index. Ignore unfamiliar optional fields and check
`schemaVersion` before depending on this shape.

### Load a palette

This example uses native `fetch` in a modern browser or Node.js 24+. It selects
Sonoran Dusk from Nature / Landscapes and reads its dark colors:

```js
async function readJson(url) {
  const response = await fetch(url);
  if (!response.ok) throw new Error(`Could not load ${url}: ${response.status}`);
  return response.json();
}

function* walkCollections(nodes) {
  for (const node of nodes) {
    yield node;
    yield* walkCollections(node.children ?? []);
  }
}

const catalog = await readJson('https://themes.zevarix.com/catalog.json');
if (catalog.schemaVersion !== 2) throw new Error('Unsupported catalog version');

const collection = [...walkCollections(catalog.collections)]
  .find(node => node.palettes?.some(palette => palette.id === 'sonoran-dusk'));
if (!collection?.assets) throw new Error('Collection pack not found');

const pack = await readJson(collection.assets.json);
const palette = pack.colorations.find(item => item.id === 'sonoran-dusk');
if (!palette) throw new Error('Palette not found');

const mode = 'dark'; // Choose 'light' or 'dark'.
const colors = { ...pack.semantic[mode], ...palette[mode] };
const decorativeColors = palette.pop;

console.log(colors.ground, colors.ink, decorativeColors);
```

Each palette supplies its interface colors under `light` and `dark`. The pack's
`semantic.light` and `semantic.dark` supply shared status colors such as error,
warning, success, and information. Preserve those roles when mapping tokens into
your application. `pop` contains labeled decorative colors, shared across both
modes; it is not a substitute for status colors or readable text colors.

### Use CSS

Download the selected collection's `assets.css` file into your project. Load
one pack stylesheet at a time and set `data-theme` and `data-coloration` on the
document root:

```html
<html lang="en" data-theme="dark" data-coloration="sonoran-dusk">
  <head>
    <link rel="stylesheet" href="themes.css">
  </head>
</html>
```

Use properties such as `--ground`, `--card`, `--ink`, and `--line` in your
components. The stylesheet also supplies accent aliases and `--pop-1` onward.
See the [token guide](https://github.com/zevarix/themes/blob/main/docs/THEME_GUIDE.md#understand-the-colors)
for their meanings. Test the specific foreground/background combinations and
states your interface uses; a theme does not guarantee that every possible
color pairing meets a contrast requirement.

## Versions, credit, and contribution

For a ready-to-use snapshot, download an archive from
[Releases](https://github.com/zevarix/themes/releases). Each archive includes a
`release-manifest.json` with the version, exact source commit, and file hashes.
The full archive's `catalog.json` uses paths relative to the catalog for its
bundled assets and offline explorer; resolve those paths against the extracted
catalog's location. Its `urlBase` is `.`. Public project and repository links
remain online. See [releases and compatibility](RELEASES.md) for the archive
layout and verification commands.

GitHub Pages follows `main`, so its catalog and files can change. For a
reproducible integration, vendor the chosen pack files from a reviewed full Git
commit SHA or check out the repository at that commit. Keep the files and
license together. Fetching a historical `catalog.json` alone does **not** pin
its absolute asset URLs: those URLs still point to the live Pages deployment.

Theme data, code, and original documentation use the
[MIT License](https://themes.zevarix.com/LICENSE). Preserve its copyright
and permission notice when redistributing covered files. Keep relevant source
credits too. Hardware names describe independent inspiration and do not imply
official manufacturer color specifications or endorsement. Other supplied
assets may carry their own notices; see
[asset credits](https://themes.zevarix.com/assets/README.md).

Have an idea? [Request a theme](https://github.com/zevarix/themes/issues/new?template=02-theme-request.yml).
Want to make one? Follow the
[contribution guide](https://themes.zevarix.com/CONTRIBUTING.md).

## Maintaining discovery

`node scripts/build-themes.mjs` generates the browse pages, discovery index,
`llms.txt`, and [sitemap](https://themes.zevarix.com/sitemap.xml) alongside
the existing theme assets. `node scripts/build-themes.mjs --check` catches
missing or stale generated files. Add new collections through `collections.json`
and their source packs, then commit the rebuilt outputs.

The generated `browse/` directory, `starter/`, `showcase/`, `workbench/`, `shared/`, `examples/`, and root `catalog.json` cannot
hold source packs. Removing or renaming a collection can leave obsolete browse files; both
build and check reject them and list their paths. Review and remove the listed
files, then rebuild. They are not deleted automatically.

The sitemap lists canonical HTML pages, including collection pages. Explorer
hash selections and palette anchors are states or sections within those pages,
not separate sitemap entries. The build does not invent modification dates or
publish duplicate pages for every light/dark selection.

The optional `showcase` object in `catalog.json` links the public gallery, its
palette-reference/project metadata, and its submission guide. The showcase is
also linked from the browse pages, sitemap, and `llms.txt`. Its featured previews
resolve colors from the same canonical packs. Project screenshots retain their
creator's rights and recorded display permission; the palette MIT license does
not automatically apply to them. See the [showcase guide](SHOWCASE.md).

The optional `workbench` object links the browser editor and its guide. Each palette
then has an `edit` URL using its globally unique palette ID. Editing
changes a browser-local draft; it does not change the authoritative source pack.
Exports retain shared semantic colors, source attribution, and the MIT notice.
See the [workbench guide](WORKBENCH.md) for the export and contribution steps.

The optional `examples.tailwind` object links the runnable Tailwind page (`url`)
and its setup guide (`guideUrl`). The page reuses the starter's generated color
variables and metadata. Its dependencies stay inside `examples/tailwind/`.

`llms.txt` is optional navigation for tools that choose to read it. It does not
grant access, override crawler rules, or promise inclusion in an assistant's
answers. [Google states](https://developers.google.com/search/docs/fundamentals/ai-optimization-guide)
that Google Search does not use `llms.txt` for visibility or rankings. Crawlable,
useful HTML and ordinary links remain the search foundation.

### GitHub Pages and search tools

The canonical public site is `https://themes.zevarix.com/`. GitHub Pages
serves the same repository paths at the new origin. The previous
`https://zevarix.github.io/themes/` address remains a compatibility entry
point through GitHub Pages redirects. Keep existing paths and hash selection
parameters stable.

The dedicated host has its own `robots.txt`, generated alongside the
[sitemap](https://themes.zevarix.com/sitemap.xml). The verified
`zevarix.com` Search Console Domain property covers this subdomain. A maintainer
can optionally add a separate `themes.zevarix.com` Domain property or HTTPS
URL-prefix property for project-level reporting and submit its sitemap. See
Google's [property instructions](https://support.google.com/webmasters/answer/34592)
and [sitemap guide](https://developers.google.com/search/docs/crawling-indexing/sitemaps/build-sitemap).
Sitemap submission is not evidence of indexing or ranking.

### Notify participating search engines

The root IndexNow text file is a deliberately public host-verification
marker. After publishing a reviewed main commit, run from that exact clean
checkout:

    node scripts/notify-indexnow.mjs / /browse/ /workbench/

Select only new or genuinely changed canonical sitemap paths. The command
checks the live ownership file and selected page bytes against the reviewed
checkout before sending one HTTPS request. HTTP 200 acknowledges receipt;
202 means key validation is pending. Neither proves indexing or ranking.
No notification runs as part of a build or release; do not retry an
uncertain request. Record the receipt in the owning issue. Google sitemap
submission remains separate. See the
[official protocol](https://www.indexnow.org/documentation).

Browser-local preferences, favorites and workbench drafts are scoped to their
original web origin. Before a domain migration, export unfinished workbench
palettes as JSON; open that JSON on the new site to resume. No automatic transfer
of local storage is performed. Source palettes, collection IDs and previously
downloaded files are unchanged.

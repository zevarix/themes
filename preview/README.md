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
| [Shared validation](../shared/theme-validation.js) | Pack validation shared by the repository build and browser workbench. |
| [Shared select control](../shared/select-control.css) | Native select sizing and themed indicator across WebKit, Chromium and Firefox. |
| [Shared CSS renderer](../shared/theme-css.js) | Consistent palette aliases and optional-token resets in collection, explorer, and workbench CSS. |
| [Theme workbench](../docs/WORKBENCH.md) | Browser color editing, local drafts, and contribution-ready JSON. |
| [explorer-state.js](explorer-state.js) | Selection URLs, local favorites, isolated palette tokens, and shared contrast calculations. |
| [build-themes.mjs](../scripts/build-themes.mjs) | Builds or checks all registered theme assets, the explorer, and discovery files. |
| [build-preview.mjs](../scripts/build-preview.mjs) | Validates the catalog and embeds the sources. |
| [build-discovery.mjs](../scripts/build-discovery.mjs) | Renders collection pages, the JSON index, sitemap, and agent directory from the validated catalog. |
| [Web starter](../starter/README.md) | Small, editable app demonstrating palette and mode switching without a build step. |
| [build-starter.mjs](../scripts/build-starter.mjs) | Generates the starter's selected colors and metadata from authoritative theme packs. |
| [Published index.html](../index.html) | Generated, self-contained page and offline document. |
| [Browse directory](https://themes.zevarix.com/browse/) | Generated HTML pages for every collection, usable without JavaScript. |
| [catalog.json](https://themes.zevarix.com/catalog.json) | Generated discovery index with palette IDs and public asset URLs. |
| [sitemap.xml](https://themes.zevarix.com/sitemap.xml) | Generated canonical HTML URL list. |
| [llms.txt](https://themes.zevarix.com/llms.txt) | Generated navigation summary for tools that use this convention. |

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

## Check form-control sizing

The shared [single-select stylesheet](../shared/select-control.css) normalizes
the closed control's height without replacing its native HTML select behavior.
The explorer and Workbench embed it; both starter examples load the generated
copy. Set the host's `--select-control-height` to the neighboring text field's
height. Do not rely on padding and min-height alone: native WebKit selects
can render differently from Chromium and Firefox.

For changes to form-control styling, run the real-browser regression check
from a built checkout using an existing Playwright installation with WebKit,
Chromium and Firefox browsers and their platform dependencies:

```sh
PLAYWRIGHT_MODULE=/absolute/path/to/playwright/index.mjs node scripts/check-form-controls.mjs
```

If Playwright is already available through normal Node module resolution, omit
the environment variable. Set `FORM_CONTROL_SCREENSHOTS` to a local directory
to capture the controls. The check opens the actual generated pages from disk,
measures the fields in all three engines at desktop and mobile sizes, exercises
the native selects and verifies the forced-colors fallback. It is a separate
maintainer browser check, not a runtime dependency of the theme library.

## Explore contrast combinations

Below **Try another pair**, **Explore combinations** calculates every unordered
pair of distinct token identities in the current palette and appearance.
Interface, shared status, optional, and numbered pop colors are included.
Different tokens with the same literal color are still distinct; their 1:1
results appear when you choose **All combinations**.

Normal-text AA (4.5:1) is the default. Filter by AAA (7:1), AA large text (3:1),
or all results, search token names, hex values, or pop labels, and restrict to
pairs involving pop colors. Sort by highest/lowest ratio or token name.
The total counts always describe the complete current appearance, while the
result count and pagination reflect your filters. Reversing text/background
changes the roles, not the ratio; the default orientation follows light/dark.

Use the **Explore combinations** shortcut at the top of Contrast to jump to
the table. Select **Try** on a row to load its two tokens into the custom preview, or the
copy icon to copy foreground/background CSS declarations. **Export CSV**
includes every matching row across all pages, with stable token identities,
literal hex values, palette/mode, raw ratio and threshold flags. No source
palette or draft changes. Both the existing checks and these combinations use
the same contrast calculation embedded in the explorer and Workbench.
Thresholds use unrounded ratios; this is a color-pair evaluation, not a full
[WCAG accessibility assessment](https://www.w3.org/WAI/WCAG22/Understanding/contrast-minimum.html).
The explorer works offline and exported standalone previews rebuild the table
with default filters.

## Experiment with palette roles

Select the flask on a contrast-table row, **Experiment with pair** in the
custom preview, or the **Experiment** tab. Choose source colors from the
original or your experiment, then map either or both to existing interface
roles. Presets select the roles used by primary actions, card text or sidebar
text. Custom destinations include all interface tokens in the current mode.
Read the role hints: replacing ink affects text and buttons wherever that
token is used, not just one button. Shared status colors and signature colors
can supply a source value, but are not editable destinations.

Apply records literal source colors and role identities, not dynamic aliases.
See each original/replacement value, restore individual roles, undo the last
50 edits, or reset the selected appearance. **View result** jumps to the
original/experiment specimens, which reuse Compare's component examples with
separate IDs and controls. View them side by side or individually. Normal
browsing, the original catalog and pinned A/B comparison remain unchanged.

The impact panel recalculates the ten component checks and all token-pair
threshold changes at 3, 4.5 and 7. **Explore changed pairs** opens Contrast with
experimental colors selected and affected pairs visible, including failures.
Filter for pairs that gained or lost normal-text AA; compare against original
ratios. The Original/Experiment switch selects the color data for that tab.
Experimental CSS pair copies use literal values and a temporary-experiment
comment; experimental CSV includes original ratios and AA transitions.
Ordinary CSS, palette JSON, shared links and standalone preview exports retain
the original palette.

Overrides and their undo history belong only to the selected palette and
appearance in the current tab. Switch back to resume an experiment; reload
clears it. No saved draft is modified, and no edits are published.

When the experiment is ready, **Continue in Workbench** opens a separate tab
with a review of the original palette identity and the number of overrides in
both appearances. The explicit transfer uses the existing fingerprinted
Workbench JSON, carried in the URL fragment (not sent in the HTTP request).
Workbench removes the fragment and validates the source, roles, credits and
license before offering to replace the current draft. Cancel preserves the
existing draft; a concurrent save from another tab also prevents replacement.
The explorer's temporary experiment remains available in its own tab.

**Download draft JSON** produces the same portable editable copy for offline
use or when a direct link is too large or cannot open a tab. Open that file
with **Open palette JSON** in Workbench. Override provenance is included in the
adaptation notes. Ordinary palette exports still contain the original, not
the experiment.

Run the optional browser regression check with an existing Playwright installation
and its WebKit, Chromium and Firefox browser runtimes:

```sh
PLAYWRIGHT_MODULE=/absolute/path/to/playwright/index.mjs node scripts/check-experiments.mjs
```

The check exercises the actual generated explorer in both desktop and mobile
viewports, including palette isolation, original-only exports, and contrast
regressions. Set `EXPERIMENT_EVIDENCE` to an explicit directory for screenshots
and downloads; otherwise it creates a temporary evidence directory.

## Compare palettes and keep a shortlist

Open **Compare** to start with the current palette in Light (A) and Dark (B).
Choose each side's palette and appearance independently. **Use as A** pins the
current palette and starts a light/dark pair; choose B in the collection tree
or use the labeled A/B selectors. **Swap** exchanges the palette and appearance
together. **Reset comparison** restores the current B palette in light and dark.
The sidebar light/dark control affects the explorer, not the two specimens.
Existing explicit comparison selections persist, and the panels stack on narrow
screens. **Random comparison** rolls two different palettes from the entire
catalog while retaining both appearance settings. The navigator returns to all
palettes to reveal B; saved favorites are unchanged.

Both panels use the same component examples and ten color-pair checks as the
explorer. Their colors are scoped separately, including status colors and
optional tokens. The checks describe individual foreground/background pairs;
they are not a certification of an entire palette or application. In the
Contrast view, the dice next to **Try another pair** chooses two distinct colors
from the current palette's interface, status, and signature tokens. It also
shows low-contrast combinations, so you can explore rather than only see passing
pairs. Both dice tumble through all six faces and settle before applying the
selection. With reduced motion, selection is immediate. While a roll is in
progress, repeat activation is ignored; changing the relevant selection or
view cancels the pending roll. Neither dice modifies theme data.

**Copy link** includes both palette identities, independent appearances, the
explorer's mode, and the current view. The ordinary `collection` and `palette`
parameters still identify B. `compareCollection` and `comparePalette` identify A.
`compareModeA` and `compareModeB` record the individual appearances. Legacy
links between distinct palettes retain their original shared mode.
An unavailable comparison palette is cleared rather than replaced by an
unrelated saved selection. CSS, palette JSON, and collection JSON exports
continue to export the currently browsed palette or its pack.

**Copy CSS** and **Export → Selected palette · CSS** include the selected palette's light
and dark colors, shared status colors, decorative swatches, and aliases. Light
is the default; set `data-theme="dark"` on the root element for dark mode.
The shared CSS renderer keeps aliases consistent with the preview and resets
optional colors that are absent from a mode, so light-only colors cannot leak
into dark mode. The selected palette does not require a `data-coloration`
attribute.

**Export → Platform adapter · ZIP** provides Zensical, Astro + Starlight,
Tailwind CSS and Bootstrap exports of the original selected palette. Choose
both appearances or a fixed Light-only/Dark-only export. Platform integration
files, optional shared appearance assets (both-mode exports only),
source snapshot, original credits and checksums are included. The same action
works in the downloaded standalone preview. See the [platform adapter
guide](../docs/ADAPTERS.md) for setup instructions and provenance details.

Use **Favorite** on a selected palette, then **Favorites** above the
collection tree to browse your shortlist. Search works within that filter.
Favorites are palette identities, not separate light/dark copies. They stay in
this browser and are not uploaded or synced. If browser storage is unavailable,
the shortlist remains usable for the current visit and the explorer explains
that it cannot save it for later. Clearing site data removes stored favorites.

**Export → Standalone preview** embeds the full catalog and the selected A/B
pair, both appearances, explorer mode, and view. It does not embed your favorites list or the Favorites
filter. Opening the file rebuilds those controls from that browser's storage;
local-file storage availability and sharing vary between browsers. Clipboard
restrictions are handled by the existing copy-text dialog.

The generated document has no remote script, stylesheet, or catalog dependency.
All comparison and favorites logic is embedded as classic JavaScript, so it
does not require module loading or a local web server. **Copy link** creates a
public explorer link even when used offline; sharing the HTML file instead
preserves its embedded catalog snapshot.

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

Keep source packs outside the generated `browse/` directory, `starter/`, `showcase/`, `workbench/`, `shared/`, and root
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

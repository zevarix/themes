# Make a palette in the workbench

Use the [live theme workbench](https://themes.zevarix.com/workbench/) or
open `workbench/index.html` in an extracted release to design offline. Both let
you adapt any palette in the collection, try its colors in a live interface,
and download JSON or CSS. Reopen the JSON to continue editing, or use the CSS
directly in a website.

An export is a starting point for your own project or a contribution for review.
Downloading it does not submit a pull request or publish a theme. If you would
rather describe an idea for someone else to build, use
[Request a theme](https://github.com/zevarix/themes/issues/new?template=02-theme-request.yml).
A description is enough; exact colors are optional.

## Start with a palette

1. Open the [live workbench](https://themes.zevarix.com/workbench/) or
   open `workbench/index.html` in your browser from the extracted release.
2. Choose a collection and starting palette, then select **Start from this
   palette**. The workbench copies that palette into your draft.
3. Give your version a **Palette name** and **Palette ID**. Use a new ID such as
   `soft-moss`: lowercase letters and digits separated by single hyphens. It
   must differ from every existing palette ID in the starting pack.
4. Add optional **Inspiration** and **Your adaptation notes**. Inspiration
   describes the idea behind the design. Adaptation notes explain your changes
   and can include your preferred credit and relevant reference links.

The original source note and links to collection credits remain attached to
the export. Your notes add to them. Loading a palette creates an editable copy;
the published collection only changes through a reviewed repository
contribution.

## Continue a palette experiment

In the explorer's Experiment tab, apply your desired overrides in either or
both appearances. **Continue in Workbench** opens a new editor tab with the
existing editable palette format, including the original source fingerprint,
literal color values, and an adaptation note recording the replaced roles and
source tokens. The original catalog, signature colors, and locked shared
semantic colors stay unchanged.

Review the source and the light/dark override counts. **Open experiment**
replaces the current editor and saved draft only after confirmation; **Keep
editing** preserves them. If another tab changes the saved draft during
review, Workbench refuses to replace it. An accepted transfer starts a fresh
undo history, with the original palette still available through **Reset edits**.

For offline work, or if the transfer link is too large, choose **Download
draft JSON** in Experiment and open it using **Open palette JSON** in Workbench.
Both routes carry the same validated version-2 editable palette. A source
fingerprint mismatch prevents the transfer. The direct link payload is removed
before review; save a portable JSON copy when you want to keep the result.

## Shape both modes

Use the light and dark controls to edit and preview each mode. Each has its own
interface colors for surfaces, text, borders, navigation, and controls. The
[token guide](THEME_GUIDE.md#understand-the-colors) explains their roles. Review
both modes as complete designs: changing a light color does not automatically
choose its dark counterpart.

Enter a hex value such as `#668a53` or `#abc`, or use the color picker. Each
**pop** swatch has a descriptive label and a color; you can add or remove
swatches, but keep at least one. Pop colors are decorative and shared by both
modes.

The pack's error, warning, success, and information colors are shown as shared
status colors and stay locked to the starting pack. They are preserved in the
download. Changing these colors belongs in a separate pack-level contribution
because it affects every palette that uses that pack.

### Undo and redo edits

Choose **Undo** or **Redo** above **Name & story** to step through your last 50
edits in this tab. Typing in one field is grouped until you leave or commit
the field. Choosing a color with the picker counts as one edit. History also
covers adding or removing a swatch, unfinished values, and **Reset edits**.
Making a new edit after Undo starts a new history from that point.

Outside input fields, the sample workspace, and confirmation dialogs, use
**Ctrl+Z** (macOS **Cmd+Z**) to undo and **Ctrl+Shift+Z** (macOS
**Cmd+Shift+Z**) to redo. **Ctrl+Y** also redoes an edit. Inside a text field
you can use the browser’s own text-editing shortcuts or click the workbench
buttons for a whole edit.

Undo and Redo update the preview and autosave through the usual saved-draft
checks. Reloading, opening a JSON export, or starting from a different palette
begins a fresh history. Download JSON to keep a version you can open again.

### Resolve feedback before downloading

Missing names, invalid IDs, incomplete colors, and other data problems appear
beside their fields. **Review errors** helps you find the fields to fix. If you
clear or mistype a color while editing, the preview keeps a valid color while
the field retains your input. The download is unavailable until all validation
errors are resolved.

The workbench and repository build use the same palette validation rules.
Passing them means the data has the required structure and valid color values.
It does not establish accessibility for an entire application. Inspect text,
controls, focus states, and status messages in their actual context, with
non-color cues where needed. Review the
[theme checklist](THEME_GUIDE.md#review-a-theme-in-use) before contributing.

### Explore contrast combinations

Below the ten light/dark sample checks, **Explore combinations** enumerates
every distinct token pair for the selected appearance. The table uses the
same calculation as the theme explorer, and uses the current draft's last
valid preview values while any color field is unfinished.

Filter by normal-text AA (4.5:1), AAA (7:1), large-text AA (3:1), or all pairs.
Search token names, hex values or swatch labels, restrict to pop colors, sort,
and reverse text/background direction. **Try** opens a larger specimen without
editing the draft. The selected pair follows valid edits in that appearance.
CSV exports contain all matching rows, marked as draft preview data with the
source palette and draft ID. They are not portable palette JSON exports.

Threshold checks use unrounded ratios; these results are advisory, not an
accessibility certification. The normal palette validation rules still govern
JSON and CSS downloads.

## Keep and resume your draft

The workbench keeps one draft in this browser. When local storage is available,
it automatically saves your edits, including unfinished fields, and resumes
them when you return. The save status tells you whether the draft was stored
successfully. It is best-effort browser storage, so clearing site data,
changing browsers or devices, or using a private session may make the draft
unavailable.

Opening a link to a different starting palette does not silently replace an
existing draft. Choose **Start from this palette** to replace it, or **Reset
edits** to return to the draft's starting palette. The workbench asks before
discarding edits. Read that confirmation and download a valid copy first if
you want to keep the current design.

Drafts are versioned. If a saved draft is unreadable, belongs to an unsupported
version, or no longer matches its source palette, the workbench explains the
problem instead of silently applying it to different data. If storage is
blocked or full, editing remains available for the current page session, but
you should not rely on resuming later.

Your edits stay in the browser until you choose to download or share them.
There is no account or cloud draft sync. Choose **Download JSON** for a portable,
editable copy. CSS exports are useful in websites, but cannot restore an
editable workbench draft.

### Reopen an exported palette

1. Select **Open palette JSON** and choose a `.themes.json` file previously
   downloaded from the workbench or the explorer's experiment transfer. The
   file is read locally, without an upload.
2. Review the palette name, ID, original collection, modes, and swatch count.
   Read any compatibility warning before continuing.
3. Select **Open palette** to replace the current editor and saved draft, or
   **Keep editing** to cancel. Download the current JSON or protected saved data
   first if you want to keep either version.
4. Continue editing both modes, names, inspiration, adaptation notes, and
   swatches. Download JSON again when you want another portable copy.

The importer supports the workbench's own version-2, single-palette exports,
up to **1 MiB**. It does not open arbitrary collection packs, DTCG token files,
CSS, or the raw recovery file produced by **Download saved data**. It checks
the original source identity, shared status colors, complete license, and
metadata before opening a file. Repeated open/export cycles preserve the
palette data and credits without appending the same adaptation note again.

New exports include a source fingerprint in `workbench.source.signature`.
If the original palette is unavailable or its source has changed, the
workbench explains the mismatch and leaves the file, current editor, and
saved draft intact. Version-2 exports require this fingerprint. Version-1
exports need their original application snapshot; see the
[migration guide](MIGRATION_V2.md).

Malformed JSON, duplicate fields, unsupported versions, and changes to locked
metadata are rejected without replacing your draft. If another tab changes
the saved draft while the confirmation is open, opening is cancelled so you
can review that newer save before trying again.

## Understand the download

When the draft is valid, use **Download JSON** to save it. The filename uses
your palette ID, such as `soft-moss.themes.json`. It follows the repository's
complete pack format and contains one entry in `colorations`.

| In the file | What it contains |
| --- | --- |
| `colorations[0]` | Your new `id`, display `label`, optional inspiration, light and dark colors, and named pop swatches. |
| `colorations[0].source` | The original source note, stable palette link resolving current collection credits, and adaptation notes. |
| `semantic` | Both original shared status-color modes, unchanged. |
| Pack defaults | `defaultColoration` set to your new ID and the starting pack's `defaultTheme`. |
| `workbench.source` | The original repository, global palette ID, pack version, stable palette link, source notes, and content fingerprint. |
| `workbench.adaptation` and `workbench.license` | Your adaptation notes and the original MIT notice, including its full text. |

The export starts as a new pack at version `1.0.0`, with a pack name derived
from your palette ID. These fields make it usable as a complete pack; they do
not change the original collection's name, version, or defaults. Keep the
license notice and provenance when redistributing the file. Preserve other
authors' credit and only add references or material you have permission to
contribute.

## Use your palette as CSS

Choose **Copy CSS** or **Download CSS** once the draft is valid. Both produce
the same stylesheet, including light and dark interface colors, the source
pack's shared status colors, numbered pop colors, and the existing `--accent`,
`--accent-hover`, and `--accent-soft` aliases. The browser and repository build
use one shared CSS renderer.

The filename follows the palette ID, such as `soft-moss.css`. Put it beside your
HTML file, load it in the head, and set the palette and mode on the root element:

```html
<!doctype html>
<html lang="en" data-coloration="soft-moss" data-theme="light">
  <head>
    <meta charset="utf-8">
    <link rel="stylesheet" href="soft-moss.css">
  </head>
  <body>Your page content</body>
</html>
```

Use its variables in your own stylesheet:

```css
body {
  background: var(--ground);
  color: var(--ink);
}

.card {
  background: var(--card);
  border: 1px solid var(--line);
}
```

Set `data-theme="dark"` to switch modes. Both modes are already in the CSS;
the workbench's current preview mode does not restrict the export. The
[integration guide](INTEGRATION.md) and [plain web starter](../starter)
show more ways to use the variables.

The stylesheet header identifies the palette as an adaptation. It includes
original source references, original and edited inspiration, adaptation notes,
and the complete MIT notice. The original source link documents where the
palette began; your accompanying JSON records the edited values.

If clipboard access is unavailable or denied, the workbench shows selectable
CSS and keeps **Download CSS** available. It reports a successful copy only
after the browser confirms it. Keep the JSON file as well: copying or
downloading CSS does not replace your editable backup.

## Export for a docs generator or CSS framework

Once the draft is valid, choose **Platform adapter · ZIP** to package your
adapted palette for any of the 10 supported platforms (**Zensical**, **Astro +
Starlight**, **Tailwind CSS**, **Bootstrap**, **USWDS**, **Foundation for
Sites**, **UIkit**, **Materialize**, **Bulma**, and **Primer**). Choose both
appearances or fixed light/dark mode, preview any generated file before
downloading, and download a verified ZIP containing the platform files,
integration guide, `LICENSE`, `SOURCE-CREDITS.md`, `CREDITS.md` (with your
adaptation notes), `manifest.json`, and your reopenable workbench `source.json`.
See the [platform adapter guide](ADAPTERS.md) for target versions and host setup.

## Contribute your design

You can share the idea and ask for help through a
[theme request](https://github.com/zevarix/themes/issues/new?template=02-theme-request.yml)
or [Discussions](https://github.com/zevarix/themes/discussions). Include the
starting collection and palette, describe what you changed, and show both
modes. You do not need to submit a pull request yourself.

To prepare a pull request, follow the fork and branch steps in
[Contributing](../CONTRIBUTING.md#make-your-first-change), then choose the path
that fits your contribution.

### Add the palette to its existing source pack

1. Find the original palette by `workbench.source.palette` using the
   stable palette link or [collection directory](../COLLECTIONS.md). Open its
   current `themes.json` and your downloaded file in a text editor.
2. Copy the single object inside the download's `colorations` array into the
   current pack's `colorations` array. Preserve the entire object, including its
   `source` text. JSON array items are separated by commas.
3. Check that the new ID is still globally unique in the current catalog; someone may have
   added a palette since you started. Keep all existing palette entries, pack
   defaults, shared `semantic` colors, and existing metadata.
4. Update the pack's README with the new palette, inspiration, and original and
   adaptation credits. Keep the repository's MIT notice. Use the downloaded
   provenance record when checking source links and attribution, and carry
   relevant additional details into the README or PR notes.
5. Update affected palette counts, build, and review as described below.

**Do not replace the existing pack with the downloaded file.** The download
contains only your new palette. Replacing a source pack would remove its other
palettes and could change its shared settings. The export's `workbench` record
describes that one adaptation; keep its provenance with the contributed
palette's source note and README rather than replacing pack-wide metadata.
Keep the original download as a reference while preparing the contribution.

If you intend to improve an existing palette instead of adding a new one,
explain that in the issue or PR and preserve the existing palette's stable ID.
Apply the intended changes to that entry using the
[theme guide](THEME_GUIDE.md); the workbench's export uses a new ID.

### Start a new pack or collection

1. For a substantial new collection, discuss its fit in an issue or Discussion
   first. A new pack can begin with one palette.
2. Create an appropriate folder, such as `editorial/paper/`, and place your
   download there as `themes.json`.
3. Review the pack's `name`, `description`, version, and defaults for its new
   home. Keep both semantic modes, the palette, source credits, and the
   `workbench` provenance and MIT notice.
4. Add a `README.md` describing the pack, palette IDs, use, inspiration, credits,
   and any limitations. Carry forward the relevant credits from the original
   collection README linked in the export, as well as your adaptation credit.
5. Register its source path in the repository's `collections.json`. Follow the
   complete [collection example](THEME_GUIDE.md#add-a-collection-or-subcollection)
   to add a new branch or extend an existing one.

Merely placing a JSON file in a folder does not add it to the catalog. The
registration lets the build include it in the explorer and generated files.

### Build, review, and submit

With Node.js 24 or newer, run from the repository root:

```sh
node scripts/build-themes.mjs
node scripts/build-themes.mjs --check
```

Open the generated root `index.html` and find your palette. Review light and
dark modes, the component examples, and intended color pairs. Resolve any
validation errors, describe remaining design limitations, and include
screenshots of both modes.

Commit the source data, documentation, and generated outputs together. Open a
pull request with the collection path, palette ID, inspiration, original
credits, adaptation details, and checks you actually ran. Link the theme
request if there is one. Maintainers review the contribution before it becomes
part of the published collection.

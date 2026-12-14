# Changelog

This file records changes to the released theme collection and its tools.
See [releases and compatibility](docs/RELEASES.md) for the version policy and
[GitHub Releases](https://github.com/zevarix/themes/releases) for downloadable
archives and their exact source revisions.

## 2.0.0

- Establish a canonical Technology hierarchy, globally unique stable palette IDs, searchable classification tags, and the v2 discovery/Workbench contracts. See the [migration guide](docs/MIGRATION_V2.md).

- Add five original developer-terminal colorations in Technology → Terminals, with complete light and dark interface roles and decorative swatches.

- Export palettes for Zensical, Starlight, Tailwind and Bootstrap through the explorer or CLI, with both-mode and fixed-appearance bundles and source provenance.
- Transfer experiments into the Workbench as a validated editable palette, with protected draft review and offline JSON; explore all contrast combinations in the current valid draft preview.

- Experiment with reversible interface-role overrides from contrast pairs, inspect original and experimental specimens, and evaluate all affected contrast combinations without editing the catalog.

- Normalize native single-select heights and indicators across browsers in the explorer, Workbench and starter examples using one reusable stylesheet.

- Explore every contrast token pair in the selected appearance, with threshold/search/pop filters, orientation, sorting, pagination, custom preview, token CSS copy and CSV export.

- Add a shared animated six-face dice icon to explore random contrast token pairs and random palette comparisons without changing appearance settings or theme data; respect reduced motion.

- Start new comparisons with the current palette in light and dark, and support independent appearance controls, swap, reset, and exact shared/offline comparisons.

- Share the explorer's two-button Light/Dark selector stylesheet with consuming applications, including a sliding indicator and reduced-motion/forced-colors handling.
- Add Mixing Room, an original audio-equipment coloration.
- Add Arcade Midnight, an original light/dark slate and cyan coloration for Arcade Builders, with a fixed midnight navigation surface.
- Keep explorer CSS exports consistent with generated collection CSS in both
  modes, including the accent mixture and resets for absent optional tokens.
- Repair the Style Dictionary example's transitive dependency chain and check
  both examples for moderate-or-higher dependency advisories in CI. Schedule
  Dependabot npm updates for both examples alongside GitHub Actions updates.

## 1.1.0

This release adds palette editing and reusable exports, with the workbench and
compiled Tailwind example included in the full download.

- Undo and redo workbench edits across palette details, both interface modes,
  and signature swatches. Group continuous color-picker changes and field
  edits, preserve unfinished values and their last valid previews, and keep
  native text editing and cross-tab draft protection intact. Resetting the
  current palette is reversible; a new or imported palette begins a fresh
  editing history.
- Include the self-contained workbench, its guide, and the compiled Tailwind
  example with required license notices in the complete release archive.
  Keep the standalone starter download focused on the plain web example.
- Reopen a workbench JSON export with a preview and replacement confirmation,
  preserving editable colors, notes, swatches, credits, and license. Check
  source compatibility and keep existing drafts when a file cannot be opened
  or another tab saves during review.
- Copy or download a custom workbench palette as CSS with both modes, shared
  status colors, decorative swatches, aliases, and full adaptation credits.
  Reuse the repository's CSS renderer and offer selectable text when clipboard
  access is unavailable.
- Generate DTCG 2025.10 color-token exports for every source pack and selected
  explorer palette, with provenance and a pinned Style Dictionary consumer
  that checks the actual generated colors and aliases.
- Add a Tailwind CSS 4.3.5 example using the generated theme variables, with
  palette and mode switching, a working sample form, pinned dependencies, and
  build tests. Refine its copy, icons, keyboard states, and reduced-motion
  interaction feedback.
- Add a browser workbench for adapting any palette, with light/dark interface
  colors, named decorative swatches, and the starting pack's locked status colors.
- Keep a versioned local draft when browser storage is available, with resume,
  validation feedback, and confirmation before replacing or resetting edits.
- Download a validated one-palette JSON pack with original source notes,
  collection credit links, adaptation notes, provenance, and the complete MIT
  notice. Add a guide for reviewing the design and contributing it to an
  existing or new pack.
- Add a public showcase with credited palette selections, light/dark specimens,
  and a place for reviewed community projects. Project entries start empty.
- Extend Show and tell with optional showcase permission and creator credit,
  plus guidance for submissions, curation, corrections, and removal.
- Compare two palettes from any collections using the same component samples
  and color-pair checks, with a shared light/dark mode and a shareable pair URL.
- Pin a palette while browsing alternatives, select either side directly, and
  swap the pair. Comparison panels stack on narrow screens.
- Keep a browser-local favorites shortlist with search and a session-only
  fallback when storage is unavailable.
- Preserve comparison selections in standalone HTML exports while excluding
  personal favorites from the exported document.

## 1.0.0

The first complete release brings the palette collection, explorer, and a small
working starter together in versioned downloads.

### Collection and explorer

- 121 palettes across Gaming, Nature, Materials, and Retro, with 242 light/dark
  combinations in 46 source packs.
- Shared interface and status token roles, original JSON, generated CSS, and SVG
  swatch sheets.
- A searchable collection tree, live workspace and component previews, token
  inspection, specific color-pair contrast checks, and CSS/JSON exports.
- A self-contained HTML explorer that also opens offline.
- Crawlable collection pages, a public JSON catalog, sitemap, and concise tool
  directory.

### Start building

- A small HTML/CSS/JavaScript starter using Sonoran Dusk and NES, with palette
  and light/dark switching, a responsive layout, and working sample controls.
- Starter colors generated from the authoritative packs, including each pack's
  shared status colors.
- A practical integration guide covering CSS use, token roles, JSON consumers,
  license notices, and version pinning.

### Downloads and community

- Reproducible complete and starter ZIP archives with per-file release
  manifests, exact source revisions, and published archive checksums.
- A release catalog whose asset references resolve within the extracted
  snapshot.
- A compatibility policy for palette IDs, collection paths, tokens, and exports.
- Contribution and theme-design guides, a request-a-theme issue form, bug and
  feature forms, a pull request template, and community support policies.

Gaming palette work is credited to Wren. Nature, Materials, and Retro Audio are
original Zevarix Themes palettes developed with ChatGPT. See the included
collection documentation and asset credits for provenance and notices.

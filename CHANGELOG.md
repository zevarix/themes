# Changelog

This file records changes to the released theme collection and its tools.
See [releases and compatibility](docs/RELEASES.md) for the version policy and
[GitHub Releases](https://github.com/zevarix/themes/releases) for downloadable
archives and their exact source revisions.

## Unreleased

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

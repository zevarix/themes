# Paper & print

**Four original palettes · Eight light/dark combinations**

Archival drafting vellum, unbleached cotton rag stock, mineral folio plates,
and quiet studio paper. Paper & print brings editorial and technical print
traditions into balanced light and dark interface palettes. Find this pack
under **Materials → Paper & print** in the explorer.

**[Try Drafting Vellum](https://themes.zevarix.com/#palette=drafting-vellum&mode=light&view=workspace)** · [Materials](../README.md) · [All themes](../../README.md)

[![Paper & print palettes: Drafting Vellum, Letterpress Linen, Verdigris Folio, and Paper Studio, with light and dark interface colors and four decorative swatches each](preview.svg)](preview.svg)

## Choose a palette

| Palette | ID | Color story | Preview |
| --- | --- | --- | --- |
| Drafting Vellum | `drafting-vellum` | Blueprint-tinted vellum surfaces, deep Prussian navigation rail, and machined brass accents; midnight cyanotype workspace in dark mode. | [Light](https://themes.zevarix.com/#palette=drafting-vellum&mode=light&view=workspace) · [Dark](https://themes.zevarix.com/#palette=drafting-vellum&mode=dark&view=workspace) |
| Letterpress Linen | `letterpress-linen` | Unbleached cotton rag stock, iron-gall espresso typography, and Venetian vermilion accents; warm archival slate in dark mode. | [Light](https://themes.zevarix.com/#palette=letterpress-linen&mode=light&view=workspace) · [Dark](https://themes.zevarix.com/#palette=letterpress-linen&mode=dark&view=workspace) |
| Verdigris Folio | `verdigris-folio` | Cool mineral limestone paper, deep slate-teal ink, and oxidized verdigris accents; deep folio slate in dark mode. | [Light](https://themes.zevarix.com/#palette=verdigris-folio&mode=light&view=workspace) · [Dark](https://themes.zevarix.com/#palette=verdigris-folio&mode=dark&view=workspace) |
| Paper Studio | `paper-studio` | Warm archival paper surfaces, crisp graphite ink, and restrained neutral controls; deep charcoal studio surfaces in dark mode. | [Light](https://themes.zevarix.com/#palette=paper-studio&mode=light&view=workspace) · [Dark](https://themes.zevarix.com/#palette=paper-studio&mode=dark&view=workspace) |

## Files and defaults

| File | Use |
| --- | --- |
| [themes.json](themes.json) | Canonical colors, palette IDs, and inspiration notes. |
| [themes.css](themes.css) | Ready-to-use CSS custom properties for all four palettes. |
| [preview.svg](preview.svg) | Shareable overview of the light and dark designs. |

**Default:** Drafting Vellum (`drafting-vellum`), **light** mode.

**Data version:** `1.0.0` · **Pack name:** `materials-paper-colorations`.

## Use a palette

Copy `themes.css` beside your HTML file. Load one pack's stylesheet at a time
and set the palette and mode on the document root:

```html
<html lang="en" data-theme="light" data-coloration="drafting-vellum">
  <head>
    <link rel="stylesheet" href="themes.css">
  </head>
</html>
```

Use the shared tokens in your components:

```css
body { background: var(--ground); color: var(--ink); }
.card { background: var(--card); border: 1px solid var(--line); }
.button { background: var(--ink); color: var(--on-ink); }
.button:hover { background: var(--ink-hover); }
.decoration { background: var(--pop-1); }
```

Set `data-coloration="letterpress-linen"`, `verdigris-folio`, or `paper-studio`
to switch palettes, and `data-theme="dark"` for dark mode.

## Measured contrast

Lowest ratio among the explorer's ten built-in text pairs in each mode:

| Palette | Light | Dark |
| --- | --- | --- |
| Drafting Vellum | 5.92:1 | 7.84:1 |
| Letterpress Linen | 5.92:1 | 7.51:1 |
| Verdigris Folio | 5.92:1 | 7.84:1 |
| Paper Studio | 5.92:1 | 7.84:1 |

These are rounded measurements of the ten built-in text pairs. Review decorative
colors and any other combinations in your own interface; this is not a claim of
complete interface accessibility.

## Credit and contribution

**Original Zevarix Themes palettes.** Released under the
[MIT License](../../LICENSE). These colors interpret archival paper and print
finishes; the pack contains flat colors and no texture assets.

To add a palette, read [Contributing](../../CONTRIBUTING.md) and the
[theme guide](../../docs/THEME_GUIDE.md). Edit `themes.json`, update this guide,
and run from the repository root:

```sh
node scripts/build-themes.mjs
node scripts/build-themes.mjs --check
```

Review both modes and include the regenerated CSS, SVG, and explorer with the
change.

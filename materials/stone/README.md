# Stone

**Four original palettes · Eight light/dark combinations**

Mineral blue, warm limestone, volcanic basalt, and Nordic porcelain offer four
distinct mineral finishes. Slate is crisp and cool; Travertine brings sand,
cream, and a quiet olive vein; Basalt & Terracotta pairs sunlit caliche stone
with kiln clay and dark basalt; Glacier & Cobalt frames deep cobalt ink in
porcelain mist. Find this pack under **Materials → Stone** in the explorer.

**[Try Slate](https://themes.zevarix.com/#palette=slate&mode=light&view=workspace)** · [Materials](../README.md) · [All themes](../../README.md)

[![Stone palettes: Slate, Travertine, Basalt & Terracotta, and Glacier & Cobalt, with light and dark interface colors and four decorative swatches each](preview.svg)](preview.svg)

## Choose a palette

| Palette | ID | Color story | Preview |
| --- | --- | --- | --- |
| Slate | `slate` | Pale blue-gray surfaces, deep blue navigation, and mineral violet accents; cool layered shadows in dark mode. | [Light](https://themes.zevarix.com/#palette=slate&mode=light&view=workspace) · [Dark](https://themes.zevarix.com/#palette=slate&mode=dark&view=workspace) |
| Travertine | `travertine` | Sandy cream surfaces and light olive navigation; warm limestone lettering against earthy dark surfaces. | [Light](https://themes.zevarix.com/#palette=travertine&mode=light&view=workspace) · [Dark](https://themes.zevarix.com/#palette=travertine&mode=dark&view=workspace) |
| Basalt & Terracotta | `basalt-terracotta` | Sunlit caliche limestone surfaces, deep volcanic basalt ink, and kiln terracotta details; warm charred obsidian in dark mode. | [Light](https://themes.zevarix.com/#palette=basalt-terracotta&mode=light&view=workspace) · [Dark](https://themes.zevarix.com/#palette=basalt-terracotta&mode=dark&view=workspace) |
| Glacier & Cobalt | `glacier-cobalt` | Mineral porcelain surfaces, brushed frost panels, and architectural cobalt ink; midnight polar slate in dark mode. | [Light](https://themes.zevarix.com/#palette=glacier-cobalt&mode=light&view=workspace) · [Dark](https://themes.zevarix.com/#palette=glacier-cobalt&mode=dark&view=workspace) |

Slate's decorative swatches suggest cleft blue, iron shadow, silver bloom, and
mineral violet. Travertine brings pore cream, limestone white, ochre grain,
and an olive vein. Their accents remain constant across light and dark modes.

## Files and defaults

| File | Use |
| --- | --- |
| [themes.json](themes.json) | Canonical colors, palette IDs, and inspiration notes. |
| [themes.css](themes.css) | Ready-to-use CSS custom properties for both palettes. |
| [preview.svg](preview.svg) | Shareable overview of the light and dark designs. |

**Default:** Slate (`slate`), **light** mode.

**Data version:** `1.0.0` · **Pack name:** `materials-stone-colorations`.

## Use a palette

Copy `themes.css` beside your HTML file. Load one pack's stylesheet at a time
and set the palette and mode on the document root:

```html
<html lang="en" data-theme="light" data-coloration="slate">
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

Set `data-coloration="travertine"` for Travertine and `data-theme="dark"` for
dark mode. The CSS works without a build step in the consuming application.

For JSON consumers, choose a `colorations` entry, combine its `light` or `dark`
object with `semantic` for the same mode, and read the decorative colors from
`pop`. Each palette has 20 interface tokens per mode and four pop colors; each
semantic mode has 12 status tokens. See the
[token guide](../../docs/THEME_GUIDE.md#understand-the-colors) for their roles.

## Measured contrast

Lowest ratio among the explorer's ten built-in text pairs in each mode:

| Palette | Light | Dark |
| --- | --- | --- |
| Slate | 5.92:1 | 7.84:1 |
| Travertine | 5.92:1 | 6.97:1 |
| Basalt & Terracotta | 5.92:1 | 7.35:1 |
| Glacier & Cobalt | 5.92:1 | 7.84:1 |

Across this pack, the additional solid-text checks have a lowest ratio of
**4.83:1**, and the preview's 80%-opacity placeholders have a lowest ratio of
**4.80:1**. These are rounded measurements of specific pairs. The
[Materials contrast notes](../README.md#measured-contrast) list the full scope,
including surfaces, navigation, hover states, validation text, and selected
control boundaries. Review decorative colors and any other combinations in
your own interface; this is not a claim of complete interface accessibility.

## Credit and contribution

**Original Zevarix Themes palettes, developed with ChatGPT.** Released under
the [MIT License](../../LICENSE). These colors interpret stone finishes; the
pack contains flat colors and no texture assets.

To add a palette, read [Contributing](../../CONTRIBUTING.md) and the
[theme guide](../../docs/THEME_GUIDE.md). Edit `themes.json`, update this guide,
and run from the repository root:

```sh
node scripts/build-themes.mjs
node scripts/build-themes.mjs --check
```

Review both modes and include the regenerated CSS, SVG, and explorer with the
change.

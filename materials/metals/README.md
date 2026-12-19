# Metals

**Three original palettes · Six light/dark combinations**

Satin silver, weathered copper, and anodized titanium meet in three contrasting
metal finishes. Brushed Aluminum feels clear and precise; Aged Copper balances
warm blush with green patina; Titanium Caliper pairs cool bead-blasted titanium
with a matte spruce-slate instrument rail and brass ticks. Find this pack under
**Materials → Metals** in the explorer.

**[Try Brushed Aluminum](https://themes.zevarix.com/#palette=brushed-aluminum&mode=light&view=workspace)** · [Materials](../README.md) · [All themes](../../README.md)

[![Metal palettes: Brushed Aluminum, Aged Copper, and Titanium Caliper, with light and dark interface colors and four decorative swatches each](preview.svg)](preview.svg)

## Choose a palette

| Palette | ID | Color story | Preview |
| --- | --- | --- | --- |
| Brushed Aluminum | `brushed-aluminum` | Satin silver surfaces, light blue navigation, and graphite lettering; clean blue shadows in dark mode. | [Light](https://themes.zevarix.com/#palette=brushed-aluminum&mode=light&view=workspace) · [Dark](https://themes.zevarix.com/#palette=brushed-aluminum&mode=dark&view=workspace) |
| Aged Copper | `aged-copper` | Copper blush surfaces and deep verdigris navigation; green oxide shadows with pale patina lettering in dark mode. | [Light](https://themes.zevarix.com/#palette=aged-copper&mode=light&view=workspace) · [Dark](https://themes.zevarix.com/#palette=aged-copper&mode=dark&view=workspace) |
| Titanium Caliper | `titanium-caliper` | Cool mineral-titanium surfaces, matte spruce-slate instrument rail, and vernier brass accents; dark optical bench chassis in dark mode. | [Light](https://themes.zevarix.com/#palette=titanium-caliper&mode=light&view=workspace) · [Dark](https://themes.zevarix.com/#palette=titanium-caliper&mode=dark&view=workspace) |

Brushed Aluminum's decorative swatches suggest satin metal, a burnished edge,
a cold reflection, and a graphite fastener. Aged Copper moves through bare
copper, oxide green, patina mint, and deep oxidation. These four-color accents
remain constant across modes.

## Files and defaults

| File | Use |
| --- | --- |
| [themes.json](themes.json) | Canonical colors, palette IDs, and inspiration notes. |
| [themes.css](themes.css) | Ready-to-use CSS custom properties for both palettes. |
| [preview.svg](preview.svg) | Shareable overview of the light and dark designs. |

**Default:** Brushed Aluminum (`brushed-aluminum`), **light** mode.

**Data version:** `1.0.0` · **Pack name:** `materials-metals-colorations`.

## Use a palette

Copy `themes.css` beside your HTML file. Load one pack's stylesheet at a time
and set the palette and mode on the document root:

```html
<html lang="en" data-theme="light" data-coloration="brushed-aluminum">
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

Set `data-coloration="aged-copper"` for Aged Copper and `data-theme="dark"`
for dark mode. The CSS works without a build step in the consuming application.

For JSON consumers, choose a `colorations` entry, combine its `light` or `dark`
object with `semantic` for the same mode, and read the decorative colors from
`pop`. Each palette has 20 interface tokens per mode and four pop colors; each
semantic mode has 12 status tokens. See the
[token guide](../../docs/THEME_GUIDE.md#understand-the-colors) for their roles.

## Measured contrast

Lowest ratio among the explorer's ten built-in text pairs in each mode:

| Palette | Light | Dark |
| --- | --- | --- |
| Brushed Aluminum | 5.92:1 | 7.84:1 |
| Aged Copper | 5.92:1 | 7.30:1 |
| Titanium Caliper | 5.92:1 | 7.84:1 |

Across this pack, the additional solid-text checks have a lowest ratio of
**4.89:1**, and the preview's 80%-opacity placeholders have a lowest ratio of
**4.73:1**. These are rounded measurements of specific pairs. The
[Materials contrast notes](../README.md#measured-contrast) list the full scope,
including surfaces, navigation, hover states, validation text, and selected
control boundaries. Review decorative colors and any other combinations in
your own interface; this is not a claim of complete interface accessibility.

## Credit and contribution

**Original Zevarix Themes palettes, developed with ChatGPT.** Released under
the [MIT License](../../LICENSE). These colors interpret metal finishes; the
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

# Panasonic colorations

**1 palette** inspired by Panasonic gaming hardware, with light and dark
modes: **2 light/dark combinations**. Find this pack under
**Gaming → Consoles → Panasonic** in the explorer.

**[Try the default palette](https://zevarix.github.io/themes/#collection=gaming%2Fconsoles%2Fpanasonic&palette=threedo&mode=light&view=workspace)** · [Gaming overview](../../README.md) · [System index](../../SYSTEMS.md) · [All manufacturers](../README.md)

[![Panasonic palettes: light and dark interface colors with decorative pop swatches](preview.svg)](preview.svg)

## Files and defaults

| File | Use |
| --- | --- |
| [themes.json](themes.json) | Canonical colors, palette IDs, labels, and inspiration notes. |
| [themes.css](themes.css) | Ready-to-use CSS custom properties for every palette in this pack. |
| [preview.svg](preview.svg) | Downloadable overview of the pack's light and dark colors. |

**Default:** 3DO (`threedo`), **light** mode.

**Data version:** `1.0.0` · **Pack name:** `gaming-consoles-panasonic-colorations`.

## Use a palette

Copy `themes.css` beside your HTML file, then select the mode and palette on the
document root. Load one pack's stylesheet at a time.

```html
<html lang="en" data-theme="light" data-coloration="threedo">
  <head>
    <link rel="stylesheet" href="themes.css">
  </head>
</html>
```

Use the shared token names in your components:

```css
body { background: var(--ground); color: var(--ink); }
.card { background: var(--card); border: 1px solid var(--line); }
button { background: var(--accent); color: var(--on-ink); }
button:hover { background: var(--accent-hover); }
.decoration { color: var(--pop-1); }
```

Select the ID from the table below with `data-coloration`, and switch
`data-theme` between `light` and `dark`. The files work without a build step or
runtime dependencies.

For JSON consumers, select an entry from `colorations`, combine its `light` or
`dark` object with `semantic` for the same mode, and read decorative swatches
from `pop`. Every palette supplies 20 interface tokens per mode and four pop
colors; each semantic mode supplies 12 status tokens. See the shared
[token reference](../README.md#interface-tokens) for roles and CSS aliases.

## Palette IDs

| ID | Palette |
| --- | --- |
| `threedo` | 3DO |

## Hardware inspiration

The `threedo` palette specifically interprets the **Panasonic R.E.A.L. 3DO FZ-1**
described in its source note. Its manufacturer placement follows that model;
other 3DO hardware variants can be represented separately. The Strong's
[FZ-1 collection record](https://artsandculture.google.com/asset/video-game-console-panasonic-fz-1-r-e-a-l-3do-interactive-multiplayer-matsushita-electric-industrial-co-ltd/MQFExVGHt_ScAA?hl=en)
identifies the hardware and discusses the platform's other manufacturers.

## Credit and contribution

Original palette work by **Wren**, distributed under the
[MIT License](../../../LICENSE). These are independent interpretations of the
named hardware, with source notes describing design intent. They do not claim
official manufacturer color accuracy or endorsement. Review the contrast of
the combinations and text sizes used in your interface.

See the [import provenance](../../README.md#import-provenance) for the
source archive and preservation details. To contribute, read the
[contributor guide](../../../CONTRIBUTING.md) and
[theme guide](../../../docs/THEME_GUIDE.md). Edit `themes.json`, update this
palette list, and run from the repository root:

```sh
node scripts/build-themes.mjs
node scripts/build-themes.mjs --check
```

The build regenerates this pack's CSS and SVG and the interactive explorer.
Review both modes and include the generated files with your contribution.

# Computer colorations

**14 palettes** inspired by home computers, with light and dark
modes: **28 light/dark combinations**. Find this pack under
**Gaming → Computers** in the explorer.

**[Try the default palette](https://zevarix.github.io/themes/#collection=gaming%2Fcomputers&palette=c64&mode=light&view=workspace)** · [Gaming overview](../README.md) · [System index](../SYSTEMS.md)

[![Computer palettes: light and dark interface colors with decorative pop swatches](preview.svg)](preview.svg)

## Files and defaults

| File | Use |
| --- | --- |
| [themes.json](themes.json) | Canonical colors, palette IDs, labels, and inspiration notes. |
| [themes.css](themes.css) | Ready-to-use CSS custom properties for every palette in this pack. |
| [preview.svg](preview.svg) | Downloadable overview of the pack's light and dark colors. |

**Default:** Commodore 64 (`c64`), **light** mode.

**Data version:** `1.0.0` · **Pack name:** `gaming-computers-colorations`.

## Use a palette

Copy `themes.css` beside your HTML file, then select the mode and palette on the
document root. Load one pack's stylesheet at a time.

```html
<html lang="en" data-theme="light" data-coloration="c64">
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
[token reference](../consoles/README.md#interface-tokens) for roles and CSS aliases.

## Palette IDs

| ID | Palette |
| --- | --- |
| `c64` | Commodore 64 |
| `zxspectrum` | ZX Spectrum |
| `amiga` | Amiga 500 |
| `msx` | MSX |
| `atarist` | Atari ST |
| `appleii` | Apple II |
| `bbcmicro` | BBC Micro |
| `vic20` | Commodore VIC-20 |
| `atari8bit` | Atari 8-bit |
| `amstradcpc` | Amstrad CPC |
| `x68000` | Sharp X68000 |
| `fmtowns` | Fujitsu FM Towns |
| `pc98` | NEC PC-98 |
| `electron` | Acorn Electron |

## Hardware inspiration

The `msx` palette's [source note](themes.json) chooses the **Sony Hit-Bit** as its
example: a black case, pale blue-grey keys, and red details. MSX hardware varied
across makers, so this palette represents that example rather than a universal
MSX hardware color scheme.

## Credit and contribution

Original palette work by **Wren**, distributed under the
[MIT License](../../LICENSE). These are independent interpretations of the
named hardware, with source notes describing design intent. They do not claim
official manufacturer color accuracy or endorsement. Review the contrast of
the combinations and text sizes used in your interface.

See the [import provenance](../README.md#import-provenance) for the
source archive and preservation details. To contribute, read the
[contributor guide](../../CONTRIBUTING.md) and
[theme guide](../../docs/THEME_GUIDE.md). Edit `themes.json`, update this
palette list, and run from the repository root:

```sh
node scripts/build-themes.mjs
node scripts/build-themes.mjs --check
```

The build regenerates this pack's CSS and SVG and the interactive explorer.
Review both modes and include the generated files with your contribution.

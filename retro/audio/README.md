# Audio colorations

**7 original palettes · 14 light/dark combinations.**

Silver receivers. Glowing valves. A cassette player with a yellow play button.
Audio turns familiar materials and small equipment details into complete,
usable interface palettes. Browse **Retro → Audio** in the explorer.

**[Try Silver Dial](https://zevarix.github.io/themes/#collection=retro%2Faudio&palette=silver-dial&mode=light&view=workspace)** ·
[Retro collection](../README.md) · [Contribute](../../CONTRIBUTING.md)

[![Audio palettes: light and dark interface colors with four decorative swatches per palette](preview.svg)](preview.svg)

## Choose a mood

| Palette / ID | Color story | Try it |
| --- | --- | --- |
| **Silver Dial** · `silver-dial` | Brushed silver and sea-green tuning light; open daylight surfaces become a quiet green-black listening room. | [Light](https://zevarix.github.io/themes/#collection=retro%2Faudio&palette=silver-dial&mode=light&view=workspace) · [Dark](https://zevarix.github.io/themes/#collection=retro%2Faudio&palette=silver-dial&mode=dark&view=workspace) |
| **Valve Glow** · `valve-glow` | Cream faceplates, honeyed glass, and copper fittings; dark mode settles into chocolate and warm amber. | [Light](https://zevarix.github.io/themes/#collection=retro%2Faudio&palette=valve-glow&mode=light&view=workspace) · [Dark](https://zevarix.github.io/themes/#collection=retro%2Faudio&palette=valve-glow&mode=dark&view=workspace) |
| **Cassette Noir** · `cassette-noir` | Warm paper grays and smoked tape windows, with chrome and red counters; dark mode adds muted plum undertones. | [Light](https://zevarix.github.io/themes/#collection=retro%2Faudio&palette=cassette-noir&mode=light&view=workspace) · [Dark](https://zevarix.github.io/themes/#collection=retro%2Faudio&palette=cassette-noir&mode=dark&view=workspace) |
| **Portable Pop** · `portable-pop` | Cobalt casing, yellow controls, and seafoam detail; cream daylight surfaces give way to deep blue and warm yellow at night. | [Light](https://zevarix.github.io/themes/#collection=retro%2Faudio&palette=portable-pop&mode=light&view=workspace) · [Dark](https://zevarix.github.io/themes/#collection=retro%2Faudio&palette=portable-pop&mode=dark&view=workspace) |
| **Reel to Reel** · `reel-to-reel` | Champagne reels and olive meter scales; parchment becomes moss and walnut shadows in the dark treatment. | [Light](https://zevarix.github.io/themes/#collection=retro%2Faudio&palette=reel-to-reel&mode=light&view=workspace) · [Dark](https://zevarix.github.io/themes/#collection=retro%2Faudio&palette=reel-to-reel&mode=dark&view=workspace) |
| **Studio Slate** · `studio-slate` | Blue-gray channel strips, ivory labels, and orange fader caps; crisp daylight panels become a deep slate console. | [Light](https://zevarix.github.io/themes/#collection=retro%2Faudio&palette=studio-slate&mode=light&view=workspace) · [Dark](https://zevarix.github.io/themes/#collection=retro%2Faudio&palette=studio-slate&mode=dark&view=workspace) |
| **Mixing Room** · `mixing-room` | Pale console panels and copper accents; deep slate and warm fader caps after dark. | [Light](https://zevarix.github.io/themes/#collection=retro%2Faudio&palette=mixing-room&mode=light&view=workspace) · [Dark](https://zevarix.github.io/themes/#collection=retro%2Faudio&palette=mixing-room&mode=dark&view=workspace) |

## Files and defaults

| File | Use |
| --- | --- |
| [themes.json](themes.json) | Canonical palette values, IDs, labels, color stories, and shared semantic colors. |
| [themes.css](themes.css) | Ready-to-use CSS custom properties for all seven palettes and both modes. |
| [preview.svg](preview.svg) | Downloadable overview of the light and dark palettes and their decorative colors. |

**Default:** Silver Dial (`silver-dial`), **light** mode.

**Collection path:** `retro/audio` · **Data version:** `1.0.0` ·
**Pack name:** `retro-audio-colorations`.

## Use a palette

Copy `themes.css` beside your HTML file. Select a palette and mode on the
document root, and load one pack's stylesheet at a time.

```html
<html lang="en" data-coloration="silver-dial" data-theme="light">
  <head>
    <link rel="stylesheet" href="themes.css">
  </head>
</html>
```

Use the shared tokens in your components:

```css
body { background: var(--ground); color: var(--ink); }
.card { background: var(--card); border: 1px solid var(--line); }
.muted { color: var(--ink-3); }
button { background: var(--accent); color: var(--on-ink); }
button:hover { background: var(--accent-hover); }
.decoration { background: var(--pop-1); }
```

Set `data-coloration` to any ID in the table and switch `data-theme` between
`light` and `dark`. Using the generated files requires no build step or runtime
dependency.

For JSON consumers, choose a `colorations` entry and combine its `light` or
`dark` object with the pack's `semantic` object for the same mode. Each palette
has **20 interface tokens per mode** and **four named decorative pop colors**;
each semantic mode has **12 shared status tokens**. The
[theme guide](../../docs/THEME_GUIDE.md#understand-the-colors) describes each
token's role.

Pop colors stay the same in both modes. They express details such as a meter
lamp or transport button and are intended for decoration. Use the semantic
colors for success, warning, error, and information states, together with text
or icons that make the meaning clear.

## Contrast in context

All seven palettes include both modes and use the pack's shared semantic colors. Review the explorer's contrast checks for the exact foreground/background combinations. The checks cover primary, secondary, and muted text on cards;
primary button text; two sidebar text pairs; and the four semantic status
pairs.

Additional checks cover all three foregrounds on ground, card, and panel;
sidebar text on both navigation surfaces; primary button hover text; inline
error text on cards; danger-button text; and input placeholders at the
preview's 80% opacity. The input border and off-switch colors also meet
**3:1** against the card surface in both modes.

These are measurements of the specified token combinations. Decorative pops,
other color pairings, text sizes, focus treatment, component behavior, and
application accessibility need review in your own implementation. The palette
checks do not establish whole-application WCAG conformance.

## Credit and contribution

**Original Zevarix Themes palettes, developed with ChatGPT.**

These are original, brand-independent interpretations of audio equipment
materials and lighting. They do not reproduce a manufacturer's palette or
claim exact device color values. No third-party artwork is included. The
palette data and original documentation are available under the
[MIT License](../../LICENSE).

To add or improve a palette, follow the
[contributor guide](../../CONTRIBUTING.md) and
[theme guide](../../docs/THEME_GUIDE.md). Edit `themes.json`, update the IDs and
stories here, and run from the repository root:

```sh
node scripts/build-themes.mjs
node scripts/build-themes.mjs --check
```

The build generates this pack's CSS and SVG and the interactive explorer.
Review both modes, including the Components and Contrast views, and include
the generated files and light/dark screenshots with your contribution.

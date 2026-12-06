# Landscape colorations

**Six places to begin.** Sandstone and plum at dusk. Cedar and evergreen in
morning mist. Sea glass above deep teal water. Each landscape has its own
foregrounds, surfaces, navigation colors, and small decorative accents.

**6 palettes · 12 light/dark combinations** under **Nature → Landscapes**.

**[Try Sonoran Dusk](https://zevarix.github.io/themes/#collection=nature%2Flandscapes&palette=sonoran-dusk&mode=light&view=workspace)** · [Nature overview](../README.md) · [All collections](../../README.md)

[![Six landscape palettes: light and dark interfaces, each with four decorative pop colors](preview.svg)](preview.svg)

## Files and defaults

| File | Use |
| --- | --- |
| [themes.json](themes.json) | Canonical tokens, palette IDs, named swatches, and color stories. |
| [themes.css](themes.css) | Ready-to-use CSS custom properties for every palette in this pack. |
| [preview.svg](preview.svg) | Downloadable overview of the light and dark designs. |

**Default:** Sonoran Dusk (`sonoran-dusk`), **light** mode.

**Data version:** `1.0.0` · **Pack name:** `nature-landscapes-colorations`.

## Choose a landscape

| Palette and ID | Color story | Preview |
| --- | --- | --- |
| **Sonoran Dusk** · `sonoran-dusk` | Warm sandstone and terracotta with sage, violet twilight, and plum shadows. | [Light](https://zevarix.github.io/themes/#collection=nature%2Flandscapes&palette=sonoran-dusk&mode=light&view=workspace) · [Dark](https://zevarix.github.io/themes/#collection=nature%2Flandscapes&palette=sonoran-dusk&mode=dark&view=workspace) |
| **Redwood** · `redwood` | Mist and fern over deep evergreen, with the warmth of cedar bark. | [Light](https://zevarix.github.io/themes/#collection=nature%2Flandscapes&palette=redwood&mode=light&view=workspace) · [Dark](https://zevarix.github.io/themes/#collection=nature%2Flandscapes&palette=redwood&mode=dark&view=workspace) |
| **Tidal Pool** · `tidal-pool` | Sea glass and teal water balanced by sand and a trace of coral. | [Light](https://zevarix.github.io/themes/#collection=nature%2Flandscapes&palette=tidal-pool&mode=light&view=workspace) · [Dark](https://zevarix.github.io/themes/#collection=nature%2Flandscapes&palette=tidal-pool&mode=dark&view=workspace) |
| **Alpine Lake** · `alpine-lake` | Glacier blue against slate and granite, with a little lichen gold. | [Light](https://zevarix.github.io/themes/#collection=nature%2Flandscapes&palette=alpine-lake&mode=light&view=workspace) · [Dark](https://zevarix.github.io/themes/#collection=nature%2Flandscapes&palette=alpine-lake&mode=dark&view=workspace) |
| **Aurora** · `aurora` | Pale violet and ink navy lit by mint, lilac, and a soft rose glow. | [Light](https://zevarix.github.io/themes/#collection=nature%2Flandscapes&palette=aurora&mode=light&view=workspace) · [Dark](https://zevarix.github.io/themes/#collection=nature%2Flandscapes&palette=aurora&mode=dark&view=workspace) |
| **Autumn Orchard** · `autumn-orchard` | Oat and honey warmth with russet, ochre, and quiet olive shade. | [Light](https://zevarix.github.io/themes/#collection=nature%2Flandscapes&palette=autumn-orchard&mode=light&view=workspace) · [Dark](https://zevarix.github.io/themes/#collection=nature%2Flandscapes&palette=autumn-orchard&mode=dark&view=workspace) |

## Use a palette

Copy `themes.css` beside your HTML file, then select the palette and mode on
the document root. Load one pack's stylesheet at a time.

```html
<html lang="en" data-theme="light" data-coloration="sonoran-dusk">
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
.decoration { color: var(--pop-1); }
```

Change `data-coloration` to an ID from the table and `data-theme` to `light`
or `dark`. The generated stylesheet has no runtime dependencies.

For JSON consumers, combine a palette's `light` or `dark` object with the
pack's `semantic` object for the same mode. Every palette supplies **20
interface tokens per mode** and **four decorative pop colors**. The shared
semantic colors supply **12 status tokens per mode**. Pop colors keep the same
values in both modes. See the [token guide](../../docs/THEME_GUIDE.md#understand-the-colors)
for their roles and the [build guide](../../docs/THEME_GUIDE.md#build-the-deliverables)
for generated CSS aliases.

## Contrast and intended use

The ten sample pairs shown in the explorer's Contrast view each exceed
**4.5:1** in both modes for all six palettes. The three main foreground tokens
were also checked on `ground`, `card`, and `panel`; navigation foregrounds were
checked on both sidebar surfaces; and button text was checked on the normal
and hover backgrounds. Inline error text was checked against `card`.

These checks describe specific color combinations. They do not establish
accessibility for every application. Decorative pop colors and `detail` are
accents, and the softer `line` token is a separator; do not assume they are
suitable for text or the only indicator of a control or status. The stronger
`line-2` token is intended for control boundaries. Review the actual text sizes,
states, backgrounds, and non-color cues in your interface.

## Credit and contribution

Original Zevarix Themes palettes, developed with ChatGPT. These landscapes are
original color interpretations, available under the [MIT License](../../LICENSE).
The names describe inspiration rather than exact sampled environmental colors.

Read the [contributor guide](../../CONTRIBUTING.md) and
[theme guide](../../docs/THEME_GUIDE.md) to add or refine a landscape.
Edit `themes.json`, update this palette list, and run from the repository root:

```sh
node scripts/build-themes.mjs
node scripts/build-themes.mjs --check
```

Include the generated CSS, SVG, and explorer output with your contribution.
Review both modes in the live preview and Components view, and include
screenshots with visual changes.

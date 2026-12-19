# Materials

**Thirteen original palettes · Four packs · Twenty-six light/dark combinations**

The warmth of wood, the quiet weight of stone, the changing color of metal, and
the tactile clarity of archival paper. Materials turns familiar finishes into
complete interface palettes, with considered light and dark modes and four
decorative swatches for each design.

**[Explore Walnut](https://themes.zevarix.com/#palette=walnut&mode=light&view=workspace)** · [All themes](../README.md) · [Make a theme](../docs/THEME_GUIDE.md)

## Find your finish

| Pack | Palettes | Character | Default |
| --- | --- | --- | --- |
| [Wood](wood/README.md) | Walnut · Maple | Heartwood and cream; pale grain and honey. | Walnut (`walnut`), light |
| [Stone](stone/README.md) | Slate · Travertine · Basalt & Terracotta · Glacier & Cobalt | Blue mineral shadows; sand and olive; volcanic clay; porcelain cobalt. | Slate (`slate`), light |
| [Metals](metals/README.md) | Brushed Aluminum · Aged Copper · Titanium Caliper | Satin silver; copper and verdigris; anodized titanium and brass. | Brushed Aluminum (`brushed-aluminum`), light |
| [Paper & print](paper/README.md) | Drafting Vellum · Letterpress Linen · Verdigris Folio · Paper Studio | Blueprint vellum; cotton letterpress; mineral folio; archival graphite. | Drafting Vellum (`drafting-vellum`), light |

Find them in the explorer under **Materials → Wood**, **Materials → Stone**,
**Materials → Metals**, and **Materials → Paper & print**. Each pack has its own stylesheet and defaults.

| Pack | Preview | CSS | Source data |
| --- | --- | --- | --- |
| Wood | [Light and dark overview](wood/preview.svg) | [themes.css](wood/themes.css) | [themes.json](wood/themes.json) |
| Stone | [Light and dark overview](stone/preview.svg) | [themes.css](stone/themes.css) | [themes.json](stone/themes.json) |
| Metals | [Light and dark overview](metals/preview.svg) | [themes.css](metals/themes.css) | [themes.json](metals/themes.json) |
| Paper & print | [Light and dark overview](paper/preview.svg) | [themes.css](paper/themes.css) | [themes.json](paper/themes.json) |

## Designed for use

Every palette defines 20 interface tokens in each mode. The packs share the
same 12 semantic tokens per mode, keeping error, warning, success, and
information colors consistent. Four named pop swatches express each material's
character and stay the same across modes.

Walnut, Slate, and Aged Copper use deep navigation colors in light mode. Maple,
Travertine, and Brushed Aluminum use lighter navigation surfaces. Their dark
modes preserve these different color stories through warm grain, cool mineral
tones, or green patina.

Load one pack's CSS and choose `data-coloration` and `data-theme` on the
document root. The leaf guides include working examples. JSON consumers merge
a palette's selected mode with the pack's semantic object for that same mode.
See the [token guide](../docs/THEME_GUIDE.md#understand-the-colors) for each role.

## Measured contrast

For this initial set, all **120 built-in explorer text-pair checks** exceed
**5.9:1**: ten pairs in each of twelve palette/mode combinations. The measured
pairs are:

| Sample | Foreground and background |
| --- | --- |
| Main text | `ink`, `ink-2`, and `ink-3`, each on `card` |
| Primary button | `on-ink` on `ink` |
| Navigation | `sidebar-text` and `side-strong`, each on `sidebar` |
| Status messages | `green/green-bg`, `amber/amber-bg`, `red/red-soft`, and `info/info-bg` |

Additional solid-text checks exceed **4.8:1** across the set: all three ink
levels on `ground`, `card`, and `panel`; all four sidebar foregrounds on both
sidebar surfaces; primary-button hover text; inline `red` validation text on
`card`; and `ink` on `red-soft` for the destructive-button sample.

The preview's two placeholder combinations, composited at its 80% opacity,
exceed **4.7:1**. Selected control checks exceed **3.1:1**: `line-2` against
`card` and `ground`, the `card` switch knob against `switch-off-bg`, and `ink`
progress fill against `track`. Ratios in the leaf tables are rounded to two
decimal places; thresholds were evaluated using the unrounded values.

These measurements describe those color combinations. Decorative pops,
`detail`, subtle dividers, and other combinations need their own review for
the role, size, and state used in an application. Color checks alone do not
establish accessibility for a complete interface.

## Credit and contribution

**Original Zevarix Themes palettes, developed with ChatGPT.** Available under
the [MIT License](../LICENSE). Material names describe the inspiration; these
are original color interpretations with flat hex values.

To add a finish or refine a palette, start with the
[contributor guide](../CONTRIBUTING.md) and
[theme guide](../docs/THEME_GUIDE.md). Preserve existing IDs, credit your
references, and review both modes. Edit the canonical JSON, update the relevant
leaf guide, then run from the repository root:

```sh
node scripts/build-themes.mjs
node scripts/build-themes.mjs --check
```

The build regenerates the pack previews, CSS, and explorer. Include those
generated outputs with your contribution.

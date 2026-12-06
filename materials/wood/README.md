# Wood

**Two original palettes · Four light/dark combinations**

Warm grain, quiet surfaces, and the glow of a well-kept finish. Walnut brings
rich heartwood and cream; Maple opens the workspace with pale honey and gold.
Find this pack under **Materials → Wood** in the explorer.

**[Try Walnut](https://zevarix.github.io/themes/#collection=materials%2Fwood&palette=walnut&mode=light&view=workspace)** · [Materials](../README.md) · [All themes](../../README.md)

[![Wood palettes: Walnut and Maple, with light and dark interface colors and four decorative swatches each](preview.svg)](preview.svg)

## Choose a palette

| Palette | ID | Color story | Preview |
| --- | --- | --- | --- |
| Walnut | `walnut` | Cream surfaces and deep heartwood navigation; soft amber lettering in dark mode. | [Light](https://zevarix.github.io/themes/#collection=materials%2Fwood&palette=walnut&mode=light&view=workspace) · [Dark](https://zevarix.github.io/themes/#collection=materials%2Fwood&palette=walnut&mode=dark&view=workspace) |
| Maple | `maple` | Pale honey surfaces and light grain navigation; toasted gold in dark mode. | [Light](https://zevarix.github.io/themes/#collection=materials%2Fwood&palette=maple&mode=light&view=workspace) · [Dark](https://zevarix.github.io/themes/#collection=materials%2Fwood&palette=maple&mode=dark&view=workspace) |

Walnut's decorative swatches trace heartwood, end grain, sapwood, and an oil
glow. Maple uses pale grain, honey curl, a toasted edge, and a light polish.
The swatches stay the same when the interface switches modes.

## Files and defaults

| File | Use |
| --- | --- |
| [themes.json](themes.json) | Canonical colors, palette IDs, and inspiration notes. |
| [themes.css](themes.css) | Ready-to-use CSS custom properties for both palettes. |
| [preview.svg](preview.svg) | Shareable overview of the light and dark designs. |

**Default:** Walnut (`walnut`), **light** mode.

**Data version:** `1.0.0` · **Pack name:** `materials-wood-colorations`.

## Use a palette

Copy `themes.css` beside your HTML file. Load one pack's stylesheet at a time
and set the palette and mode on the document root:

```html
<html lang="en" data-theme="light" data-coloration="walnut">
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

Set `data-coloration="maple"` for Maple and `data-theme="dark"` for dark mode.
The CSS works without a build step in the consuming application.

For JSON consumers, choose a `colorations` entry, combine its `light` or `dark`
object with `semantic` for the same mode, and read the decorative colors from
`pop`. Each palette has 20 interface tokens per mode and four pop colors; each
semantic mode has 12 status tokens. See the
[token guide](../../docs/THEME_GUIDE.md#understand-the-colors) for their roles.

## Measured contrast

Lowest ratio among the explorer's ten built-in text pairs in each mode:

| Palette | Light | Dark |
| --- | --- | --- |
| Walnut | 5.92:1 | 6.96:1 |
| Maple | 5.92:1 | 6.63:1 |

Across this pack, the additional solid-text checks have a lowest ratio of
**4.90:1**, and the preview's 80%-opacity placeholders have a lowest ratio of
**4.79:1**. These are rounded measurements of specific pairs. The
[Materials contrast notes](../README.md#measured-contrast) list the full scope,
including surfaces, navigation, hover states, validation text, and selected
control boundaries. Review decorative colors and any other combinations in
your own interface; this is not a claim of complete interface accessibility.

## Credit and contribution

**Original Zevarix Themes palettes, developed with ChatGPT.** Released under
the [MIT License](../../LICENSE). These colors interpret wood finishes; the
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

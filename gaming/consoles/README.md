# Console Colorations

36 palettes inspired by home consoles and handhelds, each with light and dark
interface colors and four decorative pop colors. This **Consoles** subcollection
belongs to **Gaming** and contains 72 light/dark combinations.

**[Explore these themes in use](https://zevarix.github.io/themes/)** — expand
**Gaming → Consoles** in the tree and select a palette. Switch modes to inspect
sample components, exact tokens, and contrast pairs. **Export → Standalone
preview** saves the complete explorer for offline use.

![Console coloration preview](preview.svg)

## Files

| File | Purpose |
| --- | --- |
| [themes.json](themes.json) | Canonical color data, labels, and inspiration notes. |
| [themes.css](themes.css) | Matching CSS custom properties for a document root. |
| [preview.svg](preview.svg) | Visual overview of the collection. |

Using these palette files needs no build step or runtime dependencies. CSS uses custom properties
and `color-mix()` for its optional soft accent alias.

## Use the CSS

Link the stylesheet and choose a coloration and mode on `<html>`. The default is
NES (`nessy`) in light mode. No wrapper class or particular component structure
is required.

```html
<html data-theme="light" data-coloration="nessy">
  <head>
    <link rel="stylesheet" href="themes.css">
    <style>
      body { background: var(--ground); color: var(--ink); }
      button {
        background: var(--accent);
        color: var(--on-ink);
        border: 0;
        padding: 0.65rem 1rem;
      }
      button:hover { background: var(--accent-hover); }
    </style>
  </head>
  <body><button>Continue</button></body>
</html>
```

Change the root attributes to switch the entire document:

```js
document.documentElement.dataset.coloration = "snessy";
document.documentElement.dataset.theme = "dark";
```

Every palette exposes the same tokens. `--pop-1` through `--pop-4` are identical
in light and dark mode for a given palette. Three CSS convenience aliases are
also available: `--accent: var(--ink)`, `--accent-hover: var(--ink-hover)`, and
`--accent-soft: color-mix(in srgb, var(--ink) 9%, var(--card))`.

## Use the JSON

The data is versioned as `1.0.0`, with the name `retro-console-colorations`.
That original pack identifier is retained; its catalog path is `gaming/consoles`.
`defaultColoration` and `defaultTheme` identify the defaults. Each entry in
`colorations` has an `id`, `label`, `inspiration`, optional `source` note, `light`
and `dark` objects, and a four-entry `pop` array containing `label`/`hex` pairs.

Each mode contains 20 hexadecimal color values. There are no inherited base
palettes, CSS expressions, or application-specific objects to resolve. Combine
the selected mode with the shared semantic colors when building an interface:

```js
const mode = "dark";
const coloration = pack.colorations.find(({ id }) => id === "snessy");
const colors = { ...coloration[mode], ...pack.semantic[mode] };
const decorativeColors = coloration.pop;
```

### Interface tokens

JSON keys map directly to CSS custom properties: `ground` becomes `--ground`.

| Tokens | Intended role |
| --- | --- |
| `ground`, `card`, `panel` | Main background and raised surfaces. |
| `ink`, `ink-2`, `ink-3` | Primary, secondary, and muted foregrounds. |
| `line`, `line-2` | Subtle and stronger borders. |
| `sidebar`, `sidebar-2` | Sidebar background and secondary surface. |
| `sidebar-text` | General sidebar text. |
| `side-ink`, `side-strong`, `side-dim` | Sidebar foreground emphasis levels. |
| `side-line` | Sidebar border. |
| `track` | Inactive track or background fill. |
| `on-ink` | Foreground for an ink-colored surface. |
| `ink-hover` | Hover background for an ink-colored control. |
| `switch-off-bg` | Inactive switch background. |
| `detail` | Additional decorative color, specific to each mode. |

### Status and decorative colors

`semantic.light` and `semantic.dark` each contain the following shared colors:

| Meaning | Tokens |
| --- | --- |
| Error | `red`, `red-dark`, `red-soft` |
| Warning | `amber`, `amber-bg`, `amber-line` |
| Success | `green`, `green-dark`, `green-bg` |
| Information | `info`, `info-bg`, `info-line` |

These colors stay the same across palettes **within a mode**; light and dark
modes have different values. Use text or icons alongside status color. Keep the
pop palette and `detail` for decoration rather than assigning them status
meanings. The primary accent follows the foreground ink, which is light in dark
mode. Check contrast for the combinations and text sizes in your own interface;
the collection does not claim blanket accessibility conformance.

## Palette IDs

Use the stable ID in `data-coloration` or when selecting a JSON entry.

| ID | Label |
| --- | --- |
| `nessy` | NES |
| `snessy` | SNES |
| `sixyfour` | Nintendo 64 |
| `cubed` | GameCube |
| `wiid` | Wii / Wii U |
| `switchy` | Nintendo Switch |
| `dotty` | Game Boy |
| `colory` | Game Boy Color |
| `advancey` | Game Boy Advance |
| `dissy` | Nintendo DS |
| `virby` | Virtual Boy |
| `psx` | PlayStation 1 |
| `psx2` | PlayStation 2 |
| `psx3` | PlayStation 3 |
| `psx4` | PlayStation 4 |
| `psx5` | PlayStation 5 |
| `porty` | PlayStation Portable |
| `vity` | PlayStation Vita |
| `mastery` | Master System |
| `genny` | Genesis / Mega Drive |
| `geary` | Game Gear |
| `seedy` | Sega CD |
| `satty` | Saturn |
| `dreamy` | Dreamcast |
| `woody` | Atari 2600 |
| `fiftytwo` | Atari 5200 |
| `seventyeight` | Atari 7800 |
| `lynxy` | Atari Lynx |
| `jaggy` | Atari Jaguar |
| `neoy` | Neo Geo |
| `turby` | TurboGrafx-16 |
| `boxy` | Xbox |
| `threesixty` | Xbox 360 |
| `colecy` | ColecoVision |
| `intelly` | Intellivision |
| `swanny` | WonderSwan |

## Attribution and updates

Original palette work by **Wren**, supplied as a theme export. Inspiration and
optional source notes describe that export's design intent; they are not a claim
of official manufacturer color accuracy or endorsement. Some entries omit a
source note; their color values and pop labels are still complete.

To contribute a console palette, start with the
[contributor guide](../../CONTRIBUTING.md) and
[theme guide](../../docs/THEME_GUIDE.md). Keep IDs stable and explain intentional
changes to existing colors. Edit `themes.json`, then run
`node scripts/build-themes.mjs` from the repository root to regenerate the CSS,
SVG overview, and interactive page. `node scripts/build-themes.mjs --check`
validates the data and checks those generated files without writing.

New gaming theme families can be registered as sibling Gaming subcollections or separate
collections in [collections.json](../../collections.json). See the
[preview development guide](../../preview/README.md) for folder, schema, and
hierarchy examples. If your archive uses the former `retro/consoles` location,
follow the [older-archive guidance](../../docs/THEME_GUIDE.md#import-an-older-console-archive).
Licensed under [MIT](../../LICENSE).

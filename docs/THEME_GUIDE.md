# Make a theme

A theme is a named palette with light and dark interface colors, plus decorative
colors that give it character. A **collection** groups related themes and can
contain subcollections. For example, **Gaming → Consoles → Nintendo → GameCube**
is one path in the current catalog. Other subjects and styles are welcome.

To design without editing JSON, open the
[browser workbench](https://zevarix.github.io/themes/workbench/). Adapt an
existing palette, preview both modes, and download a valid one-palette pack
with its original source notes and credit links. The
[workbench guide](WORKBENCH.md) explains drafts, exports, and how to contribute
the result.

You can also start with a [theme request](https://github.com/zevarix/themes/issues/new?template=02-theme-request.yml)
if you would like someone else to build the idea. A description is enough;
finished color values are optional. To build someone else's idea, see
[Pick up a request](../CONTRIBUTING.md#pick-up-a-request). For the fork and pull
request steps, see [Contributing](../CONTRIBUTING.md).

## Add a palette to an existing pack

Have a workbench download? Follow
[Add the palette to its existing source pack](WORKBENCH.md#add-the-palette-to-its-existing-source-pack)
to merge its single coloration into the current JSON while keeping the other
palettes and shared settings.

1. Open the collection's `themes.json`. The
   [Landscapes pack](../nature/landscapes/themes.json) is a complete example.
   Use the [collection directory](../COLLECTIONS.md) to find other existing packs.
2. Copy one object from its `colorations` array as a starting point. Add the copy
   to that array, give it a new `id` and `label`, and replace the colors and notes
   with your design. Copying an existing entry keeps the required tokens present.
3. Provide a complete `light` object, complete `dark` object, and a nonempty
   `pop` array. Start with the existing pack's shared semantic colors; changing
   those affects every palette in the pack and should be explained separately.
4. Add inspiration and attribution, update the collection README's palette list
   and any counts in the root README, then build and review the generated files.

Keep existing palette IDs and collection paths stable: they appear in exported
CSS, links, and applications. Use lowercase letters and digits separated by
single hyphens for new IDs, such as `soft-moss`. IDs must be unique within a pack;
the same ID can be used in a different collection. Human-readable labels can use
spaces and punctuation.

## Understand the colors

| Group | Defined in | Purpose |
| --- | --- | --- |
| Interface | Each palette's `light` and `dark` objects | Backgrounds, text, borders, sidebar, controls, and a decorative detail color. |
| Semantic | The pack's `semantic.light` and `semantic.dark` | Shared error, warning, success, and information colors. |
| Pop | Each palette's `pop` array | Named decorative swatches, identical in light and dark mode. |

Each mode requires these **20 interface tokens**:

| Tokens | Role |
| --- | --- |
| `ground`, `card`, `panel` | Background and surfaces. |
| `ink`, `ink-2`, `ink-3` | Primary, secondary, and muted foregrounds. |
| `line`, `line-2` | Borders. |
| `sidebar`, `sidebar-2`, `sidebar-text` | Navigation surfaces and text. |
| `side-ink`, `side-strong`, `side-dim`, `side-line` | Sidebar emphasis and border. |
| `track`, `switch-off-bg` | Inactive control backgrounds. |
| `on-ink`, `ink-hover` | Text on an ink-colored control, and its hover background. |
| `detail` | A mode-specific decorative color. |

Each semantic mode requires these **12 tokens**:

| Meaning | Tokens |
| --- | --- |
| Error | `red`, `red-dark`, `red-soft` |
| Warning | `amber`, `amber-bg`, `amber-line` |
| Success | `green`, `green-dark`, `green-bg` |
| Information | `info`, `info-bg`, `info-line` |

All color values are plain `#RGB` or `#RRGGBB` hex strings. Gradients,
transparency, and CSS expressions are outside the data format. Additional color
tokens are allowed, but an interface token cannot also be a semantic token in
either mode. The generated aliases `accent`, `accent-hover`, `accent-soft`,
and `pop-N` names are reserved; supply decorative colors through the `pop` array.

Pop entries have a `label` and `hex`, for example:

```json
{ "label": "Moss green", "hex": "#668a53" }
```

There must be at least one pop color; there is no four-color requirement for new
collections. Use descriptive labels, and keep decorative colors separate from
status meanings. A warning needs text or an icon as well as color.

Generated CSS also exposes three convenience aliases: `--accent` uses `--ink`,
`--accent-hover` uses `--ink-hover`, and `--accent-soft` mixes 9% ink into the
card color with `color-mix()`. Design the foreground and button colors with
that relationship in mind.

## Add a collection or subcollection

Create a folder such as `editorial/paper/` containing:

- `themes.json`: the canonical palette data.
- `README.md`: what the collection represents, its palette IDs, usage, credits,
  and any known limitations.

Start from an existing pack's structure, keep only the palettes you intend to
contribute, and update its `name`, `version`, optional `description`,
`defaultColoration`, and `defaultTheme`. A new pack can start at `1.0.0`.
`defaultColoration` must name one of its palette IDs; `defaultTheme` is `light`
or `dark`. Every pack supplies both semantic modes and a nonempty `colorations`
array.

Register the source in [collections.json](../collections.json). For example,
add this object alongside the existing collections to create a new top-level
Editorial collection:

```json
{
  "id": "editorial",
  "name": "Editorial",
  "description": "Palettes inspired by printed pages and editorial design.",
  "children": [
    {
      "id": "paper",
      "name": "Paper",
      "source": "editorial/paper/themes.json"
    }
  ]
}
```

The example illustrates a possible contribution; those source files do not
exist in the current catalog. To extend an existing collection, add to its
`children` instead of repeating that collection's ID at the same level.
A collection can have a `source`, `children`, or
both, and nesting can continue further. Sibling collection IDs must be unique.
Sources use repository-relative paths with forward slashes and must stay inside
the repository. The build derives `path` and `pack`; do not add those fields to
the catalog yourself.

The [preview development guide](../preview/README.md) has another hierarchy
example and explains how the catalog drives the tree.

## Import a theme archive

Use the pack locations registered in the current catalog and choose the
collection that fits the incoming work. Sort gaming palettes into Consoles,
Computers, or Arcade; console and handheld palettes
belong in their maker's pack, such as `gaming/consoles/nintendo/themes.json`.
Compare and merge entries by stable palette ID within each pack, preserving
existing palettes and reviewing changes to colors, defaults, shared semantic
colors, and credits.
Update the collection README and counts, then run the build and check commands
below and review both modes. Regenerate CSS, SVG, and HTML from the merged JSON
instead of copying older generated files or replacing the current pack wholesale.

## Build the deliverables

From the repository root, with Node.js 24 or newer:

```sh
node scripts/build-themes.mjs
node scripts/build-themes.mjs --check
```

The build validates registered packs and generates their CSS, SVG overviews, and
the root `index.html` from the same JSON data. A pack named `themes.json` produces
`themes.css` and `preview.svg` beside it. A different source name, such as
`forest.json`, produces `forest.css` and `forest.preview.svg`.

Include those generated files in your commit. Do not separately hand-edit them.
The check command reports stale output without rewriting it.

The exported CSS uses `data-coloration` and `data-theme` on the document root.
Load one collection stylesheet at a time: different packs may reuse palette
IDs and expose the same custom-property names. The explorer identifies themes
by collection path and palette ID together.

Use the generated SVG overview to introduce a collection in its README. If you
add other images, keep them consistent with the data and ensure that you have
permission to redistribute their contents.

## Review a theme in use

Open the generated root `index.html` directly in a browser and select your
palette in the collection tree.

- **Light and dark:** inspect both as complete designs. Dark mode needs its own
  considered foreground, surface, border, and control colors.
- **Live preview:** look at ordinary text, surfaces, navigation, table rows,
  progress, and selected items together.
- **Components:** check buttons, focus indicators, inputs, disabled controls,
  messages, and dialogs. Try the keyboard as well as the pointer.
- **Contrast:** inspect the displayed text/background pairs and use the custom
  selector for other intended combinations. Describe any remaining low-contrast
  combinations and their intended use in your PR; a palette does not establish
  accessibility for every application that uses it.
- **Colors & code:** confirm labels, copied values, and exports match your
  intended design. Open a standalone export if your change affects export code.
- **Small screens:** make sure the tree, forms, and sample content remain usable
  at a narrow browser width when changing the explorer itself.

Include light and dark screenshots with visual changes. Keep recognizable
inspiration where it matters to your design, while choosing text and control
colors that work in an interface. Explain tradeoffs so reviewers can assess them.

## Describe and credit your work

`label` is the display name. Optional `inspiration` text explains the design;
optional `source` text records credit, reference URLs, or adaptation details.
If present, each is a nonempty string. Pack and collection READMEs can hold
longer explanations and required notices.

Workbench exports retain the original `source` text, append source links and
your adaptation notes, and carry a pack-level `workbench` provenance record
with the original MIT notice. Preserve those credits when integrating an
export; the [workbench guide](WORKBENCH.md#understand-the-download) explains
which fields belong to the palette and which describe the exported pack.

Use original work or material you have permission to contribute under the
project's [MIT licensing terms](../CONTRIBUTING.md#credit-and-licensing). Preserve
existing credits, identify adaptations, and use references honestly. Naming a
console, landscape, or artistic influence does not make the theme official.

# Zevarix Themes

A community collection of reusable theme colorations for applications, websites,
and other interfaces. Share a palette, explore it in a working interface, and
take the color data or CSS into your own project.

**[Open the interactive theme explorer](https://zevarix.github.io/themes/)**

[Contribute a theme](CONTRIBUTING.md) ·
[Ask or share in Discussions](https://github.com/zevarix/themes/discussions) ·
[Report an issue](https://github.com/zevarix/themes/issues/new/choose)

Browse the collection tree, select a palette, and switch between light and dark
to see its colors in a sample workspace, components, tokens, and contrast pairs.
Choose **Export → Standalone preview** to save the complete explorer as one HTML
file that opens offline. The [generated page](index.html) is also in this repo.

## Collections

**Retro** is the first collection; **Consoles** is a subcollection within it.
The tree can grow with more Retro subcollections and separate collections.

| Collection | Colorations | Variants | Formats |
| --- | --- | --- | --- |
| [Retro / Consoles](retro/consoles/README.md) | 36 console-inspired palettes | 72 light/dark combinations | JSON, CSS, SVG preview |

Each console coloration includes 20 interface colors per mode and four decorative
pop colors. Shared status colors keep error, warning, success, and information
meanings consistent across palettes within each mode.

## Start using a collection

Copy [themes.css](retro/consoles/themes.css) into your project, link it, and select
a coloration and mode on the document root:

```html
<html data-theme="dark" data-coloration="snessy">
  <head>
    <link rel="stylesheet" href="themes.css">
  </head>
</html>
```

Use the exported properties, such as `var(--ground)`, `var(--ink)`, and
`var(--pop-1)`, in your own styles. For native applications or custom integrations,
read [themes.json](retro/consoles/themes.json); its color values are plain hex.

The [collection guide](retro/consoles/README.md) covers token meanings, all palette
IDs, switching modes, and resolving the JSON data. The
[SVG preview](retro/consoles/preview.svg) provides a visual overview.

## Palette preview

![Preview of the console-inspired colorations](retro/consoles/preview.svg)

## Contributing

Designers, developers, writers, and first-time contributors are welcome. Bring
a new palette, improve a color pairing, suggest a collection, fix a preview
interaction, or clarify the documentation. An idea with reference colors is a
useful contribution even if you do not write code.

Start with [CONTRIBUTING.md](CONTRIBUTING.md) for the fork-to-PR walkthrough and
the [theme guide](docs/THEME_GUIDE.md) for palette design, required tokens,
collection structure, and attribution. The
[preview development guide](preview/README.md) covers the explorer itself.

With Node.js 24 or newer, build and validate all registered theme assets:

```sh
node scripts/build-themes.mjs
node scripts/build-themes.mjs --check
```

No package installation is needed. Edit the palette JSON or preview sources,
then commit the generated CSS, SVG overviews, and `index.html` with the change.
Pull request checks validate the data and catch stale generated files.

## Community

- **Questions and early ideas:** [Discussions](https://github.com/zevarix/themes/discussions).
- **Show your work:** [Show and tell](https://github.com/zevarix/themes/discussions/categories/show-and-tell).
- **Bugs, theme proposals, and feature requests:** [issue forms](https://github.com/zevarix/themes/issues/new/choose).
- **Help and reporting routes:** [Support](SUPPORT.md), [Code of Conduct](CODE_OF_CONDUCT.md), and [Security policy](SECURITY.md).

The project is maintained by [Peder Klockmann (@zevarix)](https://github.com/zevarix)
with community contributions. Thoughtful feedback and small improvements are
welcome alongside complete collections.

## Credits and license

Original palette work by **Wren**, supplied as a theme export. The console names
describe inspiration; the palettes are independent interpretations, not official
manufacturer color specifications or endorsements.

Theme data, code, and original documentation are available under the
[MIT License](LICENSE). The [Code of Conduct](CODE_OF_CONDUCT.md) retains its
separate Contributor Covenant attribution and Creative Commons license.

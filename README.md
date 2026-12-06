<p align="center">
  <a href="https://zevarix.github.io/themes/">
    <img src="assets/social-preview.jpg" alt="Zevarix Themes — open palettes for your next project, with warm red, olive, violet, and cyan interface previews" width="1280">
  </a>
</p>

<h1 align="center">Zevarix Themes</h1>

<p align="center">
  <strong>Open palettes for your next project.</strong><br>
  A community collection of colorations for applications, websites, and other interfaces.<br>
  Find a palette, try it in a working interface, and make it your own.
</p>

<p align="center">
  <a href="https://zevarix.github.io/themes/"><strong>Explore the themes →</strong></a>
  &nbsp; · &nbsp;
  <a href="#use-a-palette">Use a palette</a>
  &nbsp; · &nbsp;
  <a href="CONTRIBUTING.md">Contribute</a>
  &nbsp; · &nbsp;
  <a href="https://github.com/zevarix/themes/discussions">Join the community</a>
</p>

<p align="center">
  <a href="https://github.com/zevarix/themes/actions/workflows/validate.yml">
    <img src="https://github.com/zevarix/themes/actions/workflows/validate.yml/badge.svg?branch=main" alt="Theme validation status">
  </a>
</p>

---

## See the colors come to life

The [theme explorer](https://zevarix.github.io/themes/) lets you move from a
palette to an interface. Browse the collection tree, switch between light and
dark, and keep the same sample content as you compare.

| Try it | What you can explore |
| --- | --- |
| **Live preview** | A sample workspace with projects, filters, forms, and dialogs. |
| **Components** | Buttons, inputs, navigation, and other interface states together. |
| **Colors & code** | Exact color values, token roles, and CSS or JSON exports. |
| **Contrast** | Common foreground/background pairs and a custom token comparison. |

Take the explorer with you: **Export → Standalone preview** saves one HTML file
that opens offline. The repository's [generated `index.html`](index.html) is the
same self-contained document.

## Meet the Gaming collection

**103 palettes. 206 light/dark combinations.** Gaming brings the colors of home
consoles, handhelds, computers, and arcade hardware into everyday interfaces.

| Browse a branch | Palettes | Organization |
| --- | ---: | --- |
| **[Consoles](gaming/consoles/README.md)** | 87 | Home consoles and handhelds, grouped into 39 maker packs. |
| **[Computers](gaming/computers/README.md)** | 14 | Home and gaming computers. |
| **[Arcade](gaming/arcade/README.md)** | 2 | Arcade hardware palettes. |

| A few places to start | Signature colors | Open in the explorer |
| --- | --- | --- |
| **NES** | Shell grays and button red | [Light](https://zevarix.github.io/themes/#collection=gaming%2Fconsoles%2Fnintendo&palette=nessy&mode=light&view=workspace) · [Dark](https://zevarix.github.io/themes/#collection=gaming%2Fconsoles%2Fnintendo&palette=nessy&mode=dark&view=workspace) |
| **GameCube** | Console indigo and colorful controls | [Light](https://zevarix.github.io/themes/#collection=gaming%2Fconsoles%2Fnintendo&palette=cubed&mode=light&view=workspace) · [Dark](https://zevarix.github.io/themes/#collection=gaming%2Fconsoles%2Fnintendo&palette=cubed&mode=dark&view=workspace) |
| **Commodore 64** | Breadbox beige, orange keys, and screen blue | [Light](https://zevarix.github.io/themes/#collection=gaming%2Fcomputers&palette=c64&mode=light&view=workspace) · [Dark](https://zevarix.github.io/themes/#collection=gaming%2Fcomputers&palette=c64&mode=dark&view=workspace) |
| **Capcom CPS-2** | Blue, green, and orange arcade-board cases | [Light](https://zevarix.github.io/themes/#collection=gaming%2Farcade&palette=cps2&mode=light&view=workspace) · [Dark](https://zevarix.github.io/themes/#collection=gaming%2Farcade&palette=cps2&mode=dark&view=workspace) |

Each palette supplies 20 interface colors per mode and decorative pop colors.
Each pack also provides shared error, warning, success, and information colors
for consistent status meanings within each mode.

**[Browse all 103 palettes](gaming/SYSTEMS.md)** ·
[Nintendo pack](gaming/consoles/nintendo/README.md) ·
[Nintendo CSS](gaming/consoles/nintendo/themes.css) ·
[Nintendo JSON](gaming/consoles/nintendo/themes.json)

<details>
<summary><strong>Preview the 15 Nintendo palettes</strong></summary>

![Nintendo palettes, showing light and dark interface colors and decorative pop colors](gaming/consoles/nintendo/preview.svg)

Every pack has its own swatch sheet. Find the others in the
[complete system index](gaming/SYSTEMS.md).

</details>

Follow the tree from **Gaming → Consoles → Nintendo → GameCube**, or explore
Computers and Arcade. The [catalog](collections.json) supports more branches and
entirely new collections. Retro is available for period-inspired collections
such as vintage audio. Bring a different source of inspiration.

## Use a palette

Copy [the Nintendo stylesheet](gaming/consoles/nintendo/themes.css) into your
project and select a mode and coloration on the document root:

```html
<html lang="en" data-theme="dark" data-coloration="snessy">
  <head>
    <link rel="stylesheet" href="themes.css">
  </head>
</html>
```

Use its CSS custom properties in your own components:

```css
body {
  background: var(--ground);
  color: var(--ink);
}

.card {
  background: var(--card);
  border: 1px solid var(--line);
}

.decoration {
  color: var(--pop-1);
}
```

Change `data-coloration` to choose another palette and `data-theme` to switch
between `light` and `dark`. Every palette exposes the same interface tokens,
so your components can keep their styles.

For native applications or a custom integration, use
[the Nintendo JSON](gaming/consoles/nintendo/themes.json): its colors are plain
hex values. Choose another maker or system-family pack from the
[system index](gaming/SYSTEMS.md), and load one pack's stylesheet at a time.
The [token guide](gaming/consoles/README.md#interface-tokens) explains the shared
interface colors. The explorer's contrast view helps you check the combinations
you plan to use.

**Using the palette files requires no build step or runtime dependency.**

## Make the collection your own

Designers, developers, writers, and first-time contributors are welcome. A new
palette, a clearer label, a better color pairing, or an idea with reference
colors can all make the project better.

| You want to… | Start here |
| --- | --- |
| Add or improve a theme | [Contribution walkthrough](CONTRIBUTING.md) and [theme design guide](docs/THEME_GUIDE.md) |
| Suggest a collection or report a bug | [Issue forms](https://github.com/zevarix/themes/issues/new/choose) |
| Improve the explorer | [Preview development guide](preview/README.md) |
| Ask a question or share something you made | [Discussions](https://github.com/zevarix/themes/discussions) and [Show and tell](https://github.com/zevarix/themes/discussions/categories/show-and-tell) |

### Build a contribution

With **Node.js 24 or newer**, run these commands from the repository root:

```sh
node scripts/build-themes.mjs
node scripts/build-themes.mjs --check
```

No package installation is needed. Edit the palette JSON or preview sources,
rebuild, and open `index.html` in your browser. Commit the generated CSS, SVG
overviews, and HTML alongside your source changes. Pull request checks validate
the data and catch stale generated files.

For changes to build or validation code, also run:

```sh
node --test scripts/*.test.mjs
```

## A shared project

Maintained by [Peder Klockmann (@zevarix)](https://github.com/zevarix), with room
for your ideas and contributions. Palette work by **Wren**, shared as theme
exports.

[Support](SUPPORT.md) · [Code of Conduct](CODE_OF_CONDUCT.md) ·
[Private security reporting](SECURITY.md)

Theme data, code, and original documentation are available under the
[MIT License](LICENSE). The Code of Conduct retains its separate Contributor
Covenant attribution and Creative Commons license. See [asset credits](assets/README.md)
for artwork provenance and the GitHub icon license. System names describe the
palettes' inspiration; these are independent interpretations, not official
manufacturer color specifications or endorsements.

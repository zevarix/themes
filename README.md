<p align="center">
  <a href="https://themes.zevarix.com/">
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
  <a href="https://themes.zevarix.com/"><strong>Explore the themes →</strong></a>
  &nbsp; · &nbsp;
  <a href="https://themes.zevarix.com/browse/">Browse the catalog</a>
  &nbsp; · &nbsp;
  <a href="https://themes.zevarix.com/workbench/">Make a palette</a>
  &nbsp; · &nbsp;
  <a href="https://themes.zevarix.com/starter/">Try the starter</a>
  &nbsp; · &nbsp;
  <a href="https://themes.zevarix.com/showcase/">See the showcase</a>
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

The [theme explorer](https://themes.zevarix.com/) lets you move from a
palette to an interface. Browse the collection tree, switch between light and
dark, and keep the same sample content as you compare.

| Try it | What you can explore |
| --- | --- |
| **Live preview** | A sample workspace with projects, filters, forms, and dialogs. |
| **Components** | Buttons, inputs, navigation, and other interface states together. |
| **Colors & code** | Exact color values, token roles, and CSS or JSON exports. |
| **Contrast** | Common foreground/background checks, a custom dice preview, and a searchable explorer of all token pairings with WCAG contrast filters and CSV export. |
| **Compare** | See the current palette in light and dark, or choose two palettes with independent appearances and matching components and color-pair checks. |
| **Experiment** | Try reversible interface-role overrides, compare original versus experimental colors, then transfer both modes into Workbench. |

Open **Compare** to start with the current palette in light and dark.
Choose each side's palette and appearance independently, pin A while browsing
B, swap sides, roll the dice for two random palettes, and use **Copy link** to share the exact pair.
**Favorite** keeps a local shortlist; the navigator's **Favorites** filter
helps you return to it. No account is needed.

**[Compare NES and Sonoran Dusk](https://themes.zevarix.com/#palette=sonoran-dusk&mode=light&view=compare&comparePalette=nessy)**

Take the explorer with you: **Export → Standalone preview** saves one HTML file
that opens offline. The repository's [generated `index.html`](index.html) is the
same self-contained document.
An exported comparison remembers both palettes and their appearances, without including
your personal favorites. [Comparison, favorites, and offline details](preview/README.md#compare-palettes-and-keep-a-shortlist)

## Find your color

**135 palettes. 270 light/dark combinations.** Three collections bring technology, nature and materials into the same familiar interface.

| Explore a collection | Palettes | What you will find |
| --- | ---: | --- |
| **[Technology](technology/README.md)** | 116 | Gaming, home computers, developer terminals and audio equipment. |
| **[Nature](nature/README.md)** | 6 | Desert dusk, forest shade, tidal pools, alpine water, aurora, and autumn. |
| **[Materials](materials/README.md)** | 13 | Walnut and maple, slate and travertine, metals, and archival paper & print. |

| A few places to start | Signature colors | Open in the explorer |
| --- | --- | --- |
| **NES** | Shell grays and button red | [Light](https://themes.zevarix.com/#palette=nessy&mode=light&view=workspace) · [Dark](https://themes.zevarix.com/#palette=nessy&mode=dark&view=workspace) |
| **Arcade Midnight** | Midnight navigation, slate and cyan | [Light](https://themes.zevarix.com/#palette=arcade-midnight&mode=light&view=workspace) · [Dark](https://themes.zevarix.com/#palette=arcade-midnight&mode=dark&view=workspace) |
| **Sonoran Dusk** | Terracotta, sage, and evening violet | [Light](https://themes.zevarix.com/#palette=sonoran-dusk&mode=light&view=workspace) · [Dark](https://themes.zevarix.com/#palette=sonoran-dusk&mode=dark&view=workspace) |
| **Aged Copper** | Warm copper and cool patina | [Light](https://themes.zevarix.com/#palette=aged-copper&mode=light&view=workspace) · [Dark](https://themes.zevarix.com/#palette=aged-copper&mode=dark&view=workspace) |
| **Silver Dial** | Brushed silver and illuminated tuning colors | [Light](https://themes.zevarix.com/#palette=silver-dial&mode=light&view=workspace) · [Dark](https://themes.zevarix.com/#palette=silver-dial&mode=dark&view=workspace) |

Each palette supplies 20 interface colors per mode and decorative pop colors.
Each pack also provides shared error, warning, success, and information colors
for consistent status meanings within each mode.

**[Browse every collection and palette](https://themes.zevarix.com/browse/)** ·
[Repository directory](COLLECTIONS.md) ·
[Gaming system index](technology/SYSTEMS.md) ·
[Make a theme](docs/THEME_GUIDE.md)

<details>
<summary><strong>Preview the six Nature palettes</strong></summary>

![Nature landscape palettes, showing light and dark interface colors and decorative pop colors](nature/landscapes/preview.svg)

Every pack has its own swatch sheet. Find the others in the
[collection directory](COLLECTIONS.md).

</details>

Follow **Technology → Gaming → Consoles & handhelds → Nintendo → GameCube**,
**Nature → Landscapes → Sonoran Dusk**, or **Technology → Audio equipment → Silver Dial**.
The [catalog](collections.json) supports more branches and entirely new
collections. Search tags such as terminal, retro or gaming without duplicating palettes. See the [v2 migration guide](docs/MIGRATION_V2.md).

## Use a palette

### Start with a working app

The **[web starter](https://themes.zevarix.com/starter/)** is a small,
editable workspace with **Sonoran Dusk** and **NES**, light/dark switching,
cards, a form, and status feedback. Download the starter ZIP from
[Releases](https://github.com/zevarix/themes/releases), extract it, and open
`index.html`. It works offline with no installation or build step.

**[Try it live](https://themes.zevarix.com/starter/)** ·
[Download a release](https://github.com/zevarix/themes/releases) ·
[Build with the themes](docs/INTEGRATION.md) ·
[Versions and compatibility](docs/RELEASES.md)

Using Tailwind? The **[Tailwind example](https://themes.zevarix.com/examples/tailwind/)**
maps utility classes to the same generated colors. It includes palette and
light/dark switching, a working form, and separate status and decorative colors.
Its [setup guide](examples/tailwind/README.md) pins Tailwind **4.3.5** and
explains the production build. Dependencies stay inside the example.

The full **v2.0.0 download** includes the explorer, workbench, plain web starter,
and compiled Tailwind example. Extract it and open the page you need; no build
step is required. The [release guide](docs/RELEASES.md) lists the entry points
and explains how to verify the download.

### Add colors to an existing project

Copy [the Landscapes stylesheet](nature/landscapes/themes.css) into your project
and select a mode and coloration on the document root:

```html
<html lang="en" data-theme="dark" data-coloration="sonoran-dusk">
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
[the Landscapes JSON](nature/landscapes/themes.json): its colors are plain hex
values. Choose another pack from the [collection directory](COLLECTIONS.md),
and load one pack's stylesheet at a time. The
[token guide](docs/THEME_GUIDE.md#understand-the-colors) explains the shared
interface roles. The explorer's contrast view helps you check the combinations
you plan to use.

**Using the palette files requires no build step or runtime dependency.**

### Platform adapter exports

Export any selected palette directly for **10 supported platforms**—documentation
generators (**Zensical**, **Astro + Starlight**) and CSS frameworks
(**Tailwind CSS**, **Bootstrap**, **USWDS**, **Foundation for Sites**,
**UIkit**, **Materialize**, **Bulma**, and **Primer**)—via **Export → Platform
adapter · ZIP** in the explorer, **Platform adapter · ZIP** in the workbench
(for adapted palettes), or from a clean checkout with `scripts/export-adapter.mjs`. Each export supports
both appearances or fixed light/dark mode and includes native role mappings,
Sass/config files where applicable, credits, license, and a SHA-256 manifest.
See the [platform adapter guide](docs/ADAPTERS.md) for versions, host setup,
and isolated qualification examples.

### For tools and integrations

Each source pack also has a generated **DTCG 2025.10 color-token export**, such
as [Landscapes design tokens](nature/landscapes/themes.tokens.json). The explorer
can download one selected palette in this format, including both modes and
source credits. The [format guide](docs/DESIGN_TOKENS.md) explains group names,
aliases, licensing, and the verified Style Dictionary **5.8.1** import.

The [JSON catalog](https://themes.zevarix.com/catalog.json) lists the
collection tree, palette IDs, previews, and original CSS/JSON files. Use it to
find a theme from an app, script, or coding assistant without running the
explorer. The [integration guide](docs/DISCOVERY.md) shows how to select colors,
preserve credits, and pin a version. A concise
[llms.txt directory](https://themes.zevarix.com/llms.txt) links the same
public resources for tools that use that convention.

## Made with these themes

The **[showcase](https://themes.zevarix.com/showcase/)** brings selected
palettes into focus with light and dark specimens, inspiration notes, and
original credits. It also has a home for reviewed community projects using
the themes.

Building an app, website, or experiment? Share it in
[Show and tell](https://github.com/zevarix/themes/discussions/new?category=show-and-tell).
You can ask for feedback or opt in to be considered for the gallery. The
[showcase guide](docs/SHOWCASE.md) explains screenshots, creator credit, and
permission; sharing a project does not require joining the gallery.

## Make the collection your own

Designers, developers, writers, and first-time contributors are welcome. A new
palette, a clearer label, a better color pairing, or an idea with reference
colors can all make the project better.

Start in the **[browser workbench](https://themes.zevarix.com/workbench/)**:
adapt a palette, preview light and dark, undo or redo experiments, and download
JSON to reopen later or CSS to use in a website. Both keep the original source notes, credit links,
and MIT notice. No installation is needed. The
[workbench guide](docs/WORKBENCH.md) covers editing history, local drafts, reopening exports,
using the CSS, and turning your design into a contribution.

| You want to… | Start here |
| --- | --- |
| Design a palette in your browser | [Open the workbench](https://themes.zevarix.com/workbench/) and [follow the guide](docs/WORKBENCH.md) |
| Request a theme without writing code | [Request a theme](https://github.com/zevarix/themes/issues/new?template=02-theme-request.yml) — a description is enough. |
| Build a theme someone requested | [Open requests](https://github.com/zevarix/themes/issues?q=is%3Aissue%20is%3Aopen%20label%3Atheme-request) and the [pickup guide](CONTRIBUTING.md#pick-up-a-request) |
| Add or improve a theme | [Contribution walkthrough](CONTRIBUTING.md) and [theme design guide](docs/THEME_GUIDE.md) |
| Report a bug or suggest an explorer feature | [Issue forms](https://github.com/zevarix/themes/issues/new/choose) |
| Improve the explorer | [Preview development guide](preview/README.md) |
| Add or improve a platform adapter | [Platform adapter guide](docs/ADAPTERS.md#adding-a-new-platform-adapter) |
| Share something you made with the themes | [Show and tell](https://github.com/zevarix/themes/discussions/new?category=show-and-tell) and the [showcase guide](docs/SHOWCASE.md) |
| Ask a question or discuss an idea | [Discussions](https://github.com/zevarix/themes/discussions) |

### Build a contribution

With **Node.js 24 or newer**, run these commands from the repository root:

```sh
node scripts/build-themes.mjs
node scripts/build-themes.mjs --check
```

No package installation is needed. Edit the palette JSON or preview sources,
rebuild, and open `index.html` in your browser. Commit all generated outputs
alongside your source changes: CSS, DTCG token JSON, SVG overviews, the explorer, browse pages,
the showcase, workbench, discovery files, and the starter's generated colors.
Pull request checks validate the data, catch stale generated files, and build
the release archives.

For changes to build or validation code, also run:

```sh
node --test scripts/*.test.mjs
```

The [Tailwind example](examples/tailwind/README.md),
[Style Dictionary consumer check](examples/dtcg-import/README.md), and isolated
framework qualification examples ([USWDS](examples/uswds/README.md),
[Foundation for Sites](examples/foundation/README.md),
[UIkit](examples/uikit/README.md), [Materialize](examples/materialize/README.md),
[Bulma](examples/bulma/README.md), and [Primer](examples/primer/README.md)) each
keep their own pinned dependencies and build/test commands. CI verifies them
independently; the core generator and plain web starter remain dependency-free.

## Sponsorship

You can support ongoing development, maintenance, testing, and documentation
through [GitHub Sponsors](https://github.com/sponsors/zevarix).

## A shared project

The [open feature issues](https://github.com/zevarix/themes/issues?q=is%3Aissue%20is%3Aopen%20label%3Aenhancement)
track the next additions, including more integration formats. Pick a focused
issue and discuss your approach before starting a larger contribution.

Maintained by [Peder Klockmann](https://www.pederklockmann.com/) ([@zevarix](https://github.com/zevarix)), part of the [Zevarix Studios](https://zevarix.com/) project ecosystem, with room
for your ideas and contributions. Gaming palette work by **Wren**, shared as
theme exports. Nature, Materials, and Retro Audio are original Zevarix Themes
palettes developed with **ChatGPT**.

[Support](SUPPORT.md) · [Code of Conduct](CODE_OF_CONDUCT.md) ·
[Private security reporting](SECURITY.md)

Theme data, code, and original documentation are available under the
[MIT License](LICENSE). The Code of Conduct retains its separate Contributor
Covenant attribution and Creative Commons license. See [asset credits](assets/README.md)
for artwork provenance and the GitHub icon license. Community screenshots keep
their creators' ownership and [recorded showcase permissions](docs/SHOWCASE.md#screenshot-permission).
Hardware names describe the palettes' inspiration; these are independent
interpretations, not official manufacturer color specifications or endorsements.

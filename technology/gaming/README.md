# Gaming colorations

**90 palettes · 180 light/dark combinations.**
Gaming-inspired colors for interfaces, spanning home consoles, handhelds,
arcade hardware, and original arcade interface palettes.

**[Explore the themes](https://themes.zevarix.com/)** ·
[Find a system](../SYSTEMS.md) · [Contribute](../../CONTRIBUTING.md)

## Pick a collection

| Collection | Palettes | Packs | Start here |
| --- | ---: | ---: | --- |
| **Consoles and handhelds** | 87 | 39 manufacturer packs | [Choose a manufacturer](consoles/README.md#choose-a-manufacturer) |
| **Arcade** | 3 | 1 | [Arcade palettes](arcade/README.md) |

Browse **Technology → Gaming → Consoles & handhelds → Nintendo**, for example, to try a palette in the
same working interface as its neighbors. Arcade is a sibling of Consoles under Gaming. [Computers](../computers/README.md) is a separate Technology branch. Each of the **40 packs** provides JSON data, ready-to-use
CSS, a light/dark SVG overview, and a README with its defaults and palette IDs.

The [complete system index](../SYSTEMS.md) links every palette to its current pack.
This collection is a growing set of hardware interpretations, with room for
more systems and distinct variants.

## Put a palette to work

1. Open a pack's README and choose a palette ID. The
   [Nintendo pack](consoles/nintendo/README.md) is a useful starting point.
2. Copy its `themes.css` into your project and set `data-coloration` and
   `data-theme` on the document root. Load one pack stylesheet at a time.
3. Use the shared CSS custom properties for surfaces, text, borders, controls,
   and decorative details. For native applications, read the same plain hex
   values from `themes.json`.
4. Review light and dark modes in the explorer, including the combinations
   shown in its Contrast view.

Every palette contains **20 interface colors per mode** and **four decorative
pop colors**. Each mode also has **12 shared status colors**. The
[shared token reference](consoles/README.md#interface-tokens) explains their roles
and CSS aliases. Using these files requires no build step or runtime dependency.

Product names describe inspiration. Colors are independent interpretations of
hardware, controls, displays, and branding; they do not claim official
manufacturer color accuracy or endorsement. Review contrast in the actual
interface where you use them.

## Import provenance

Original palette work by **Wren**, supplied in `retro-themes-complete.zip`.
The import retains **103 palettes**, including all **36 previously published
palettes** and **67 additions**. All retained IDs, interface colors, shared
semantic colors, and decorative pop colors match the supplied archive. The 36
previously published palette objects are preserved in full.

The sole palette metadata correction is the `gp2x` label and inspiration:
**GamePark Holdings GP2X**. The hardware is grouped under
[GamePark Holdings](consoles/gamepark-holdings/README.md), with its ID and colors
unchanged. Pack metadata, defaults, and catalog paths organize the material into
the collections above. Manufacturer folders follow the hardware brand depicted
in each palette rather than current corporate ownership.

Source archive SHA-256:

```text
5574b5c5b4d46564aa8cdec50f5bc895ff516a9a63327fa5730c9b492af7554a
```

The supplied notes record the palette author's design intent. They are not
measurements or a guarantee of exact hardware color reproduction. Additional
hardware references appear in individual pack READMEs where they explain a
manufacturer assignment.

Arcade Midnight is a later original contribution for Arcade Builders, developed
with ChatGPT. It is not part of the 103-palette import.

## Extend the collection

A new palette belongs in the appropriate pack's `themes.json`. A new hardware
brand or subject can have its own pack and entry in
[collections.json](../../collections.json). Keep existing IDs stable, explain
intentional color changes, and preserve attribution.

Follow the [contributor guide](../../CONTRIBUTING.md) and
[theme guide](../../docs/THEME_GUIDE.md). Update the affected pack README, this
collection's counts, and the [system index](../SYSTEMS.md), then run from the
repository root:

```sh
node scripts/build-themes.mjs
node scripts/build-themes.mjs --check
```

The build generates the pack CSS and SVG files and the interactive explorer.
Review both modes before including the source and generated files in a pull
request. The [preview development guide](../../preview/README.md) explains the
catalog and tree navigation.

Theme data, code, and original documentation are available under the
[MIT License](../../LICENSE). Imported palette credit remains with **Wren**;
contributors should retain the credit and source information for work they adapt.

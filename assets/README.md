# Project assets

## Social preview

[`social-preview.jpg`](social-preview.jpg) is the shared artwork for the repository
social preview, the explorer's Open Graph and Twitter cards, and the README.
It is **1774 × 887 pixels (2:1)** and **262,591 bytes**, below GitHub's 1 MB limit.
The artwork was generated for this project with ChatGPT's built-in image
generation tool, then encoded as a high-quality JPEG without cropping or resizing.
The pictured interface cards are illustrations; the explorer and palette JSON
remain the source for exact theme colors.

Keep the image URL, MIME type, dimensions, and alternative text in
[`preview/index.html`](../preview/index.html) in sync when replacing the banner.
Rebuild the root page with `node scripts/build-themes.mjs`. GitHub's repository
social preview is a separate setting: upload the same file under **Settings →
Social preview → Edit**. [GitHub's guidance](https://docs.github.com/en/repositories/managing-your-repositorys-settings-and-features/customizing-your-repository/customizing-your-repositorys-social-media-preview)
covers the supported image formats and size limit.

<details>
<summary>Generation prompt</summary>

```text
Use case: ads-marketing.
Asset type: public GitHub repository social preview and README hero for Zevarix Themes, an open community collection of interface color themes.
Create a finished, exceptionally polished editorial banner, exactly 1280 by 640 pixels, a wide 2:1 canvas with a solid background. The design should communicate that beautiful palettes become usable real interfaces. Modern Swiss-inspired graphic design with quiet retro sensibility. Warm ivory background (#eeeae2), near-black typography, deliberate negative space. Large, very crisp sans-serif title arranged as "Zevarix" then "Themes" on the left, with a tiny four-square palette mark above it. Supporting copy below. On the right, an artful, precise arrangement of four compact interface specimen cards: a warm off-white and charcoal card with vermilion accents; a pale sage and olive-green card; a deep ink and violet dark-mode card; a pale ice and cyan card. They show graceful miniature window chrome, abstract text lines, buttons and color swatches rather than readable fake UI text. Rich but restrained color; gentle card shadows; exquisite alignment, beautifully balanced weight. A thin row of palette-color blocks can anchor the lower edge, inset from canvas edges.
Text verbatim, and no other text: "Zevarix Themes" as the main title (Zevarix is spelled Z-e-v-a-r-i-x), "Open palettes for your next project." as the supporting line, and small "zevarix/themes" near the bottom.
Keep all lettering comfortably inside an 80-pixel safe margin and legible when viewed as a small social card. Do not use photos, controllers, console hardware, company mascots, trademark logos, watermarks, pixelated fonts, excessive gradients, grain, or busy texture. The collection will expand beyond retro consoles, so keep the visual about theme color and interface design. Flat-color large regions and clean antialiasing for a compact web-ready PNG under 1 MB. Deliver the final artwork, no surrounding mockup.
```

The requested size in the prompt was 1280 × 640; the tool returned 1774 × 887.
Published metadata describes the actual delivered file.

</details>

## GitHub mark

The explorer uses Primer Octicons' [`mark-github-24`](https://github.com/primer/octicons/blob/main/icons/mark-github-24.svg)
from GitHub, under the [MIT license](licenses/octicons.txt). The complete notice
is also embedded beside the symbol in the HTML source so standalone exports
retain it.

- Icon source blob: `81949e7b460a7bbf1cb2431462f6bd947e32f0ce`.
- License source blob: `aa1fa80ed83cf856fb31c22ba56557c42ca84488`.
- Copyright (c) 2026 GitHub Inc.


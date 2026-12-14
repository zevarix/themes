# Zevarix Themes web starter

A small working interface you can adapt to your own project. **Sonoran Dusk**
and **NES** demonstrate the same components in two palettes, each with light and
dark modes.

## Open it

Extract the whole starter ZIP, then open `index.html` in a browser. Keep the
files together. There is no package installation, build step, or local server
to set up. The files work directly from disk and can also be served as an
ordinary static website.

Choose a palette, switch modes, and add an idea as **A first thought** or
**Ready to try**. The note list and counts update together. Reset restores the sample
notes. Notes last for the current tab; the palette and mode preference can be
remembered in this browser when local storage is available. Adapt the sample
JavaScript to connect your own data.

## Files

| File | What to change |
| --- | --- |
| `index.html` | Page content, navigation, form fields, and component markup. |
| `styles.css` | Your layout, typography, spacing, and component styles. |
| `app.js` | Palette/mode controls and sample note interactions. |
| `themes.css` | Generated color tokens for the two palettes and their modes. |
| `themes.js` | Generated palette metadata used by the controls. |
| `select-control.css` | Generated shared cross-browser single-select styling; keep alongside the starter. |
| `LICENSE`, `CREDITS.md` | Notices to retain with redistributed files. |

Release downloads also include `release-manifest.json` with the exact version
and hashes. Generated theme files come from the repository's canonical palette
JSON; make shared palette changes in that source and rebuild.

## Make it yours

Start by changing the page title, navigation labels, and sample content in
`index.html`. Keep the theme controls while you try your content in both modes.
Use the shared color roles in your component styles:

```css
.card {
  background: var(--card);
  color: var(--ink);
  border: 1px solid var(--line);
}

.primary-button {
  background: var(--ink);
  color: var(--on-ink);
}

.primary-button:hover { background: var(--ink-hover); }
```

The theme stylesheet combines interface colors with the matching pack's status
colors. Decorative `--pop-1`, `--pop-2`, and later swatches are separate from
success, warning, error, and information roles. Keep text or an icon alongside
status colors and review your actual text/background combinations in both
modes.

The starter identifies a palette by its full collection path and palette ID,
so its two packs can safely share token names. To choose NES in dark mode:

```js
document.documentElement.dataset.palette = 'gaming/consoles/nintendo/nessy';
document.documentElement.dataset.theme = 'dark';
```

Sonoran Dusk uses `nature/landscapes/sonoran-dusk`. The sample controls already
set these attributes and keep their displayed selection in sync. A complete
pack stylesheet downloaded separately uses `data-coloration` instead; follow
the integration guide when replacing the starter's generated stylesheet with
one of those packs.

The generated theme file records its source palettes. To change those source
palettes or regenerate colors, work in a checkout of
[`zevarix/themes`](https://github.com/zevarix/themes) and run:

```sh
node scripts/build-themes.mjs
node scripts/build-themes.mjs --check
```

Rebuilding requires Node.js 24 or newer. Using the already generated starter
does not require Node.js. Keep your application's layout and behavior separate
from generated theme colors so palette updates are straightforward to review.

## Guides and versions

- [Integration guide](https://github.com/zevarix/themes/blob/main/docs/INTEGRATION.md)
  — add a stylesheet, map token roles, or read JSON in a native app.
- [Full token reference](https://github.com/zevarix/themes/blob/main/docs/THEME_GUIDE.md#understand-the-colors)
  — interface, shared status, decorative colors, and generated aliases.
- [Theme explorer](https://themes.zevarix.com/)
  — try the full collection and inspect specific contrast pairs.
- [Releases](https://github.com/zevarix/themes/releases)
  — download a complete collection or another starter version.

Release archives include `release-manifest.json` with the project version, exact
source commit, and file hashes. Keep that version recorded in your project.
The links above open current online documentation, which may describe a newer
version than your downloaded files.

## Credits and license

See the included [LICENSE](LICENSE) and [CREDITS.md](CREDITS.md). Preserve the MIT
copyright and permission notice when redistributing covered files, and retain
the relevant palette credits. NES draws on Wren's gaming palette work; Sonoran
Dusk is an original Zevarix Themes palette developed with ChatGPT. These are
independent color interpretations, not official manufacturer themes.

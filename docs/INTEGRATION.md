# Use a theme in your project

Start with a working page, copy a stylesheet into an existing application, or
read the colors as JSON. The palette files and starter have no runtime
dependencies and need no package installation.

## Start with the web example

1. Open the [releases page](https://github.com/zevarix/themes/releases) and choose
   the version you want to use.
2. Download the matching starter ZIP, such as
   `zevarix-themes-starter-v2.0.0.zip`.
3. Extract the entire ZIP, then open `index.html` in its extracted folder.
4. Switch between **Sonoran Dusk** and **NES**, try both modes, and use the sample
   form to see the same components respond in each palette.

The starter works directly from disk. Keep its files together when moving it.
In the complete theme archive, the same example is at `starter/index.html`.
You can also [try the starter online](https://themes.zevarix.com/starter/).

Read the starter's [README](../starter/README.md) for its file map and the first
changes to make. Its layout and controls are ordinary HTML, CSS, and JavaScript;
replace the sample content and behavior with your application while continuing
to use the same color roles.

## Add a pack to an existing page

For documentation generators (**Zensical**, **Astro + Starlight**) or CSS
frameworks (**Tailwind CSS**, **Bootstrap**, **USWDS**, **Foundation for Sites**,
**UIkit**, **Materialize**, **Bulma**, and **Primer**), see the [platform
adapter export guide](ADAPTERS.md) for generating a selected palette with native
role mappings, optional Sass or config files, and pinned source provenance.

For Tailwind **4.3.5**, open [`examples/tailwind/index.html`](../examples/tailwind/index.html)
from the complete theme archive or try the
[live example](https://themes.zevarix.com/examples/tailwind/).
The compiled example uses the archive's shared starter colors and runs directly
from disk. See the [Tailwind guide](../examples/tailwind/README.md) for the utility
mappings and the source build instructions.
For a design-token pipeline, use the [DTCG 2025.10 export](DESIGN_TOKENS.md)
and the [verified Style Dictionary import](../examples/dtcg-import/README.md).
For build-time selective pack imports via a deterministic data-only npm
tarball, see the [npm package guide](NPM_PACKAGE.md).
The canonical source JSON remains the editable palette format.

Download the complete theme archive from the same release. Find a pack through
its `catalog.json`, or browse the collection folders. Each pack contains its
authoritative JSON, generated CSS, SVG swatch preview, and DTCG color tokens.

For example, copy `nature/landscapes/themes.css` into your project as
`themes.css`, together with the license and relevant credits. Load it in your
document and choose a palette and mode:

```html
<!doctype html>
<html lang="en" data-theme="dark" data-coloration="sonoran-dusk">
  <head>
    <meta charset="utf-8">
    <meta name="viewport" content="width=device-width, initial-scale=1">
    <title>My project</title>
    <link rel="stylesheet" href="themes.css">
    <link rel="stylesheet" href="app.css">
  </head>
  <body>
    <main class="card">
      <h1>A place for your ideas</h1>
      <p>Your content, with the palette's shared interface colors.</p>
      <button type="button">Save changes</button>
    </main>
  </body>
</html>
```

Use the token names in `app.css`:

```css
body {
  margin: 0;
  padding: 2rem;
  background: var(--ground);
  color: var(--ink);
  font-family: system-ui, sans-serif;
}

.card {
  padding: 1.5rem;
  background: var(--card);
  border: 1px solid var(--line);
  border-radius: 1rem;
}

button {
  padding: 0.75rem 1rem;
  background: var(--ink);
  color: var(--on-ink);
  border: 1px solid var(--ink);
  border-radius: 0.5rem;
  font: inherit;
}

button:hover { background: var(--ink-hover); }
button:focus-visible { outline: 2px solid var(--ink); outline-offset: 3px; }
```

Change the root attributes to switch the selection:

```js
document.documentElement.dataset.theme = 'light';
document.documentElement.dataset.coloration = 'redwood';
```

Use an ID from the loaded pack. **Load one complete pack stylesheet at a time**:
pack stylesheets define root defaults and may reuse palette IDs. When an
application offers different packs, replace the active stylesheet and select
a palette from that pack. The starter demonstrates a different approach: it
generates a small stylesheet containing just its selected palettes from both
packs, with selectors that also distinguish the collection.

## Choose colors by their role

Each mode combines **20 required interface tokens** from the palette with
**12 required status tokens** from its pack. Additional tokens may be present.
Decorative pop colors are separate and remain the same in both modes.

| Interface element | Starting tokens |
| --- | --- |
| Page, card, and inset surface | `ground`, `card`, `panel` |
| Primary, secondary, and muted text | `ink`, `ink-2`, `ink-3` |
| Separators and control boundaries | `line`, `line-2` |
| Primary button | `ink` background, `on-ink` text, `ink-hover` on hover |
| Navigation | `sidebar`, `sidebar-text`, and the `side-*` tokens |
| Success message | `green-bg` background and `green-dark` text |
| Error message | `red-soft` background and `red-dark` text |
| Informational message | `info-bg` background and `info` text |
| Decorative swatches | `pop` in JSON or `--pop-1`, `--pop-2`, and so on in CSS |

Keep status labels and other non-color cues in the interface. A decorative red
swatch is not the error token, and a pale separator is not necessarily a clear
control boundary. Inspect your actual text sizes, backgrounds, focus states,
and disabled states in both modes. The explorer's **Contrast** tab checks
specific color pairs; it does not certify an entire application.

The [complete token guide](THEME_GUIDE.md#understand-the-colors) explains the
remaining roles and the generated `accent`, `accent-hover`, and `accent-soft`
CSS aliases.

## Read the data in a native app or custom tool

Read a pack's `themes.json`, select a palette by its `id`, then merge the two
objects for the desired mode. In JavaScript, given a parsed pack:

```js
const palette = pack.colorations.find(item => item.id === 'sonoran-dusk');
if (!palette) throw new Error('Palette not found');

const mode = 'dark';
const colors = { ...pack.semantic[mode], ...palette[mode] };
const decorativeColors = palette.pop;
```

The same operation works in other languages: read the hex strings and map the
named roles to your application's components. Identify a palette by
its **globally unique palette ID**, such as `sonoran-dusk`.

The [discovery guide](DISCOVERY.md) describes the catalog and live HTTP usage.
A browser page opened from disk should use the bundled starter, whose colors
are already embedded in its stylesheet; it does not need to fetch JSON through
a `file://` URL.

## Keep a dependable version

Keep the selected release's files together and record its version and
`sourceCommit` from `release-manifest.json`. The complete release catalog uses
relative file references inside the extracted archive. Resolve them against
the directory containing that catalog. The live website and its catalog follow
`main` and can change independently of your copy.

See [releases and compatibility](RELEASES.md) for verification commands and the
meaning of version changes. When upgrading, compare the release notes and
review your own interface in both modes.

## Preserve credits

Keep the [MIT copyright and permission notice](../LICENSE) with redistributed
theme files and retain the relevant palette credits. The starter includes its
own `LICENSE` and `CREDITS.md` so it can travel on its own. NES is based on
Wren's gaming palette work; Sonoran Dusk is an original Zevarix Themes palette
developed with ChatGPT. Hardware names describe independent inspiration, not
official specifications or manufacturer endorsement.


## Reuse the Light / Dark control

The explorer's two-button color-mode selector uses
[`shared/mode-control.css`](../shared/mode-control.css). Copy or load that MIT
stylesheet alongside your theme tokens. Keep Light before Dark in a labeled
group, and synchronize each native button's `aria-pressed` state with the
selected mode. The shared stylesheet supplies the sliding selection indicator,
focus treatment, icons' sizing, and reduced-motion/forced-colors handling.

The host application owns system preference initialization, persistence, and
applying its chosen palette. The CSS does not read storage or add a third
mode. Override the documented `--mode-control-*` properties in the stylesheet
when the control sits on a surface with different token roles; otherwise the
existing sidebar tokens supply its colors.

## Reuse single-select sizing

Copy or load [`shared/select-control.css`](../shared/select-control.css) after
your application styles to prevent native closed-dropdown sizing differences,
especially in Safari/WebKit. Keep ordinary HTML `select` markup, label and focus
behavior. Set `--select-control-height` to the intended height of neighboring
single-line fields; the host still supplies the font, color, border, and
background. The indicator uses the control's text color, and forced-colors
mode restores the native indicator. Multiple-selection listboxes are untouched.

The explorer and Workbench embed this stylesheet; the two starter examples
load its generated copy from the starter directory.

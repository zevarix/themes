# Zevarix Themes + Tailwind CSS

**Little plans** is a working static example: change the palette and mode, add a
note, and try the same components in a different atmosphere. It uses **Tailwind
CSS 4.3.5** and **@tailwindcss/cli 4.3.5**, pinned with an npm lockfile. The
application has no framework, bundler, remote fonts, or runtime CDN dependency.

[Open the live example](https://themes.zevarix.com/examples/tailwind/),
or extract the complete ZIP from [GitHub Releases](https://github.com/zevarix/themes/releases)
and open [`examples/tailwind/index.html`](index.html) in your browser. You can
open the same file from a repository checkout. The compiled CSS is ready to use.
Keep the shared `starter/` directory in place. Viewing the example requires
only a browser.

## Build and watch

To rebuild, use a source checkout with **Node.js 24 or newer** and npm. If you
started with a release ZIP, check out the `sourceCommit` from its release
manifest. The build uses the example's [pinned package files](package-lock.json).
Run these commands from the checkout root.

```sh
npm --prefix examples/tailwind ci
npm --prefix examples/tailwind run build
npm --prefix examples/tailwind test
```

`build` runs the pinned CLI with `--minify` and writes `styles.css`. Commit the
updated output along with source changes. The root theme build and the plain web
starter remain dependency-free; these npm dependencies belong only to this
example.

For development, keep a watcher running and refresh the page after editing:

```sh
npm --prefix examples/tailwind run watch
```

The watcher produces readable CSS. Run `build` again before committing so the
checked-in file stays in the production format. To serve the whole checkout
instead of opening the file directly, an optional Python 3 server is enough:

```sh
python3 -m http.server 8000
```

Then visit <http://localhost:8000/examples/tailwind/>. Start the server at the
repository root so the shared theme paths resolve.

## One palette source

The example reads the existing generated starter files directly:

```html
<link rel="stylesheet" href="../../starter/themes.css">
<link rel="stylesheet" href="styles.css">
<link rel="stylesheet" href="../../starter/select-control.css">
<script src="../../starter/themes.js" defer></script>
<script src="app.js" defer></script>
```

[`starter/themes.css`](../../starter/themes.css) supplies all palette values and
light/dark selectors. [`starter/themes.js`](../../starter/themes.js) supplies
every option, palette identity, label, inspiration, decorative swatch label, and
credit shown by the controls. The shared select stylesheet keeps the closed
dropdowns aligned with other fields across browsers. There is no second
palette list in this example.

Both starter files are generated from canonical collection `themes.json` files
by [`scripts/build-starter.mjs`](../../scripts/build-starter.mjs), through the
root build. If you change palette data or the starter selection, run:

```sh
node scripts/build-themes.mjs
node scripts/build-themes.mjs --check
```

Palette value changes become available to the example through those shared
files; they do not require copying colors or recompiling Tailwind. Rebuild
Tailwind when changing classes or alias definitions.

Do not import the shared theme stylesheet into `input.css`: the CLI would bundle
its palette values into `styles.css` and create another generated copy to keep
current. The separate runtime link is intentional.

## Map tokens to utilities

[`input.css`](input.css) disables automatic repository-wide class detection and
scans only this example's HTML and JavaScript:

```css
@import "tailwindcss" source(none);
@source "./index.html";
@source "./app.js";

@theme inline {
  --color-surface: var(--card);
  --color-ink: var(--ink);
  --color-line: var(--line);
}
```

Tailwind's `@theme inline` compiles an alias directly into the underlying runtime
variable. For example, `bg-surface` becomes `background-color: var(--card)`. The
active palette can change without changing any component classes. The default
Tailwind color namespace is cleared with `--color-*: initial`, keeping application
colors on the shared token contract.

| Role / Tailwind alias | Shared CSS variable | Example utility |
| --- | --- | --- |
| Page ground | `--ground` | `bg-ground` |
| Card or input surface | `--card` | `bg-surface` |
| Secondary panel | `--panel` | `bg-panel` |
| Main text | `--ink` | `text-ink` |
| Secondary text | `--ink-2` | `text-muted` |
| Decorative separator | `--line` | `border-line` |
| Input and control border | `--line-2` | `border-control-line` |
| Primary action | `--ink` | `bg-action` |
| Primary action hover | `--ink-hover` | `hover:bg-action-hover` |
| Text on primary action | `--on-ink` | `text-on-action` |
| Error / strong / surface | `--red` / `--red-dark` / `--red-soft` | `border-error`, `border-error-strong`, `bg-error-surface` |
| Warning / line / surface | `--amber` / `--amber-line` / `--amber-bg` | `bg-warning`, `border-warning-line`, `bg-warning-surface` |
| Success / strong / surface | `--green` / `--green-dark` / `--green-bg` | `bg-success`, `border-success-strong`, `bg-success-surface` |
| Information / line / surface | `--info` / `--info-line` / `--info-bg` | `text-info`, `border-info-line`, `bg-info-surface` |
| Decorative swatches 1–4 | `--pop-1` through `--pop-4` | `bg-pop-1` through `bg-pop-4` |

These aliases work with Tailwind's color utility families. Only the classes used
in the scanned files are emitted. Keep class names complete in source; construct
data attributes or choose whole class strings instead of interpolating fragments
such as `bg-${status}`.

For the underlying contract, see the [integration guide](../../docs/INTEGRATION.md)
and [token reference](../../docs/THEME_GUIDE.md#understand-the-colors).

## Palettes, modes, and states

The app reads `window.ZEVARIX_STARTER_THEMES` and sets the full palette key and
mode on the document root:

```js
const theme = window.ZEVARIX_STARTER_THEMES[0];
document.documentElement.dataset.palette = theme.key;
document.documentElement.dataset.theme = 'dark';
```

The same `bg-surface text-ink border-line` classes work in both modes. No
Tailwind `dark:` variants are needed for these colors: `starter/themes.css`
selects the appropriate values. The app initially uses the first generated
palette in light mode, or a valid saved preference. Appearance preferences use
the example's own optional local-storage key; notes last only for the current
tab. The page still works when storage is unavailable.

Status colors communicate real interaction states, with words alongside them:

| To try | Result |
| --- | --- |
| Submit an empty or whitespace-only note | Error surface and border, an explanation, focus returned to the input, and `aria-invalid`. |
| Add a note with an existing title, ignoring letter case | Warning feedback; the duplicate is not added. |
| Add a new note | Success feedback and an updated count. |
| Choose **A first thought** or **Ready to try** | Warning or success colors on the labeled note state. |
| Remove a note or reset the samples | Informational feedback; removing a note moves focus to the next available remove button or the input. |

The decorative illustration and swatches use `--pop-*` separately. A palette's
decorative red, green, or gold does not become an error, success, or warning
color. Body text uses the interface text tokens on status surfaces. Review the
actual text/background pairs in both modes when adapting the example.

Buttons and the note shortcut move down 1px and scale to 98.5% while pressed,
with a 90ms transition limited to transforms and colors. Reduced-motion
preferences disable the movement and transitions; pressed colors still change
immediately. The treatment uses CSS only and leaves the controls' layout, focus
outlines, and touch targets intact.

## Files and verification

| File | Purpose |
| --- | --- |
| `index.html` | Static content, accessible controls, and complete Tailwind utility classes. |
| [`input.css`](input.css) | Build source for Tailwind imports, isolated class scanning, semantic aliases, and feedback styles. |
| `styles.css` | Compiled, minified stylesheet included in the release. |
| `app.js` | Metadata-driven palette controls and the note interaction. |
| [`package.json`](package.json), [`package-lock.json`](package-lock.json) | Build scripts and pinned dependencies in the source checkout. |
| [`example.test.mjs`](example.test.mjs) | Source tests for shared assets, semantic mappings, and runtime references. |
| [`LICENSE-TAILWIND.txt`](LICENSE-TAILWIND.txt), [`LICENSE-LUCIDE.txt`](LICENSE-LUCIDE.txt) | Included notices for Tailwind and the inline Lucide and Feather icons. |

After a production build, this checks that the committed CSS is current:

```sh
npm --prefix examples/tailwind run build
git diff --exit-code -- examples/tailwind/styles.css
```

Also try every supplied palette in both modes, keyboard-only operation, the
form states above, and a narrow viewport. These source-contract tests complement
browser checks; they do not claim visual accessibility or browser coverage.
Use a browser supported by [Tailwind CSS v4](https://tailwindcss.com/docs/compatibility).

This is a direct CSS-variable integration and does not consume or depend on the
repository's DTCG exports. To adapt it outside this checkout, copy the example
files and the generated starter theme files, update their relative links, and
retain the applicable notices and credits.

## Credits and references

The example and theme data use the repository's [MIT License](../../LICENSE).
Retain that copyright and permission notice when redistributing covered files.
See [starter credits](../../starter/CREDITS.md) for the current palettes and their
sources; the page also shows the selected palette's generated credit and source
link. Hardware names describe independent inspiration, without endorsement.
Tailwind CSS uses the [MIT License](LICENSE-TAILWIND.txt). Keep that notice with
the compiled stylesheet, which also retains the Tailwind version and license banner.

The six inline UI icons (`notepad-text`, `arrow-up-right`, `arrow-down`, `plus`,
`info`, and `x`) come from [Lucide](https://lucide.dev/), via the pinned
[`@iconify-json/lucide` 1.2.100 package](https://www.npmjs.com/package/@iconify-json/lucide/v/1.2.100).
Their SVG paths are unchanged; display sizes and decorative accessibility
attributes are set in `index.html`. Each uses a 24×24 view box, `currentColor`,
and the same rounded stroke treatment. The icons need no runtime package or
network request. Retain [the upstream license notices](LICENSE-LUCIDE.txt),
including the Feather MIT notice for the inherited icons, when copying them.

Official Tailwind references:

- [CLI installation](https://tailwindcss.com/docs/installation/tailwind-cli)
- [Theme variables and `@theme inline`](https://tailwindcss.com/docs/theme#referencing-other-variables)
- [Explicit source detection](https://tailwindcss.com/docs/detecting-classes-in-source-files#disabling-automatic-detection)
- [Tailwind CSS 4.3.5 on npm](https://www.npmjs.com/package/tailwindcss/v/4.3.5)
- [Tailwind CLI 4.3.5 on npm](https://www.npmjs.com/package/@tailwindcss/cli/v/4.3.5)

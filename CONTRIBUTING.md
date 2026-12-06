# Contributing to Zevarix Themes

Designers, developers, writers, and curious first-time contributors are welcome.
You can add a palette, improve an existing one, build a new collection, refine the
preview, or make the documentation easier to follow.

Start with the [theme explorer](https://zevarix.github.io/themes/) to see how the
colors work together. **Gaming**, **Nature**, **Materials**, and **Retro** offer
different sources of inspiration. The [collection directory](COLLECTIONS.md)
links the current packs, palette lists, and usage guides. Other subjects and
styles are welcome.

## Choose a starting point

| I want to… | Start here |
| --- | --- |
| Add or improve a palette | Read the [theme guide](docs/THEME_GUIDE.md), then open a pull request. |
| Suggest a theme or collection without writing code | Use the [issue chooser](https://github.com/zevarix/themes/issues/new/choose). Reference images, color values, and a description of the idea help. |
| Ask a question or share a project using these themes | Join [Discussions](https://github.com/zevarix/themes/discussions). |
| Fix a bug or improve the explorer | Read the [preview development guide](preview/README.md). Small, focused fixes can go straight to a pull request. |
| Report a security problem | Follow the private reporting instructions in [SECURITY.md](SECURITY.md). |

A typo, a clearer color label, a missing attribution, or a reproducible bug report
is a useful first contribution. Look for
[good first issues](https://github.com/zevarix/themes/issues?q=is%3Aissue%20is%3Aopen%20label%3A%22good%20first%20issue%22)
and [help wanted](https://github.com/zevarix/themes/issues?q=is%3Aissue%20is%3Aopen%20label%3A%22help%20wanted%22).
Those lists may be empty while the project is getting started.

For a substantial new collection, a schema change, or a large interface change,
describe the idea in an issue or Discussion first so we can agree on its fit.
You do not need advance permission for a small contribution. Draft pull requests
are welcome if you want feedback while you work.

## Make your first change

You need Git and **Node.js 24 or newer** to build the files. There is no package
installation step. Documentation-only edits can also be made through GitHub's
file editor.

1. Fork this repository to your GitHub account.
2. Clone your fork and create a branch:

   ```sh
   git clone https://github.com/YOUR-USERNAME/themes.git
   cd themes
   git switch -c add-my-theme
   ```

3. Make a focused change. For colors, edit the collection's `themes.json`.
   For the explorer, edit the files in `preview/`. The root `index.html` and
   collection `themes.css` and `preview.svg` files are generated outputs.
4. From the repository root, build and check:

   ```sh
   node scripts/build-themes.mjs
   node scripts/build-themes.mjs --check
   ```

5. Open the root `index.html` in your browser. It works directly from disk.
   Review your palette in light and dark mode, or exercise the interface behavior
   you changed. The [theme guide](docs/THEME_GUIDE.md#review-a-theme-in-use) gives
   a short visual review checklist.
6. Review `git diff`, then commit the source changes and their generated files.
   Push your branch and open a pull request against `zevarix/themes:main`.

If a check fails, its message should identify the file or value to fix. A stale
output means you need to run the build command and include the regenerated file.
If you are stuck, open a draft PR or ask in Discussions and include the error
message.

For changes to build or validation code, also run the dependency-free test suite:

```sh
node --test scripts/*.test.mjs
```

Importing a theme archive? Follow the
[import guidance](docs/THEME_GUIDE.md#import-a-theme-archive) to merge its palettes
into the current catalog.

## What to include in a pull request

- Explain what changed and why. Link an issue if there is one; an issue is not
  required for every small fix.
- For a new palette, include its collection path, stable ID, inspiration, and
  credit or source information. For an existing palette, explain intentional
  color changes and preserve its ID.
- Add screenshots in **both light and dark mode** for visual changes. A link to
  a live preview is helpful if you have one, but you do not need to host a site.
- State the checks you actually ran and any remaining limitations. For explorer
  behavior, also try keyboard interaction and a narrow viewport.
- Update the relevant guide or collection README when usage or contents change.

Maintainers review the result, ask for changes when needed, and squash accepted
pull requests into `main`. Automated checks help catch invalid data and stale
outputs; visual quality and usability still need human review. Contributors do
not need access to the project's deployment settings or private infrastructure.

## Credit and licensing

The project uses the [MIT License](LICENSE). By intentionally submitting a
contribution, you agree that it may be distributed under that license and confirm
that you have the right to submit it. No contributor license agreement (CLA) or
signed-off-by/DCO process is required.

The [Code of Conduct](CODE_OF_CONDUCT.md) is adapted from Contributor Covenant
and retains its separate Creative Commons license and attribution.

Keep existing credits and license notices. For adapted work, include the author,
source link, applicable license, and what you changed in the palette's `source`
note and/or its collection README. Do not copy an image, logo, font, or theme file
just because it is publicly viewable. Link to a reference when you do not have
permission to redistribute it. Product and hardware names describe inspiration;
they must not imply official endorsement.

AI-assisted contributions are welcome under the same expectations: understand
and review what you submit, verify its behavior, and supply accurate attribution.
No particular assistant, editor, or paid service is required.

## Working together

Please follow the [Code of Conduct](CODE_OF_CONDUCT.md). Give specific,
constructive feedback and make room for different design preferences and levels
of experience. Maintainers review contributions as time allows; a clear, focused
submission makes that easier.

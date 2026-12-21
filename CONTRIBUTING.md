# Contributing to Zevarix Themes

Designers, developers, writers, and curious first-time contributors are welcome.
You can add a palette, improve an existing one, build a new collection, refine the
preview, or make the documentation easier to follow.

Start with the [theme explorer](https://themes.zevarix.com/) to see how the
colors work together. **Technology**, **Nature**, and **Materials** offer
different sources of inspiration. The [collection directory](COLLECTIONS.md)
links the current packs, palette lists, and usage guides. Other subjects and
styles are welcome.

## Choose a starting point

| I want to… | Start here |
| --- | --- |
| Design a palette in my browser | Open the [workbench](https://themes.zevarix.com/workbench/) and follow the [design and export guide](docs/WORKBENCH.md). |
| Add or improve a palette | Read the [theme guide](docs/THEME_GUIDE.md), then open a pull request. |
| Request a theme or collection without writing code | [Request a theme](https://github.com/zevarix/themes/issues/new?template=02-theme-request.yml). A description is enough; references and colors are optional. |
| Build a theme someone requested | Browse [open requests](https://github.com/zevarix/themes/issues?q=is%3Aissue%20is%3Aopen%20label%3Atheme-request), then follow [Pick up a request](#pick-up-a-request). |
| Share a project using these themes | Start a [Show and tell](https://github.com/zevarix/themes/discussions/new?category=show-and-tell), with optional [showcase submission](docs/SHOWCASE.md). |
| Ask a question or discuss an idea | Join [Discussions](https://github.com/zevarix/themes/discussions). |
| Fix a bug or improve the explorer | Read the [preview development guide](preview/README.md). Small, focused fixes can go straight to a pull request. |
| Add or improve a platform adapter | Read the [platform adapter guide](docs/ADAPTERS.md#adding-a-new-platform-adapter) and register targets in [`shared/theme-adapters.js`](shared/theme-adapters.js). |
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

## Design in your browser

The [workbench](https://themes.zevarix.com/workbench/) lets you start from
any palette, edit both interface modes and decorative swatches, and download a
complete one-palette JSON pack or ready-to-use CSS. Shared status colors,
original source notes, and credit links stay with the design. A local draft
helps you return to unfinished work when browser storage is available;
download JSON to keep an editable copy outside that browser, then use
**Open palette JSON** to resume it later. **Undo** and **Redo** let you revisit
the last 50 edits in the current tab, including swatch changes and **Reset edits**.

The [workbench guide](docs/WORKBENCH.md) takes you from the first edit to a
reviewable contribution, including how to merge the exported palette into an
existing source pack or register a new one. Downloading does not submit or
publish your design. You can ask for help in a theme request or Discussion if
you prefer not to prepare a pull request yourself.

## Share a project

An app, website, or experiment using the themes is welcome in
[Show and tell](https://github.com/zevarix/themes/discussions/new?category=show-and-tell).
Describe what you made and the palettes you used. To be considered for the
[showcase](https://themes.zevarix.com/showcase/), include a public project
link, screenshot, preferred credit, and the optional screenshot permission.
The [showcase guide](docs/SHOWCASE.md) covers selection, updates, and removal.
You can share your work and ask for feedback without opting in to the gallery.

## Request a theme

You can contribute an idea without knowing Git, writing code, or choosing exact
color values. Open [Request a theme](https://github.com/zevarix/themes/issues/new?template=02-theme-request.yml),
give it a short title after the prefilled `[Request]`, and describe what you
would like someone to make. Below the title, only the description is required.
Examples, preferred colors, light/dark ideas, and where you would use it are
optional. A new collection or a change to an existing palette is welcome too.

Requests receive the `theme-request`, `theme`, and `needs triage` labels and
appear in the [open request list](https://github.com/zevarix/themes/issues?q=is%3Aissue%20is%3Aopen%20label%3Atheme-request).
The title stays editable; the `theme-request` label keeps the list organized.
A maintainer or volunteer can develop the idea and share a preview. Follow the
issue to answer questions and give feedback; you do not need to submit a commit
or pull request yourself.

## Pick up a request

1. Browse [open requests](https://github.com/zevarix/themes/issues?q=is%3Aissue%20is%3Aopen%20label%3Atheme-request).
   Read the description, comments, assignee, and linked pull requests to see
   whether someone is already working on it. Coordinate with that person before
   starting a second implementation.
2. If nobody has picked it up, leave a comment saying you would like to work on
   it. Ask any design questions in the issue. For a substantial new collection,
   agree on its fit and scope before building the full set.
3. Follow [Make your first change](#make-your-first-change) and the
   [theme guide](docs/THEME_GUIDE.md). Share a light/dark preview in the issue or
   a draft PR so the requester can give feedback.
4. Commit your source changes and generated files, push your branch, and open a
   PR against `main`. When it completes the request, put `Closes #123` in the PR
   description, replacing `123` with the request's number. For partial work, use
   `Refs #123` and explain what remains.
5. Keep the request open while the work is in progress. Merging a completed,
   linked PR into `main` closes it. If you need to step away, leave a comment so
   another contributor can continue.

Maintainers remove `needs triage` after reviewing a request and can add
`help wanted` when it is ready for someone to build. Add `good first issue` only
when the work is suitable for a newcomer. A request is an invitation for the
community; it does not assign work to the person who suggested it.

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
   For the explorer, edit the files in `preview/`. For platform adapters, edit
   `shared/theme-adapters.js` and the matching isolated example under
   `examples/`. The root `index.html`,
   collection CSS/SVG files, `browse/` pages, `showcase/index.html`,
   `workbench/index.html`, `catalog.json`, `sitemap.xml`, and `llms.txt` are
   generated outputs; rebuild them from their sources. Showcase metadata lives
   in `showcase/data.json`; see its
   [maintainer guide](docs/SHOWCASE.md#maintaining-the-gallery).
4. From the repository root, build and check:

   ```sh
   node scripts/build-themes.mjs
   node scripts/build-themes.mjs --check
   ```

5. Open the root `index.html` in your browser. It works directly from disk.
   Review your palette in light and dark mode, or exercise the interface behavior
   you changed. The [theme guide](docs/THEME_GUIDE.md#review-a-theme-in-use) gives
   a short visual review checklist. For form-control styling changes, also run
   the [cross-browser control sizing check](preview/README.md#check-form-control-sizing).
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

Palette data, code, and original documentation use the [MIT License](LICENSE).
By intentionally submitting those contributions, you agree that they may be
distributed under that license and confirm that you have the right to submit
them. No contributor license agreement (CLA) or signed-off-by/DCO process is
required.

Community project screenshots keep their creators' ownership. Their
[recorded showcase permission](docs/SHOWCASE.md#screenshot-permission) allows
public repository storage and display on the gallery; it does not automatically
apply the MIT License to the image or the project it depicts.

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

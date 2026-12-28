# Data-only npm package distribution

Zevarix Themes can be packaged as a narrow, data-only npm package generated
directly from the canonical catalog and committed pack assets. The repository
keeps its zero-dependency architecture (no root `package.json`), offline ZIP
releases, explorer, workbench, and platform adapter exports unchanged.

> **Publication status:** Building and testing the package locally or in CI does
> **not** publish anything to the public npm registry or reserve a package name.
> Registry publication requires explicit maintainer authorization.

## Package boundary

The generated package contains **data, stylesheets, credits, and metadata only**:

| Included | Purpose |
| --- | --- |
| `<collection>/themes.css` | Canonical generated CSS custom properties (both light and dark modes). |
| `<collection>/themes.json` | Authoritative palette and semantic status hex values. |
| `<collection>/themes.tokens.json` | Generated DTCG 2025.10 color-token exports. |
| `<collection>/README.md` (and ancestor `README.md`) | Original palette inspiration notes and attribution credits. |
| `catalog.json` | Package-local discovery manifest (`urlBase: "."`, relative pack paths, no live website asset or preview URLs). |
| `collections.json` | Canonical v2 collection hierarchy. |
| `package-manifest.json` | Exact `sourceCommit`, byte counts, and SHA-256 digests for every other file in the package. |
| `LICENSE`, `CHANGELOG.md`, `README.md`, `package.json` | MIT license, release notes, usage summary, and closed `exports` map. |

**Excluded by allowlist:** `index.html`, `browse/`, `workbench/`, `showcase/`,
`starter/`, `examples/`, `preview/`, `assets/`, SVG preview sheets, build
scripts, shared JS helpers, and any untracked or ignored files.

The package declares:

- **Zero runtime dependencies** and **zero install scripts** (`scripts` omitted).
- **`sideEffects: ["**/*.css"]`** so bundlers retain imported stylesheets while
  treating JSON imports as side-effect-free.
- **Explicit closed `exports` map**: every pack CSS, JSON, DTCG, and credit
  subpath is listed explicitly; unknown or unexported subpaths fail cleanly.

## Selective imports

Import only the pack you need. **Load one complete CSS pack stylesheet at a
time** because pack stylesheets define root defaults.

```css
@import "@zevarix/themes/nature/landscapes/themes.css";
```

```html
<html lang="en" data-coloration="sonoran-dusk" data-theme="dark">
```

In JavaScript, TypeScript, or build pipelines:

```js
import landscapes from "@zevarix/themes/nature/landscapes/themes.json" with { type: "json" };
import nintendoTokens from "@zevarix/themes/technology/gaming/consoles/nintendo/themes.tokens.json" with { type: "json" };
import catalog from "@zevarix/themes/catalog.json" with { type: "json" };
```

## Consumer tooling vs. maintainer requirements

- **Downstream consumers:** Any modern browser supporting CSS custom properties
  and `color-mix(in srgb, ...)` can consume the CSS files; any JSON reader,
  bundler, or Node.js runtime supporting `package.json#exports` can consume the
  JSON and DTCG files. Installed package size is larger than served browser
  bytes because consumers selectively import one pack at a time.
- **Maintainer build / CI:** Building and verifying the package requires Git and
  Node.js 24+ (matching [RELEASES.md](RELEASES.md#build-release-archives)).

## Build and verify locally

From a clean, committed checkout at the repository root:

```sh
node scripts/build-npm-package.mjs --version 2.0.0 --output ../themes-npm-2.0.0 --pack
```

Options:

- `--version X.Y.Z` (required): stable version matching a heading in `CHANGELOG.md`.
- `--output NEW_DIRECTORY` (required): new directory outside the repository checkout.
- `--name <pkg>` (optional, default `@zevarix/themes`): target package name.
- `--pack` (optional): runs `npm pack --offline --ignore-scripts` and writes
  `SHA256SUMS.txt` beside the `.tgz` tarball.

To test a local tarball in an isolated downstream project without publishing:

```sh
npm install --offline --ignore-scripts --save-exact ../themes-npm-2.0.0/zevarix-themes-2.0.0.tgz
```

Run the automated package build, determinism, allowlist, and offline consumer
proof tests with:

```sh
node --test scripts/build-npm-package.test.mjs
```

## Versioning, upgrades, and credits

The npm package follows the exact same `MAJOR.MINOR.PATCH` contract documented
in [RELEASES.md](RELEASES.md#compatibility-policy):

- Pin exact versions when reproducible color bytes matter.
- Check `CHANGELOG.md` and `package-manifest.json` (`sourceCommit`) when upgrading.
- Retain `LICENSE` and the matching collection `README.md` credits whenever
  redistributing palette data or stylesheets.

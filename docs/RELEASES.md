# Releases and compatibility

A release is a named snapshot of the palette data, generated assets, and
browser tools. Download it from
[GitHub Releases](https://github.com/zevarix/themes/releases) to keep an exact
version in your project. The live GitHub Pages site follows `main`.

## Choose a download

The v2.0 migration is described in [MIGRATION_V2.md](MIGRATION_V2.md). The published v1.1.0 archives remain unchanged.

Version `2.0.0` uses tag `v2.0.0` and has two ZIP downloads.

| File | Contents |
| --- | --- |
| `zevarix-themes-v2.0.0.zip` | All registered palette packs with JSON, CSS, SVG previews, and DTCG 2025.10 color tokens. It also includes the release catalog, explorer, workbench, plain starter, compiled Tailwind example, guides, licenses, and credits. |
| `zevarix-themes-starter-v2.0.0.zip` | The small web starter, its generated theme colors, README, license, and credits. |
| `SHA256SUMS.txt` | SHA-256 checksums for both ZIP files. |

Each ZIP has one containing directory with the same name as the archive minus
`.zip`. Extract it and open the page you want in a browser. In the complete
archive, the entry points are listed in its root README.

| Page in the complete archive | What to try |
| --- | --- |
| `index.html` | Browse, compare, and export palettes in the explorer. |
| `workbench/index.html` | Edit a palette and download JSON or CSS. See the [workbench guide](WORKBENCH.md). |
| `starter/index.html` | Use the plain web starter. |
| `examples/tailwind/index.html` | Try the compiled Tailwind example. See its [guide](../examples/tailwind/README.md). |

In the standalone starter archive, open `index.html` directly. All four pages
run from disk without a server or package installation. Keep the extracted
directories together so the Tailwind example can load the shared files in
`starter/`. Follow the [design-token guide](DESIGN_TOKENS.md) to use the
`*.tokens.json` exports in a token pipeline.

### Verify a download

Download `SHA256SUMS.txt` alongside both ZIP files. On macOS or Linux, run from
that directory:

```sh
shasum -a 256 -c SHA256SUMS.txt
```

If you downloaded only one ZIP, compare its digest to the matching line in
`SHA256SUMS.txt`:

```sh
shasum -a 256 zevarix-themes-starter-v2.0.0.zip
```

In PowerShell, compute the same digest with:

```powershell
Get-FileHash .\zevarix-themes-starter-v2.0.0.zip -Algorithm SHA256
```

The digest should match exactly, ignoring letter case. Checksums detect
different bytes; keep the release URL and source revision as provenance too.

## What is pinned

Each archive includes `release-manifest.json` with:

| Field | Meaning |
| --- | --- |
| `schemaVersion` | Manifest format version; initially `1`. |
| `version` and `tag` | Project release version and intended Git tag. |
| `sourceCommit` | Full Git commit SHA used to build the archive. |
| `repository` | Project repository URL. |
| `artifact` | `themes` or `starter`. |
| `files` | Each bundled file's relative `path`, byte count, and SHA-256 digest. |

The manifest covers the other files in its archive. It does not list its own
hash; the ZIP's published checksum covers the complete archive, including the
manifest. The builder does not invent a build date or use the current clock
to change archive contents.

### Release catalog versus live catalog

The v2 complete archive's `catalog.json` uses `schemaVersion: 2` and adds
`release.version`, `release.sourceCommit`, and `urlBase: "."`. Its asset,
preview, collection, and license references resolve relative to the directory
containing that catalog. Collection and palette preview links open the bundled
explorer; the data and styles stay within the same released snapshot.

`homepage` and `repository` remain external project links. The explorer also
retains links to public project resources such as GitHub and the live catalog;
following those links intentionally leaves the offline snapshot.

The website's catalog uses absolute live URLs. Fetching an old copy of that
website catalog alone does not pin its linked assets. Use a release archive,
or explicitly vendor files from a full Git commit SHA, for reproducible input.

## Compatibility policy

Project releases use `MAJOR.MINOR.PATCH` versions. The public data contract
includes collection paths, globally unique palette IDs, required token
names and meanings, and documented source/export shapes. The release archive's
documented asset paths are part of that contract.

| Change | Version policy |
| --- | --- |
| Remove or rename an existing collection path, palette ID, or required token; change a token's meaning; make an incompatible data/export change | Major release |
| Add palettes, collections, optional metadata, or compatible export capabilities | Minor release |
| Correct a color value while preserving the palette's intended roles; fix a generator, example, or documentation error | Patch release |

Color corrections can visibly change an interface, including when shared
status colors change for an entire pack. Release notes identify affected packs
or palettes and explain the correction. Substantial intentional palette
redesigns belong in a minor release and must be called out; a new palette ID is
preferable when the design represents a different identity. Pin a release if
your application requires exact existing color values.

Optional fields may grow without invalidating readers; ignore unknown optional
metadata and check the relevant `schemaVersion`. Display labels are separate
from stable IDs. Review your own text/background pairings and component states
when updating, even within a major version.

The `version` inside a palette pack describes that pack's data revision. It is
independent of the project release version: one release combines many packs,
and a pack may remain unchanged across several releases. The release manifest
and Git commit identify the complete snapshot.

## Build release archives

Maintainers need Git and Node.js 24 or newer to build the release archives.
The packager uses the checked-in compiled Tailwind stylesheet.
The builder compares bundled source bytes with Git, so a checkout must preserve
the committed line endings. On Windows, create a release checkout with line
ending conversion disabled for that repository:

```sh
git clone --config core.autocrlf=false https://github.com/zevarix/themes.git themes-release-source
cd themes-release-source
```

This leaves global Git settings unchanged. Normal use of downloaded palettes
does not require Git or any line ending configuration.

Check out the exact commit intended for release, with all source and generated
files committed. First run the normal validation:

```sh
node scripts/build-themes.mjs --check
node --test scripts/*.test.mjs
```

Run the pinned Tailwind example checks separately to confirm that its
compiled stylesheet matches the source. These packages are isolated to the
example.

```sh
npm --prefix examples/tailwind ci
npm --prefix examples/tailwind run build
npm --prefix examples/tailwind test
git diff --exit-code -- examples/tailwind/styles.css
```

Build the same clean, reviewed commit twice, using new output directories
outside the checkout.

```sh
node scripts/build-release.mjs --version 2.0.0 --output ../themes-release-2.0.0
node scripts/build-release.mjs --version 2.0.0 --output ../themes-release-2.0.0-repeat
cmp ../themes-release-2.0.0/SHA256SUMS.txt ../themes-release-2.0.0-repeat/SHA256SUMS.txt
(cd ../themes-release-2.0.0 && shasum -a 256 -c SHA256SUMS.txt)
(cd ../themes-release-2.0.0-repeat && shasum -a 256 -c SHA256SUMS.txt)
```

The builder refuses dirty or untracked checkout content, stale generated files,
and an existing output directory. It packages an explicit set of project files
and catalog-derived assets. File order, timestamps, and archive attributes are
fixed. The output includes both ZIPs and their checksum file.

Extract both archives with a ZIP tool. Check `release-manifest.json` in each
archive against the extracted files and confirm that `sourceCommit` equals the
reviewed commit. Check the catalog asset paths, guides, credits, and license
files. Open the packaged pages and exercise the explorer comparison, workbench
undo and redo, workbench JSON reopen and CSS download, starter palette switch,
and Tailwind palette switch and note form.

Publish a release whose tag points to the manifest's exact `sourceCommit`,
attach the two ZIPs and `SHA256SUMS.txt`, and use the matching
[changelog entry](../CHANGELOG.md#200) for release notes. After publication,
verify that the tag resolves to the reviewed commit. Download the three
published assets into a new directory. Compare the downloaded
`SHA256SUMS.txt` byte for byte with the locally reviewed copy, then verify both
downloaded ZIPs against that checksum list. Keep published versions unchanged
and deliver corrections in a new release.

For projects that prefer an npm tarball built from the exact same committed
catalog and version contract (without bundling website UI or runtime
dependencies), see the [data-only npm package guide](NPM_PACKAGE.md).

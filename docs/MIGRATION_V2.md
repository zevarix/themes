# Migrating to Zevarix Themes v2

This is the planned v2.0 breaking catalog change. It is not a release announcement.
The existing v1.1.0 release remains available unchanged.

## What changes

The repository and explorer now have one matching hierarchy. A palette's
existing ID is globally unique, immutable, and independent of its collection.
The migration retains all 128 registered palette IDs and all original source
pack bytes. The generated CSS, tokens, swatches, catalog and HTML are rebuilt
from the moved packs.

| Previous source directory | New source directory |
| --- | --- |
| gaming/consoles/ | technology/gaming/consoles/ |
| gaming/arcade/ | technology/gaming/arcade/ |
| gaming/computers/ | technology/computers/ |
| retro/audio/ | technology/audio/ |
| development/terminals/ | technology/terminals/ |

Nature and Materials are unchanged. There are no duplicate legacy directories,
redirect tables in the palette runtime, or parallel classification catalogs.
New design-style collections are added when there is real source material.

## Consumers

Check catalog.json's schemaVersion, now 2. Walk the collection tree and find a
palette by its globally unique ID, then use the containing collection's assets
URLs to fetch its pack. Do not concatenate a hardcoded collection path from a
palette ID. Tags are lowercase descriptive IDs; tags on collections inherit
through their children, and paletteTags adds selected palette-specific tags.
These fields describe discovery, not CSS color values.

Explorer and Workbench links use #palette=nessy (and comparePalette for the
other comparison side). Old explorer hash links with an existing palette ID
still resolve by ID; new links omit the collection parameter. Old physical
file and static browse URLs at moved locations are intentionally retired.

The adapter command selects the global ID directly:

    node scripts/export-adapter.mjs --palette command-blue --target zensical --output /tmp/plt-theme

The export manifest still records the actual source and collection location
as provenance, not as the identity of the palette. Existing pinned adapter
bundles remain usable without modification. The plain web starter and Tailwind
example use global IDs in their data-palette attributes.

## Local editing data

Workbench v2 uses the same protected draft storage slot so existing v1 drafts
cannot disappear or be silently overwritten. The embedded version is now 2.
A v1 draft is shown as an incompatible saved draft, with the existing recovery
download/copy controls. Download that raw recovery data before choosing a
replacement. A v2 draft fingerprint covers its source palette and pack
metadata, not the directory path or tags. A v2 draft and exported JSON remain
reopenable after an organizational move with unchanged source data.

Workbench v1 exported JSON does not directly import into v2. Use the exact
pre-migration snapshot at commit fdd5374ee9d052a859731a2527a211d43b65b006
to reopen the old portable pack and retain its source notes, colors and license.
An automatic v1-to-v2 draft migration utility is not included. Do not edit a signature
or just change the version field to bypass validation.

Explorer preferences and favorites use new v2 storage keys. Previous v1
preferences remain untouched in the browser, but are not automatically loaded
into the new interface. Save favorites again using their unchanged IDs.

## Release boundary

The live site currently follows main. This breaking branch must be reviewed
before main integration. Check live-path users, pinned source consumers,
regenerated examples, release archives and browser behavior. Building or
testing a 2.0.0 candidate does not create a Git tag or publish a release.

## Consumer inventory (pre-merge)

- Arcade Builders vendors a pinned source tree (`3a20e8cb5a6e398e87e61df7863646a1572fe2a6`); existing vendored files need no rewrite.
- Retro Gateway stores its own palette values plus upstream paths and blob hashes. Its moved upstream path references need review before cutover; existing colors are embedded.
- Pantheon Local Tools vendors an adapter bundle pinned to `d0f92a7626e929f35c1d335851c3f783f1196986`. Existing bundle stays valid; update future export commands and source references when selecting the terminal palette.

These checks cover the identified integration metadata, not an exhaustive consumer audit. Complete that audit and coordinate any downstream changes before merging v2.

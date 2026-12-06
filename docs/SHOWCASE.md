# Share what you made

**[Visit the showcase](https://zevarix.github.io/themes/showcase/)** ·
[Start a Show and tell](https://github.com/zevarix/themes/discussions/new?category=show-and-tell)

Made an app, website, or experiment with a Zevarix Themes palette? Share it in
Show and tell. Finished projects and works in progress are welcome. You can ask
for feedback or simply show what you tried; joining the showcase is optional.

## Share a project

Open [Show and tell](https://github.com/zevarix/themes/discussions/new?category=show-and-tell)
and introduce your project. Beyond the Discussion title, only the project
description is required. If you would like it considered for the showcase,
include:

- A project name, short description, and public demo, source, or write-up link.
- The palette names and collection paths, or explorer links showing what you
  used. Mention the mode and any changes you made to the colors.
- A screenshot with a short description of what it shows. Use PNG, JPEG, or
  WebP, up to 4 MiB per image, and remove private information before uploading.
- Your preferred public credit and a profile or website link. Include a
  separate screenshot credit when it belongs to someone else. No personal
  email address is needed.
- The optional showcase permission checkbox, if you can grant that permission.

The screenshot should show the palette in your project. A public link alone
does not give us permission to copy an image. If the image includes someone
else's work, make sure you can authorize its use in the showcase.

## Screenshot permission

The optional checkbox asks for permission to store the submitted screenshot
in this public repository and display it on the GitHub Pages showcase with
the requested credit. It also asks you to confirm that you own the image or
can grant that permission on the rights holder's behalf.

The creator keeps ownership. This permission does not apply the project's MIT
License to the screenshot, transfer rights to the underlying project, or give
others a general license to reuse the image. Palette data and code keep their
existing licenses and attribution requirements.

You can leave the checkbox empty and still post. If you decide to be considered
later, add the same permission in a public comment on your original Discussion.
A maintainer will ask if the image, credit, or permission needs clarification.

## How selection works

Maintainers review submissions as time allows. They check that the public
project uses the named palette, that the screenshot is suitable to share, and
that the creator's credit and permission are clear. A useful screenshot and
a brief explanation help other people see what they can make with the themes.

Selected projects are added through a repository change and a rebuilt gallery.
Posting a Discussion or checking the permission box does not publish a card
automatically. Selection and response times are not guaranteed. The gallery's
featured palettes are selections from the existing catalog, with their original
credits; they are not evidence of community adoption.

## Update or remove a project

Comment on the original Show and tell Discussion, or
[open an issue](https://github.com/zevarix/themes/issues/new/choose), with a link
to the card and the correction or removal you want. Use the public account
associated with the submission when possible so a maintainer can confirm the
request. A replacement screenshot needs permission for that image too.

Once confirmed, a maintainer updates or removes the current entry and affected
image, rebuilds the gallery, and publishes the change. Removal from the current
site and repository tree does not erase earlier Git history, forks, downloads,
or caches. Do not submit an image you cannot make publicly available.

## Maintaining the gallery

Edit [`showcase/data.json`](../showcase/data.json), then build from the repository
root. `version` is `1`; `featured` references existing catalog palettes and
records their credit plus a short editorial note. Keep canonical names, source
notes, and colors in the original `themes.json` packs. The `projects` array may
remain empty until there is an approved submission.

For each accepted project:

1. Review the live project and original Discussion. Confirm its palette use,
   creator credit, screenshot rights, and explicit permission for both public
   repository storage and Pages display. Record the public Discussion or
   comment URL containing that permission.
2. Save the approved PNG, JPEG, or WebP directly under `showcase/images/`, using
   a stable lowercase hyphenated filename. Keep each file at or below 4 MiB (4,194,304
   bytes). Use a regular local file, not an SVG, remote hotlink, or symlink.
3. Add the entry with useful alt text, accurate image dimensions, and screenshot
   credit. All external links must use HTTPS and contain no embedded credentials.
   Reference existing collection paths and palette IDs.
4. Run `node scripts/build-themes.mjs` and
   `node scripts/build-themes.mjs --check`. Review the rendered card, image,
   links, credits, and narrow layout, then include source and generated changes
   in the pull request. Automated validation does not establish permission or
   verify a project's claims; those checks need maintainer review.

The following entry is **illustrative and unpublished**. The example project,
image, and Discussion number are placeholders, not a real submission. Do not
add it to the live data; replace the values with reviewed evidence for an
accepted project.

```json
{
  "id": "example-project",
  "title": "Example project",
  "description": "An illustrative project using Sonoran Dusk.",
  "url": "https://example.com/example-project",
  "creator": {
    "name": "Example creator",
    "url": "https://example.com/example-creator"
  },
  "screenshot": {
    "path": "showcase/images/example-project.png",
    "alt": "Example project showing a task list with warm surfaces and sage navigation.",
    "width": 1440,
    "height": 900,
    "credit": "Screenshot by Example creator"
  },
  "palettes": [
    { "collection": "nature/landscapes", "palette": "sonoran-dusk" }
  ],
  "submissionUrl": "https://github.com/zevarix/themes/discussions/123",
  "permission": {
    "url": "https://github.com/zevarix/themes/discussions/123",
    "statement": "Illustrative only: the creator permits public repository storage and Pages showcase display of this screenshot with the supplied credit."
  }
}
```

Use a unique, stable lowercase slug for `id`. Image `width` and `height` must be
positive integers matching the submitted image. `permission.statement` is a
specific summary of the linked creator permission, not a substitute for it.
For a correction or removal, confirm the request against the original
submission, change the entry and any unused image, then rebuild and publish.
The build rejects unreferenced files under `showcase/images/`, so removing an
entry also requires removing screenshots no remaining project uses.

# Zevarix Themes

Reusable theme colorations for independent applications, websites, and other
interfaces. Collections provide color data and ready-to-use CSS without requiring
a particular framework or application layout.

## Collections

| Collection | Colorations | Variants | Formats |
| --- | --- | --- | --- |
| [Retro / Consoles](retro/consoles/README.md) | 36 console-inspired palettes | 72 light/dark combinations | JSON, CSS, SVG preview |

Each console coloration includes 20 interface colors per mode and four decorative
pop colors. Shared status colors keep error, warning, success, and information
meanings consistent across palettes within each mode.

## Start using a collection

Copy [themes.css](retro/consoles/themes.css) into your project, link it, and select
a coloration and mode on the document root:

```html
<html data-theme="dark" data-coloration="snessy">
  <head>
    <link rel="stylesheet" href="themes.css">
  </head>
</html>
```

Use the exported properties, such as `var(--ground)`, `var(--ink)`, and
`var(--pop-1)`, in your own styles. For native applications or custom integrations,
read [themes.json](retro/consoles/themes.json); its color values are plain hex.

The [collection guide](retro/consoles/README.md) covers token meanings, all palette
IDs, switching modes, and resolving the JSON data. The
[SVG preview](retro/consoles/preview.svg) provides a visual overview.

## Palette preview

![Preview of the console-inspired colorations](retro/consoles/preview.svg)

## Contributing

Keep collection paths and existing palette IDs stable. Update JSON, CSS, and the
preview together. Preserve existing color values unless a change is intentional
and explained. New collections should include a short usage guide and clear
inspiration or source attribution.

## Credits and license

Original palette work by **Wren**, supplied as a theme export. The console names
describe inspiration; the palettes are independent interpretations, not official
manufacturer color specifications or endorsements.

Available under the [MIT License](LICENSE).

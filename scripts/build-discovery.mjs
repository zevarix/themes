// Static reference pages and tool-readable navigation share the validated catalog.
// This renderer performs no I/O; build-themes owns output validation and writes.
import { posix } from 'node:path';

export const siteUrl = 'https://themes.zevarix.com/';
const repository = 'https://github.com/zevarix/themes';
const description = 'Open color palettes for apps and websites, with light and dark modes, live previews, and CSS and JSON exports.';
const requestUrl = `${repository}/issues/new?template=02-theme-request.yml`;
const licenseUrl = `${siteUrl}LICENSE`;
const imageUrl = `${siteUrl}assets/social-preview.jpg`;
const externalIcon = '<svg class="external-icon" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.7" aria-hidden="true" focusable="false"><path d="M14 3h7v7m0-7L10 14m0-10H5a2 2 0 0 0-2 2v13a2 2 0 0 0 2 2h13a2 2 0 0 0 2-2v-5"/></svg>';
const modes = ['light', 'dark'];
const text = value => String(value).toWellFormed().replace(/[\u0000-\u0008\u000b\u000c\u000e-\u001f\ufffe\uffff]/g, '\ufffd');
const html = value => text(value).replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;').replace(/"/g, '&quot;').replace(/'/g, '&#39;');
const json = value => JSON.stringify(value).replace(/</g, '\\u003c').replace(/\u2028/g, '\\u2028').replace(/\u2029/g, '\\u2029');
const plural = count => `${count} ${count === 1 ? 'palette' : 'palettes'}`;
const markdown = value => text(value).replace(/[\r\n]+/g, ' ').replace(/[\\[\]<>]/g, '\\$&');

function sourcePath(source) {
  const path = posix.normalize(source);
  if (source.includes('\\') || posix.isAbsolute(source) || /^[a-z]+:/i.test(source) || path === '..' || path.startsWith('../') || !path.endsWith('.json')) {
    throw new Error(`Invalid discovery source path: ${source}`);
  }
  return path;
}

function publicUrl(path) {
  return `${siteUrl}${path.split('/').map(encodeURIComponent).join('/')}`;
}

function collectionUrl(path) {
  if (!/^[a-z0-9]+(?:-[a-z0-9]+)*(?:\/[a-z0-9]+(?:-[a-z0-9]+)*)*$/.test(path)) {
    throw new Error(`Invalid discovery collection path: ${path}`);
  }
  return `${siteUrl}browse/${path}/`;
}

function assets(source) {
  const path = sourcePath(source);
  const name = posix.basename(path, '.json');
  return {
    json: publicUrl(path),
    css: publicUrl(path.replace(/\.json$/, '.css')),
    dtcg: publicUrl(path.replace(/\.json$/, '.tokens.json')),
    preview: publicUrl(posix.join(posix.dirname(path), name === 'themes' ? 'preview.svg' : `${name}.preview.svg`)),
  };
}

function explorerUrl(node, palette, mode) {
  return `${siteUrl}#palette=${encodeURIComponent(palette.id)}&mode=${mode}&view=workspace`;
}

function workbenchUrl(node, palette) {
  return `${siteUrl}workbench/#palette=${encodeURIComponent(palette.id)}&mode=${node.pack.defaultTheme}`;
}

function countPalettes(node) {
  return (node.pack?.colorations.length ?? 0) + (node.children ?? []).reduce((sum, child) => sum + countPalettes(child), 0);
}

function firstPalette(node) {
  if (node.pack) return node.pack.colorations[0];
  for (const child of node.children ?? []) {
    const palette = firstPalette(child);
    if (palette) return palette;
  }
}

function tagsFor(node, palette) {
  return [...new Set([...(node.tags ?? []), ...(node.paletteTags?.[palette.id] ?? [])])];
}

function manifestNode(node, workbench = false) {
  const url = collectionUrl(node.path);
  const result = { id: node.id, path: node.path, name: node.name, tags: node.tags ?? [], description: node.description ?? `${node.name} color palettes in light and dark modes.`, url };
  if (node.pack) {
    result.assets = assets(node.source);
    result.defaultPalette = node.pack.defaultColoration;
    result.defaultMode = node.pack.defaultTheme;
    result.palettes = node.pack.colorations.map(palette => ({
      id: palette.id,
      name: palette.label,
      tags: tagsFor(node, palette),
      ...(palette.inspiration ? { description: palette.inspiration } : {}),
      url: `${url}#palette-${palette.id}`,
      preview: Object.fromEntries(modes.map(mode => [mode, explorerUrl(node, palette, mode)])),
      ...(workbench ? { edit: workbenchUrl(node, palette) } : {}),
    }));
  }
  if (node.children) result.children = node.children.map(child => manifestNode(child, workbench));
  return result;
}

const styles = `
.external-icon{display:inline-block;width:12px;height:12px;vertical-align:-2px;margin-left:3px}
:root{color-scheme:light;--ground:#f5f5f2;--paper:#fff;--ink:#252a32;--muted:#58616f;--line:#dcdedb;font-family:-apple-system,BlinkMacSystemFont,"Segoe UI",Helvetica,Arial,sans-serif;background:var(--ground);color:var(--ink)}
*{box-sizing:border-box}body{margin:0;min-width:320px}a{color:inherit;text-underline-offset:4px}a:focus-visible,summary:focus-visible{outline:3px solid #315cd5;outline-offset:5px}h1,h2,h3,p{margin:0}h1,h2,h3{letter-spacing:-.04em}p{line-height:1.65}code,pre,.eyebrow,.count{font-family:ui-monospace,SFMono-Regular,Consolas,monospace}code{overflow-wrap:anywhere}pre{overflow-x:auto;line-height:1.65;padding:22px;border-radius:12px;background:#202733;color:#f1f3f7;font-size:13px}pre code{overflow-wrap:normal}.skip{position:absolute;left:20px;top:12px;transform:translateY(-150%);background:var(--paper);padding:12px;z-index:2}.skip:focus{transform:none}
.site-header{padding:25px clamp(20px,5vw,76px);display:flex;align-items:center;justify-content:space-between;gap:25px;border-bottom:1px solid var(--line);background:var(--paper)}.brand{text-decoration:none;display:flex;align-items:center;gap:13px;font-size:25px;font-weight:750;letter-spacing:-.05em}.brand small{display:block;font-size:9px;font-weight:500;letter-spacing:.18em;text-transform:uppercase;margin-top:2px}.mark{display:grid;grid-template-columns:11px 11px;gap:3px;transform:rotate(-8deg)}.mark i{width:11px;height:11px;border-radius:2px;background:#ba664f}.mark i:nth-child(2){background:#6b7957}.mark i:nth-child(3){background:#a299c2}.mark i:nth-child(4){background:#6dabb8}.header-links,.actions,.footer-links{display:flex;flex-wrap:wrap;align-items:center;gap:12px 22px;font-size:13px}.header-links a{text-decoration:none}.header-links a:hover{text-decoration:underline}
main,footer{max-width:1256px;margin:auto;padding-left:clamp(20px,5vw,68px);padding-right:clamp(20px,5vw,68px)}.breadcrumbs{padding-top:30px;font-size:12px;color:var(--muted)}.breadcrumbs ol{display:flex;flex-wrap:wrap;gap:8px;list-style:none;padding:0;margin:0}.breadcrumbs li+li:before{content:"/";margin-right:8px;color:#8c9299}.hero{padding:58px 0 47px;max-width:880px}.eyebrow{font-size:11px;letter-spacing:.12em;text-transform:uppercase;color:var(--muted);margin-bottom:17px}h1{font-size:clamp(37px,6vw,66px);line-height:1.07;font-weight:700}.intro{font-size:17px;max-width:740px;color:var(--muted);margin-top:23px}.hero .actions{margin-top:25px}.button{display:inline-flex;align-items:center;justify-content:center;min-height:42px;padding:11px 17px;border-radius:7px;background:var(--ink);color:#fff;text-decoration:none;font-size:13px;font-weight:600}.button.secondary{background:var(--paper);color:var(--ink);border:1px solid var(--line)}.section-title{display:flex;justify-content:space-between;align-items:baseline;gap:20px;margin:6px 0 21px}h2{font-size:25px}h3{font-size:23px;line-height:1.3}.count{font-size:11px;color:var(--muted)}.collection-grid{display:grid;grid-template-columns:repeat(auto-fit,minmax(min(100%,260px),1fr));gap:18px;margin-bottom:50px}.collection-card{padding:24px;background:var(--paper);border:1px solid var(--line);border-radius:13px;display:flex;flex-direction:column;gap:15px}.collection-card h3{font-size:22px}.collection-card h3 a{text-decoration:none}.collection-card h3 a:hover{text-decoration:underline}.collection-card p{font-size:13px;color:var(--muted)}.collection-card .count{margin-top:auto}.color-strip{display:flex;overflow:hidden;border-radius:6px;height:47px}.color-strip i{flex:1}
.palette-list{display:grid;gap:26px}.palette{scroll-margin-top:24px;background:var(--paper);border:1px solid var(--line);border-radius:15px;overflow:hidden}.palette-head{padding:27px 28px 20px}.palette-head .count{display:block;margin-bottom:8px}.palette-head p{font-size:14px;color:var(--muted);margin-top:10px;max-width:820px}.mode-grid{display:grid;grid-template-columns:1fr 1fr;gap:18px;padding:0 28px}.mode{margin:0;min-width:0}.mode figcaption{font-size:12px;font-weight:650;margin-bottom:9px}.sample{padding:20px;background:var(--sample-ground);color:var(--sample-ink);border:1px solid var(--sample-line);border-radius:10px}.sample-bar{display:flex;align-items:center;justify-content:space-between;gap:15px;font-size:10px;margin-bottom:17px}.sample-dots{display:flex;gap:4px}.sample-dots i{width:5px;height:5px;border-radius:50%;background:var(--sample-ink);opacity:.5}.sample-card{background:var(--sample-card);padding:17px;border-radius:7px;border:1px solid var(--sample-line)}.sample-card strong{font-size:17px;letter-spacing:-.03em}.sample-card p{font-size:11px;margin:7px 0 15px}.sample-chip{display:inline-block;padding:6px 10px;border-radius:5px;background:var(--sample-ink);color:var(--sample-on);font-size:10px}.token-list{display:grid;grid-template-columns:1fr 1fr;gap:8px 14px;padding:12px 0 0;margin:0;list-style:none}.token-list li{display:flex;align-items:center;gap:7px;min-width:0}.token-list i,.pop i{width:13px;height:13px;flex:0 0 auto;border-radius:3px;border:1px solid #8e949c66}.token-list span{font-size:10px;color:var(--muted)}.token-list code{font-size:10px;margin-left:auto}.pops{padding:23px 28px 21px}.pops h4{font-size:11px;font-weight:650;margin:0 0 12px}.pop-list{display:flex;flex-wrap:wrap;gap:9px}.pop{display:flex;align-items:center;gap:8px;padding:7px 10px;border:1px solid var(--line);border-radius:6px;font-size:10px}.pop code{color:var(--muted)}.palette .actions{padding:19px 28px;border-top:1px solid var(--line);font-size:12px;background:#fafbf9}.palette .actions a:first-child{font-weight:600}.usage{margin:46px 0;padding:29px;border:1px solid var(--line);background:var(--paper);border-radius:13px}.usage p{font-size:14px;color:var(--muted);margin-top:13px}.usage .actions{margin-top:18px}.note{font-size:12px;color:var(--muted);margin-top:22px;max-width:850px}footer{padding-top:35px;padding-bottom:35px;margin-top:54px;border-top:1px solid var(--line)}footer p{font-size:12px;color:var(--muted);margin:17px 0 0}.footer-links{font-size:12px}
@media(max-width:680px){.site-header{align-items:flex-start}.header-links{max-width:160px;justify-content:flex-end;gap:10px 15px;font-size:11px}.hero{padding-top:36px}h1{font-size:40px}.intro{font-size:15px}.mode-grid{grid-template-columns:1fr;gap:22px;padding:0 20px}.palette-head,.pops{padding-left:20px;padding-right:20px}.palette .actions{padding:18px 20px;gap:14px}.usage{padding:21px}.token-list{grid-template-columns:1fr 1fr}.section-title{align-items:flex-start}.brand{font-size:22px}.header-links a:last-child{display:none}}
`;

function page({ title, heading, description: pageDescription, url, ancestors, count, content, items, showcase = false, workbench = false }) {
  const breadcrumbs = [{ name: 'All palettes', url: `${siteUrl}browse/` }, ...ancestors];
  const schema = {
    '@context': 'https://schema.org',
    '@graph': [
      { '@type': 'CollectionPage', '@id': url, url, name: title, description: pageDescription, isPartOf: { '@type': 'WebSite', name: 'Zevarix Themes', url: siteUrl }, license: licenseUrl, mainEntity: { '@type': 'ItemList', numberOfItems: items.length, itemListElement: items.map((item, index) => ({ '@type': 'ListItem', position: index + 1, name: item.name, url: item.url })) } },
      { '@type': 'BreadcrumbList', itemListElement: breadcrumbs.map((item, index) => ({ '@type': 'ListItem', position: index + 1, name: item.name, item: item.url })) },
    ],
  };
  return `<!doctype html>
<html lang="en">
<head>
  <meta charset="utf-8">
  <meta name="viewport" content="width=device-width, initial-scale=1">
  <title>${html(title)}</title>
  <meta name="description" content="${html(pageDescription)}">
  <meta name="color-scheme" content="light">
  <link rel="canonical" href="${html(url)}">
  <link rel="describedby" href="${siteUrl}llms.txt" type="text/plain">
  <link rel="alternate" href="${siteUrl}catalog.json" type="application/json" title="Theme discovery index">
  <link rel="sitemap" href="${siteUrl}sitemap.xml" type="application/xml">
  <meta property="og:type" content="website">
  <meta property="og:site_name" content="Zevarix Themes">
  <meta property="og:title" content="${html(title)}">
  <meta property="og:description" content="${html(pageDescription)}">
  <meta property="og:url" content="${html(url)}">
  <meta property="og:image" content="${imageUrl}">
  <meta property="og:image:width" content="1774">
  <meta property="og:image:height" content="887">
  <meta property="og:image:alt" content="Zevarix Themes — colorful interface previews in light and dark modes.">
  <meta name="twitter:card" content="summary_large_image">
  <meta name="twitter:title" content="${html(title)}">
  <meta name="twitter:description" content="${html(pageDescription)}">
  <meta name="twitter:image" content="${imageUrl}">
  <meta name="twitter:image:alt" content="Zevarix Themes — colorful interface previews in light and dark modes.">
  <script type="application/ld+json">${json(schema)}</script>
  <style>${styles}</style>
</head>
<body>
  <a class="skip" href="#main">Skip to palettes</a>
  <header class="site-header">
    <a class="brand" href="${siteUrl}"><span class="mark" aria-hidden="true"><i></i><i></i><i></i><i></i></span><span>zevarix<small>Themes</small></span></a>
    <nav class="header-links" aria-label="Main"><a href="${siteUrl}">Live explorer</a><a href="${siteUrl}browse/">All palettes</a>${showcase ? `<a href="${siteUrl}showcase/">Showcase</a>` : ''}${workbench ? `<a href="${siteUrl}workbench/">Workbench</a>` : ''}<a href="${repository}">GitHub ${externalIcon}</a></nav>
  </header>
  <main id="main">
    <nav class="breadcrumbs" aria-label="Breadcrumb"><ol>${breadcrumbs.map((item, index) => `<li>${index === breadcrumbs.length - 1 ? `<span aria-current="page">${html(item.name)}</span>` : `<a href="${html(item.url)}">${html(item.name)}</a>`}</li>`).join('')}</ol></nav>
    <header class="hero"><p class="eyebrow">Open palettes · Light &amp; dark · MIT licensed</p><h1>${html(heading)}</h1><p class="intro">${html(pageDescription)}</p><div class="actions"><a class="button" href="${siteUrl}">Open the live explorer →</a><span class="count">${plural(count)} · 2 modes each</span></div></header>
    ${content}
    <p class="note">Palettes are independent interpretations of their inspiration, not official color specifications or endorsements. Decorative pop colors are separate from status colors. Check contrast for the combinations and text sizes you use.</p>
  </main>
  <footer><nav class="footer-links" aria-label="Theme community"><a href="${requestUrl}">Request a theme</a><a href="${repository}/blob/main/CONTRIBUTING.md">Contribute</a><a href="${siteUrl}docs/DISCOVERY.md">Use with tools &amp; agents</a><a href="${siteUrl}catalog.json">JSON index</a><a href="${licenseUrl}">MIT license</a><a href="${repository}">GitHub</a><a href="https://www.pederklockmann.com/">Maintained by Peder Klockmann</a><a href="https://zevarix.com/">Zevarix Studios</a></nav><p>Zevarix Themes · Open palettes for your next project.</p></footer>
</body>
</html>
`;
}

function collectionCards(nodes) {
  return `<div class="collection-grid">${nodes.map(node => {
    const palette = firstPalette(node);
    return `<article class="collection-card"><div class="color-strip" aria-hidden="true">${palette.pop.map(pop => `<i style="background:${pop.hex}"></i>`).join('')}</div><h3><a href="${collectionUrl(node.path)}">${html(node.name)} →</a></h3><p>${html(node.description ?? `Explore ${node.name} in light and dark.`)}</p><span class="count">${plural(countPalettes(node))}</span></article>`;
  }).join('\n')}</div>`;
}

function modePreview(palette, mode) {
  const colors = palette[mode];
  const variables = ['ground', 'card', 'ink', 'line', 'on-ink'].map(token => `--sample-${token === 'on-ink' ? 'on' : token}:${colors[token]}`).join(';');
  return `<figure class="mode"><figcaption>${mode === 'light' ? 'Light' : 'Dark'} mode</figcaption><div class="sample" style="${variables}"><div class="sample-bar"><span>Personal workspace</span><span class="sample-dots" aria-hidden="true"><i></i><i></i><i></i></span></div><div class="sample-card"><strong>Your next idea.</strong><p>A little color. A fresh perspective.</p><span class="sample-chip">Pinned note</span></div></div><ul class="token-list">${[['ground', 'Ground'], ['card', 'Card'], ['ink', 'Text'], ['detail', 'Detail']].map(([token, label]) => `<li><i aria-hidden="true" style="background:${colors[token]}"></i><span>${label}</span><code>${colors[token]}</code></li>`).join('')}</ul></figure>`;
}

function paletteCard(node, palette, workbench = false) {
  const note = palette.source ?? palette.inspiration;
  const tags = tagsFor(node, palette);
  return `<article class="palette" id="palette-${palette.id}"><header class="palette-head"><span class="count">${html(node.name)} / ${html(palette.id)}</span><h3>${html(palette.label)}</h3>${note ? `<p>${html(note)}</p>` : ''}${tags.length ? `<p class="palette-tags">Tags: ${html(tags.join(' · '))}</p>` : ''}</header><div class="mode-grid">${modes.map(mode => modePreview(palette, mode)).join('')}</div><section class="pops" aria-label="Decorative pop colors"><h4>Decorative pop colors · shared by both modes</h4><div class="pop-list">${palette.pop.map(pop => `<span class="pop"><i aria-hidden="true" style="background:${pop.hex}"></i>${html(pop.label)}<code>${pop.hex}</code></span>`).join('')}</div></section><nav class="actions" aria-label="${html(palette.label)} preview"><a href="${html(explorerUrl(node, palette, 'light'))}">Try light mode ${externalIcon}</a><a href="${html(explorerUrl(node, palette, 'dark'))}">Try dark mode ${externalIcon}</a>${workbench ? `<a href="${html(workbenchUrl(node, palette))}">Adapt this palette ${externalIcon}</a>` : ''}<a href="#palette-${palette.id}">Link to this palette</a></nav></article>`;
}

function usage(node) {
  const files = assets(node.source);
  const snippet = `<html lang="en" data-theme="${node.pack.defaultTheme}" data-coloration="${node.pack.defaultColoration}">\n  <head>\n    <link rel="stylesheet" href="themes.css">\n  </head>\n</html>\n\n/* In your own stylesheet */\nbody { background: var(--ground); color: var(--ink); }\n.card { background: var(--card); border: 1px solid var(--line); }`;
  return `<section class="usage" aria-labelledby="use-palette"><h2 id="use-palette">Make it your own.</h2><p>Copy this pack’s CSS into your project as <code>themes.css</code>. Set <code>data-theme</code> to <code>light</code> or <code>dark</code> and <code>data-coloration</code> to a palette ID. Load one pack at a time.</p><div class="actions"><a href="${files.css}">Pack CSS ${externalIcon}</a><a href="${files.json}">Source JSON ${externalIcon}</a><a href="${files.dtcg}">DTCG tokens ${externalIcon}</a><a href="${files.preview}">Swatch sheet ${externalIcon}</a><a href="${siteUrl}docs/THEME_GUIDE.md">Token guide ${externalIcon}</a><a href="${siteUrl}docs/DESIGN_TOKENS.md">DTCG format guide ${externalIcon}</a></div><pre><code>${html(snippet)}</code></pre><p>For native apps and other integrations, take exact hex values from the JSON. The palette’s light/dark interface colors combine with the pack’s shared semantic colors for the same mode. Pop colors are decorative accents.</p></section>`;
}

function llms(manifest) {
  return `# Zevarix Themes

> ${description}

This community project publishes ${manifest.paletteCount} palettes in ${manifest.packCount} source packs. Every palette has light and dark interface colors. Theme data, code, and original documentation use the MIT license; the Code of Conduct has separate attribution. Hardware names describe independent inspiration, not official specifications or endorsements.

This file is an optional navigation aid for tools that support llms.txt. It does not grant permissions, replace project instructions, or promise search rankings. The JSON source packs are authoritative for color values.

## Start here

- [Browse collections](${siteUrl}browse/): Static HTML with palette names, light/dark samples, and source links.
- [JSON discovery index](${siteUrl}catalog.json): Versioned hierarchy, palette IDs, preview links, and source-pack URLs; no JavaScript needed.
- [Using themes with tools and agents](${siteUrl}docs/DISCOVERY.md): Index contract, source selection, and integration examples.
- [Theme token and contribution guide](${siteUrl}docs/THEME_GUIDE.md): Interface roles, shared semantic colors, and palette format.
- [Interactive explorer](${siteUrl}): Preview components, compare contrast, and export CSS or JSON.
- [Web starter](${siteUrl}starter/): A small working app with palette and mode switching; also opens offline.
${manifest.showcase ? `- [Showcase](${manifest.showcase.url}): Featured palettes, creator credits, and approved community projects.
- [Showcase metadata](${manifest.showcase.metadataUrl}): Palette references and approved project records, including screenshot permission references. Screenshots retain creator rights; do not assume the palette MIT license covers them.
` : ''}
${manifest.workbench ? `- [Theme workbench](${manifest.workbench.url}): Adapt a palette in the browser, keep a local draft, and export validated JSON with source credits. The draft is private to that browser; publication still follows the contribution workflow.
- [Workbench guide](${manifest.workbench.guideUrl}): Editing, local draft recovery, export format, and contribution steps.
` : ''}
- [Integration walkthrough](${siteUrl}docs/INTEGRATION.md): Download a starter and adapt theme tokens to a project.
- [DTCG design-token export](${siteUrl}docs/DESIGN_TOKENS.md): DTCG 2025.10 color tokens, explicit light/dark groups, credits, and verified consumer compatibility.
${manifest.examples?.tailwind ? `- [Tailwind example](${manifest.examples.tailwind.url}): A runnable Tailwind interface using the generated palette variables, with light/dark switching.
- [Tailwind setup](${manifest.examples.tailwind.guideUrl}): Exact dependency versions, token mapping, and production build commands.
` : ''}
- [Versioned downloads](${repository}/releases): Release archives, exact source revisions, and checksums.

## Collections

${manifest.collections.map(node => `- [${markdown(node.name)}](${node.url}): ${markdown(node.description)}`).join('\n')}

## Project and participation

- [Repository](${repository}): Source code, palette packs, and project history.
- [Contributing](${siteUrl}CONTRIBUTING.md): Build validation and contribution workflow.
- [Request a theme](${requestUrl}): Suggest a palette or collection without writing code.
- [MIT license](${licenseUrl}): License for theme data and code.
`;
}

export function createDiscoveryOutputs(catalog, { showcase = false, workbench = false, tailwind = false } = {}) {
  const nodes = [];
  function visit(collections, ancestors = []) {
    for (const node of collections) {
      nodes.push({ node, ancestors });
      if (node.children) visit(node.children, [...ancestors, { name: node.name, url: collectionUrl(node.path) }]);
    }
  }
  visit(catalog.collections);
  const paletteCount = catalog.collections.reduce((sum, node) => sum + countPalettes(node), 0);
  const manifest = {
    schemaVersion: 2, name: 'Zevarix Themes', description, homepage: siteUrl, repository, license: 'MIT', licenseUrl,
    paletteCount, packCount: new Set(nodes.filter(({ node }) => node.pack).map(({ node }) => sourcePath(node.source))).size,
    ...(showcase ? { showcase: { url: `${siteUrl}showcase/`, metadataUrl: `${siteUrl}showcase/data.json`, guideUrl: `${repository}/blob/main/docs/SHOWCASE.md` } } : {}),
    ...(workbench ? { workbench: { url: `${siteUrl}workbench/`, guideUrl: `${repository}/blob/main/docs/WORKBENCH.md` } } : {}),
    ...(tailwind ? { examples: { tailwind: { url: `${siteUrl}examples/tailwind/`, guideUrl: `${repository}/blob/main/examples/tailwind/README.md` } } } : {}),
    collections: catalog.collections.map(node => manifestNode(node, workbench)),
  };
  const indexUrl = `${siteUrl}browse/`;
  const outputs = [{
    path: 'browse/index.html',
    content: page({
      title: 'Browse color palettes — Zevarix Themes', heading: 'Find your next palette.', description,
      url: indexUrl, ancestors: [], count: paletteCount, showcase, workbench,
      items: manifest.collections.map(node => ({ name: node.name, url: node.url })),
      content: `<section aria-labelledby="collections"><div class="section-title"><h2 id="collections">The collections</h2><span class="count">${catalog.collections.length} collections · ${manifest.packCount} packs</span></div>${collectionCards(catalog.collections)}</section><section class="usage"><h2>From inspiration to interface.</h2><p>Compare light and dark modes, find exact color values, and take a palette into your own website or application. Each pack includes CSS custom properties, source JSON, DTCG design tokens, and a swatch sheet. The live explorer shows the same colors in working components.</p><div class="actions"><a href="${siteUrl}starter/">Start with a working app →</a>${tailwind ? `<a href="${siteUrl}examples/tailwind/">Try the Tailwind example →</a>` : ''}<a href="${siteUrl}docs/DISCOVERY.md">Using themes with tools &amp; agents →</a><a href="${requestUrl}">Have an idea? Request a theme →</a></div></section>`,
    }),
  }];
  for (const { node, ancestors } of nodes) {
    const url = collectionUrl(node.path);
    const pageDescription = node.description ?? `${node.name} color palettes for apps and websites, with light and dark modes and CSS and JSON exports.`;
    const items = [...(node.children ?? []).map(child => ({ name: child.name, url: collectionUrl(child.path) })), ...(node.pack?.colorations ?? []).map(palette => ({ name: palette.label, url: `${url}#palette-${palette.id}` }))];
    outputs.push({ path: `browse/${node.path}/index.html`, content: page({
      title: `${node.name} color palettes — Zevarix Themes`, heading: `${node.name} palettes.`, description: pageDescription,
      url, ancestors: [...ancestors, { name: node.name, url }], count: countPalettes(node), items, showcase, workbench,
      content: `${node.children ? `<section aria-labelledby="subcollections"><div class="section-title"><h2 id="subcollections">Explore ${html(node.name)}</h2><span class="count">${node.children.length} ${node.children.length === 1 ? 'collection' : 'collections'}</span></div>${collectionCards(node.children)}</section>` : ''}${node.pack ? `<section aria-labelledby="palettes"><div class="section-title"><h2 id="palettes">The palettes</h2><span class="count">${plural(node.pack.colorations.length)}</span></div><div class="palette-list">${node.pack.colorations.map(palette => paletteCard(node, palette, workbench)).join('\n')}</div></section>${usage(node)}` : ''}`,
    }) });
  }
  const urls = [siteUrl, `${siteUrl}starter/`, ...(showcase ? [`${siteUrl}showcase/`] : []), ...(workbench ? [`${siteUrl}workbench/`] : []), ...(tailwind ? [`${siteUrl}examples/tailwind/`] : []), indexUrl, ...nodes.map(({ node }) => collectionUrl(node.path))];
  outputs.push({ path: 'sitemap.xml', content: `<?xml version="1.0" encoding="UTF-8"?>\n<urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9">\n${urls.map(url => `  <url><loc>${html(url)}</loc></url>`).join('\n')}\n</urlset>\n` });
  outputs.push({ path: 'robots.txt', content: `User-agent: *\nAllow: /\nSitemap: ${siteUrl}sitemap.xml\n` });
  outputs.push({ path: 'catalog.json', content: `${JSON.stringify(manifest, null, 2)}\n` });
  outputs.push({ path: 'llms.txt', content: llms(manifest) });
  return outputs;
}

// Presentation only: the build validates source data and owns every file write.
const siteUrl = 'https://zevarix.github.io/themes/';
const repository = 'https://github.com/zevarix/themes';
const showcaseUrl = `${siteUrl}showcase/`;
const submitUrl = `${repository}/discussions/new?category=show-and-tell`;
const description = 'Discover featured Zevarix Themes palettes in light and dark, see what the community makes, and share your own project.';
const imageUrl = `${siteUrl}assets/social-preview.jpg`;
const modes = ['light', 'dark'];
const sampleTokens = ['ground', 'card', 'panel', 'ink', 'ink-2', 'line', 'sidebar', 'sidebar-2', 'side-strong', 'side-dim', 'side-line', 'on-ink'];
const cleanText = value => String(value).toWellFormed().replace(/[\u0000-\u0008\u000b\u000c\u000e-\u001f\ufffe\uffff]/g, '\ufffd');
const html = value => cleanText(value).replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;').replace(/"/g, '&quot;').replace(/'/g, '&#39;');
const json = value => JSON.stringify(value).replace(/</g, '\\u003c').replace(/>/g, '\\u003e').replace(/&/g, '\\u0026').replace(/\u2028/g, '\\u2028').replace(/\u2029/g, '\\u2029');
const arrow = '<svg class="icon arrow-icon" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.6" aria-hidden="true" focusable="false"><path d="M4 12h15m-6-6 6 6-6 6"/></svg>';
const external = '<svg class="icon external-icon" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.6" aria-hidden="true" focusable="false"><path d="M14 4h6v6m0-6L10 14M9 4H5a1 1 0 0 0-1 1v14a1 1 0 0 0 1 1h14a1 1 0 0 0 1-1v-4"/></svg>';

function collectionUrl(collection, palette) {
  const path = collection.path.split('/').map(encodeURIComponent).join('/');
  return `${siteUrl}browse/${path}/#palette-${encodeURIComponent(palette.id)}`;
}

function sourceUrl(collection) {
  return `${repository}/blob/main/${collection.source.split('/').map(encodeURIComponent).join('/')}`;
}

function explorerUrl(collection, palette, mode) {
  return `${siteUrl}#collection=${encodeURIComponent(collection.path)}&palette=${encodeURIComponent(palette.id)}&mode=${mode}&view=workspace`;
}

function modeIcon(mode) {
  const shape = mode === 'light'
    ? '<circle cx="12" cy="12" r="4"/><path d="M12 2v2m0 16v2M2 12h2m16 0h2M5 5l1.5 1.5m11 11L19 19M5 19l1.5-1.5m11-11L19 5"/>'
    : '<path d="M20 15.5A8.7 8.7 0 0 1 8.5 4 9 9 0 1 0 20 15.5Z"/>';
  return `<svg class="icon mode-icon" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.6" aria-hidden="true" focusable="false">${shape}</svg>`;
}

function specimen({ collection, palette }, mode) {
  const colors = palette[mode];
  const variables = sampleTokens.map(token => `--sample-${token}:${colors[token]}`).join(';');
  const modeName = mode === 'light' ? 'Light' : 'Dark';
  return `<figure class="mode-study">
    <div class="specimen" style="${html(variables)}">
      <div class="specimen-sidebar" aria-hidden="true">
        <span class="specimen-logo"><i></i><i></i><i></i><i></i></span>
        <span class="specimen-nav selected"><svg viewBox="0 0 16 16" fill="none" stroke="currentColor"><rect x="2.5" y="2.5" width="4" height="4" rx=".7"/><rect x="9.5" y="2.5" width="4" height="4" rx=".7"/><rect x="2.5" y="9.5" width="4" height="4" rx=".7"/><rect x="9.5" y="9.5" width="4" height="4" rx=".7"/></svg></span>
        <span class="specimen-nav"><svg viewBox="0 0 16 16" fill="none" stroke="currentColor"><rect x="3" y="2.5" width="10" height="11" rx="1"/><path d="M5.5 6h5m-5 3h3"/></svg></span>
        <span class="specimen-avatar"></span>
      </div>
      <div class="specimen-workspace">
        <p class="specimen-eyebrow">A place to begin</p>
        <p class="specimen-title">Make room<br>for an idea.</p>
        <div class="specimen-note">
          <p class="specimen-note-label">On your mind <span aria-hidden="true">01</span></p>
          <p class="specimen-note-title">Find a fresh perspective</p>
          <p class="specimen-note-copy">A small thought. A new direction.</p>
          <span class="specimen-tag">First thoughts</span>
        </div>
        <div class="specimen-foot"><span>A little space for possibility.</span><span class="specimen-pops" aria-hidden="true">${palette.pop.slice(0, 4).map(pop => `<i style="background:${html(pop.hex)}"></i>`).join('')}</span></div>
      </div>
    </div>
    <figcaption><span>${modeIcon(mode)}${modeName} mode</span><a href="${html(explorerUrl(collection, palette, mode))}" aria-label="Explore ${html(palette.label)} in ${mode} mode">Explore ${arrow}</a></figcaption>
  </figure>`;
}

function featuredCard(entry, index) {
  const { collection, palette, credit, note } = entry;
  const number = String(index + 1).padStart(2, '0');
  const headingId = `featured-${index + 1}-${palette.id}`;
  return `<article class="palette-card" aria-labelledby="${html(headingId)}">
    <header class="palette-heading">
      <p class="palette-trail"><span class="palette-number" aria-hidden="true">${number}</span>${html(collection.trail.join(' / '))}</p>
      <h3 id="${html(headingId)}"><a href="${html(collectionUrl(collection, palette))}">${html(palette.label)}${arrow}</a></h3>
      ${palette.inspiration ? `<p class="palette-inspiration">${html(palette.inspiration)}</p>` : ''}
    </header>
    <div class="mode-pair">${modes.map(mode => specimen(entry, mode)).join('\n')}</div>
    <div class="palette-details">
      <div class="signature-heading"><h4>Signature colors</h4><span>Decorative accents</span></div>
      <ul class="signature-colors" role="list">${palette.pop.map(pop => `<li><span class="signature-swatch" style="background:${html(pop.hex)}" aria-hidden="true"></span><span class="signature-label">${html(pop.label)}</span><code>${html(pop.hex)}</code></li>`).join('')}</ul>
      ${note ? `<p class="palette-note">${html(note)}</p>` : ''}
      ${palette.source ? `<p class="palette-source-story"><span>From the palette notes</span>${html(palette.source)}</p>` : ''}
    </div>
    <footer class="palette-footer"><p>Palette credit <a href="${html(credit.url)}">${html(credit.name)}</a></p><a class="source-link" href="${html(sourceUrl(collection))}" aria-label="Source JSON for ${html(palette.label)}">Source JSON ${external}</a></footer>
  </article>`;
}

function projectCard(project) {
  const headingId = `project-${project.id}`;
  const screenshotUrl = new URL(project.screenshot.src, siteUrl).href;
  return `<article class="project-card" aria-labelledby="${html(headingId)}">
    <figure class="project-figure">
      <a class="project-image-link" href="${html(project.url)}"><img src="${html(screenshotUrl)}" alt="${html(project.screenshot.alt)}" width="${html(project.screenshot.width)}" height="${html(project.screenshot.height)}" loading="lazy" decoding="async"></a>
      <figcaption>${html(project.screenshot.credit)}</figcaption>
    </figure>
    <div class="project-copy"><h3 id="${html(headingId)}"><a href="${html(project.url)}">${html(project.title)} ${external}</a></h3>
      <p class="project-creator">By <a href="${html(project.creator.url)}">${html(project.creator.name)}</a></p>
      <p class="project-description">${html(project.description)}</p>
      <div class="project-palettes"><h4>Made with</h4><ul role="list">${project.palettes.map(palette => `<li><a href="${html(palette.url)}">${html(palette.label)} ${arrow}</a></li>`).join('')}</ul></div>
      <div class="project-provenance"><a href="${html(project.submissionUrl)}">Read the maker’s post ${external}</a><p>${html(project.permission.statement)} <a href="${html(project.permission.url)}">Screenshot permission ${external}</a></p></div>
    </div>
  </article>`;
}

function projectsSection(projects) {
  if (projects.length) return `<div class="project-grid">${projects.map(projectCard).join('\n')}</div>`;
  return `<div class="community-empty">
    <div class="empty-flower" aria-hidden="true"><i></i><i></i><i></i><i></i></div>
    <div class="empty-copy"><p class="eyebrow">An open invitation</p><h3>Your idea could be the first.</h3><p>No community projects have been featured here yet. If you’ve used a Zevarix palette in an app, a website, or another interface, we’d love to see what you made.</p><a class="text-link" href="${submitUrl}">Share your project ${arrow}</a></div>
    <p class="empty-aside"><span>A small side project.<br> A useful little tool.<br> Something entirely your own.</span></p>
  </div>`;
}

function structuredData(model) {
  return {
    '@context': 'https://schema.org',
    '@graph': [
      {
        '@type': 'CollectionPage',
        '@id': showcaseUrl,
        url: showcaseUrl,
        name: 'Community showcase — Zevarix Themes',
        description,
        inLanguage: 'en',
        image: imageUrl,
        isPartOf: { '@type': 'WebSite', name: 'Zevarix Themes', url: siteUrl },
        mainEntity: [{ '@id': `${showcaseUrl}#featured-palettes` }, { '@id': `${showcaseUrl}#community-projects` }],
      },
      {
        '@type': 'ItemList',
        '@id': `${showcaseUrl}#featured-palettes`,
        name: 'Featured palettes',
        numberOfItems: model.featured.length,
        itemListElement: model.featured.map((entry, index) => ({
          '@type': 'ListItem',
          position: index + 1,
          item: {
            '@type': 'CreativeWork',
            name: entry.palette.label,
            description: entry.palette.inspiration ?? entry.note,
            url: collectionUrl(entry.collection, entry.palette),
            creditText: entry.credit.name,
            isBasedOn: sourceUrl(entry.collection),
            license: `${repository}/blob/main/LICENSE`,
          },
        })),
      },
      {
        '@type': 'ItemList',
        '@id': `${showcaseUrl}#community-projects`,
        name: 'Community projects',
        numberOfItems: model.projects.length,
        itemListElement: model.projects.map((project, index) => ({
          '@type': 'ListItem',
          position: index + 1,
          item: {
            '@type': 'CreativeWork',
            name: project.title,
            description: project.description,
            url: project.url,
            creditText: project.creator.name,
            discussionUrl: project.submissionUrl,
            image: {
              '@type': 'ImageObject',
              contentUrl: new URL(project.screenshot.src, siteUrl).href,
              caption: project.screenshot.alt,
              width: project.screenshot.width,
              height: project.screenshot.height,
              creditText: project.screenshot.credit,
            },
          },
        })),
      },
      {
        '@type': 'BreadcrumbList',
        itemListElement: [
          { '@type': 'ListItem', position: 1, name: 'Zevarix Themes', item: siteUrl },
          { '@type': 'ListItem', position: 2, name: 'Showcase', item: showcaseUrl },
        ],
      },
    ],
  };
}

export function renderShowcase(model, template, styles) {
  if (model?.version !== 1 || !Array.isArray(model.featured) || !Array.isArray(model.projects)) {
    throw new Error('Showcase renderer requires a validated version 1 model.');
  }
  if (typeof template !== 'string' || typeof styles !== 'string') {
    throw new Error('Showcase template and styles must be strings.');
  }
  const replacements = new Map([
    ['/*__SHOWCASE_CSS__*/', styles],
    ['__SHOWCASE_JSON_LD__', json(structuredData(model))],
    ['<!--__SHOWCASE_FEATURED__-->', model.featured.map(featuredCard).join('\n')],
    ['<!--__SHOWCASE_PROJECTS__-->', projectsSection(model.projects)],
  ]);
  for (const marker of replacements.keys()) {
    if (template.split(marker).length !== 2) throw new Error(`Showcase template must contain exactly one ${marker} marker.`);
  }
  // Replace against the original template in one pass, never against inserted data.
  return template.replace(/\/\*__SHOWCASE_CSS__\*\/|__SHOWCASE_JSON_LD__|<!--__SHOWCASE_FEATURED__-->|<!--__SHOWCASE_PROJECTS__-->/g, marker => replacements.get(marker));
}

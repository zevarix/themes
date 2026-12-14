import assert from 'node:assert/strict';
import { readFile } from 'node:fs/promises';
import { join } from 'node:path';
import test from 'node:test';
import { readCatalog, root } from './build-preview.mjs';
import { createDiscoveryOutputs, siteUrl } from './build-discovery.mjs';

const pack = JSON.parse(await readFile(join(root, 'nature/landscapes/themes.json'), 'utf8'));

function* flatten(nodes) {
  for (const node of nodes) {
    yield node;
    if (node.children) yield* flatten(node.children);
  }
}

const outputMap = catalog => new Map(createDiscoveryOutputs(catalog).map(output => [output.path, output.content]));
const metadata = page => JSON.parse(page.match(/<script type="application\/ld\+json">([^]*?)<\/script>/)[1]);
const fixture = () => ({ version: 2, collections: [{ id: 'sample', path: 'sample', name: 'Sample', source: 'sample/themes.json', pack: structuredClone(pack) }] });

test('discovery index exposes every registered collection and palette without copying colors', async () => {
  const catalog = await readCatalog();
  const before = structuredClone(catalog);
  const outputs = outputMap(catalog);
  const index = JSON.parse(outputs.get('catalog.json'));
  const sourceNodes = [...flatten(catalog.collections)];
  const nodes = [...flatten(index.collections)];
  assert.equal(index.schemaVersion, 2);
  assert.equal(index.license, 'MIT');
  assert.equal(siteUrl, 'https://themes.zevarix.com/');
  assert.equal(index.homepage, siteUrl);
  assert.equal(outputs.get('robots.txt'), `User-agent: *\nAllow: /\nSitemap: ${siteUrl}sitemap.xml\n`);
  assert.equal(index.packCount, new Set(sourceNodes.filter(node => node.pack).map(node => node.source)).size);
  assert.equal(index.paletteCount, sourceNodes.reduce((sum, node) => sum + (node.pack?.colorations.length ?? 0), 0));
  assert.deepEqual(nodes.map(node => node.path), sourceNodes.map(node => node.path));
  for (const [position, node] of nodes.entries()) {
    const source = sourceNodes[position];
    assert.equal(node.url, `${siteUrl}browse/${source.path}/`);
    assert.ok(outputs.has(`browse/${source.path}/index.html`));
    if (!source.pack) continue;
    assert.equal(node.assets.json, `${siteUrl}${source.source}`);
    assert.equal(node.assets.css, `${siteUrl}${source.source.replace(/\.json$/, '.css')}`);
    assert.equal(node.assets.dtcg, `${siteUrl}${source.source.replace(/\.json$/, '.tokens.json')}`);
    assert.deepEqual(node.palettes.map(palette => palette.id), source.pack.colorations.map(palette => palette.id));
    assert.equal(node.defaultPalette, source.pack.defaultColoration);
    assert.equal(node.defaultMode, source.pack.defaultTheme);
    for (const palette of node.palettes) {
      assert.equal(palette.url, `${node.url}#palette-${palette.id}`);
      for (const mode of ['light', 'dark']) {
        const state = new URLSearchParams(new URL(palette.preview[mode]).hash.slice(1));
        assert.equal(state.get('collection'), null);
        assert.equal(state.get('palette'), palette.id);
        assert.equal(state.get('mode'), mode);
      }
      assert.equal(Object.hasOwn(palette, 'light'), false);
      assert.equal(Object.hasOwn(palette, 'dark'), false);
      assert.equal(Object.hasOwn(palette, 'pop'), false);
    }
  }
  assert.deepEqual(catalog, before, 'Rendering does not mutate authoritative catalog data');
});

test('static pages and sitemap share real canonical URLs and readable palette values', async () => {
  const catalog = await readCatalog();
  const outputs = outputMap(catalog);
  const pages = [...outputs].filter(([path]) => path.endsWith('/index.html'));
  const expectedUrls = [siteUrl, `${siteUrl}starter/`, ...pages.map(([path]) => `${siteUrl}${path.slice(0, -'index.html'.length)}`)];
  const sitemap = outputs.get('sitemap.xml');
  const locations = [...sitemap.matchAll(/<loc>([^<]+)<\/loc>/g)].map(match => match[1]);
  assert.deepEqual(locations, expectedUrls);
  assert.equal(new Set(locations).size, locations.length);
  assert.doesNotMatch(sitemap, /#|<lastmod>|<priority>|<changefreq>/);
  for (const [path, content] of pages) {
    const canonical = `${siteUrl}${path.slice(0, -'index.html'.length)}`;
    assert.ok(content.includes(`<link rel="canonical" href="${canonical}">`));
    assert.ok(content.includes(`<meta property="og:url" content="${canonical}">`));
    const structured = metadata(content);
    assert.equal(structured['@graph'][0]['@type'], 'CollectionPage');
    assert.equal(structured['@graph'][0].url, canonical);
    assert.ok(content.includes(`href="${siteUrl}catalog.json"`));
    assert.ok(content.includes(`href="${siteUrl}llms.txt"`));
    assert.ok(content.includes('<a href="https://www.pederklockmann.com/">Maintained by Peder Klockmann</a>'));
    assert.ok(content.includes('<a href="https://zevarix.com/">Zevarix Studios</a>'));
    assert.doesNotMatch(content, /<script(?! type="application\/ld\+json")/);
  }
  const landscapes = outputs.get('browse/nature/landscapes/index.html');
  for (const palette of pack.colorations) {
    assert.ok(landscapes.includes(`<h3>${palette.label}</h3>`));
    assert.ok(landscapes.includes(`id="palette-${palette.id}"`));
    for (const mode of ['light', 'dark']) {
      for (const token of ['ground', 'card', 'ink', 'detail']) assert.ok(landscapes.includes(`<code>${palette[mode][token]}</code>`));
    }
    for (const color of palette.pop) assert.ok(landscapes.includes(`<code>${color.hex}</code>`));
  }
});

test('nested collections can own palettes and children with independent global identities', () => {
  const catalog = fixture();
  const parent = catalog.collections[0];
  const other = structuredClone(pack);
  other.colorations = other.colorations.map(palette => ({ ...palette, id: 'child-' + palette.id }));
  other.defaultColoration = 'child-' + other.defaultColoration;
  parent.children = [{ id: 'child', path: 'sample/child', name: 'Child', source: 'sample/child/themes.json', pack: other }];
  const outputs = outputMap(catalog);
  const index = JSON.parse(outputs.get('catalog.json'));
  assert.equal(index.packCount, 2);
  assert.equal(index.paletteCount, pack.colorations.length * 2);
  const [node] = index.collections;
  assert.notEqual(node.palettes[0].id, node.children[0].palettes[0].id);
  assert.notEqual(node.palettes[0].preview.light, node.children[0].palettes[0].preview.light);
  const page = outputs.get('browse/sample/index.html');
  assert.ok(page.includes('https://themes.zevarix.com/browse/sample/child/'));
  assert.ok(page.includes('id="palette-sonoran-dusk"'));
  assert.deepEqual(metadata(outputs.get('browse/sample/child/index.html'))['@graph'][1].itemListElement.map(item => item.name), ['All palettes', 'Sample', 'Child']);
});

test('source paths are normalized and encoded without turning filename characters into URL syntax', () => {
  const catalog = fixture();
  const node = catalog.collections[0];
  node.source = 'sample/../packs/odd #?%&name.json';
  const outputs = outputMap(catalog);
  const assets = JSON.parse(outputs.get('catalog.json')).collections[0].assets;
  assert.deepEqual(assets, {
    json: `${siteUrl}packs/odd%20%23%3F%25%26name.json`,
    css: `${siteUrl}packs/odd%20%23%3F%25%26name.css`,
    dtcg: `${siteUrl}packs/odd%20%23%3F%25%26name.tokens.json`,
    preview: `${siteUrl}packs/odd%20%23%3F%25%26name.preview.svg`,
  });
  for (const source of ['../outside.json', '/absolute.json', 'https://example.com/pack.json', 'C:\\pack.json']) {
    node.source = source;
    assert.throws(() => createDiscoveryOutputs(catalog), /Invalid discovery source path/);
  }
  node.source = 'sample/themes.json';
  for (const path of ['../outside', 'sample/<script>', '/sample']) {
    node.path = path;
    assert.throws(() => createDiscoveryOutputs(catalog), /Invalid discovery collection path/);
  }
});

test('contributor text cannot inject HTML, JSON-LD script endings, or Markdown navigation', () => {
  const catalog = fixture();
  const node = catalog.collections[0];
  const hostile = 'A </script><img src=x onerror="alert(1)"> & [link](https://example.com)\nnext';
  node.name = hostile;
  node.description = hostile;
  const palette = node.pack.colorations[0];
  palette.label = hostile;
  palette.inspiration = hostile;
  palette.source = hostile;
  palette.pop[0].label = hostile;
  const outputs = outputMap(catalog);
  for (const [path, content] of outputs) {
    if (!path.endsWith('.html')) continue;
    assert.doesNotMatch(content, /<img src=x/);
    assert.ok(content.includes('&lt;/script&gt;&lt;img src=x onerror=&quot;alert(1)&quot;&gt;'));
    assert.equal((content.match(/<\/script>/g) ?? []).length, 1);
    assert.equal(metadata(content)['@graph'][0]['@type'], 'CollectionPage');
  }
  const index = JSON.parse(outputs.get('catalog.json'));
  assert.equal(index.collections[0].palettes[0].name, hostile);
  assert.equal(index.collections[0].palettes[0].description, hostile);
  const collectionLine = outputs.get('llms.txt').split('\n').find(line => line.includes('](https://themes.zevarix.com/browse/sample/)'));
  assert.ok(collectionLine.includes('\\[link\\]'));
  assert.ok(collectionLine.endsWith('next'));
});

test('Tailwind discovery links appear only when the example is available', () => {
  const absent = outputMap(fixture());
  assert.equal(JSON.parse(absent.get('catalog.json')).examples, undefined);
  const present = new Map(createDiscoveryOutputs(fixture(), { tailwind: true }).map(output => [output.path, output.content]));
  const example = JSON.parse(present.get('catalog.json')).examples.tailwind;
  assert.equal(example.url, `${siteUrl}examples/tailwind/`);
  assert.ok(present.get('sitemap.xml').includes(`<loc>${example.url}</loc>`));
  assert.ok(present.get('browse/index.html').includes(`href="${example.url}"`));
  assert.ok(present.get('llms.txt').includes(example.guideUrl));
});

test('discovery output is deterministic and llms navigation uses the current catalog', async () => {
  const catalog = await readCatalog();
  assert.deepEqual(createDiscoveryOutputs(catalog), createDiscoveryOutputs(catalog));
  const outputs = outputMap(catalog);
  const index = JSON.parse(outputs.get('catalog.json'));
  const guide = outputs.get('llms.txt');
  assert.ok(guide.includes(`${index.paletteCount} palettes in ${index.packCount} source packs`));
  for (const node of index.collections) assert.ok(guide.includes(`[${node.name}](${node.url})`));
  for (const path of ['catalog.json', 'docs/DISCOVERY.md', 'docs/THEME_GUIDE.md', 'CONTRIBUTING.md', 'LICENSE']) assert.ok(guide.includes(`${siteUrl}${path}`));
  assert.ok(guide.includes('optional navigation aid'));
});

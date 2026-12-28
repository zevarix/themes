import assert from 'node:assert/strict';
import { mkdir, mkdtemp, readFile, rm, symlink, writeFile } from 'node:fs/promises';
import { tmpdir } from 'node:os';
import { dirname, join } from 'node:path';
import { Script } from 'node:vm';
import test from 'node:test';
import { readCatalog, root } from './build-preview.mjs';
import { createDiscoveryOutputs, siteUrl } from './build-discovery.mjs';
import { createWorkbenchOutputs, renderWorkbench } from './build-workbench.mjs';

const template = [
  '<!doctype html><html lang="en"><head><style>/*__WORKBENCH_CSS__*/</style></head><body>',
  '<script type="application/json" id="theme-catalog">__THEME_CATALOG_JSON__</script>',
  '<script type="application/json" id="theme-license">__THEME_LICENSE_JSON__</script>',
  '<script type="application/json" id="theme-adapter-inputs">__ADAPTER_INPUTS_JSON__</script>',
  '<script>/*__WORKBENCH_JS__*/</script></body></html>',
].join('\n');
const data = { version: 1, collections: [] };
const sources = {
  'workbench/page.html': template,
  'workbench/styles.css': 'body { color: #123; }',
  'LICENSE': 'MIT fixture notice.\n',
  'shared/mode-control.css': '.mode-control {}',
  'shared/zensical-mode-control.css': '.zensical-mode-control {}',
  'shared/zensical-mode-control.js': 'const fixtureZensical = true;',
  'shared/theme-validation.js': 'const fixtureValidation = true;',
  'shared/theme-css.js': 'const fixtureCss = true;',
  'shared/theme-adapters.js': 'const fixtureAdapters = true;',
  'shared/theme-adapter-bundle.js': 'const fixtureAdapterBundle = true;',
  'shared/select-control.css': 'select { appearance: none; }',
  'preview/explorer-state.js': 'const fixtureContrast = true;',
  'workbench/state.js': 'const fixtureState = true;',
  'workbench/app.js': 'const fixtureApp = true;',
};

async function fixture(t, files = sources) {
  const directory = await mkdtemp(join(tmpdir(), 'themes-workbench-build-'));
  t.after(() => rm(directory, { recursive: true, force: true }));
  for (const [name, content] of Object.entries(files)) {
    await mkdir(dirname(join(directory, name)), { recursive: true });
    await writeFile(join(directory, name), content);
  }
  return directory;
}

function embedded(page, id) {
  const match = page.match(new RegExp('<script[^>]*\\bid="' + id + '"[^>]*>([^]*?)<\\/script>'));
  assert.ok(match, 'Expected embedded ' + id);
  return JSON.parse(match[1]);
}

test('workbench embeds data and license without interpreting metadata as HTML or build markers', () => {
  const catalog = { ...data, note: '</script><script>throw 1</script>&\u2028\u2029/*__WORKBENCH_JS__*/' };
  const license = 'MIT <notice> & permissions.\n';
  const adapterInputs = { credits: { demo: '</script><script>throw 2</script>\u2028\u2029' }, controlAssets: {} };
  const before = structuredClone(catalog);
  const page = renderWorkbench({ template, styles: 'body{}', script: 'const ready = true;', catalog, license, adapterInputs });
  assert.deepEqual(embedded(page, 'theme-catalog'), catalog);
  assert.equal(embedded(page, 'theme-license'), license);
  assert.deepEqual(embedded(page, 'theme-adapter-inputs'), adapterInputs);
  assert.equal([...page.matchAll(/<script\b/g)].length, 4);
  assert.doesNotMatch(page, /<script>throw [12]/);
  assert.equal([...page.matchAll(/const ready = true;/g)].length, 1);
  assert.deepEqual(catalog, before);
});

test('incomplete templates and closing tags in inline code fail before output', () => {
  const input = { template, styles: 'body{}', script: 'const ready = true;', catalog: data, license: 'MIT' };
  for (const marker of ['/*__WORKBENCH_CSS__*/', '__THEME_CATALOG_JSON__', '__THEME_LICENSE_JSON__', '__ADAPTER_INPUTS_JSON__', '/*__WORKBENCH_JS__*/']) {
    assert.throws(() => renderWorkbench({ ...input, template: template.replace(marker, '') }), /exactly once/);
    assert.throws(() => renderWorkbench({ ...input, template: template + marker }), /exactly once/);
  }
  assert.throws(() => renderWorkbench({ ...input, script: 'const value = "</script>";' }), /closing HTML tags/);
  assert.throws(() => renderWorkbench({ ...input, styles: '/* </style> */' }), /closing HTML tags/);
});

test('workbench remains optional for generic catalogs and present sources must be complete direct files', async t => {
  const empty = await fixture(t, {});
  assert.deepEqual(await createWorkbenchOutputs(empty, data), []);
  await mkdir(join(empty, 'workbench'));
  await assert.rejects(createWorkbenchOutputs(empty, data), /ENOENT/);

  const directory = await fixture(t);
  const before = await readFile(join(directory, 'workbench/page.html'), 'utf8');
  const [output] = await createWorkbenchOutputs(directory, data);
  assert.equal(output.path, 'workbench/index.html');
  assert.equal(embedded(output.content, 'theme-license'), sources.LICENSE);
  assert.ok(output.content.includes(sources['shared/select-control.css']));
  assert.equal(await readFile(join(directory, 'workbench/page.html'), 'utf8'), before);
  assert.ok(output.content.indexOf('fixtureValidation') < output.content.indexOf('fixtureState'));
  assert.ok(output.content.indexOf('fixtureValidation') < output.content.indexOf('fixtureCss'));
  assert.ok(output.content.indexOf('fixtureCss') < output.content.indexOf('fixtureApp'));
  new Script(output.content.match(/<script>([^]*?)<\/script>/)[1]);

  await rm(join(directory, 'workbench/state.js'));
  await symlink(join(directory, 'workbench/app.js'), join(directory, 'workbench/state.js'));
  await assert.rejects(createWorkbenchOutputs(directory, data), /direct files.*symlinks/);
});

test('the real workbench is a self-contained page using the canonical catalog and MIT notice', async () => {
  const catalog = await readCatalog();
  const before = structuredClone(catalog);
  const outputs = await createWorkbenchOutputs(root, catalog);
  assert.equal(outputs.length, 1);
  const page = outputs[0].content;
  assert.deepEqual(embedded(page, 'theme-catalog'), catalog);
  assert.equal(embedded(page, 'theme-license'), await readFile(join(root, 'LICENSE'), 'utf8'));
  const adapterInputs = embedded(page, 'theme-adapter-inputs');
  assert.ok(adapterInputs.credits['nature/landscapes'].includes('Sonoran Dusk'));
  assert.deepEqual(Object.keys(adapterInputs.controlAssets).sort(), ['mode-control.css', 'zensical-mode-control.css', 'zensical-mode-control.js']);
  assert.doesNotMatch(page, /<script\b[^>]*\bsrc=/);
  // Usage examples inside JavaScript strings are text, not page dependencies.
  const markup = page.replace(/(<script\b[^>]*>)[^]*?<\/script>/g, '$1</script>');
  assert.doesNotMatch(markup, /<link\b[^>]*\brel="stylesheet"/);
  for (const match of page.matchAll(/<script\b([^>]*)>([^]*?)<\/script>/g)) {
    if (!/type="application\/(?:ld\+)?json"/.test(match[1])) new Script(match[2]);
  }
  assert.deepEqual(catalog, before);
});

test('workbench discovery and per-palette edit links retain full nested identities', async () => {
  const catalog = await readCatalog();
  const outputs = new Map(createDiscoveryOutputs(catalog, { showcase: true, workbench: true }).map(output => [output.path, output.content]));
  const manifest = JSON.parse(outputs.get('catalog.json'));
  assert.equal(manifest.workbench.url, siteUrl + 'workbench/');
  assert.equal(manifest.workbench.guideUrl, 'https://github.com/zevarix/themes/blob/main/docs/WORKBENCH.md');
  let count = 0;
  function visit(nodes) {
    for (const node of nodes) {
      for (const palette of node.palettes ?? []) {
        const edit = new URL(palette.edit);
        assert.equal(edit.origin + edit.pathname, siteUrl + 'workbench/');
        const params = new URLSearchParams(edit.hash.slice(1));
        assert.equal(params.get('collection'), null);
        assert.equal(params.get('palette'), palette.id);
        assert.equal(params.get('mode'), node.defaultMode);
        assert.ok(outputs.get('browse/' + node.path + '/index.html').includes(palette.edit.replaceAll('&', '&amp;')));
        count++;
      }
      if (node.children) visit(node.children);
    }
  }
  visit(manifest.collections);
  assert.equal(count, manifest.paletteCount);
  assert.ok(outputs.get('sitemap.xml').includes('<loc>' + siteUrl + 'workbench/</loc>'));
  assert.ok(outputs.get('llms.txt').includes(manifest.workbench.url));
  assert.ok(outputs.get('browse/index.html').includes('href="' + manifest.workbench.url + '"'));
});

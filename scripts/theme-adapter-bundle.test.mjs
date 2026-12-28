import assert from 'node:assert/strict';
import { createHash } from 'node:crypto';
import { readFile } from 'node:fs/promises';
import { crc32 } from 'node:zlib';
import test from 'node:test';
import { readCatalog, root } from './build-preview.mjs';
import adapters from '../shared/theme-adapters.js';
import bundle from '../shared/theme-adapter-bundle.js';
import workbenchState from '../workbench/state.js';

function* packs(nodes) {
  for (const node of nodes) {
    if (node.pack) yield node;
    if (node.children) yield* packs(node.children);
  }
}
const catalog = await readCatalog();
const source = [...packs(catalog.collections)].find(node => node.path === 'technology/gaming/arcade');
const licenseText = await readFile(root + '/LICENSE', 'utf8');
const creditsText = await readFile(root + '/technology/gaming/arcade/README.md', 'utf8');
const controlAssets = Object.fromEntries(await Promise.all(
  ['mode-control.css', 'zensical-mode-control.css', 'zensical-mode-control.js'].map(async name => [
    name, await readFile(root + '/shared/' + name, 'utf8'),
  ])));
const options = { pack: source.pack, paletteId: 'arcade-midnight', collection: source.path,
  source: source.source, licenseText, creditsText, controlAssets };
const digest = data => createHash('sha256').update(data).digest('hex');

function unzip(archive) {
  const data = Buffer.from(archive);
  const end = data.length - 22;
  assert.equal(data.readUInt32LE(end), 0x06054b50);
  const count = data.readUInt16LE(end + 10);
  let cursor = data.readUInt32LE(end + 16);
  const files = new Map();
  for (let i = 0; i < count; i++) {
    assert.equal(data.readUInt32LE(cursor), 0x02014b50);
    const length = data.readUInt16LE(cursor + 28);
    const size = data.readUInt32LE(cursor + 24);
    const offset = data.readUInt32LE(cursor + 42);
    assert.equal(data.readUInt16LE(cursor + 10), 0);
    const name = data.subarray(cursor + 46, cursor + 46 + length).toString('utf8');
    assert.equal(data.readUInt32LE(offset), 0x04034b50);
    const start = offset + 30 + data.readUInt16LE(offset + 26) + data.readUInt16LE(offset + 28);
    const content = data.subarray(start, start + size);
    assert.equal(crc32(content), data.readUInt32LE(cursor + 16));
    assert.equal(files.has(name), false);
    files.set(name, content);
    cursor += 46 + length + data.readUInt16LE(cursor + 30) + data.readUInt16LE(cursor + 32);
  }
  assert.equal(cursor, end);
  return files;
}

test('browser ZIP exports preserve original source, credits, checksums and adapter bytes', async () => {
  for (const target of Object.keys(adapters.targets)) for (const modeControl of [true, false]) {
    const request = { ...options, target, modeControl };
    const result = await bundle.createBrowserExport(request);
    const files = unzip(result.archive);
    const manifest = JSON.parse(files.get('manifest.json'));
    assert.deepEqual(manifest, result.manifest);
    assert.equal(manifest.sourceCommit, null);
    assert.equal(manifest.provenance, 'embedded-catalog-snapshot');
    assert.equal(manifest.sourceSha256, digest(files.get('source.json')));
    assert.deepEqual(JSON.parse(files.get('source.json')), source.pack);
    assert.equal(files.get('LICENSE').toString(), licenseText);
    assert.equal(files.get('SOURCE-CREDITS.md').toString(), creditsText);
    assert.deepEqual(manifest.modes, ['light', 'dark']);
    assert.deepEqual(manifest.files.map(file => file.path), [...files.keys()].filter(name => name !== 'manifest.json').sort());
    for (const record of manifest.files) {
      assert.equal(record.sha256, digest(files.get(record.path)));
      assert.equal(record.bytes, files.get(record.path).length);
    }
    const { files: previewFiles } = bundle.buildBrowserFiles(request);
    assert.deepEqual(Object.keys(previewFiles).sort(), [...files.keys()].filter(name => name !== 'manifest.json').sort());
    for (const [name, value] of Object.entries(previewFiles)) {
      assert.equal(files.get(name).toString(), value);
    }
    for (const [name, value] of Object.entries(adapters.renderAdapter(source.pack, options.paletteId, target, { modeControl }))) {
      assert.equal(files.get(name).toString(), value);
    }
    for (const asset of adapters.targets[target].controlAssets) {
      assert.equal(files.has(asset), modeControl);
    }
    assert.equal(files.has('zensical-mode-control.js'), modeControl && target === 'zensical');
    assert.deepEqual(result.archive, (await bundle.createBrowserExport(request)).archive);
  }
});

test('browser export rejects invalid identity, missing attribution and absent bridge assets', async () => {
  await assert.rejects(bundle.createBrowserExport({ ...options, target: 'zensical', source: '../outside.json' }), /Invalid source/);
  await assert.rejects(bundle.createBrowserExport({ ...options, target: 'zensical', creditsText: '' }), /credits/);
  await assert.rejects(bundle.createBrowserExport({ ...options, target: 'zensical', controlAssets: {} }), /Missing shared appearance/);
});

test('fixed browser ZIPs record one emitted appearance, retain the full original source, and omit switcher assets', async () => {
  for (const target of Object.keys(adapters.targets)) for (const appearance of ['light', 'dark']) {
    const result = await bundle.createBrowserExport({ ...options, target, appearance, modeControl: true });
    const files = unzip(result.archive);
    const manifest = JSON.parse(files.get('manifest.json'));
    assert.deepEqual(manifest.modes, [appearance]);
    assert.deepEqual(JSON.parse(files.get('source.json')), source.pack);
    assert.equal(manifest.sourceSha256, digest(files.get('source.json')));
    assert.equal(files.has('mode-control.css'), false);
    assert.equal(files.has('zensical-mode-control.js'), false);
    assert.equal(files.has('zensical-mode-control.css'), false);
    assert.match(files.get('README.md').toString(), new RegExp('Fixed ' + appearance + ' appearance'));
    for (const [name, value] of Object.entries(adapters.renderAdapter(source.pack, options.paletteId, target, { appearance }))) {
      assert.equal(files.get(name).toString(), value);
    }
    for (const record of manifest.files) assert.equal(record.sha256, digest(files.get(record.path)));
  }
});

test('workbench adapter ZIP exports carry adapted colors, reopenable source.json, credits and provenance', async () => {
  const entries = workbenchState.indexCatalog(catalog);
  const baseEntry = entries.get('palette:arcade-midnight');
  const draft = workbenchState.createDraft(baseEntry);
  draft.id = 'arcade-midnight-custom';
  draft.label = 'Arcade Midnight Custom';
  draft.adaptation = 'Brightened light ground for a sunlit kiosk.';
  draft.light.ground = '#faf6ee';
  const adaptedPack = workbenchState.buildPack(draft, baseEntry, licenseText);
  const workbenchOptions = {
    pack: adaptedPack,
    paletteId: draft.id,
    collection: baseEntry.collection.path,
    source: baseEntry.collection.source,
    basePalette: baseEntry.palette.id,
    adaptation: draft.adaptation,
    licenseText,
    creditsText,
    controlAssets,
  };
  for (const target of Object.keys(adapters.targets)) {
    const result = await bundle.createWorkbenchExport({ ...workbenchOptions, target, modeControl: true, appearance: 'both' });
    const files = unzip(result.archive);
    const manifest = JSON.parse(files.get('manifest.json'));
    assert.deepEqual(manifest, result.manifest);
    assert.equal(manifest.provenance, 'workbench-adapted-palette');
    assert.equal(manifest.sourceEncoding, 'workbench-pack-json');
    assert.equal(manifest.sourceCommit, null);
    assert.equal(manifest.basePalette, 'arcade-midnight');
    assert.equal(manifest.palette, 'arcade-midnight-custom');
    assert.equal(manifest.sourceSha256, digest(files.get('source.json')));
    assert.ok(files.get('theme.css').toString().includes('#faf6ee'));
    const credits = files.get('CREDITS.md').toString();
    assert.equal((credits.match(/Adaptation notes:/g) ?? []).length, 1);
    assert.match(credits, /Adaptation notes: Brightened light ground for a sunlit kiosk\./);
    const originalLine = credits.split('\n').find(line => line.startsWith('Original source notes:'));
    assert.ok(originalLine && !originalLine.includes('Adapted from') && !originalLine.includes('Adaptation notes:'));
    assert.match(files.get('README.md').toString(), /Adapted workbench palette: Arcade Midnight Custom/);
    const reopened = workbenchState.importPack(files.get('source.json').toString(), entries, licenseText);
    assert.equal(reopened.draft.id, draft.id);
    assert.equal(reopened.draft.light.ground, '#faf6ee');
    for (const record of manifest.files) {
      assert.equal(record.bytes, files.get(record.path).length);
      assert.equal(record.sha256, digest(files.get(record.path)));
    }
    assert.deepEqual(result.archive, (await bundle.createWorkbenchExport({ ...workbenchOptions, target, modeControl: true, appearance: 'both' })).archive);
  }
  const fixed = await bundle.createWorkbenchExport({ ...workbenchOptions, target: 'zensical', appearance: 'dark', modeControl: true });
  const fixedFiles = unzip(fixed.archive);
  assert.deepEqual(JSON.parse(fixedFiles.get('manifest.json')).modes, ['dark']);
  assert.equal(fixedFiles.has('zensical-mode-control.js'), false);
  await assert.rejects(bundle.createWorkbenchExport({ ...workbenchOptions, target: 'zensical', basePalette: '../bad' }), /Invalid source/);
  await assert.rejects(bundle.createWorkbenchExport({ ...workbenchOptions, target: 'zensical', collection: undefined }), /Invalid source/);
  await assert.rejects(bundle.createWorkbenchExport({ ...workbenchOptions, target: 'zensical', collection: null }), /Invalid source/);
  await assert.rejects(bundle.createWorkbenchExport({ ...workbenchOptions, target: 'zensical', source: undefined }), /Invalid source/);
  await assert.rejects(bundle.createBrowserExport({ ...options, target: 'zensical', collection: undefined }), /Invalid source/);
});

// Optional real-browser regression: use an existing Playwright installation.
// Exercises actual downloaded ZIPs and the self-contained offline preview.
import assert from 'node:assert/strict';
import { readFile, mkdtemp } from 'node:fs/promises';
import { createHash } from 'node:crypto';
import { crc32 } from 'node:zlib';
import { dirname, join, resolve } from 'node:path';
import { fileURLToPath, pathToFileURL } from 'node:url';
import { tmpdir } from 'node:os';
import adapters from '../shared/theme-adapters.js';

const root = resolve(dirname(fileURLToPath(import.meta.url)), '..');
const out = await mkdtemp(join(tmpdir(), 'themes-platform-export-check-'));
const playwright = await import(process.env.PLAYWRIGHT_MODULE
  ? pathToFileURL(resolve(process.env.PLAYWRIGHT_MODULE)).href : 'playwright');
const source = JSON.parse(await readFile(join(root, 'technology/gaming/arcade/themes.json'), 'utf8'));
const license = await readFile(join(root, 'LICENSE'), 'utf8');
const credits = await readFile(join(root, 'technology/gaming/arcade/README.md'), 'utf8');
const url = pathToFileURL(join(root, 'index.html')).href + '#collection=technology%2Fgaming%2Farcade&palette=arcade-midnight&mode=dark';
const hash = data => createHash('sha256').update(data).digest('hex');

function unzip(data) {
  const files = new Map();
  const end = data.length - 22;
  assert.equal(data.readUInt32LE(end), 0x06054b50);
  let cursor = data.readUInt32LE(end + 16);
  for (let i = 0; i < data.readUInt16LE(end + 10); i++) {
    assert.equal(data.readUInt32LE(cursor), 0x02014b50);
    const length = data.readUInt16LE(cursor + 28);
    const size = data.readUInt32LE(cursor + 24);
    const offset = data.readUInt32LE(cursor + 42);
    const name = data.subarray(cursor + 46, cursor + 46 + length).toString();
    assert.equal(data.readUInt32LE(offset), 0x04034b50);
    const start = offset + 30 + data.readUInt16LE(offset + 26) + data.readUInt16LE(offset + 28);
    const contents = data.subarray(start, start + size);
    assert.equal(crc32(contents), data.readUInt32LE(cursor + 16));
    files.set(name, contents);
    cursor += 46 + length + data.readUInt16LE(cursor + 30) + data.readUInt16LE(cursor + 32);
  }
  assert.equal(cursor, end);
  return files;
}

async function open(page) {
  await page.locator('#export-menu summary').click();
  const targetCount = Object.keys(adapters.targets).length;
  assert.match(await page.locator('#export-adapter-summary').innerText(), new RegExp('^' + targetCount + ' targets'));
  await page.locator('[data-export="adapter"]').click();
  await page.locator('#adapter-dialog').waitFor({ state: 'visible' });
  assert.match(await page.locator('#adapter-selection').innerText(), /Arcade Midnight/);
  assert.equal(await page.locator('#adapter-preview').isVisible(), false);
  assert.ok(await page.locator('#adapter-dialog').evaluate(el => el.scrollWidth <= el.clientWidth + 1));
}

async function verifyDialogExperience(page, width) {
  await open(page);
  // Verify <optgroup> grouping matches ThemeAdapters.categories & ThemeAdapters.targets.
  const groups = await page.locator('#adapter-target optgroup').evaluateAll(nodes =>
    nodes.map(g => ({ label: g.label, values: [...g.querySelectorAll('option')].map(o => o.value) })));
  const expectedGroups = Object.entries(adapters.categories)
    .map(([catId, cat]) => ({
      label: cat.label,
      values: Object.keys(adapters.targets).filter(id => adapters.targets[id].category === catId),
    }))
    .filter(g => g.values.length > 0);
  assert.deepEqual(groups, expectedGroups);
  // On tablet/desktop (>=520px), target and appearance selects share row top and height.
  if (width >= 520) {
    const align = await page.evaluate(() => {
      const a = document.getElementById('adapter-target').getBoundingClientRect();
      const b = document.getElementById('adapter-appearance').getBoundingClientRect();
      return { topDiff: Math.abs(a.top - b.top), heightDiff: Math.abs(a.height - b.height) };
    });
    assert.ok(align.topDiff <= 1, 'Select top alignment diff: ' + align.topDiff);
    assert.ok(align.heightDiff <= 1, 'Select height alignment diff: ' + align.heightDiff);
  }
  // Verify contextual metadata, lazy file preview, copy fallback/status, and focus return.
  const targets = Object.keys(adapters.targets);
  const sampleTarget = targets.includes('uswds') ? 'uswds' : targets[0];
  await page.locator('#adapter-target').selectOption(sampleTarget);
  const meta = adapters.targets[sampleTarget];
  const badgesText = await page.locator('#adapter-badges').innerText();
  assert.match(badgesText, new RegExp('v' + meta.version.replaceAll('.', '\\.')));
  assert.ok(badgesText.includes(meta.delivery));
  assert.ok(badgesText.includes(meta.modeHook));
  assert.ok((await page.locator('#adapter-compatibility').innerText()).includes(meta.summary));
  // Click theme.css to open lazy preview and verify exact rendered bytes.
  const themeBtn = page.locator('#adapter-files button[data-file="theme.css"]');
  await themeBtn.click();
  await page.locator('#adapter-preview').waitFor({ state: 'visible' });
  assert.equal(await themeBtn.getAttribute('aria-pressed'), 'true');
  assert.equal(await page.locator('#adapter-preview-name').innerText(), 'theme.css');
  const expectedCss = adapters.renderAdapter(source, 'arcade-midnight', sampleTarget, { modeControl: true, appearance: 'both' })['theme.css'];
  assert.equal(await page.locator('#adapter-preview-code').textContent(), expectedCss);
  assert.ok(await page.locator('#adapter-dialog').evaluate(el => el.scrollWidth <= el.clientWidth + 1));
  // Switching to a target-specific file then switching targets closes preview when absent.
  const targetFiles = Object.keys(adapters.renderAdapter(source, 'arcade-midnight', sampleTarget, { modeControl: true, appearance: 'both' }))
    .filter(name => name !== 'theme.css');
  if (targetFiles.length && targets.length > 1) {
    const otherTarget = targets.find(id => id !== sampleTarget);
    await page.locator(`#adapter-files button[data-file="${targetFiles[0]}"]`).click();
    assert.equal(await page.locator('#adapter-preview-name').innerText(), targetFiles[0]);
    await page.locator('#adapter-target').selectOption(otherTarget);
    assert.equal(await page.locator('#adapter-preview').isVisible(), false);
    await page.locator('#adapter-target').selectOption(sampleTarget);
    await themeBtn.click();
    await page.locator('#adapter-preview').waitFor({ state: 'visible' });
  }
  // Closing preview restores focus to the triggering file button.
  await page.locator('#adapter-preview-close').click();
  await page.locator('#adapter-preview').waitFor({ state: 'hidden' });
  assert.equal(await themeBtn.getAttribute('aria-pressed'), 'false');
  assert.equal(await page.evaluate(() => document.activeElement?.dataset?.file), 'theme.css');
  // Escape closes dialog and returns focus to Export menu summary.
  await page.keyboard.press('Escape');
  await page.locator('#adapter-dialog').waitFor({ state: 'hidden' });
  await page.waitForFunction(() => document.querySelector('#export-menu summary') === document.activeElement);
}

async function verify(page, target, include, label, appearance = 'both') {
  await open(page);
  await page.locator('#adapter-target').selectOption(target);
  await page.locator('#adapter-appearance').selectOption(appearance);
  if (appearance === 'both') await page.locator('#adapter-control').setChecked(include);
  else {
    assert.equal(await page.locator('#adapter-control').isDisabled(), true);
    assert.equal(await page.locator('#adapter-control-row').isVisible(), false);
    include = false;
  }
  const expectedArchive = 'arcade-midnight-' + target + (appearance === 'both' ? '' : '-' + appearance) + '.zip';
  assert.equal(await page.locator('#adapter-archive-name').innerText(), expectedArchive);
  const names = await page.locator('#adapter-files li').allTextContents();
  const promise = page.waitForEvent('download', { timeout: 10000 });
  await page.locator('#adapter-download').click();
  const download = await promise;
  assert.equal(download.suggestedFilename(), expectedArchive);
  const dest = join(out, label + '-' + target + '-' + appearance + '-' + include + '.zip');
  await download.saveAs(dest);
  const files = unzip(await readFile(dest));
  assert.deepEqual([...files.keys()].sort(), names.sort());
  const manifest = JSON.parse(files.get('manifest.json'));
  assert.equal(manifest.target, target);
  assert.equal(manifest.sourceCommit, null);
  assert.deepEqual(manifest.modes, adapters.appearanceModes(appearance));
  assert.equal(manifest.sourceSha256, hash(files.get('source.json')));
  assert.deepEqual(JSON.parse(files.get('source.json')), source);
  assert.equal(files.get('LICENSE').toString(), license);
  assert.equal(files.get('SOURCE-CREDITS.md').toString(), credits);
  for (const item of manifest.files) {
    assert.equal(item.bytes, files.get(item.path).length);
    assert.equal(item.sha256, hash(files.get(item.path)));
  }
  for (const [name, value] of Object.entries(adapters.renderAdapter(source, 'arcade-midnight', target, { modeControl: include, appearance }))) {
    assert.equal(files.get(name).toString(), value);
  }
  for (const asset of adapters.targets[target].controlAssets) {
    assert.equal(files.has(asset), include, asset);
  }
  await page.locator('#adapter-dialog').waitFor({ state: 'hidden' });
}

for (const name of (process.env.TEST_BROWSER ? [process.env.TEST_BROWSER] : ['chromium', 'firefox', 'webkit'])) {
  const browser = await playwright[name].launch();
  try {
    for (const width of [1440, 768, 390, 320]) {
      const ctx = await browser.newContext({ viewport: { width, height: width <= 390 ? 740 : 900 }, acceptDownloads: true });
      const page = await ctx.newPage();
      const errors = [], external = [];
      page.on('pageerror', e => errors.push(e.message));
      await ctx.route('**/*', route => {
        if (route.request().url().startsWith('file:')) return route.continue();
        external.push(route.request().url());
        return route.abort();
      });
      await page.goto(url);
      await page.waitForFunction(() => document.getElementById('palette-title').textContent.trim() === 'Arcade Midnight');
      await verifyDialogExperience(page, width);
      if (width === 1440 || width === 390) {
        for (const target of Object.keys(adapters.targets)) {
          await verify(page, target, width === 1440, name + '-' + width);
          for (const appearance of ['light', 'dark']) {
            await verify(page, target, false, name + '-' + width, appearance);
          }
        }
        // Download the standalone preview, open its actual saved bytes and export
        // without network. Nothing needs the repository's separate source files.
        await page.locator('#export-menu summary').click();
        const previewPromise = page.waitForEvent('download');
        await page.locator('[data-export="html"]').click();
        const preview = await previewPromise;
        const path = join(out, name + '-' + width + '-offline.html');
        await preview.saveAs(path);
        await page.goto(pathToFileURL(path).href);
        await verifyDialogExperience(page, width);
        await verify(page, 'zensical', true, name + '-' + width + '-offline');
      }
      assert.deepEqual(errors, []);
      assert.deepEqual(external, []);
      console.log('PASS', name, width, width === 1440 || width === 390
        ? `all ${Object.keys(adapters.targets).length} targets, preview, checksums, cancel/focus, offline standalone export`
        : 'dialog grouping, alignment, lazy preview, zero overflow');
      await ctx.close();
    }
  } finally { await browser.close(); }
}
console.log('Download evidence:', out);

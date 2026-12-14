import assert from 'node:assert/strict';
import { createServer } from 'node:http';
import { readFile, mkdtemp, mkdir } from 'node:fs/promises';
import { dirname, resolve, join } from 'node:path';
import { tmpdir } from 'node:os';
import { fileURLToPath, pathToFileURL } from 'node:url';
const root = resolve(dirname(fileURLToPath(import.meta.url)), '..');
const playwright = await import(process.env.PLAYWRIGHT_MODULE
  ? pathToFileURL(resolve(process.env.PLAYWRIGHT_MODULE)).href : 'playwright');
const out = process.env.WORKBENCH_EVIDENCE || await mkdtemp(join(tmpdir(), 'themes-workbench-check-'));
await mkdir(out, { recursive: true });
// Serve only the two real generated documents. No test-only product changes.
const pages = new Map([['/', await readFile(join(root, 'index.html'))],
  ['/workbench/', await readFile(join(root, 'workbench/index.html'))]]);
const server = createServer((req, res) => {
  const body = pages.get(new URL(req.url, 'http://127.0.0.1').pathname);
  res.writeHead(body ? 200 : 404, { 'Content-Type': 'text/html; charset=utf-8' });
  res.end(body || 'Not found');
});
await new Promise(resolve => server.listen(0, '127.0.0.1', resolve));
const origin = 'http://127.0.0.1:' + server.address().port;
const hash = '#collection=gaming%2Fconsoles%2Fnintendo&palette=nessy&mode=light';
const storageKey = 'zevarix-themes-workbench:v1';
const save = page => page.evaluate(key => localStorage.getItem(key), storageKey);
const ready = page => page.waitForFunction(() => !document.getElementById('workbench').hidden);
const openExperiment = async page => {
  const pending = page.waitForEvent('popup');
  await page.locator('#experiment-send-workbench').click();
  const wb = await pending;
  await ready(wb);
  await wb.locator('#confirm-dialog').waitFor({ state: 'visible' });
  return wb;
};
const confirm = async (page, yes) => {
  // The dialog can become hidden before its queued close event runs the
  // application's synchronous confirmation handler. Observe that event after
  // the existing handler, rather than assuming visibility means completion.
  await page.evaluate(() => {
    window.__testConfirmationFinished = false;
    document.getElementById('confirm-dialog').addEventListener('close', () => {
      window.__testConfirmationFinished = true;
    }, { once: true });
  });
  await page.locator(yes ? '#confirm-action' : '#confirm-dialog button[value=cancel]').click();
  await page.locator('#confirm-dialog').waitFor({ state: 'hidden' });
  await page.waitForFunction(() => window.__testConfirmationFinished === true);
};
const edit = async (page, mode, token, value) => {
  await page.locator('#mode-' + mode).click();
  const input = page.locator('#color-' + mode + '-' + token);
  await input.evaluate(el => el.closest('details').open = true);
  await input.fill(value);
  await input.press('Tab');
};
const chooseMode = async (page, mode, width) => {
  if (width < 950) await page.locator('#open-navigator').click();
  await page.locator('.sidebar-bottom [data-mode=' + mode + ']').click();
  if (width < 950) await page.locator('#close-navigator').click();
};
try {
  for (const name of ['chromium', 'webkit', 'firefox']) {
    const browser = await playwright[name].launch({ headless: true });
    try {
      for (const width of [1440, 390]) {
        const context = await browser.newContext({ viewport: { width, height: 1000 }, acceptDownloads: true, reducedMotion: 'reduce' });
        try {
          const errors = [];
          context.on('page', page => page.on('pageerror', e => errors.push(e.message)));
          const old = await context.newPage();
          await old.goto(origin + '/workbench/' + hash);
          await ready(old);
          await old.locator('#details-metadata > summary').click();
          await old.locator('#draft-label').fill('Existing work to keep');
          await old.locator('#draft-label').press('Tab');
          const oldSave = await save(old);
          assert.match(oldSave, /Existing work to keep/);
          const explorer = await context.newPage();
          await explorer.goto(origin + '/' + hash + '&view=experiment');
          await explorer.locator('#experiment-apply').waitFor();
          assert.equal(await explorer.locator('#experiment-send-workbench').isDisabled(), true);
          await explorer.locator('#experiment-source-fg').selectOption('on-ink');
          await explorer.locator('#experiment-source-bg').selectOption('pop-1');
          await explorer.locator('#experiment-role-preset').selectOption('primary');
          await explorer.locator('#experiment-apply').click();
          await chooseMode(explorer, 'dark', width);
          await explorer.locator('#experiment-source-fg').selectOption('side-strong');
          await explorer.locator('#experiment-source-bg').selectOption('pop-1');
          await explorer.locator('#experiment-role-preset').selectOption('primary');
          await explorer.locator('#experiment-apply').click();
          const summary = await explorer.locator('#experiment-transfer-summary').textContent();
          assert.match(summary, /1 light · 2 dark/);
          await explorer.locator('.experiment-transfer').screenshot({ path: join(out, name + '-' + width + '-transfer.png') });

          // Cancelling a direct handoff preserves the exact prior save.
          let wb = await openExperiment(explorer);
          assert.ok(!wb.url().includes('experiment='), 'fragment scrubbed');
          assert.equal(await wb.locator('#draft-label').inputValue(), 'Existing work to keep');
          assert.match(await wb.locator('#confirm-details').textContent(), /1 light · 2 dark/);
          assert.equal(await save(wb), oldSave);
          await wb.locator('#confirm-dialog').screenshot({ path: join(out, name + '-' + width + '-confirm.png') });
          await confirm(wb, false);
          assert.equal(await save(wb), oldSave);
          await wb.close();

          // Another tab changing the saved bytes during review blocks the handoff.
          wb = await openExperiment(explorer);
          await old.locator('#draft-label').fill('Newer draft from another tab');
          await old.locator('#draft-label').press('Tab');
          const newer = await save(old);
          assert.notEqual(newer, oldSave);
          await confirm(wb, true);
          assert.equal(await save(wb), newer);
          assert.match(await wb.locator('#import-status').textContent(), /changed or became unavailable/);
          await wb.close();

          // Accept the reviewed snapshot and check the actual imported tokens.
          wb = await openExperiment(explorer);
          await confirm(wb, true);
          assert.match(await wb.locator('#import-status').textContent(), /Experiment transferred/);
          const draft = JSON.parse(await save(wb));
          assert.equal(draft.light.ink, '#e60012');
          assert.equal(draft.dark.ink, '#e60012');
          assert.equal(draft.dark['on-ink'], '#fff');
          assert.match(draft.adaptation, /light --ink:.*from --pop-1/);
          assert.match(draft.adaptation, /dark --on-ink:.*from --side-strong/);
          assert.equal(await wb.locator('#undo-edit').isDisabled(), true);
          assert.equal(await wb.locator('#draft-label').inputValue(), draft.label);
          await wb.locator('#mode-light').click();
          assert.equal(await wb.locator('#draft-combination-aa').textContent(), '170');
          assert.match(await wb.locator('#draft-combination-context').textContent(), /630 unique token pairs/);
          const sizes = await wb.evaluate(() => ['draft-combination-search','draft-combination-standard','draft-combination-sort'].map(id => document.getElementById(id).getBoundingClientRect().height));
          assert.ok(sizes.every(h => Math.abs(h-44) <= 1), 'shared control sizing: ' + sizes);
          await wb.locator('#draft-combination-next').click();
          assert.match(await wb.locator('#draft-combination-page').textContent(), /Page 2/);
          await wb.locator('#draft-combination-standard').selectOption('all');
          await wb.locator('#draft-combination-search').fill('Button red');
          assert.match(await wb.locator('#draft-combination-status').textContent(), /^35 of 630/);
          await wb.locator('#draft-combination-pop').check();
          await wb.locator('#draft-combination-sort').selectOption('lowest');
          await wb.locator('#draft-combination-reverse').check();
          const first = wb.locator('#draft-combination-rows tr').first();
          const names = await first.evaluate(el => [el.dataset.foreground, el.dataset.background]);
          await first.getByRole('button', { name: /^Try / }).focus();
          await wb.keyboard.press('Enter');
          assert.equal(await wb.locator('#draft-pair-preview').isVisible(), true);
          assert.equal(await wb.evaluate(() => document.activeElement.id), 'draft-pair-title');
          assert.ok((await wb.locator('#draft-pair-description').textContent()).includes('--' + names[0]));
          assert.deepEqual(JSON.parse(await save(wb)), draft, 'pair preview must not edit draft');
          const csvPromise = wb.waitForEvent('download');
          await wb.locator('#draft-combination-export').click();
          const csv = await csvPromise;
          assert.match(csv.suggestedFilename(), /-draft-contrast.csv$/);
          const csvPath = join(out, name + '-' + width + '-draft.csv');
          await csv.saveAs(csvPath);
          const contents = await readFile(csvPath, 'utf8');
          assert.match(contents, /"variant","draft_id"/);
          assert.equal(contents.trim().split('\r\n').length, 36);
          await wb.locator('#draft-combination-reset').click();
          await wb.locator('.draft-combinations').scrollIntoViewIfNeeded();
          await wb.locator('.draft-combination-filters').screenshot({ path: join(out, name + '-' + width + '-filters.png') });
          await wb.locator('.draft-combinations').evaluate(el => el.scrollIntoView({ block: 'start' }));
          await wb.screenshot({ path: join(out, name + '-' + width + '-combinations.png') });

          // Current valid draft colors update immediately; invalid values keep last valid preview.
          await edit(wb, 'light', 'ink', '#191919');
          assert.equal(await wb.locator('#draft-combination-aa').textContent(), '188');
          await edit(wb, 'light', 'ink', '#19');
          assert.equal(await wb.locator('#draft-combination-aa').textContent(), '188');
          assert.equal(await wb.locator('#download-theme').isDisabled(), true);
          await wb.locator('#undo-edit').click();
          assert.equal(await wb.locator('#download-theme').isDisabled(), false);
          await wb.locator('#undo-edit').click();
          assert.equal(await wb.locator('#draft-combination-aa').textContent(), '170');
          await wb.locator('#mode-dark').click();
          assert.match(await wb.locator('#draft-combination-context').textContent(), /Dark/);
          assert.equal(await wb.locator('#color-dark-ink').inputValue(), '#e60012');

          // Existing portable format and reset behavior still work.
          const jsonPromise = wb.waitForEvent('download');
          await wb.locator('#download-theme').click();
          const json = await jsonPromise;
          const jsonPath = join(out, name + '-' + width + '-edited.themes.json');
          await json.saveAs(jsonPath);
          const pack = JSON.parse(await readFile(jsonPath, 'utf8'));
          assert.equal(pack.colorations[0].light.ink, '#e60012');
          assert.equal(pack.colorations[0].dark.ink, '#e60012');
          assert.match(pack.workbench.source.signature, /^v1:/);
          await wb.locator('#reset-draft').click();
          await confirm(wb, true);
          await wb.locator('#mode-light').click();
          assert.equal(await wb.locator('#draft-combination-aa').textContent(), '188');
          await wb.locator('#palette-file').setInputFiles(jsonPath);
          await wb.locator('#confirm-dialog').waitFor({ state: 'visible' });
          await confirm(wb, true);
          assert.equal(await wb.locator('#draft-combination-aa').textContent(), '170');

          // Offline transfer is explicitly file-based, using the same importer.
          const local = await context.newPage();
          await local.goto(pathToFileURL(join(root, 'index.html')).href + hash + '&view=experiment');
          await local.locator('#experiment-source-bg').selectOption('pop-1');
          await local.locator('#experiment-apply').click();
          assert.equal(await local.locator('#experiment-send-workbench').isDisabled(), true);
          const filePromise = local.waitForEvent('download');
          await local.locator('#experiment-download-draft').click();
          const file = await filePromise;
          const filePath = join(out, name + '-' + width + '-offline.themes.json');
          await file.saveAs(filePath);
          const offline = await context.newPage();
          await offline.goto(pathToFileURL(join(root, 'workbench/index.html')).href + hash);
          await ready(offline);
          await offline.locator('#palette-file').setInputFiles(filePath);
          await offline.locator('#confirm-dialog').waitFor({ state: 'visible' });
          await confirm(offline, true);
          assert.equal(await offline.locator('#draft-combination-aa').textContent(), '170');
          for (const page of [explorer, wb, offline]) assert.ok(await page.evaluate(() => document.documentElement.scrollWidth <= innerWidth));
          assert.deepEqual(errors, []);
          console.log('PASS ' + name + ' ' + width + 'px: direct and offline transfer, cancellation, cross-tab race, both modes, draft preview filters/export, last-valid edits, undo/reset, portable reopen, layout.');
        } finally { await context.close(); }
      }
    } finally { await browser.close(); }
  }
} finally { await new Promise(resolve => server.close(resolve)); }
console.log('Workbench evidence: ' + out);

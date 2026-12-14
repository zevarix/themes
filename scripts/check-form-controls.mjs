// Optional real-browser regression check. Run with an existing Playwright
// installation (see preview/README.md). No browser dependency in the theme build.
import assert from 'node:assert/strict';
import { mkdir } from 'node:fs/promises';
import { dirname, join, resolve } from 'node:path';
import { fileURLToPath, pathToFileURL } from 'node:url';

const root = resolve(dirname(fileURLToPath(import.meta.url)), '..');
const playwright = await import(process.env.PLAYWRIGHT_MODULE
  ? pathToFileURL(resolve(process.env.PLAYWRIGHT_MODULE)).href : 'playwright');
const evidence = process.env.FORM_CONTROL_SCREENSHOTS;
if (evidence) await mkdir(evidence, { recursive: true });
const url = path => pathToFileURL(join(root, path)).href;
const theme = mode => '#collection=technology%2Fgaming%2Fconsoles%2Fnintendo&palette=nessy&mode=' + mode;

async function dimensions(page, selectors, expected) {
  const values = await page.evaluate(selectors => selectors.map(selector => {
    const el = document.querySelector(selector);
    if (!el) throw new Error('Missing control: ' + selector);
    const css = getComputedStyle(el);
    const rect = el.getBoundingClientRect();
    return { selector, height: rect.height, width: rect.width, appearance: css.appearance,
      backgroundImage: css.backgroundImage, select: el.tagName === 'SELECT' };
  }), selectors);
  for (const v of values) {
    assert.ok(v.width > 0 && v.height > 0, v.selector + ' is visible');
    assert.ok(Math.abs(v.height - expected) <= 1, JSON.stringify({ expected, ...v }));
    if (v.select) {
      assert.equal(v.appearance, 'none', v.selector);
      assert.notEqual(v.backgroundImage, 'none', v.selector + ' retains a visible indicator');
    }
  }
}

async function capture(page, selector, name) {
  if (evidence) await page.locator(selector).screenshot({ path: join(evidence, name + '.png') });
}

for (const name of ['webkit', 'chromium', 'firefox']) {
  const browser = await playwright[name].launch({ headless: true });
  try {
    for (const width of [1440, 390]) for (const mode of ['light', 'dark']) {
      const context = await browser.newContext({ viewport: { width, height: 900 }, reducedMotion: 'reduce' });
      const page = await context.newPage();
      const errors = [];
      page.on('pageerror', error => errors.push(error.message));
      try {
        await page.goto(url('index.html') + theme(mode) + '&view=contrast');
        await page.waitForFunction(() => document.querySelectorAll('#combination-rows tr').length > 0);
        await dimensions(page, ['#combination-search', '#combination-standard', '#combination-sort', '#contrast-foreground', '#contrast-background'], 39);
        await capture(page, '.combination-filters', name + '-' + width + '-' + mode + '-contrast');
        await page.locator('#combination-standard').selectOption('aaa');
        assert.equal(await page.locator('#combination-standard').inputValue(), 'aaa');
        assert.match(await page.locator('#combination-status').textContent(), mode === 'light' ? /^109 of 630/ : /^97 of 630/);
        await page.locator('#combination-standard').focus();
        assert.equal(await page.evaluate(() => document.activeElement.id), 'combination-standard');
        await page.keyboard.press('Tab');
        assert.equal(await page.evaluate(() => document.activeElement.id), 'combination-sort');
        await page.locator('#tab-workspace').click();
        await dimensions(page, ['#project-search', '#project-filter'], 39);
        await page.locator('#tab-components').click();
        await dimensions(page, ['#sample-name', '#sample-role'], 39);
        await page.locator('#sample-role').selectOption('Developer');
        assert.equal(await page.locator('#sample-role').inputValue(), 'Developer');
        await page.locator('#tab-compare').click();
        await dimensions(page, ['#comparison-a-select', '#comparison-b-select', '#a-compare-name', '#a-compare-role', '#b-compare-name', '#b-compare-role'], 39);

        await page.locator('#tab-experiment').click();
        await dimensions(page, ['#experiment-source-fg', '#experiment-source-bg', '#experiment-role-preset',
          '#experiment-target-fg', '#experiment-target-bg'], 39);
        await page.locator('#experiment-source-bg').selectOption('pop-1');
        assert.equal(await page.locator('#experiment-source-bg').inputValue(), 'pop-1');

        await page.goto(url('workbench/index.html') + theme(mode));
        await page.waitForFunction(() => !document.getElementById('workbench').hidden);
        await dimensions(page, ['#collection-select', '#palette-select', '#draft-label', '#draft-id'], 44);
        await dimensions(page, ['#draft-combination-search', '#draft-combination-standard', '#draft-combination-sort'], 44);
        await capture(page, '.starting-controls', name + '-' + width + '-' + mode + '-workbench');

        await page.goto(url('starter/index.html'));
        await page.locator('#mode').selectOption(mode);
        assert.equal(await page.locator('html').getAttribute('data-theme'), mode);
        await dimensions(page, ['#palette', '#mode'], 38);
        await dimensions(page, ['#idea-title', '#idea-status'], 42);
        await page.locator('#idea-status').selectOption('ready');
        assert.equal(await page.locator('#idea-status').inputValue(), 'ready');

        await page.goto(url('examples/tailwind/index.html'));
        await page.locator('#mode').selectOption(mode);
        assert.equal(await page.locator('html').getAttribute('data-theme'), mode);
        await dimensions(page, ['#palette', '#mode'], 44);
        await dimensions(page, ['#note-title', '#note-state'], 48);
        await page.locator('#note-state').selectOption('ready');
        assert.equal(await page.locator('#note-state').inputValue(), 'ready');
        assert.deepEqual(errors, []);
        console.log('PASS ' + name + ' ' + width + 'px ' + mode + ': explorer (Contrast, workspace, components, Compare, Experiment), Workbench and both starter examples');
      } finally { await context.close(); }
    }
    if (name === 'chromium') {
      const page = await browser.newPage({ forcedColors: 'active' });
      await page.goto(url('index.html') + theme('light') + '&view=contrast');
      await page.waitForFunction(() => document.querySelectorAll('#combination-rows tr').length > 0);
      const select = page.locator('#combination-standard');
      assert.equal(await select.evaluate(el => getComputedStyle(el).appearance), 'auto');
      assert.equal(await select.evaluate(el => getComputedStyle(el).backgroundImage), 'none');
      await page.close();
      console.log('PASS Chromium forced colors: native select indicator restored');
    }
  } finally { await browser.close(); }
}

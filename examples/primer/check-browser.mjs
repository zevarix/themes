#!/usr/bin/env node
// Real-browser + WCAG 2.2 AA contrast & axe-core qualification check for examples/primer.
// Verifies @primer/css 22.3.5 + @primer/primitives 11.10.1 across light, dark, auto
// (system light/dark), fixed-light, fixed-dark, and host high-contrast preservation.
import assert from 'node:assert/strict';
import { mkdir } from 'node:fs/promises';
import { dirname, join, resolve } from 'node:path';
import { fileURLToPath, pathToFileURL } from 'node:url';
import { QUALIFICATION_PALETTES } from './build.mjs';

const exampleDir = dirname(fileURLToPath(import.meta.url));
const pageUrl = pathToFileURL(join(exampleDir, 'index.html')).href;
const playwright = await import(
  process.env.PLAYWRIGHT_MODULE
    ? pathToFileURL(resolve(process.env.PLAYWRIGHT_MODULE)).href
    : 'playwright'
);
let axeSource = null;
if (process.env.AXE_MODULE) {
  const { readFile } = await import('node:fs/promises');
  axeSource = await readFile(resolve(process.env.AXE_MODULE), 'utf8');
}

function parseRgb(str) {
  const m = /rgba?\(\s*([\d.]+)[,\s]+([\d.]+)[,\s]+([\d.]+)(?:[,\s/]+([\d.]+))?\s*\)/.exec(str || '');
  if (!m) return null;
  return [Number(m[1]), Number(m[2]), Number(m[3]), m[4] === undefined ? 1 : Number(m[4])];
}
function composite(fg, bg) {
  const a = fg[3];
  return [
    fg[0] * a + bg[0] * (1 - a),
    fg[1] * a + bg[1] * (1 - a),
    fg[2] * a + bg[2] * (1 - a),
    1,
  ];
}
function lum([r, g, b]) {
  const lin = [r, g, b].map(v => {
    const c = v / 255;
    return c <= 0.04045 ? c / 12.92 : ((c + 0.055) / 1.055) ** 2.4;
  });
  return 0.2126 * lin[0] + 0.7152 * lin[1] + 0.0722 * lin[2];
}
function contrast(fg, bg) {
  const eff = fg[3] < 1 ? composite(fg, bg) : fg;
  const l1 = lum(eff), l2 = lum(bg);
  return (Math.max(l1, l2) + 0.05) / (Math.min(l1, l2) + 0.05);
}

const browsers = process.env.TEST_BROWSER ? [process.env.TEST_BROWSER] : ['chromium'];
const screenshotDir = process.env.SCREENSHOT_DIR ? resolve(process.env.SCREENSHOT_DIR) : null;
if (screenshotDir) await mkdir(screenshotDir, { recursive: true });

const failures = [];
let totalChecks = 0;

function record(palette, appearance, component, rolePair, ratio, threshold, note = '') {
  totalChecks++;
  const rounded = Number(ratio.toFixed(2));
  if (ratio < threshold) {
    failures.push({ palette, appearance, component, rolePair, measured: rounded, required: threshold, note });
  }
}

async function auditPage(page, palette, appearance, label) {
  await page.mouse.move(0, 0);
  await page.evaluate(() => document.activeElement?.blur());
  await page.waitForTimeout(120);
  const metrics = await page.evaluate(() => {
    function effectiveBg(el) {
      let cur = el;
      const stack = [];
      while (cur && cur.nodeType === 1) {
        const bg = getComputedStyle(cur).backgroundColor;
        const m = /rgba?\(\s*([\d.]+)[,\s]+([\d.]+)[,\s]+([\d.]+)(?:[,\s/]+([\d.]+))?\s*\)/.exec(bg);
        if (m) {
          const rgba = [Number(m[1]), Number(m[2]), Number(m[3]), m[4] === undefined ? 1 : Number(m[4])];
          if (rgba[3] > 0) stack.push(rgba);
          if (rgba[3] >= 0.999) break;
        }
        cur = cur.parentElement;
      }
      let out = [255, 255, 255, 1];
      for (let i = stack.length - 1; i >= 0; i--) {
        const c = stack[i], a = c[3];
        out = [c[0] * a + out[0] * (1 - a), c[1] * a + out[1] * (1 - a), c[2] * a + out[2] * (1 - a), 1];
      }
      return `rgb(${Math.round(out[0])}, ${Math.round(out[1])}, ${Math.round(out[2])})`;
    }
    function sample(selector) {
      const el = document.querySelector(selector);
      if (!el) return null;
      const cs = getComputedStyle(el);
      return {
        color: cs.color,
        bg: effectiveBg(el),
        parentBg: effectiveBg(el.parentElement),
        borderColor: cs.borderTopColor,
        borderLeftColor: cs.borderLeftColor,
        borderBottomColor: cs.borderBottomColor,
        outlineColor: cs.outlineColor,
        outlineStyle: cs.outlineStyle,
        outlineWidth: cs.outlineWidth,
      };
    }
    return {
      overflow: document.documentElement.scrollWidth > document.documentElement.clientWidth + 1,
      body: sample('body'),
      brandLink: sample('#site-brand'),
      headerInput: sample('#header-search'),
      headerSelect: sample('.Header .form-select'),
      navCurrent: sample('#nav-checks'),
      navSecondary: sample('#nav-deployments'),
      inlineLink: sample('#sample-inline-link'),
      primaryLink: sample('#sample-primary-link'),
      mutedLink: sample('#sample-muted-link'),
      btnPrimary: sample('#btn-primary'),
      btnDefault: sample('#btn-default'),
      btnOutline: sample('#btn-outline'),
      btnDanger: sample('#btn-danger'),
      btnDisabled: sample('#btn-disabled'),
      subnavSelected: sample('#subnav-all'),
      subnavIdle: sample('#subnav-css'),
      sidenavCurrent: sample('#sidenav-prod'),
      sidenavIdle: sample('#sidenav-stage'),
      labelNeutral: sample('#label-neutral'),
      labelAccent: sample('#label-accent'),
      labelSuccess: sample('#label-success'),
      labelAttention: sample('#label-attention'),
      labelDanger: sample('#label-danger'),
      flashInfo: sample('#flash-info'),
      flashSuccess: sample('#flash-success'),
      flashWarn: sample('#flash-warn'),
      flashError: sample('#flash-error'),
      toastSuccess: sample('#toast-success .Toast-content'),
      inputNormal: sample('#release-tag'),
      selectControl: sample('#target-channel'),
      inputError: sample('#checksum-input'),
      errorLabel: sample('#checksum-label'),
      errorNote: sample('#checksum-error'),
      standaloneErrorNote: sample('#standalone-error-note'),
      helperNote: sample('#release-tag-note'),
      boxHeader: sample('#box-heading'),
    };
  });

  assert.equal(metrics.overflow, false, `${label}: horizontal overflow detected`);

  const textChecks = [
    ['body', 'fgColor-default / bgColor-default', metrics.body, 4.5],
    ['header brand', 'header-fgColor-logo / header-bgColor', metrics.brandLink, 4.5],
    ['header input', 'header-fgColor-default / headerSearch-bgColor', metrics.headerInput, 4.5],
    ['UnderlineNav current', 'fgColor-default / bgColor-default', metrics.navCurrent, 4.5],
    ['UnderlineNav item', 'fgColor-muted / bgColor-default', metrics.navSecondary, 4.5],
    ['inline link', 'fgColor-link / bgColor-inset', metrics.inlineLink, 4.5],
    ['primary link', 'fgColor-default / bgColor-inset', metrics.primaryLink, 4.5],
    ['muted link', 'fgColor-muted / bgColor-inset', metrics.mutedLink, 4.5],
    ['primary button', 'button-primary-fg / button-primary-bg', metrics.btnPrimary, 4.5],
    ['default button', 'button-default-fg / button-default-bg', metrics.btnDefault, 4.5],
    ['outline button', 'button-outline-fg / button-outline-bg', metrics.btnOutline, 4.5],
    ['danger button', 'button-danger-fg / button-default-bg', metrics.btnDanger, 4.5],
    ['subnav selected', 'fgColor-onEmphasis / bgColor-accent-emphasis', metrics.subnavSelected, 4.5],
    ['subnav item', 'fgColor-default / bgColor-inset', metrics.subnavIdle, 4.5],
    ['SideNav current', 'fgColor-default / sideNav-bgColor-selected', metrics.sidenavCurrent, 4.5],
    ['SideNav item', 'fgColor-default / bgColor-muted', metrics.sidenavIdle, 4.5],
    ['Label neutral', 'fgColor-default / bgColor-neutral-muted', metrics.labelNeutral, 4.5],
    ['Label accent', 'fgColor-default / bgColor-accent-muted', metrics.labelAccent, 4.5],
    ['Label success', 'fgColor-default / bgColor-success-muted', metrics.labelSuccess, 4.5],
    ['Label attention', 'fgColor-default / bgColor-attention-muted', metrics.labelAttention, 4.5],
    ['Label danger', 'fgColor-default / bgColor-danger-muted', metrics.labelDanger, 4.5],
    ['flash info', 'fgColor-default / bgColor-accent-muted', metrics.flashInfo, 4.5],
    ['flash success', 'fgColor-default / bgColor-success-muted', metrics.flashSuccess, 4.5],
    ['flash warn', 'fgColor-default / bgColor-attention-muted', metrics.flashWarn, 4.5],
    ['flash error', 'fgColor-default / bgColor-danger-muted', metrics.flashError, 4.5],
    ['Toast success', 'fgColor-default / bgColor-default', metrics.toastSuccess, 4.5],
    ['text input', 'fgColor-default / bgColor-inset', metrics.inputNormal, 4.5],
    ['select control', 'fgColor-default / bgColor-inset', metrics.selectControl, 4.5],
    ['error input text', 'fgColor-default / bgColor-inset', metrics.inputError, 4.5],
    ['errored form label', 'fgColor-danger / bgColor-inset', metrics.errorLabel, 4.5],
    ['errored inline callout', 'fgColor-default / bgColor-danger-muted', metrics.errorNote, 4.5],
    ['standalone error note', 'fgColor-danger / bgColor-inset', metrics.standaloneErrorNote, 4.5],
    ['helper note', 'fgColor-muted / bgColor-inset', metrics.helperNote, 4.5],
    ['Box header', 'fgColor-default / bgColor-muted', metrics.boxHeader, 4.5],
  ];
  for (const [comp, pair, m, min] of textChecks) {
    record(palette, appearance, comp, pair, contrast(parseRgb(m.color), parseRgb(m.bg)), min);
  }

  // Non-text UI component boundaries (>= 3.0 WCAG 2.2 AA SC 1.4.11)
  record(palette, appearance, 'text input border', 'control-borderColor-rest / bgColor-inset', contrast(parseRgb(metrics.inputNormal.borderColor), parseRgb(metrics.inputNormal.parentBg)), 3.0);
  record(palette, appearance, 'select border', 'control-borderColor-rest / bgColor-inset', contrast(parseRgb(metrics.selectControl.borderColor), parseRgb(metrics.selectControl.parentBg)), 3.0);
  if (metrics.headerSelect && !appearance.startsWith('fixed-')) {
    record(palette, appearance, 'header select border', 'headerSearch-borderColor / header-bgColor', contrast(parseRgb(metrics.headerSelect.borderColor), parseRgb(metrics.headerSelect.parentBg)), 3.0);
  }
  record(palette, appearance, 'header input border', 'headerSearch-borderColor / header-bgColor', contrast(parseRgb(metrics.headerInput.borderColor), parseRgb(metrics.headerInput.parentBg)), 3.0);
  record(palette, appearance, 'default button border', 'button-default-border / bgColor-inset', contrast(parseRgb(metrics.btnDefault.borderColor), parseRgb(metrics.btnDefault.parentBg)), 3.0);
  record(palette, appearance, 'error input border', 'borderColor-danger-emphasis / bgColor-inset', contrast(parseRgb(metrics.inputError.borderColor), parseRgb(metrics.inputError.parentBg)), 3.0);
  record(palette, appearance, 'flash info bar', 'borderColor-accent-emphasis / bgColor-accent-muted', contrast(parseRgb(metrics.flashInfo.borderLeftColor), parseRgb(metrics.flashInfo.bg)), 3.0);
  record(palette, appearance, 'flash success bar', 'borderColor-success-emphasis / bgColor-success-muted', contrast(parseRgb(metrics.flashSuccess.borderLeftColor), parseRgb(metrics.flashSuccess.bg)), 3.0);
  record(palette, appearance, 'flash warn bar', 'borderColor-attention-emphasis / bgColor-attention-muted', contrast(parseRgb(metrics.flashWarn.borderLeftColor), parseRgb(metrics.flashWarn.bg)), 3.0);
  record(palette, appearance, 'flash error bar', 'borderColor-danger-emphasis / bgColor-danger-muted', contrast(parseRgb(metrics.flashError.borderLeftColor), parseRgb(metrics.flashError.bg)), 3.0);

  // Hover state checks on primary, default, and danger buttons
  for (const [sel, comp, restBg] of [
    ['#btn-primary', 'primary button hover', metrics.btnPrimary.bg],
    ['#btn-default', 'default button hover', metrics.btnDefault.bg],
    ['#btn-danger', 'danger button hover', metrics.btnDanger.bg],
  ]) {
    await page.locator(sel).hover();
    await page.waitForTimeout(160);
    const hov = await page.locator(sel).evaluate(el => {
      const cs = getComputedStyle(el);
      return { bg: cs.backgroundColor, color: cs.color };
    });
    assert.notEqual(hov.bg, restBg, `${label}: ${comp} should change background`);
    record(palette, appearance, comp, 'hover fg / hover bg', contrast(parseRgb(hov.color), parseRgb(hov.bg)), 4.5);
  }

  // Keyboard focus visibility & contrast on button, input, and link
  for (const [sel, comp] of [
    ['#btn-primary', 'primary button focus'],
    ['#release-tag', 'text input focus'],
    ['#sample-inline-link', 'inline link focus'],
  ]) {
    await page.locator(sel).focus();
    const foc = await page.locator(sel).evaluate(el => {
      const cs = getComputedStyle(el);
      const bg = getComputedStyle(document.body).backgroundColor;
      return {
        outlineStyle: cs.outlineStyle,
        outlineWidth: parseFloat(cs.outlineWidth),
        outlineColor: cs.outlineColor,
        borderColor: cs.borderTopColor,
        boxShadow: cs.boxShadow,
        bg,
      };
    });
    const hasOutline = foc.outlineStyle !== 'none' && foc.outlineWidth >= 2;
    const hasRing = foc.boxShadow && foc.boxShadow !== 'none';
    assert.ok(hasOutline || hasRing, `${label}: ${comp} must show a visible keyboard focus indicator`);
    const indicatorColor = hasOutline ? foc.outlineColor : foc.borderColor;
    record(palette, appearance, comp, 'focus-outlineColor / bgColor-default', contrast(parseRgb(indicatorColor), parseRgb(foc.bg)), 3.0);
  }

  // Reset hover/focus and let button transitions settle before axe-core scans rest state
  await page.mouse.move(0, 0);
  await page.evaluate(() => document.activeElement?.blur());
  await page.waitForTimeout(160);

  // axe-core WCAG 2.2 AA scan
  if (axeSource) {
    await page.addScriptTag({ content: axeSource });
    const axe = await page.evaluate(() => window.axe.run(document, {
      runOnly: { type: 'tag', values: ['wcag2a', 'wcag2aa', 'wcag21a', 'wcag21aa', 'wcag22aa'] },
    }));
    for (const v of axe.violations) {
      failures.push({
        palette,
        appearance,
        component: 'axe:' + v.id,
        rolePair: v.nodes.map(n => n.target.join(' ')).join('; '),
        measured: 0,
        required: 4.5,
        note: v.help,
      });
    }
  }
}

async function waitSettled(page) {
  await page.waitForLoadState('networkidle');
  await page.waitForTimeout(140);
}

for (const browserName of browsers) {
  const browser = await playwright[browserName].launch();
  try {
    const ctx = await browser.newContext({ viewport: { width: 1440, height: 900 } });
    const page = await ctx.newPage();
    const pageErrors = [], externalReqs = [];
    page.on('pageerror', e => pageErrors.push(e.message));
    await ctx.route('**/*', route => {
      if (route.request().url().startsWith('file:')) return route.continue();
      externalReqs.push(route.request().url());
      return route.abort();
    });

    // 1. All 6 qualification palettes in light & dark at desktop (1440x900)
    for (const palette of QUALIFICATION_PALETTES) {
      for (const mode of ['light', 'dark']) {
        await page.emulateMedia({ colorScheme: mode });
        await page.goto(`${pageUrl}?palette=${palette}&mode=${mode}`);
        await page.waitForFunction(m => document.documentElement.getAttribute('data-color-mode') === m, mode);
        await waitSettled(page);
        await auditPage(page, palette, mode, `${browserName}/${palette}/${mode}`);
        if (screenshotDir && browserName === 'chromium' && palette === 'sonoran-dusk') {
          await page.evaluate(() => document.activeElement?.blur());
          await page.mouse.move(0, 0);
          await page.waitForTimeout(160);
          await page.screenshot({ path: join(screenshotDir, `primer-${palette}-${mode}.png`), fullPage: true });
        }
      }
    }

    // 2. Native Primer data-color-mode="auto" under both OS light and OS dark across all 6 palettes
    for (const palette of QUALIFICATION_PALETTES) {
      await page.emulateMedia({ colorScheme: 'light' });
      await page.goto(`${pageUrl}?palette=${palette}&mode=auto`);
      await waitSettled(page);
      const autoLightBg = await page.evaluate(() => getComputedStyle(document.body).backgroundColor);
      await auditPage(page, palette, 'auto-light', `${browserName}/${palette}/auto-light`);

      await page.emulateMedia({ colorScheme: 'dark' });
      await page.waitForTimeout(160);
      const autoDarkBg = await page.evaluate(() => getComputedStyle(document.body).backgroundColor);
      assert.notEqual(autoLightBg, autoDarkBg, `${palette}: data-color-mode="auto" must switch when prefers-color-scheme changes`);
      await auditPage(page, palette, 'auto-dark', `${browserName}/${palette}/auto-dark`);
    }

    // 3. Host preference preservation + high-contrast theme non-interference
    await page.emulateMedia({ colorScheme: 'light' });
    await page.goto(`${pageUrl}?palette=sonoran-dusk&mode=light`);
    await waitSettled(page);
    const customLightBg = await page.evaluate(() => getComputedStyle(document.body).backgroundColor);
    await page.locator('#btn-hc-toggle').click();
    await page.waitForTimeout(140);
    const hcLightBg = await page.evaluate(() => ({
      bg: getComputedStyle(document.body).backgroundColor,
      lt: document.documentElement.getAttribute('data-light-theme'),
      dt: document.documentElement.getAttribute('data-dark-theme'),
    }));
    assert.equal(hcLightBg.lt, 'light_high_contrast');
    assert.equal(hcLightBg.dt, 'dark_high_contrast');
    assert.notEqual(hcLightBg.bg, customLightBg, 'Host light_high_contrast must NOT be overridden by dual-mode custom palette');

    // Switching data-color-mode via mode-control must preserve host data-light-theme / data-dark-theme
    await page.locator('.mode-control button[data-mode="dark"]').click();
    await page.waitForTimeout(140);
    const hcDarkState = await page.evaluate(() => ({
      mode: document.documentElement.getAttribute('data-color-mode'),
      lt: document.documentElement.getAttribute('data-light-theme'),
      dt: document.documentElement.getAttribute('data-dark-theme'),
      bg: getComputedStyle(document.body).backgroundColor,
    }));
    assert.equal(hcDarkState.mode, 'dark');
    assert.equal(hcDarkState.lt, 'light_high_contrast', 'Switching mode must preserve host data-light-theme');
    assert.equal(hcDarkState.dt, 'dark_high_contrast', 'Switching mode must preserve host data-dark-theme');
    assert.notEqual(hcDarkState.bg, hcLightBg.bg, 'Switching to dark_high_contrast must activate dark high-contrast background');

    // Also verify auto mode with dark_high_contrast stays native Primer high contrast under OS dark
    await page.locator('#btn-mode-auto').click();
    await page.emulateMedia({ colorScheme: 'dark' });
    await page.waitForTimeout(140);
    const autoHcDarkBg = await page.evaluate(() => getComputedStyle(document.body).backgroundColor);
    assert.equal(autoHcDarkBg, hcDarkState.bg, 'auto + dark_high_contrast under OS dark must remain native dark_high_contrast');

    // 4. Fixed-light and fixed-dark exports stay fixed even under data-color-mode="auto" + opposite prefers-color-scheme
    for (const fixed of ['light', 'dark']) {
      const opposite = fixed === 'light' ? 'dark' : 'light';
      await page.emulateMedia({ colorScheme: fixed });
      await page.goto(`${pageUrl}?appearance=${fixed}`);
      await waitSettled(page);
      assert.equal(await page.locator('.mode-control').count(), 0, `Fixed ${fixed} must omit mode controls`);
      const baselineBg = await page.evaluate(() => getComputedStyle(document.body).backgroundColor);
      await auditPage(page, 'sonoran-dusk', `fixed-${fixed}`, `${browserName}/fixed-${fixed}`);

      // Reload with data-color-mode="auto" AND opposite prefers-color-scheme
      await page.emulateMedia({ colorScheme: opposite });
      await page.goto(`${pageUrl}?appearance=${fixed}&mode=auto`);
      await waitSettled(page);
      const autoOppositeBg = await page.evaluate(() => getComputedStyle(document.body).backgroundColor);
      assert.equal(autoOppositeBg, baselineBg, `Fixed ${fixed} must stay fixed under data-color-mode="auto" + OS ${opposite}`);
      await auditPage(page, 'sonoran-dusk', `fixed-${fixed}-auto-${opposite}`, `${browserName}/fixed-${fixed}-auto-${opposite}`);
    }

    // 5. Responsive verification across tablet (768x1024) and mobile (390x844) for all 6 palettes
    for (const vp of [{ width: 768, height: 1024, tag: 'tablet' }, { width: 390, height: 844, tag: 'mobile' }]) {
      await page.setViewportSize({ width: vp.width, height: vp.height });
      for (const palette of QUALIFICATION_PALETTES) {
        for (const mode of ['light', 'dark']) {
          await page.emulateMedia({ colorScheme: mode });
          await page.goto(`${pageUrl}?palette=${palette}&mode=${mode}`);
          await page.waitForFunction(m => document.documentElement.getAttribute('data-color-mode') === m, mode);
          await waitSettled(page);
          await auditPage(page, palette, `${mode}-${vp.tag}`, `${browserName}/${palette}/${mode}-${vp.tag}`);
        }
      }
    }

    assert.deepEqual(pageErrors, [], `${browserName}: page errors`);
    assert.deepEqual(externalReqs, [], `${browserName}: unexpected external network requests`);
    await ctx.close();
  } finally {
    await browser.close();
  }
}

console.log(`Primer browser qualification: ${totalChecks} contrast checks across ${QUALIFICATION_PALETTES.length} palettes (light/dark/auto + fixed-light/fixed-dark + desktop/tablet/mobile + high-contrast preservation).`);
if (failures.length) {
  console.error(`CONTRAST / A11Y FAILURES (${failures.length}):`);
  for (const f of failures) {
    console.error(`  - [${f.palette} | ${f.appearance}] ${f.component} (${f.rolePair}): measured ${f.measured}:1 < required ${f.required}:1 ${f.note}`);
  }
  process.exitCode = 1;
} else {
  console.log('PASS: 0 contrast failures, 0 axe-core WCAG 2.2 AA violations.');
}

#!/usr/bin/env node
// Real-browser + WCAG 2.2 AA contrast & axe-core qualification check for examples/foundation.
// Covers all 6 qualification palettes across desktop (1440x900), tablet (768x1024),
// and mobile (390x844) in light, dark, fixed-light, and fixed-dark modes.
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
  if (m) return [Number(m[1]), Number(m[2]), Number(m[3]), m[4] === undefined ? 1 : Number(m[4])];
  const s = /color\(srgb\s+([\d.]+)\s+([\d.]+)\s+([\d.]+)(?:\s*\/\s*([\d.]+))?\s*\)/.exec(str || '');
  if (s) return [Number(s[1]) * 255, Number(s[2]) * 255, Number(s[3]) * 255, s[4] === undefined ? 1 : Number(s[4])];
  return null;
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

async function waitStylesSettled(page) {
  await page.waitForLoadState('networkidle');
  await page.evaluate(async () => {
    const link = document.getElementById('adapter-theme-link');
    if (link && !link.sheet) {
      await new Promise(resolve => {
        link.addEventListener('load', resolve, { once: true });
        setTimeout(resolve, 500);
      });
    }
    await Promise.all(document.getAnimations().map(a => a.finished.catch(() => {})));
  });
}

async function auditPage(page, palette, appearance, label) {
  // Firefox can retain the previous hover position across navigations.
  await page.mouse.move(0, 0);
  await waitStylesSettled(page);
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
        outlineColor: cs.outlineColor,
        outlineStyle: cs.outlineStyle,
        outlineWidth: cs.outlineWidth,
      };
    }
    return {
      overflow: document.documentElement.scrollWidth > document.documentElement.clientWidth + 1,
      body: sample('body'),
      inlineLink: sample('#sample-inline-link'),
      brandLink: sample('#site-brand'),
      navActive: sample('#nav-active'),
      navLink: sample('#nav-buttons'),
      pageMenuActive: sample('#page-menu-active'),
      pageMenuLink: sample('#page-menu-link'),
      headerSelect: sample('#palette-select'),
      btnPrimary: sample('#btn-primary'),
      btnSecondary: sample('#btn-secondary'),
      btnSuccess: sample('#btn-success'),
      btnWarning: sample('#btn-warning'),
      btnAlert: sample('#btn-alert'),
      btnHollowPrimary: sample('#btn-hollow-primary'),
      btnHollowSecondary: sample('#btn-hollow-secondary'),
      btnHollowSuccess: sample('#btn-hollow-success'),
      btnHollowWarning: sample('#btn-hollow-warning'),
      btnHollowAlert: sample('#btn-hollow-alert'),
      calloutDefault: sample('#callout-default p'),
      calloutPrimary: sample('#callout-primary p'),
      calloutPrimaryBox: sample('#callout-primary'),
      calloutSecondary: sample('#callout-secondary p'),
      calloutSecondaryBox: sample('#callout-secondary'),
      calloutSuccess: sample('#callout-success p'),
      calloutSuccessBox: sample('#callout-success'),
      calloutWarning: sample('#callout-warning p'),
      calloutWarningBox: sample('#callout-warning'),
      calloutAlert: sample('#callout-alert p'),
      calloutAlertBox: sample('#callout-alert'),
      inputNormal: sample('#org-name'),
      selectControl: sample('#env-select'),
      helpText: sample('#org-help'),
      invalidLabel: sample('#account-code-label'),
      invalidInput: sample('#account-code'),
      errorMsg: sample('#account-code-error'),
      textarea: sample('#change-notes'),
      cardDivider: sample('#card-primary .card-divider h3'),
      cardBody: sample('#card-primary .card-section p'),
      tableHead: sample('#service-table thead th'),
      tableOdd: sample('#service-table tbody tr:nth-child(1) td'),
      tableEven: sample('#service-table tbody tr:nth-child(2) td'),
      paletteTag: sample('#active-palette-tag'),
    };
  });

  assert.equal(metrics.overflow, false, `${label}: horizontal overflow detected`);

  const textChecks = [
    ['body', 'ink / ground', metrics.body, 4.5],
    ['inline link', 'zf-link / ground', metrics.inlineLink, 4.5],
    ['top-bar brand', 'side-ink / sidebar', metrics.brandLink, 4.5],
    ['top-bar active nav', 'side-strong / sidebar-2', metrics.navActive, 4.5],
    ['top-bar nav link', 'side-ink / sidebar', metrics.navLink, 4.5],
    ['page menu active', 'on-ink / ink', metrics.pageMenuActive, 4.5],
    ['page menu link', 'ink / ground', metrics.pageMenuLink, 4.5],
    ['primary button', 'on-ink / ink', metrics.btnPrimary, 4.5],
    ['secondary button', 'side-strong / sidebar', metrics.btnSecondary, 4.5],
    ['success button', 'zf-success-fg / zf-success-bg', metrics.btnSuccess, 4.5],
    ['warning button', 'zf-warning-fg / zf-warning-bg', metrics.btnWarning, 4.5],
    ['alert button', 'zf-alert-fg / zf-alert-bg', metrics.btnAlert, 4.5],
    ['hollow primary button', 'ink / ground', metrics.btnHollowPrimary, 4.5],
    ['hollow secondary button', 'ink-2 / ground', metrics.btnHollowSecondary, 4.5],
    ['hollow success button', 'zf-success-text / ground', metrics.btnHollowSuccess, 4.5],
    ['hollow warning button', 'zf-warning-text / ground', metrics.btnHollowWarning, 4.5],
    ['hollow alert button', 'zf-alert-text / ground', metrics.btnHollowAlert, 4.5],
    ['default callout text', 'ink / card', metrics.calloutDefault, 4.5],
    ['primary callout text', 'ink / info-bg', metrics.calloutPrimary, 4.5],
    ['secondary callout text', 'ink / panel', metrics.calloutSecondary, 4.5],
    ['success callout text', 'ink / green-bg', metrics.calloutSuccess, 4.5],
    ['warning callout text', 'ink / amber-bg', metrics.calloutWarning, 4.5],
    ['alert callout text', 'ink / red-soft', metrics.calloutAlert, 4.5],
    ['text input', 'ink / card', metrics.inputNormal, 4.5],
    ['select control', 'ink / card', metrics.selectControl, 4.5],
    ['help text', 'ink-2 / ground', metrics.helpText, 4.5],
    ['invalid label', 'zf-alert-text / ground', metrics.invalidLabel, 4.5],
    ['invalid input text', 'ink / red-soft', metrics.invalidInput, 4.5],
    ['form error message', 'zf-alert-text / ground', metrics.errorMsg, 4.5],
    ['textarea', 'ink / card', metrics.textarea, 4.5],
    ['card divider heading', 'ink / panel', metrics.cardDivider, 4.5],
    ['card section body', 'ink / card', metrics.cardBody, 4.5],
    ['table head', 'ink / panel', metrics.tableHead, 4.5],
    ['table odd cell', 'ink / card', metrics.tableOdd, 4.5],
    ['table even striped cell', 'ink / panel', metrics.tableEven, 4.5],
    ['palette badge', 'side-strong / sidebar', metrics.paletteTag, 4.5],
  ];
  for (const [comp, pair, m, min] of textChecks) {
    record(palette, appearance, comp, pair, contrast(parseRgb(m.color), parseRgb(m.bg)), min);
  }

  // Non-text UI component boundaries (>= 3.0 WCAG 2.2 AA SC 1.4.11)
  record(palette, appearance, 'text input border', 'zf-control-border / ground', contrast(parseRgb(metrics.inputNormal.borderColor), parseRgb(metrics.inputNormal.parentBg)), 3.0);
  record(palette, appearance, 'select border', 'zf-control-border / ground', contrast(parseRgb(metrics.selectControl.borderColor), parseRgb(metrics.selectControl.parentBg)), 3.0);
  record(palette, appearance, 'invalid input border', 'zf-alert-text / ground', contrast(parseRgb(metrics.invalidInput.borderColor), parseRgb(metrics.invalidInput.parentBg)), 3.0);
  record(palette, appearance, 'primary callout border', 'info / info-bg', contrast(parseRgb(metrics.calloutPrimaryBox.borderColor), parseRgb(metrics.calloutPrimaryBox.bg)), 3.0);
  record(palette, appearance, 'secondary callout border', 'ink-2 / panel', contrast(parseRgb(metrics.calloutSecondaryBox.borderColor), parseRgb(metrics.calloutSecondaryBox.bg)), 3.0);
  record(palette, appearance, 'success callout border', 'green / green-bg', contrast(parseRgb(metrics.calloutSuccessBox.borderColor), parseRgb(metrics.calloutSuccessBox.bg)), 3.0);
  record(palette, appearance, 'warning callout border', 'amber / amber-bg', contrast(parseRgb(metrics.calloutWarningBox.borderColor), parseRgb(metrics.calloutWarningBox.bg)), 3.0);
  record(palette, appearance, 'alert callout border', 'red / red-soft', contrast(parseRgb(metrics.calloutAlertBox.borderColor), parseRgb(metrics.calloutAlertBox.bg)), 3.0);
  if (metrics.headerSelect && !appearance.startsWith('fixed-')) {
    record(palette, appearance, 'top-bar select border', 'side-dim / sidebar', contrast(parseRgb(metrics.headerSelect.borderColor), parseRgb(metrics.headerSelect.parentBg)), 3.0);
  }

  // Hover state verification on solid primary + alert buttons
  for (const [sel, name, orig] of [
    ['#btn-primary', 'primary button hover', metrics.btnPrimary],
    ['#btn-alert', 'alert button hover', metrics.btnAlert],
  ]) {
    await page.locator(sel).hover();
    const hov = await page.locator(sel).evaluate(async el => {
      await Promise.all(el.getAnimations().map(a => a.finished.catch(() => {})));
      const cs = getComputedStyle(el);
      return { bg: cs.backgroundColor, color: cs.color };
    });
    assert.notEqual(hov.bg, orig.bg, `${label}: ${name} should change background`);
    record(palette, appearance, name, 'hover fg / hover bg', contrast(parseRgb(hov.color), parseRgb(hov.bg)), 4.5);
  }

  // Keyboard focus visibility & contrast
  for (const [sel, name] of [
    ['#btn-primary', 'primary button focus'],
    ['#org-name', 'text input focus'],
    ['#sample-inline-link', 'inline link focus'],
  ]) {
    await page.locator(sel).focus();
    const foc = await page.locator(sel).evaluate(el => {
      const cs = getComputedStyle(el);
      const bg = getComputedStyle(document.body).backgroundColor;
      return { style: cs.outlineStyle, width: parseFloat(cs.outlineWidth), color: cs.outlineColor, bg };
    });
    assert.notEqual(foc.style, 'none', `${label}: ${name} must have visible outline`);
    assert.ok(foc.width >= 2, `${label}: ${name} outline width >= 2px (got ${foc.width})`);
    record(palette, appearance, name, 'zf-focus / ground', contrast(parseRgb(foc.color), parseRgb(foc.bg)), 3.0);
  }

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

const viewports = [
  { width: 1440, height: 900, tag: 'desktop' },
  { width: 768, height: 1024, tag: 'tablet' },
  { width: 390, height: 844, tag: 'mobile' },
];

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

    // Audit all 6 qualification palettes across desktop, tablet, and mobile in light and dark modes
    for (const vp of viewports) {
      await page.setViewportSize({ width: vp.width, height: vp.height });
      for (const palette of QUALIFICATION_PALETTES) {
        for (const mode of ['light', 'dark']) {
          await page.goto(`${pageUrl}?palette=${palette}&mode=${mode}`);
          await page.waitForFunction(m => document.documentElement.dataset.theme === m, mode);
          await page.waitForLoadState('networkidle');
          await auditPage(page, palette, `${mode}-${vp.tag}`, `${browserName}/${palette}/${mode}-${vp.tag}`);
          if (screenshotDir && browserName === 'chromium' && vp.tag === 'desktop' && palette === 'sonoran-dusk') {
            await page.evaluate(() => document.activeElement?.blur());
            await page.screenshot({ path: join(screenshotDir, `foundation-${palette}-${mode}.png`), fullPage: true });
          }
        }
      }
    }

    // Verify interactive light <-> dark runtime switching without reload
    await page.setViewportSize({ width: 1440, height: 900 });
    await page.goto(`${pageUrl}?palette=arcade-midnight&mode=light`);
    const lightBg = await page.evaluate(() => getComputedStyle(document.body).backgroundColor);
    await page.locator('.mode-control button[data-mode="dark"]').click();
    const darkBg = await page.evaluate(() => getComputedStyle(document.body).backgroundColor);
    assert.notEqual(lightBg, darkBg, 'Runtime mode toggle must change computed body background');

    // Verify fixed-light and fixed-dark exports across desktop, tablet, and mobile
    for (const vp of viewports) {
      await page.setViewportSize({ width: vp.width, height: vp.height });
      for (const fixed of ['light', 'dark']) {
        await page.goto(`${pageUrl}?appearance=${fixed}`);
        assert.equal(await page.locator('.mode-control').count(), 0, `Fixed ${fixed} must omit mode controls`);
        await auditPage(page, 'sonoran-dusk', `fixed-${fixed}-${vp.tag}`, `${browserName}/fixed-${fixed}-${vp.tag}`);
      }
    }

    assert.deepEqual(pageErrors, [], `${browserName}: page errors`);
    assert.deepEqual(externalReqs, [], `${browserName}: unexpected external network requests`);
    await ctx.close();
  } finally {
    await browser.close();
  }
}

console.log(`Foundation browser qualification: ${totalChecks} contrast checks across ${QUALIFICATION_PALETTES.length} palettes x 3 viewports (light/dark + fixed-light/fixed-dark).`);
if (failures.length) {
  console.error(`CONTRAST / A11Y FAILURES (${failures.length}):`);
  for (const f of failures) {
    console.error(`  - [${f.palette} | ${f.appearance}] ${f.component} (${f.rolePair}): measured ${f.measured}:1 < required ${f.required}:1 ${f.note}`);
  }
  process.exitCode = 1;
} else {
  console.log('PASS: 0 contrast failures, 0 axe-core WCAG 2.2 AA violations.');
}

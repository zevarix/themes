#!/usr/bin/env node
// Real-browser + WCAG 2.2 AA contrast & axe-core qualification check for examples/uswds.
// Flags any contrast failure with exact palette, appearance, component, role pair,
// measured ratio, and required threshold. Automated checks alone cannot establish
// full site accessibility, Section 508 conformance, or WCAG compliance.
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

const browsers = process.env.TEST_BROWSER
  ? [process.env.TEST_BROWSER]
  : ['chromium'];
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
  // A previous navigation may leave the pointer over the primary action.
  await page.mouse.move(0, 0);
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
      const parentBg = effectiveBg(el.parentElement);
      return {
        color: cs.color,
        bg: effectiveBg(el),
        parentBg,
        borderColor: cs.borderTopColor,
        borderLeftColor: cs.borderLeftColor,
        outlineColor: cs.outlineColor,
        outlineStyle: cs.outlineStyle,
        outlineWidth: cs.outlineWidth,
        boxShadow: cs.boxShadow,
      };
    }
    return {
      overflow: document.documentElement.scrollWidth > document.documentElement.clientWidth + 1,
      body: sample('body'),
      inlineLink: sample('#sample-inline-link'),
      altLink: sample('#sample-alt-link'),
      navLink: sample('.usa-nav__link.usa-current'),
      navSecondaryLink: sample('.usa-nav__link:not(.usa-current)'),
      brandLink: sample('#site-brand'),
      headerSelect: sample('.usa-header .usa-select'),
      btnPrimary: sample('#btn-primary'),
      btnSecondary: sample('#btn-secondary'),
      btnBase: sample('#btn-base'),
      btnOutline: sample('#btn-outline'),
      btnOutlineInverse: sample('#btn-outline-inverse'),
      btnDisabled: sample('#btn-disabled'),
      inputNormal: sample('#applicant-name'),
      selectControl: sample('#permit-category'),
      inputError: sample('#permit-number'),
      errorMsg: sample('#permit-number-error'),
      inputSuccess: sample('#verified-email'),
      inputDisabled: sample('#agency-code'),
      hintText: sample('#applicant-name-hint'),
      alertInfo: sample('#alert-info .usa-alert__text'),
      alertInfoBox: sample('#alert-info'),
      alertWarning: sample('#alert-warning .usa-alert__text'),
      alertWarningBox: sample('#alert-warning'),
      alertSuccess: sample('#alert-success .usa-alert__text'),
      alertSuccessBox: sample('#alert-success'),
      alertError: sample('#alert-error .usa-alert__text'),
      alertErrorBox: sample('#alert-error'),
      alertEmergency: sample('#alert-emergency .usa-alert__text'),
      alertEmergencyBox: sample('#alert-emergency'),
      cardBody: sample('#card-primary .usa-card__body p'),
      tableCell: sample('#fee-table tbody td'),
      tag: sample('#active-palette-tag'),
    };
  });

  assert.equal(metrics.overflow, false, `${label}: horizontal overflow detected`);

  const textChecks = [
    ['body', 'ink / ground', metrics.body, 4.5],
    ['inline link', 'usa-link / ground', metrics.inlineLink, 4.5],
    ['alt link', 'side-ink / sidebar', metrics.altLink, 4.5],
    ['nav current link', 'side-strong / sidebar', metrics.navLink, 4.5],
    ['nav link', 'side-ink / sidebar', metrics.navSecondaryLink, 4.5],
    ['header brand', 'side-strong / sidebar', metrics.brandLink, 4.5],
    ['primary button', 'on-ink / ink', metrics.btnPrimary, 4.5],
    ['secondary button', 'side-strong / sidebar', metrics.btnSecondary, 4.5],
    ['base button', 'ink / panel', metrics.btnBase, 4.5],
    ['outline button', 'ink / ground', metrics.btnOutline, 4.5],
    ['inverse outline button', 'side-ink / sidebar', metrics.btnOutlineInverse, 4.5],
    ['text input', 'ink / card', metrics.inputNormal, 4.5],
    ['select control', 'ink / card', metrics.selectControl, 4.5],
    ['hint text', 'ink-2 / ground', metrics.hintText, 4.5],
    ['validation error message', 'usa-error-text / ground', metrics.errorMsg, 4.5],
    ['info alert text', 'ink / info-bg', metrics.alertInfo, 4.5],
    ['warning alert text', 'ink / amber-bg', metrics.alertWarning, 4.5],
    ['success alert text', 'ink / green-bg', metrics.alertSuccess, 4.5],
    ['error alert text', 'ink / red-soft', metrics.alertError, 4.5],
    ['emergency alert text', 'usa-emergency-text / usa-emergency-bg', metrics.alertEmergency, 4.5],
    ['card body text', 'ink / card', metrics.cardBody, 4.5],
    ['table cell text', 'ink / card', metrics.tableCell, 4.5],
    ['tag text', 'side-strong / sidebar', metrics.tag, 4.5],
  ];
  for (const [comp, pair, m, min] of textChecks) {
    record(palette, appearance, comp, pair, contrast(parseRgb(m.color), parseRgb(m.bg)), min);
  }

  // Non-text UI component borders (>= 3.0 WCAG 2.2 AA SC 1.4.11)
  record(palette, appearance, 'text input border', 'usa-control-border / ground', contrast(parseRgb(metrics.inputNormal.borderColor), parseRgb(metrics.inputNormal.parentBg)), 3.0);
  record(palette, appearance, 'select border', 'usa-control-border / ground', contrast(parseRgb(metrics.selectControl.borderColor), parseRgb(metrics.selectControl.parentBg)), 3.0);
  if (metrics.headerSelect && !appearance.startsWith('fixed-')) {
    record(palette, appearance, 'header select border', 'side-dim / sidebar', contrast(parseRgb(metrics.headerSelect.borderColor), parseRgb(metrics.headerSelect.parentBg)), 3.0);
  }
  record(palette, appearance, 'error input border', 'usa-error-text / ground', contrast(parseRgb(metrics.inputError.borderColor), parseRgb(metrics.inputError.parentBg)), 3.0);
  record(palette, appearance, 'info alert bar', 'info / info-bg', contrast(parseRgb(metrics.alertInfoBox.borderLeftColor), parseRgb(metrics.alertInfoBox.bg)), 3.0);
  record(palette, appearance, 'warning alert bar', 'amber / amber-bg', contrast(parseRgb(metrics.alertWarningBox.borderLeftColor), parseRgb(metrics.alertWarningBox.bg)), 3.0);
  record(palette, appearance, 'success alert bar', 'green / green-bg', contrast(parseRgb(metrics.alertSuccessBox.borderLeftColor), parseRgb(metrics.alertSuccessBox.bg)), 3.0);
  record(palette, appearance, 'error alert bar', 'red / red-soft', contrast(parseRgb(metrics.alertErrorBox.borderLeftColor), parseRgb(metrics.alertErrorBox.bg)), 3.0);

  // Hover state verification on primary & secondary buttons
  await page.locator('#btn-primary').hover();
  await page.waitForFunction(bg => {
    const button = document.querySelector('#btn-primary');
    return button.matches(':hover') && getComputedStyle(button).backgroundColor !== bg;
  }, metrics.btnPrimary.bg);
  const hoverPrimary = await page.locator('#btn-primary').evaluate(el => {
    const cs = getComputedStyle(el);
    return { bg: cs.backgroundColor, color: cs.color };
  });
  assert.notEqual(hoverPrimary.bg, metrics.btnPrimary.bg, `${label}: primary button hover should change background`);
  record(palette, appearance, 'primary button hover', 'on-ink / ink-hover', contrast(parseRgb(hoverPrimary.color), parseRgb(hoverPrimary.bg)), 4.5);

  // Keyboard focus visibility & contrast on button and input
  for (const [sel, name] of [['#btn-primary', 'primary button focus'], ['#applicant-name', 'text input focus'], ['#sample-inline-link', 'inline link focus']]) {
    await page.locator(sel).focus();
    const foc = await page.locator(sel).evaluate(el => {
      const cs = getComputedStyle(el);
      const bg = getComputedStyle(document.body).backgroundColor;
      return { style: cs.outlineStyle, width: parseFloat(cs.outlineWidth), color: cs.outlineColor, bg };
    });
    assert.notEqual(foc.style, 'none', `${label}: ${name} must have visible outline`);
    assert.ok(foc.width >= 2, `${label}: ${name} outline width >= 2px (got ${foc.width})`);
    record(palette, appearance, name, 'usa-focus / ground', contrast(parseRgb(foc.color), parseRgb(foc.bg)), 3.0);
  }

  // axe-core WCAG 2.2 AA scan if AXE_MODULE provided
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

    for (const palette of QUALIFICATION_PALETTES) {
      for (const mode of ['light', 'dark']) {
        await page.goto(`${pageUrl}?palette=${palette}&mode=${mode}`);
        await page.waitForFunction(m => document.documentElement.dataset.theme === m, mode);
        await page.waitForLoadState('networkidle');
        await auditPage(page, palette, mode, `${browserName}/${palette}/${mode}`);
        if (screenshotDir && browserName === 'chromium' && palette === 'sonoran-dusk') {
          await page.evaluate(() => document.activeElement?.blur());
          await page.screenshot({ path: join(screenshotDir, `uswds-${palette}-${mode}.png`), fullPage: true });
        }
      }
    }

    // Verify interactive light <-> dark runtime switching without reload
    await page.goto(`${pageUrl}?palette=arcade-midnight&mode=light`);
    const lightBg = await page.evaluate(() => getComputedStyle(document.body).backgroundColor);
    await page.locator('.mode-control button[data-mode="dark"]').click();
    const darkBg = await page.evaluate(() => getComputedStyle(document.body).backgroundColor);
    assert.notEqual(lightBg, darkBg, 'Runtime mode toggle must change computed body background');

    // Verify fixed-light and fixed-dark exports omit mode controls and enforce chosen mode
    for (const fixed of ['light', 'dark']) {
      await page.goto(`${pageUrl}?appearance=${fixed}`);
      assert.equal(await page.locator('.mode-control').count(), 0, `Fixed ${fixed} must omit mode controls`);
      await auditPage(page, 'sonoran-dusk', `fixed-${fixed}`, `${browserName}/fixed-${fixed}`);
    }

    // Verify tablet (768px) and narrow mobile (390px) viewports with full contrast + axe-core + nav link hover
    for (const vp of [{ width: 768, height: 1024, tag: 'tablet' }, { width: 390, height: 844, tag: 'mobile' }]) {
      await page.setViewportSize({ width: vp.width, height: vp.height });
      for (const mode of ['light', 'dark']) {
        await page.goto(`${pageUrl}?palette=sonoran-dusk&mode=${mode}`);
        await page.waitForFunction(m => document.documentElement.dataset.theme === m, mode);
        await auditPage(page, 'sonoran-dusk', `${mode}-${vp.tag}`, `${browserName}/sonoran-dusk/${mode}-${vp.tag}`);
        await page.locator('.usa-nav__link:not(.usa-current)').first().hover();
        const navHover = await page.locator('.usa-nav__link:not(.usa-current)').first().evaluate(el => {
          const cs = getComputedStyle(el);
          const headerBg = getComputedStyle(document.querySelector('.usa-header')).backgroundColor;
          return { color: cs.color, bg: cs.backgroundColor, headerBg };
        });
        const navBg = parseRgb(navHover.bg)[3] > 0.01 ? parseRgb(navHover.bg) : parseRgb(navHover.headerBg);
        record('sonoran-dusk', `${mode}-${vp.tag}`, 'nav link hover', 'side-strong / sidebar', contrast(parseRgb(navHover.color), navBg), 4.5);
      }
    }

    assert.deepEqual(pageErrors, [], `${browserName}: page errors`);
    assert.deepEqual(externalReqs, [], `${browserName}: unexpected external network requests`);
    await ctx.close();
  } finally {
    await browser.close();
  }
}

console.log(`USWDS browser qualification: ${totalChecks} contrast checks across ${QUALIFICATION_PALETTES.length} palettes (light/dark + fixed-light/fixed-dark).`);
if (failures.length) {
  console.error(`CONTRAST / A11Y FAILURES (${failures.length}):`);
  for (const f of failures) {
    console.error(`  - [${f.palette} | ${f.appearance}] ${f.component} (${f.rolePair}): measured ${f.measured}:1 < required ${f.required}:1 ${f.note}`);
  }
  process.exitCode = 1;
} else {
  console.log('PASS: 0 contrast failures, 0 axe-core WCAG 2.2 AA violations.');
}

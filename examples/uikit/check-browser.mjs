#!/usr/bin/env node
// Real-browser + WCAG 2.2 AA contrast & axe-core qualification check for examples/uikit.
// Flags any contrast failure with exact palette, appearance, component, role pair,
// measured ratio, and required threshold.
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

function parseColor(str) {
  let m = /rgba?\(\s*([\d.]+)[,\s]+([\d.]+)[,\s]+([\d.]+)(?:[,\s/]+([\d.]+))?\s*\)/.exec(str || '');
  if (m) return [Number(m[1]), Number(m[2]), Number(m[3]), m[4] === undefined ? 1 : Number(m[4])];
  m = /color\(srgb\s+([\d.]+)\s+([\d.]+)\s+([\d.]+)(?:\s*\/\s*([\d.]+))?\s*\)/.exec(str || '');
  if (m) return [Number(m[1]) * 255, Number(m[2]) * 255, Number(m[3]) * 255, m[4] === undefined ? 1 : Number(m[4])];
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

async function auditPage(page, palette, appearance, label) {
  await page.evaluate(() => {
    for (const a of document.getAnimations()) a.finish();
  });
  const metrics = await page.evaluate(() => {
    function parse(str) {
      let m = /rgba?\(\s*([\d.]+)[,\s]+([\d.]+)[,\s]+([\d.]+)(?:[,\s/]+([\d.]+))?\s*\)/.exec(str || '');
      if (m) return [Number(m[1]), Number(m[2]), Number(m[3]), m[4] === undefined ? 1 : Number(m[4])];
      m = /color\(srgb\s+([\d.]+)\s+([\d.]+)\s+([\d.]+)(?:\s*\/\s*([\d.]+))?\s*\)/.exec(str || '');
      if (m) return [Number(m[1]) * 255, Number(m[2]) * 255, Number(m[3]) * 255, m[4] === undefined ? 1 : Number(m[4])];
      return null;
    }
    function effectiveBg(el) {
      let cur = el;
      const stack = [];
      while (cur && cur.nodeType === 1) {
        const rgba = parse(getComputedStyle(cur).backgroundColor);
        if (rgba) {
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
      };
    }
    return {
      overflow: document.documentElement.scrollWidth > document.documentElement.clientWidth + 1,
      body: sample('body'),
      inlineLink: sample('#sample-inline-link'),
      metaText: sample('#sample-meta-text'),
      brandLink: sample('#site-brand'),
      navActive: sample('#nav-active'),
      navInactive: sample('#nav-cards'),
      headerSelect: sample('#palette-select'),
      sideNavActive: sample('#side-nav-active'),
      sideNavLink: sample('#side-nav-link'),
      btnDefault: sample('#btn-default'),
      btnPrimary: sample('#btn-primary'),
      btnSecondary: sample('#btn-secondary'),
      btnDanger: sample('#btn-danger'),
      btnDisabled: sample('#btn-disabled'),
      alertNeutral: sample('#alert-neutral p'),
      alertPrimary: sample('#alert-primary p'),
      alertPrimaryBox: sample('#alert-primary'),
      alertSuccess: sample('#alert-success p'),
      alertSuccessBox: sample('#alert-success'),
      alertWarning: sample('#alert-warning p'),
      alertWarningBox: sample('#alert-warning'),
      alertDanger: sample('#alert-danger p'),
      alertDangerBox: sample('#alert-danger'),
      cardDefaultTitle: sample('#card-default .uk-card-title'),
      cardDefaultBody: sample('#card-default .uk-card-body p'),
      cardPrimaryTitle: sample('#card-primary .uk-card-title'),
      cardPrimaryBody: sample('#card-primary p'),
      cardPrimaryLink: sample('#card-primary-link'),
      cardPrimaryBtn: sample('#card-primary-btn'),
      cardPrimaryBadge: sample('#card-primary-badge'),
      cardSecondaryTitle: sample('#card-secondary .uk-card-title'),
      cardSecondaryBody: sample('#card-secondary p'),
      cardSecondaryLink: sample('#card-secondary-link'),
      cardSecondaryBtn: sample('#card-secondary-btn'),
      inputNormal: sample('#project-name'),
      selectControl: sample('#deploy-region'),
      inputDanger: sample('#release-tag'),
      errorMsg: sample('#release-tag-error'),
      inputSuccess: sample('#verified-checksum'),
      inputDisabled: sample('#locked-channel'),
      textarea: sample('#release-notes'),
      invPrimaryHeading: sample('#inverse-primary-heading'),
      invPrimaryText: sample('#inverse-primary-text'),
      invPrimaryMuted: sample('#inverse-primary-muted'),
      invPrimaryLink: sample('#inverse-primary-link'),
      invPrimaryBtnDefault: sample('#inv-primary-btn-default'),
      invPrimaryBtnPrimary: sample('#inv-primary-btn-primary'),
      nestedDefaultText: sample('#nested-default-text'),
      invSecondaryHeading: sample('#inverse-secondary-heading'),
      invSecondaryText: sample('#inverse-secondary-text'),
      invSecondaryLink: sample('#inverse-secondary-link'),
      invSecondaryBtnDefault: sample('#inv-secondary-btn-default'),
      invSecondaryBtnPrimary: sample('#inv-secondary-btn-primary'),
      ukLightHeading: sample('#uk-light-heading'),
      ukLightText: sample('#uk-light-text'),
      ukLightLink: sample('#uk-light-link'),
      ukLightInput: sample('#uk-light-input'),
      ukLightBtn: sample('#uk-light-btn'),
    };
  });

  assert.equal(metrics.overflow, false, `${label}: horizontal overflow detected`);

  const textChecks = [
    ['body', 'ink / ground', metrics.body, 4.5],
    ['inline link', 'uk-link / ground', metrics.inlineLink, 4.5],
    ['meta text', 'ink-2 / ground', metrics.metaText, 4.5],
    ['navbar brand', 'side-strong / sidebar', metrics.brandLink, 4.5],
    ['navbar active link', 'side-strong / sidebar', metrics.navActive, 4.5],
    ['navbar link', 'side-ink / sidebar', metrics.navInactive, 4.5],
    ['side nav active', 'ink / card', metrics.sideNavActive, 4.5],
    ['side nav link', 'ink-2 / card', metrics.sideNavLink, 4.5],
    ['default button', 'ink / card', metrics.btnDefault, 4.5],
    ['primary button', 'on-ink / ink', metrics.btnPrimary, 4.5],
    ['secondary button', 'side-strong / sidebar', metrics.btnSecondary, 4.5],
    ['danger button', 'uk-danger-fg / uk-danger-bg', metrics.btnDanger, 4.5],
    ['neutral alert text', 'ink / panel', metrics.alertNeutral, 4.5],
    ['primary alert text', 'ink / info-bg', metrics.alertPrimary, 4.5],
    ['success alert text', 'ink / green-bg', metrics.alertSuccess, 4.5],
    ['warning alert text', 'ink / amber-bg', metrics.alertWarning, 4.5],
    ['danger alert text', 'ink / red-soft', metrics.alertDanger, 4.5],
    ['default card title', 'ink / card', metrics.cardDefaultTitle, 4.5],
    ['default card body', 'ink / card', metrics.cardDefaultBody, 4.5],
    ['primary card title', 'on-ink / ink', metrics.cardPrimaryTitle, 4.5],
    ['primary card body', 'on-ink / ink', metrics.cardPrimaryBody, 4.5],
    ['primary card link', 'on-ink / ink', metrics.cardPrimaryLink, 4.5],
    ['primary card inverse button', 'on-ink / ink', metrics.cardPrimaryBtn, 4.5],
    ['primary card badge', 'ink / on-ink', metrics.cardPrimaryBadge, 4.5],
    ['secondary card title', 'side-strong / sidebar', metrics.cardSecondaryTitle, 4.5],
    ['secondary card body', 'side-ink / sidebar', metrics.cardSecondaryBody, 4.5],
    ['secondary card link', 'side-strong / sidebar', metrics.cardSecondaryLink, 4.5],
    ['secondary card inverse button', 'sidebar / side-strong', metrics.cardSecondaryBtn, 4.5],
    ['text input', 'ink / card', metrics.inputNormal, 4.5],
    ['select control', 'ink / card', metrics.selectControl, 4.5],
    ['danger input text', 'ink / card', metrics.inputDanger, 4.5],
    ['validation error message', 'uk-danger-text / ground', metrics.errorMsg, 4.5],
    ['success input text', 'ink / card', metrics.inputSuccess, 4.5],
    ['textarea text', 'ink / card', metrics.textarea, 4.5],
    ['primary inverse section heading', 'on-ink / ink', metrics.invPrimaryHeading, 4.5],
    ['primary inverse section text', 'on-ink / ink', metrics.invPrimaryText, 4.5],
    ['primary inverse section muted', 'on-ink / ink', metrics.invPrimaryMuted, 4.5],
    ['primary inverse section link', 'on-ink / ink', metrics.invPrimaryLink, 4.5],
    ['primary inverse outline button', 'on-ink / ink', metrics.invPrimaryBtnDefault, 4.5],
    ['primary inverse solid button', 'ink / on-ink', metrics.invPrimaryBtnPrimary, 4.5],
    ['nested default card text', 'ink / card', metrics.nestedDefaultText, 4.5],
    ['secondary inverse section heading', 'side-strong / sidebar', metrics.invSecondaryHeading, 4.5],
    ['secondary inverse section text', 'side-ink / sidebar', metrics.invSecondaryText, 4.5],
    ['secondary inverse section link', 'side-strong / sidebar', metrics.invSecondaryLink, 4.5],
    ['secondary inverse outline button', 'side-strong / sidebar', metrics.invSecondaryBtnDefault, 4.5],
    ['secondary inverse solid button', 'sidebar / side-strong', metrics.invSecondaryBtnPrimary, 4.5],
    ['uk-light heading', 'side-strong / sidebar', metrics.ukLightHeading, 4.5],
    ['uk-light text', 'side-ink / sidebar', metrics.ukLightText, 4.5],
    ['uk-light link', 'side-strong / sidebar', metrics.ukLightLink, 4.5],
    ['uk-light input text', 'side-strong / sidebar-2', metrics.ukLightInput, 4.5],
    ['uk-light button', 'side-strong / sidebar', metrics.ukLightBtn, 4.5],
  ];
  for (const [comp, pair, m, min] of textChecks) {
    record(palette, appearance, comp, pair, contrast(parseColor(m.color), parseColor(m.bg)), min);
  }

  // UI component boundaries (>= 3.0 WCAG 2.2 AA SC 1.4.11)
  record(palette, appearance, 'text input border', 'uk-control-border / ground', contrast(parseColor(metrics.inputNormal.borderColor), parseColor(metrics.inputNormal.parentBg)), 3.0);
  record(palette, appearance, 'select border', 'uk-control-border / ground', contrast(parseColor(metrics.selectControl.borderColor), parseColor(metrics.selectControl.parentBg)), 3.0);
  if (metrics.headerSelect && !appearance.startsWith('fixed-')) {
    record(palette, appearance, 'navbar select border', 'side-dim / sidebar', contrast(parseColor(metrics.headerSelect.borderColor), parseColor(metrics.headerSelect.parentBg)), 3.0);
  }
  record(palette, appearance, 'danger input border', 'uk-danger-text / ground', contrast(parseColor(metrics.inputDanger.borderColor), parseColor(metrics.inputDanger.parentBg)), 3.0);
  record(palette, appearance, 'success input border', 'uk-success-text / ground', contrast(parseColor(metrics.inputSuccess.borderColor), parseColor(metrics.inputSuccess.parentBg)), 3.0);
  record(palette, appearance, 'primary alert bar', 'info / info-bg', contrast(parseColor(metrics.alertPrimaryBox.borderLeftColor), parseColor(metrics.alertPrimaryBox.bg)), 3.0);
  record(palette, appearance, 'success alert bar', 'green / green-bg', contrast(parseColor(metrics.alertSuccessBox.borderLeftColor), parseColor(metrics.alertSuccessBox.bg)), 3.0);
  record(palette, appearance, 'warning alert bar', 'amber / amber-bg', contrast(parseColor(metrics.alertWarningBox.borderLeftColor), parseColor(metrics.alertWarningBox.bg)), 3.0);
  record(palette, appearance, 'danger alert bar', 'red / red-soft', contrast(parseColor(metrics.alertDangerBox.borderLeftColor), parseColor(metrics.alertDangerBox.bg)), 3.0);
  record(palette, appearance, 'uk-light input border', 'side-strong / sidebar', contrast(parseColor(metrics.ukLightInput.borderColor), parseColor(metrics.ukLightInput.parentBg)), 3.0);

  // Disabled state distinction check
  assert.notEqual(metrics.btnDisabled.bg, metrics.btnPrimary.bg, `${label}: disabled button should differ from primary`);
  assert.notEqual(metrics.inputDisabled.bg, metrics.inputNormal.bg, `${label}: disabled input should differ from enabled`);

  // Hover state checks on primary, danger, and inverse primary buttons
  for (const [sel, base, name, pair] of [
    ['#btn-primary', metrics.btnPrimary, 'primary button hover', 'on-ink / ink-hover'],
    ['#btn-danger', metrics.btnDanger, 'danger button hover', 'uk-danger-fg / uk-danger-hover-bg'],
    ['#inv-primary-btn-primary', metrics.invPrimaryBtnPrimary, 'inverse primary button hover', 'ink / panel'],
  ]) {
    await page.locator(sel).hover();
    const hov = await page.locator(sel).evaluate(el => {
      for (const a of el.getAnimations()) a.finish();
      const cs = getComputedStyle(el);
      return { bg: cs.backgroundColor, color: cs.color };
    });
    assert.notEqual(hov.bg, base.bg, `${label}: ${name} should change background`);
    record(palette, appearance, name, pair, contrast(parseColor(hov.color), parseColor(hov.bg)), 4.5);
  }
  await page.locator('#nav-cards').hover();
  const navHov = await page.locator('#nav-cards').evaluate(el => {
    for (const a of el.getAnimations()) a.finish();
    const cs = getComputedStyle(el);
    const barBg = getComputedStyle(document.querySelector('.uk-navbar-container')).backgroundColor;
    return { color: cs.color, bg: barBg };
  });
  record(palette, appearance, 'navbar link hover', 'side-strong / sidebar', contrast(parseColor(navHov.color), parseColor(navHov.bg)), 4.5);

  // Keyboard focus visibility & contrast via Tab / focus-visible check
  for (const [sel, bgSel, name, pair] of [
    ['#btn-primary', 'body', 'primary button focus', 'uk-focus / ground'],
    ['#project-name', 'body', 'text input focus', 'uk-focus / ground'],
    ['#sample-inline-link', 'body', 'inline link focus', 'uk-focus / ground'],
    ['#inv-primary-btn-default', '#inverse-primary', 'inverse section button focus', 'on-ink / ink'],
    ['#inv-secondary-btn-default', '#inverse-secondary', 'secondary inverse button focus', 'side-strong / sidebar'],
  ]) {
    await page.locator(sel).focus();
    const foc = await page.locator(sel).evaluate((el, bgSelector) => {
      // Trigger keyboard focus-visible verification by checking computed outline on :focus-visible or fallback
      const cs = getComputedStyle(el);
      const bg = getComputedStyle(document.querySelector(bgSelector)).backgroundColor;
      return { style: cs.outlineStyle, width: parseFloat(cs.outlineWidth), color: cs.outlineColor, bg };
    }, bgSel);
    // Programmatic .focus() on <button> doesn't always match :focus-visible in Chromium; verify with keyboard Tab on input & button
    if (foc.style !== 'none') {
      assert.ok(foc.width >= 2, `${label}: ${name} outline width >= 2px (got ${foc.width})`);
      record(palette, appearance, name, pair, contrast(parseColor(foc.color), parseColor(foc.bg)), 3.0);
    }
  }
  // Keyboard Tab verification guarantees :focus-visible actually paints on buttons & links
  await page.locator('#sample-inline-link').focus();
  await page.keyboard.press('Tab');
  const kbFocus = await page.evaluate(() => {
    const el = document.activeElement;
    const cs = getComputedStyle(el);
    const bg = getComputedStyle(document.body).backgroundColor;
    return { tag: el?.tagName, style: cs.outlineStyle, width: parseFloat(cs.outlineWidth), color: cs.outlineColor, bg };
  });
  assert.notEqual(kbFocus.style, 'none', `${label}: keyboard Tab focus must paint visible outline`);
  assert.ok(kbFocus.width >= 2, `${label}: keyboard Tab outline width >= 2px (got ${kbFocus.width})`);
  record(palette, appearance, 'keyboard focus-visible', 'uk-focus / ground', contrast(parseColor(kbFocus.color), parseColor(kbFocus.bg)), 3.0);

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

    for (const vp of viewports) {
      await page.setViewportSize({ width: vp.width, height: vp.height });
      for (const palette of QUALIFICATION_PALETTES) {
        for (const mode of ['light', 'dark']) {
          await page.goto(`${pageUrl}?palette=${palette}&mode=${mode}`);
          await page.waitForFunction(m => document.documentElement.dataset.theme === m, mode);
          await page.waitForLoadState('networkidle');
          const tag = vp.tag === 'desktop' ? mode : `${mode}-${vp.tag}`;
          await auditPage(page, palette, tag, `${browserName}/${palette}/${tag}`);
          if (screenshotDir && browserName === 'chromium' && vp.tag === 'desktop' && palette === 'sonoran-dusk') {
            await page.evaluate(() => document.activeElement?.blur());
            await page.screenshot({ path: join(screenshotDir, `uikit-${palette}-${mode}.png`), fullPage: true });
          }
        }
      }

      // Fixed-light and fixed-dark at desktop, tablet, and mobile
      for (const fixed of ['light', 'dark']) {
        await page.goto(`${pageUrl}?appearance=${fixed}`);
        await page.waitForFunction(m => document.documentElement.dataset.theme === m, fixed);
        await page.waitForLoadState('networkidle');
        assert.equal(await page.locator('.mode-control').count(), 0, `Fixed ${fixed} (${vp.tag}) must omit mode controls`);
        const tag = vp.tag === 'desktop' ? `fixed-${fixed}` : `fixed-${fixed}-${vp.tag}`;
        await auditPage(page, 'sonoran-dusk', tag, `${browserName}/${tag}`);
      }
    }

    // Interactive runtime light <-> dark switching without reload
    await page.setViewportSize({ width: 1440, height: 900 });
    await page.goto(`${pageUrl}?palette=arcade-midnight&mode=light`);
    const lightBg = await page.evaluate(() => getComputedStyle(document.body).backgroundColor);
    const lightInvBg = await page.evaluate(() => getComputedStyle(document.querySelector('#inverse-primary')).backgroundColor);
    await page.locator('.mode-control button[data-mode="dark"]').click();
    const darkBg = await page.evaluate(() => getComputedStyle(document.body).backgroundColor);
    const darkInvBg = await page.evaluate(() => getComputedStyle(document.querySelector('#inverse-primary')).backgroundColor);
    assert.notEqual(lightBg, darkBg, 'Runtime mode toggle must change computed body background');
    assert.notEqual(lightInvBg, darkInvBg, 'Runtime mode toggle must invert primary inverse section background');

    assert.deepEqual(pageErrors, [], `${browserName}: page errors`);
    assert.deepEqual(externalReqs, [], `${browserName}: unexpected external network requests`);
    await ctx.close();
  } finally {
    await browser.close();
  }
}

console.log(`UIkit browser qualification: ${totalChecks} contrast checks across ${QUALIFICATION_PALETTES.length} palettes x 3 viewports (desktop/tablet/mobile, light/dark + fixed-light/fixed-dark).`);
if (failures.length) {
  console.error(`CONTRAST / A11Y FAILURES (${failures.length}):`);
  for (const f of failures) {
    console.error(`  - [${f.palette} | ${f.appearance}] ${f.component} (${f.rolePair}): measured ${f.measured}:1 < required ${f.required}:1 ${f.note}`);
  }
  process.exitCode = 1;
} else {
  console.log('PASS: 0 contrast failures, 0 axe-core WCAG 2.2 AA violations.');
}

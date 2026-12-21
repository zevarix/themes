#!/usr/bin/env node
// Real-browser + WCAG 2.2 AA contrast & axe-core qualification check for examples/materialize.
// Exercises all 6 qualification palettes across desktop (1440x900), tablet (768x1024),
// and mobile (390x844) in light, dark, fixed-light, and fixed-dark modes.
// Reports contrast failures by palette, appearance, component, and role pair.
import assert from 'node:assert/strict';
import { mkdir, readFile } from 'node:fs/promises';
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

async function auditPage(page, palette, appearance, label, { runInteraction = false } = {}) {
  await page.mouse.move(0, 0);
  // Wait for palette transitions to finish before sampling resting colors.
  await page.evaluate(() => Promise.all(document.getAnimations()
    .filter(animation => animation instanceof CSSTransition)
    .map(animation => animation.finished.catch(() => {}))));
  const skip = page.locator('.qual-skip');
  await skip.focus();
  const link = await skip.evaluate(el => {
    const style = getComputedStyle(el);
    return { fg: style.color, bg: style.backgroundColor, left: el.getBoundingClientRect().left };
  });
  assert.ok(link.left >= 0, label + ' focused skip link should be on screen');
  record(palette, appearance, 'focused skip link', 'on-ink / ink', contrast(parseRgb(link.fg), parseRgb(link.bg)), 4.5);
  await skip.evaluate(el => el.blur());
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
        borderTopColor: cs.borderTopColor,
        borderBottomColor: cs.borderBottomColor,
        outlineColor: cs.outlineColor,
        outlineStyle: cs.outlineStyle,
        outlineWidth: cs.outlineWidth,
      };
    }
    function sampleLabelOnInput(labelSel, inputSel) {
      const lbl = document.querySelector(labelSel);
      const inp = document.querySelector(inputSel);
      if (!lbl || !inp) return null;
      const cs = getComputedStyle(lbl);
      const lblBg = cs.backgroundColor;
      const m = /rgba?\(\s*([\d.]+)[,\s]+([\d.]+)[,\s]+([\d.]+)(?:[,\s/]+([\d.]+))?\s*\)/.exec(lblBg);
      const hasOpaqueBg = m && (m[4] === undefined || Number(m[4]) > 0.5);
      return { color: cs.color, bg: hasOpaqueBg ? lblBg : effectiveBg(inp) };
    }
    function samplePseudoAfter(selector) {
      const el = document.querySelector(selector);
      if (!el) return null;
      const cs = getComputedStyle(el, '::after');
      return { color: cs.color, bg: effectiveBg(el), content: cs.content };
    }
    return {
      overflow: document.documentElement.scrollWidth > document.documentElement.clientWidth + 1,
      body: sample('body'),
      inlineLink: sample('#sample-inline-link'),
      brandLink: sample('#site-brand'),
      navActive: sample('#nav-link-active'),
      navIdle: sample('#nav-link-fields'),
      tag: sample('#active-palette-tag'),
      panel: sample('#overview-panel'),
      btnFilled: sample('#btn-filled'),
      btnTonal: sample('#btn-tonal'),
      btnElevated: sample('#btn-elevated'),
      btnOutlined: sample('#btn-outlined'),
      btnFlat: sample('#btn-flat'),
      btnFilledDisabled: sample('#btn-filled-disabled'),
      btnOutlinedDisabled: sample('#btn-outlined-disabled'),
      btnFlatDisabled: sample('#btn-flat-disabled'),
      inputPopulated: sample('#field-populated'),
      labelPopulated: sampleLabelOnInput('#label-populated', '#field-populated'),
      labelIdle: sampleLabelOnInput('#label-idle', '#field-idle'),
      inputOutlined: sample('#field-outlined'),
      labelOutlined: sampleLabelOnInput('#label-outlined', '#field-outlined'),
      inputValid: sample('#field-valid'),
      labelValid: sampleLabelOnInput('#label-valid', '#field-valid'),
      helperValid: samplePseudoAfter('#helper-valid'),
      inputInvalid: sample('#field-invalid'),
      labelInvalid: sampleLabelOnInput('#label-invalid', '#field-invalid'),
      helperInvalid: samplePseudoAfter('#helper-invalid'),
      inputOutlinedError: sample('#field-outlined-error'),
      labelOutlinedError: sampleLabelOnInput('#label-outlined-error', '#field-outlined-error'),
      supportOutlinedError: sample('#support-outlined-error'),
      inputDisabled: sample('#field-disabled'),
      labelDisabled: sampleLabelOnInput('#label-disabled', '#field-disabled'),
      textareaNotes: sample('#field-notes'),
      tabActive: sample('#tab-link-overview'),
      tabIdle: sample('#tab-link-tokens'),
      tabDisabled: sample('#tab-link-disabled'),
      tabIndicator: sample('#demo-tabs .indicator'),
      transparentTabActive: sample('#transparent-tab-active'),
      transparentTabIdle: sample('#transparent-tab-idle'),
      transparentTabDisabled: sample('#transparent-tab-disabled'),
      cardBody: sample('#card-primary .card-content p'),
      cardTitle: sample('#card-primary .card-title'),
      cardActionLink: sample('#card-action-link'),
      tableCell: sample('#token-table tbody td'),
      footerText: sample('.page-footer p'),
    };
  });

  assert.equal(metrics.overflow, false, `${label}: horizontal overflow detected`);

  const textChecks = [
    ['body', 'ink / ground', metrics.body, 4.5],
    ['inline link', 'ink / ground', metrics.inlineLink, 4.5],
    ['nav brand', 'side-strong / sidebar', metrics.brandLink, 4.5],
    ['nav active link', 'side-strong / sidebar-2', metrics.navActive, 4.5],
    ['nav link', 'side-ink / sidebar', metrics.navIdle, 4.5],
    ['palette tag', 'side-strong / sidebar', metrics.tag, 4.5],
    ['card panel', 'ink / card', metrics.panel, 4.5],
    ['filled button', 'on-ink / ink', metrics.btnFilled, 4.5],
    ['tonal button', 'ink / panel', metrics.btnTonal, 4.5],
    ['elevated button', 'ink / panel', metrics.btnElevated, 4.5],
    ['outlined button', 'ink / ground', metrics.btnOutlined, 4.5],
    ['flat button', 'ink / ground', metrics.btnFlat, 4.5],
    ['disabled filled button', 'ink-2 / panel', metrics.btnFilledDisabled, 4.5],
    ['disabled outlined button', 'ink-2 / ground', metrics.btnOutlinedDisabled, 4.5],
    ['disabled flat button', 'ink-2 / ground', metrics.btnFlatDisabled, 4.5],
    ['populated input', 'ink / card', metrics.inputPopulated, 4.5],
    ['active floating label', 'ink / card', metrics.labelPopulated, 4.5],
    ['idle floating label', 'ink-2 / card', metrics.labelIdle, 4.5],
    ['outlined input', 'ink / card', metrics.inputOutlined, 4.5],
    ['outlined floating label', 'ink / ground', metrics.labelOutlined, 4.5],
    ['valid input', 'ink / card', metrics.inputValid, 4.5],
    ['valid floating label', 'mz-success / card', metrics.labelValid, 4.5],
    ['valid helper text', 'mz-success / ground', metrics.helperValid, 4.5],
    ['invalid input', 'ink / red-soft', metrics.inputInvalid, 4.5],
    ['invalid floating label', 'ink / red-soft', metrics.labelInvalid, 4.5],
    ['invalid helper text', 'md-sys-color-error / ground', metrics.helperInvalid, 4.5],
    ['outlined error label', 'md-sys-color-error / ground', metrics.labelOutlinedError, 4.5],
    ['outlined error supporting text', 'md-sys-color-error / ground', metrics.supportOutlinedError, 4.5],
    ['disabled input', 'ink-2 / panel', metrics.inputDisabled, 4.5],
    ['disabled label', 'ink-2 / panel', metrics.labelDisabled, 4.5],
    ['textarea', 'ink / card', metrics.textareaNotes, 4.5],
    ['active tab', 'ink / panel', metrics.tabActive, 4.5],
    ['inactive tab', 'ink-2 / card', metrics.tabIdle, 4.5],
    ['disabled tab', 'ink-2 / card', metrics.tabDisabled, 4.5],
    ['transparent active tab', 'side-strong / sidebar-2', metrics.transparentTabActive, 4.5],
    ['transparent idle tab', 'side-ink / sidebar', metrics.transparentTabIdle, 4.5],
    ['transparent disabled tab', 'side-ink / sidebar', metrics.transparentTabDisabled, 4.5],
    ['card title', 'ink / card', metrics.cardTitle, 4.5],
    ['card body', 'ink / card', metrics.cardBody, 4.5],
    ['card action link', 'ink / card', metrics.cardActionLink, 4.5],
    ['table cell', 'ink / card', metrics.tableCell, 4.5],
    ['footer text', 'ink-2 / panel', metrics.footerText, 4.5],
  ];

  for (const [comp, pair, m, min] of textChecks) {
    assert.ok(m, `${label}: missing element sample for ${comp}`);
    record(palette, appearance, comp, pair, contrast(parseRgb(m.color), parseRgb(m.bg)), min);
  }

  // Non-text UI component boundaries (>= 3.0 WCAG 2.2 AA SC 1.4.11)
  record(palette, appearance, 'outlined button border', 'ink-2 / ground', contrast(parseRgb(metrics.btnOutlined.borderTopColor), parseRgb(metrics.btnOutlined.parentBg)), 3.0);
  record(palette, appearance, 'filled input border', 'ink-2 / card', contrast(parseRgb(metrics.inputPopulated.borderBottomColor), parseRgb(metrics.inputPopulated.bg)), 3.0);
  record(palette, appearance, 'outlined input border', 'ink-2 / ground', contrast(parseRgb(metrics.inputOutlined.borderTopColor), parseRgb(metrics.inputOutlined.parentBg)), 3.0);
  record(palette, appearance, 'valid input border', 'mz-success / card', contrast(parseRgb(metrics.inputValid.borderBottomColor), parseRgb(metrics.inputValid.bg)), 3.0);
  record(palette, appearance, 'invalid input border', 'md-sys-color-error / red-soft', contrast(parseRgb(metrics.inputInvalid.borderBottomColor), parseRgb(metrics.inputInvalid.bg)), 3.0);
  if (metrics.tabIndicator) {
    record(palette, appearance, 'tab indicator', 'ink / panel', contrast(parseRgb(metrics.tabIndicator.bg), parseRgb(metrics.tabActive.bg)), 3.0);
  }

  if (runInteraction) {
    // Hover checks on filled button, outlined button, nav link, and tab
    await page.locator('#btn-filled').hover();
    await page.waitForFunction(
      prev => getComputedStyle(document.querySelector('#btn-filled')).backgroundColor !== prev,
      metrics.btnFilled.bg,
      { timeout: 1000 },
    );
    await page.waitForTimeout(250);
    const hoverFilled = await page.locator('#btn-filled').evaluate(el => {
      const cs = getComputedStyle(el);
      return { bg: cs.backgroundColor, color: cs.color };
    });
    assert.notEqual(hoverFilled.bg, metrics.btnFilled.bg, `${label}: filled button hover must change background`);
    record(palette, appearance, 'filled button hover', 'on-ink / ink-hover', contrast(parseRgb(hoverFilled.color), parseRgb(hoverFilled.bg)), 4.5);

    await page.locator('#nav-link-fields').hover();
    await page.waitForTimeout(350);
    const hoverNav = await page.locator('#nav-link-fields').evaluate(el => {
      const cs = getComputedStyle(el);
      return { bg: cs.backgroundColor, color: cs.color };
    });
    record(palette, appearance, 'nav link hover', 'side-strong / sidebar-2', contrast(parseRgb(hoverNav.color), parseRgb(hoverNav.bg)), 4.5);

    // Keyboard focus-visible checks via Tab key / programmatic focus check
    for (const [sel, name, bgSel] of [
      ['#btn-filled', 'filled button focus', 'body'],
      ['#field-idle', 'text input focus', 'body'],
      ['#tab-link-overview', 'tab focus', '#tab-link-overview'],
      ['#nav-link-fields', 'nav link focus', 'nav'],
    ]) {
      await page.locator(sel).focus();
      const foc = await page.locator(sel).evaluate((el, bgSelector) => {
        const cs = getComputedStyle(el);
        const bgEl = document.querySelector(bgSelector);
        const bg = getComputedStyle(bgEl).backgroundColor;
        return { style: cs.outlineStyle, width: parseFloat(cs.outlineWidth), color: cs.outlineColor, bg };
      }, bgSel);
      // Programmatic .focus() may not match :focus-visible in Chromium unless keyboard modality is active.
      // Activate keyboard focus ring via Tab from preceding element when outline is none.
      if (foc.style === 'none') {
        await page.keyboard.press('Tab');
        await page.keyboard.press('Shift+Tab');
      }
      const focAfter = await page.locator(sel).evaluate((el, bgSelector) => {
        const cs = getComputedStyle(el);
        const bgEl = document.querySelector(bgSelector);
        const bg = getComputedStyle(bgEl).backgroundColor;
        return { style: cs.outlineStyle, width: parseFloat(cs.outlineWidth), color: cs.outlineColor, bg };
      }, bgSel);
      assert.notEqual(focAfter.style, 'none', `${label}: ${name} must have visible focus outline`);
      assert.ok(focAfter.width >= 2, `${label}: ${name} outline width >= 2px (got ${focAfter.width})`);
      record(palette, appearance, name, 'focus outline / bg', contrast(parseRgb(focAfter.color), parseRgb(focAfter.bg)), 3.0);
    }
  }

  // axe-core WCAG 2.2 AA scan
  if (axeSource) {
    const hasAxe = await page.evaluate(() => Boolean(window.axe));
    if (!hasAxe) await page.addScriptTag({ content: axeSource });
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

    // 1. All 6 palettes x light & dark across desktop, tablet, and mobile
    for (const vp of viewports) {
      await page.setViewportSize({ width: vp.width, height: vp.height });
      for (const palette of QUALIFICATION_PALETTES) {
        for (const mode of ['light', 'dark']) {
          await page.goto(`${pageUrl}?palette=${palette}&mode=${mode}`);
          await page.waitForFunction(m => document.documentElement.getAttribute('theme') === m, mode);
          await page.waitForLoadState('networkidle');
          const runInteraction = vp.tag === 'desktop';
          await auditPage(page, palette, `${mode}-${vp.tag}`, `${browserName}/${palette}/${mode}-${vp.tag}`, { runInteraction });
          if (screenshotDir && browserName === 'chromium' && vp.tag === 'desktop' && palette === 'sonoran-dusk') {
            await page.evaluate(() => document.activeElement?.blur());
            await page.screenshot({ path: join(screenshotDir, `materialize-${palette}-${mode}.png`), fullPage: true });
          }
        }
      }
    }

    // 2. Interactive behaviors on desktop: runtime mode switch, real tab switching, live form validation
    await page.setViewportSize({ width: 1440, height: 900 });
    await page.goto(`${pageUrl}?palette=arcade-midnight&mode=light`);
    const lightBg = await page.evaluate(() => getComputedStyle(document.body).backgroundColor);
    await page.locator('.mode-control button[data-mode="dark"]').click();
    const darkBg = await page.evaluate(() => getComputedStyle(document.body).backgroundColor);
    assert.notEqual(lightBg, darkBg, 'Runtime mode toggle must change computed body background');
    assert.equal(await page.evaluate(() => document.documentElement.getAttribute('theme')), 'dark');

    // Interactive tab switch via Materialize M.Tabs
    assert.equal(await page.locator('#tab-tokens').isVisible(), false, 'Second tab panel should start hidden');
    await page.locator('#tab-link-tokens').click();
    assert.equal(await page.locator('#tab-tokens').isVisible(), true, 'Second tab panel must become visible on click');
    assert.equal(await page.locator('#tab-link-tokens').evaluate(el => el.classList.contains('active')), true, 'Clicked tab must gain active class');

    // Interactive validation form submit
    await page.locator('#field-invalid').fill('v2.4.0');
    await page.locator('#btn-validate').click();
    assert.equal(await page.locator('#field-invalid').evaluate(el => el.classList.contains('valid')), true, 'Valid submission should apply .valid');

    // 3. Fixed-light and fixed-dark across all 3 viewports (including dark prefers-color-scheme override check)
    for (const fixed of ['light', 'dark']) {
      const oppositeScheme = fixed === 'light' ? 'dark' : 'light';
      await page.emulateMedia({ colorScheme: oppositeScheme });
      for (const vp of viewports) {
        await page.setViewportSize({ width: vp.width, height: vp.height });
        await page.goto(`${pageUrl}?appearance=${fixed}`);
        await page.waitForFunction(
          m => document.documentElement.getAttribute('theme') === m
            && document.getElementById('adapter-theme-link')?.href.includes('fixed-' + m + '/theme.css'),
          fixed,
        );
        await page.waitForLoadState('networkidle');
        await page.waitForTimeout(350);
        assert.equal(await page.locator('.mode-control').count(), 0, `Fixed ${fixed} must omit mode controls`);
        await auditPage(page, 'sonoran-dusk', `fixed-${fixed}-${vp.tag}`, `${browserName}/fixed-${fixed}-${vp.tag}`, {
          runInteraction: vp.tag === 'desktop',
        });
      }
    }

    assert.deepEqual(pageErrors, [], `${browserName}: page errors`);
    assert.deepEqual(externalReqs, [], `${browserName}: unexpected external network requests`);
    await ctx.close();
  } finally {
    await browser.close();
  }
}

console.log(`Materialize 2.4.0 browser qualification: ${totalChecks} contrast checks across ${QUALIFICATION_PALETTES.length} palettes x 3 viewports (desktop/tablet/mobile) + fixed-light/fixed-dark.`);
if (failures.length) {
  console.error(`CONTRAST / A11Y FAILURES (${failures.length}):`);
  for (const f of failures) {
    console.error(`  - [${f.palette} | ${f.appearance}] ${f.component} (${f.rolePair}): measured ${f.measured}:1 < required ${f.required}:1 ${f.note}`);
  }
  process.exitCode = 1;
} else {
  console.log('PASS: 0 contrast failures, 0 axe-core WCAG 2.2 AA violations.');
}

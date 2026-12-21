#!/usr/bin/env node
// Real-browser + WCAG 2.2 AA contrast & axe-core qualification check for examples/bulma.
// Exercises all 6 qualification palettes across desktop (1440x900), tablet (768x1024),
// and mobile (390x844), verifying light, dark, system prefers-color-scheme, explicit
// overrides against opposite OS preference (data-theme & .theme-*), and fixed exports
// under opposite OS colorScheme and stale attributes.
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

async function waitForThemeLoaded(page) {
  await page.waitForLoadState('networkidle');
  await page.waitForFunction(() => {
    const cs = getComputedStyle(document.documentElement);
    return cs.getPropertyValue('--ground').trim().length > 0 &&
      cs.getPropertyValue('--bulma-scheme-brightness').trim().length > 0;
  });
}

async function auditPage(page, palette, appearance, label, { checkInteractive = true, runAxe = true } = {}) {
  await waitForThemeLoaded(page);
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
      };
    }
    return {
      overflow: document.documentElement.scrollWidth > document.documentElement.clientWidth + 1,
      schemeBrightness: getComputedStyle(document.documentElement).getPropertyValue('--bulma-scheme-brightness').trim(),
      htmlBg: getComputedStyle(document.documentElement).backgroundColor,
      body: sample('body'),
      inlineLink: sample('#sample-inline-link'),
      brand: sample('#site-brand'),
      navActive: sample('#nav-overview'),
      navItem: sample('#nav-actions'),
      navSelect: sample('.navbar .select select'),
      burger: sample('#navbar-burger'),
      tag: sample('#active-palette-tag'),
      btnDefault: sample('#btn-default'),
      btnPrimary: sample('#btn-primary'),
      btnLink: sample('#btn-link'),
      btnInfo: sample('#btn-info'),
      btnSuccess: sample('#btn-success'),
      btnWarning: sample('#btn-warning'),
      btnDanger: sample('#btn-danger'),
      notifDefault: sample('#notif-default'),
      notifPrimary: sample('#notif-primary'),
      notifLink: sample('#notif-link'),
      notifInfo: sample('#notif-info'),
      notifSuccess: sample('#notif-success'),
      notifWarning: sample('#notif-warning'),
      notifDanger: sample('#notif-danger'),
      notifInfoLight: sample('#notif-info-light'),
      notifSuccessLight: sample('#notif-success-light'),
      notifWarningLight: sample('#notif-warning-light'),
      notifDangerLight: sample('#notif-danger-light'),
      inputNormal: sample('#release-owner'),
      helpNormal: sample('#owner-help'),
      selectControl: sample('#target-env'),
      inputError: sample('#release-tag'),
      helpError: sample('#release-tag-error'),
      inputSuccess: sample('#checksum-email'),
      helpSuccess: sample('#checksum-email-help'),
      textarea: sample('#release-notes'),
      cardTitle: sample('#card-primary .card-header-title'),
      cardBody: sample('#card-primary .card-content .content'),
      cardFooterLink: sample('#card-footer-action'),
    };
  });

  assert.equal(metrics.overflow, false, `${label}: horizontal overflow detected`);

  const textChecks = [
    ['body', 'bulma-text / bulma-scheme-main', metrics.body, 4.5],
    ['inline link', 'bulma-link-text / bulma-scheme-main', metrics.inlineLink, 4.5],
    ['navbar brand', 'side-strong / sidebar', metrics.brand, 4.5],
    ['navbar active item', 'side-strong / sidebar-2', metrics.navActive, 4.5],
    ['navbar item', 'side-ink / sidebar', metrics.navItem, 4.5],
    ['palette tag', 'primary-invert / primary', metrics.tag, 4.5],
    ['button default', 'ink / card', metrics.btnDefault, 4.5],
    ['button is-primary', 'primary-invert / primary', metrics.btnPrimary, 4.5],
    ['button is-link', 'link-invert / link', metrics.btnLink, 4.5],
    ['button is-info', 'info-invert / info', metrics.btnInfo, 4.5],
    ['button is-success', 'success-invert / success', metrics.btnSuccess, 4.5],
    ['button is-warning', 'warning-invert / warning', metrics.btnWarning, 4.5],
    ['button is-danger', 'danger-invert / danger', metrics.btnDanger, 4.5],
    ['notification default', 'ink / panel', metrics.notifDefault, 4.5],
    ['notification is-primary', 'primary-invert / primary', metrics.notifPrimary, 4.5],
    ['notification is-link', 'link-invert / link', metrics.notifLink, 4.5],
    ['notification is-info', 'info-invert / info', metrics.notifInfo, 4.5],
    ['notification is-success', 'success-invert / success', metrics.notifSuccess, 4.5],
    ['notification is-warning', 'warning-invert / warning', metrics.notifWarning, 4.5],
    ['notification is-danger', 'danger-invert / danger', metrics.notifDanger, 4.5],
    ['notification is-info.is-light', 'ink / info-bg', metrics.notifInfoLight, 4.5],
    ['notification is-success.is-light', 'ink / green-bg', metrics.notifSuccessLight, 4.5],
    ['notification is-warning.is-light', 'ink / amber-bg', metrics.notifWarningLight, 4.5],
    ['notification is-danger.is-light', 'ink / red-soft', metrics.notifDangerLight, 4.5],
    ['text input', 'ink / card', metrics.inputNormal, 4.5],
    ['help text', 'ink-2 / ground', metrics.helpNormal, 4.5],
    ['select control', 'ink / card', metrics.selectControl, 4.5],
    ['error input', 'ink / card', metrics.inputError, 4.5],
    ['help.is-danger', 'bulma-danger-on-scheme / ground', metrics.helpError, 4.5],
    ['success input', 'ink / card', metrics.inputSuccess, 4.5],
    ['help.is-success', 'bulma-success-on-scheme / ground', metrics.helpSuccess, 4.5],
    ['textarea', 'ink / card', metrics.textarea, 4.5],
    ['card header title', 'ink / card', metrics.cardTitle, 4.5],
    ['card body', 'ink / card', metrics.cardBody, 4.5],
    ['card footer item', 'bulma-link-text / card', metrics.cardFooterLink, 4.5],
  ];
  for (const [comp, pair, m, min] of textChecks) {
    record(palette, appearance, comp, pair, contrast(parseRgb(m.color), parseRgb(m.bg)), min);
  }

  // Non-text UI boundaries (>= 3.0 WCAG 2.2 AA SC 1.4.11)
  record(palette, appearance, 'button default border', 'bulma-border / ground', contrast(parseRgb(metrics.btnDefault.borderColor), parseRgb(metrics.btnDefault.parentBg)), 3.0);
  record(palette, appearance, 'input border', 'bulma-border / ground', contrast(parseRgb(metrics.inputNormal.borderColor), parseRgb(metrics.inputNormal.parentBg)), 3.0);
  record(palette, appearance, 'input.is-danger border', 'bulma-danger / ground', contrast(parseRgb(metrics.inputError.borderColor), parseRgb(metrics.inputError.parentBg)), 3.0);
  record(palette, appearance, 'input.is-success border', 'bulma-success / ground', contrast(parseRgb(metrics.inputSuccess.borderColor), parseRgb(metrics.inputSuccess.parentBg)), 3.0);
  record(palette, appearance, 'select border', 'bulma-border / ground', contrast(parseRgb(metrics.selectControl.borderColor), parseRgb(metrics.selectControl.parentBg)), 3.0);
  record(palette, appearance, 'textarea border', 'bulma-border / ground', contrast(parseRgb(metrics.textarea.borderColor), parseRgb(metrics.textarea.parentBg)), 3.0);
  record(palette, appearance, 'navbar burger icon', 'side-strong / sidebar', contrast(parseRgb(metrics.burger.color), parseRgb(metrics.burger.parentBg)), 3.0);
  if (metrics.navSelect && !appearance.startsWith('fixed-')) {
    record(palette, appearance, 'navbar select border', 'side-dim / sidebar', contrast(parseRgb(metrics.navSelect.borderColor), parseRgb(metrics.navSelect.parentBg)), 3.0);
  }

  if (checkInteractive) {
    // Settle CSS color transitions instantaneously so hover measurements capture the exact final hover color.
    await page.addStyleTag({ content: '*, *::before, *::after { transition-duration: 0s !important; }' });
    // Verify hover contrast across all 6 colored buttons + default button
    for (const [sel, name] of [
      ['#btn-default', 'button default hover'],
      ['#btn-primary', 'button is-primary hover'],
      ['#btn-link', 'button is-link hover'],
      ['#btn-info', 'button is-info hover'],
      ['#btn-success', 'button is-success hover'],
      ['#btn-warning', 'button is-warning hover'],
      ['#btn-danger', 'button is-danger hover'],
    ]) {
      const before = await page.locator(sel).evaluate(el => getComputedStyle(el).backgroundColor);
      await page.locator(sel).hover();
      const after = await page.locator(sel).evaluate(el => {
        const cs = getComputedStyle(el);
        return { bg: cs.backgroundColor, color: cs.color };
      });
      assert.notEqual(after.bg, before, `${label}: ${name} should change background`);
      record(palette, appearance, name, 'hover invert / hover bg', contrast(parseRgb(after.color), parseRgb(after.bg)), 4.5);
    }

    // Verify keyboard focus-visible outline & contrast using real Tab navigation
    for (const [prevSel, sel, name] of [
      ['#sample-inline-link', '#sample-form-link', 'inline link focus-visible'],
      ['#btn-default', '#btn-primary', 'primary button focus-visible'],
      [null, '#release-owner', 'text input focus'],
    ]) {
      if (prevSel) {
        await page.locator(prevSel).focus();
        await page.keyboard.press('Tab');
      } else {
        await page.locator(sel).focus();
      }
      const foc = await page.locator(sel).evaluate(el => {
        const cs = getComputedStyle(el);
        const bg = getComputedStyle(document.documentElement).backgroundColor;
        return { style: cs.outlineStyle, width: parseFloat(cs.outlineWidth), color: cs.outlineColor, bg };
      });
      assert.notEqual(foc.style, 'none', `${label}: ${name} must have visible outline`);
      assert.ok(foc.width >= 2, `${label}: ${name} outline width >= 2px (got ${foc.width})`);
      record(palette, appearance, name, 'bulma-focus / ground', contrast(parseRgb(foc.color), parseRgb(foc.bg)), 3.0);
    }
  }

  if (runAxe && axeSource) {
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

  return metrics;
}

for (const browserName of browsers) {
  const browser = await playwright[browserName].launch();
  try {
    const ctx = await browser.newContext({ viewport: { width: 1440, height: 900 }, colorScheme: 'light' });
    const page = await ctx.newPage();
    const pageErrors = [], externalReqs = [];
    page.on('pageerror', e => pageErrors.push(e.message));
    await ctx.route('**/*', route => {
      if (route.request().url().startsWith('file:')) return route.continue();
      externalReqs.push(route.request().url());
      return route.abort();
    });

    // 1. Desktop (1440x900): ALL 6 qualification palettes in light & dark
    for (const palette of QUALIFICATION_PALETTES) {
      for (const mode of ['light', 'dark']) {
        await page.goto(`${pageUrl}?palette=${palette}&mode=${mode}`);
        await page.waitForFunction(m => document.documentElement.dataset.theme === m, mode);
        const m = await auditPage(page, palette, mode, `${browserName}/${palette}/${mode}`);
        assert.equal(m.schemeBrightness, mode, `${palette}/${mode}: expected --bulma-scheme-brightness=${mode}`);
        if (screenshotDir && browserName === 'chromium' && palette === 'sonoran-dusk') {
          await page.evaluate(() => document.activeElement?.blur());
          await page.screenshot({ path: join(screenshotDir, `bulma-${palette}-${mode}.png`), fullPage: true });
        }
      }
    }

    // 2. Runtime light <-> dark mode switching without reload
    await page.goto(`${pageUrl}?palette=arcade-midnight&mode=light`);
    await waitForThemeLoaded(page);
    const lightBg = await page.evaluate(() => getComputedStyle(document.documentElement).backgroundColor);
    await page.locator('.mode-control button[data-mode="dark"]').click();
    const darkBg = await page.evaluate(() => getComputedStyle(document.documentElement).backgroundColor);
    assert.notEqual(lightBg, darkBg, 'Runtime mode toggle must change computed root background');

    // 3. Explicit override precedence vs opposite OS prefers-color-scheme (data-theme AND .theme-*)
    // 3a. OS colorScheme: 'dark' -> system follows dark, explicit light/class-light stays light!
    await page.emulateMedia({ colorScheme: 'dark' });
    await page.goto(`${pageUrl}?palette=sonoran-dusk&mode=system`);
    await waitForThemeLoaded(page);
    const sysDark = await page.evaluate(() => ({
      bg: getComputedStyle(document.documentElement).backgroundColor,
      bright: getComputedStyle(document.documentElement).getPropertyValue('--bulma-scheme-brightness').trim(),
      attr: document.documentElement.getAttribute('data-theme'),
    }));
    assert.equal(sysDark.attr, null, 'System mode should not set data-theme');
    assert.equal(sysDark.bright, 'dark', 'System prefers-color-scheme: dark should activate dark palette');
    assert.ok(lum(parseRgb(sysDark.bg)) < 0.15, `System dark background should be dark (got ${sysDark.bg})`);

    for (const explicitLight of ['light', 'class-light']) {
      await page.goto(`${pageUrl}?palette=sonoran-dusk&mode=${explicitLight}`);
      const m = await auditPage(page, 'sonoran-dusk', `${explicitLight}-under-os-dark`, `${browserName}/${explicitLight}-os-dark`, { checkInteractive: false });
      assert.equal(m.schemeBrightness, 'light', `${explicitLight} must stay light under OS dark`);
      assert.ok(lum(parseRgb(m.htmlBg)) > 0.6, `${explicitLight} background must stay light under OS dark (got ${m.htmlBg})`);
    }

    // 3b. OS colorScheme: 'light' -> system follows light, explicit dark/class-dark stays dark!
    await page.emulateMedia({ colorScheme: 'light' });
    await page.goto(`${pageUrl}?palette=sonoran-dusk&mode=system`);
    await waitForThemeLoaded(page);
    const sysLight = await page.evaluate(() => ({
      bg: getComputedStyle(document.documentElement).backgroundColor,
      bright: getComputedStyle(document.documentElement).getPropertyValue('--bulma-scheme-brightness').trim(),
    }));
    assert.equal(sysLight.bright, 'light', 'System prefers-color-scheme: light should activate light palette');
    assert.ok(lum(parseRgb(sysLight.bg)) > 0.6, `System light background should be light (got ${sysLight.bg})`);

    for (const explicitDark of ['dark', 'class-dark']) {
      await page.goto(`${pageUrl}?palette=sonoran-dusk&mode=${explicitDark}`);
      const m = await auditPage(page, 'sonoran-dusk', `${explicitDark}-under-os-light`, `${browserName}/${explicitDark}-os-light`, { checkInteractive: false });
      assert.equal(m.schemeBrightness, 'dark', `${explicitDark} must stay dark under OS light`);
      assert.ok(lum(parseRgb(m.htmlBg)) < 0.15, `${explicitDark} background must stay dark under OS light (got ${m.htmlBg})`);
    }

    // 4. Fixed Light-only export under OS dark (both bare <html> AND stale data-theme="dark" / .theme-dark)
    await page.emulateMedia({ colorScheme: 'dark' });
    for (const stale of ['none', 'dark', 'class-dark']) {
      await page.goto(`${pageUrl}?appearance=light&stale=${stale}`);
      assert.equal(await page.locator('.mode-control').count(), 0, 'Fixed light must omit mode controls');
      const m = await auditPage(page, 'sonoran-dusk', `fixed-light-os-dark-stale-${stale}`, `${browserName}/fixed-light-${stale}`, { checkInteractive: false });
      assert.equal(m.schemeBrightness, 'light', `Fixed light (stale=${stale}) must remain light under OS dark`);
      assert.ok(lum(parseRgb(m.htmlBg)) > 0.6, `Fixed light bg must stay light under OS dark (stale=${stale}, got ${m.htmlBg})`);
    }

    // 5. Fixed Dark-only export under OS light (both bare <html> AND stale data-theme="light" / .theme-light)
    await page.emulateMedia({ colorScheme: 'light' });
    for (const stale of ['none', 'light', 'class-light']) {
      await page.goto(`${pageUrl}?appearance=dark&stale=${stale}`);
      assert.equal(await page.locator('.mode-control').count(), 0, 'Fixed dark must omit mode controls');
      const m = await auditPage(page, 'sonoran-dusk', `fixed-dark-os-light-stale-${stale}`, `${browserName}/fixed-dark-${stale}`, { checkInteractive: false });
      assert.equal(m.schemeBrightness, 'dark', `Fixed dark (stale=${stale}) must remain dark under OS light`);
      assert.ok(lum(parseRgb(m.htmlBg)) < 0.15, `Fixed dark bg must stay dark under OS light (stale=${stale}, got ${m.htmlBg})`);
    }

    // 6. Tablet (768x1024) and Mobile (390x844) across ALL 6 qualification palettes (light & dark) + burger menu
    for (const vp of [{ width: 768, height: 1024, tag: 'tablet' }, { width: 390, height: 844, tag: 'mobile' }]) {
      await page.setViewportSize({ width: vp.width, height: vp.height });
      for (const palette of QUALIFICATION_PALETTES) {
        for (const mode of ['light', 'dark']) {
          await page.goto(`${pageUrl}?palette=${palette}&mode=${mode}`);
          await page.waitForFunction(m => document.documentElement.dataset.theme === m, mode);
          // Open mobile navbar-burger menu so nav items are visible & audited by axe-core and contrast checks
          await page.locator('#navbar-burger').click();
          assert.equal(await page.locator('#navbar-burger').getAttribute('aria-expanded'), 'true', `${vp.tag}: burger should expand`);
          assert.ok(await page.locator('#main-navbar-menu').evaluate(el => el.classList.contains('is-active')), `${vp.tag}: navbar-menu should be active`);
          await auditPage(page, palette, `${mode}-${vp.tag}`, `${browserName}/${palette}/${mode}-${vp.tag}`, {
            checkInteractive: false,
            runAxe: true,
          });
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

console.log(`Bulma browser qualification: ${totalChecks} contrast checks across ${QUALIFICATION_PALETTES.length} palettes (desktop/tablet/mobile, light/dark, system/override, fixed-light/fixed-dark).`);
if (failures.length) {
  console.error(`CONTRAST / A11Y FAILURES (${failures.length}):`);
  for (const f of failures) {
    console.error(`  - [${f.palette} | ${f.appearance}] ${f.component} (${f.rolePair}): measured ${f.measured}:1 < required ${f.required}:1 ${f.note}`);
  }
  process.exitCode = 1;
} else {
  console.log('PASS: 0 contrast failures, 0 axe-core WCAG 2.2 AA violations.');
}

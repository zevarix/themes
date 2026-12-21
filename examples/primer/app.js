(function () {
  'use strict';

  const palettes = window.PRIMER_QUALIFICATION_PALETTES || [];
  const params = new URLSearchParams(window.location.search);
  const appearanceParam = params.get('appearance');
  const fixedAppearance = appearanceParam === 'light' || appearanceParam === 'dark' ? appearanceParam : null;
  const modeParam = params.get('mode');
  const initialMode = fixedAppearance || (modeParam === 'dark' || modeParam === 'auto' ? modeParam : 'light');
  const initialLightTheme = params.get('lightTheme') || 'light';
  const initialDarkTheme = params.get('darkTheme') || 'dark';
  const requestedPalette = params.get('palette');
  const activePalette = palettes.some(p => p.id === requestedPalette)
    ? requestedPalette
    : (palettes[0]?.id || 'sonoran-dusk');

  const root = document.documentElement;
  const themeLink = document.getElementById('adapter-theme-link');
  const modeControlLink = document.getElementById('mode-control-link');
  const paletteSelect = document.getElementById('palette-select');
  const palettePickerWrap = document.getElementById('palette-picker-wrap');
  const modeControlWrap = document.getElementById('mode-control-wrap');
  const fixedBadge = document.getElementById('fixed-mode-badge');
  const paletteLabel = document.getElementById('active-palette-label');
  const themeStateBadge = document.getElementById('active-theme-state');
  const hostPrefsReadout = document.getElementById('host-prefs-readout');
  const modeButtons = [...document.querySelectorAll('.mode-control button[data-mode]')];
  const autoButton = document.getElementById('btn-mode-auto');
  const hcButton = document.getElementById('btn-hc-toggle');

  function updateReadout() {
    const mode = root.getAttribute('data-color-mode') || 'light';
    const lt = root.getAttribute('data-light-theme') || 'light';
    const dt = root.getAttribute('data-dark-theme') || 'dark';
    const activeTheme = mode === 'dark' ? dt : mode === 'light' ? lt : lt + '/' + dt;
    if (themeStateBadge) themeStateBadge.textContent = 'mode: ' + mode + ' / ' + activeTheme;
    if (hostPrefsReadout) hostPrefsReadout.textContent = 'light=' + lt + ' · dark=' + dt;
    for (const btn of modeButtons) {
      btn.setAttribute('aria-pressed', String(btn.dataset.mode === mode));
    }
    if (autoButton) autoButton.setAttribute('aria-pressed', String(mode === 'auto'));
    if (hcButton) {
      const isHc = lt.includes('high_contrast') || dt.includes('high_contrast');
      hcButton.setAttribute('aria-pressed', String(isHc));
    }
  }

  function applyColorMode(mode) {
    // Preserve host data-light-theme and data-dark-theme when toggling data-color-mode.
    root.setAttribute('data-color-mode', mode);
    updateReadout();
  }

  function applyPalette(id) {
    const info = palettes.find(p => p.id === id);
    if (paletteLabel && info) paletteLabel.textContent = info.label;
    if (fixedAppearance) {
      themeLink.href = 'dist/fixed-' + fixedAppearance + '/theme.css';
    } else {
      themeLink.href = 'dist/palettes/' + encodeURIComponent(id) + '/theme.css';
    }
  }

  root.setAttribute('data-light-theme', initialLightTheme);
  root.setAttribute('data-dark-theme', initialDarkTheme);

  if (paletteSelect) {
    for (const item of palettes) {
      const opt = document.createElement('option');
      opt.value = item.id;
      opt.textContent = item.label;
      if (item.id === activePalette) opt.selected = true;
      paletteSelect.appendChild(opt);
    }
    paletteSelect.addEventListener('change', () => applyPalette(paletteSelect.value));
  }

  if (fixedAppearance) {
    if (modeControlWrap) modeControlWrap.remove();
    if (modeControlLink) modeControlLink.remove();
    if (palettePickerWrap) palettePickerWrap.hidden = true;
    if (fixedBadge) {
      fixedBadge.hidden = false;
      fixedBadge.textContent = 'Fixed ' + fixedAppearance + ' export';
    }
    // Allow optional ?mode=auto|light|dark override in query string so browser
    // tests can prove fixed exports stay fixed even under opposite host mode.
    applyColorMode(modeParam === 'auto' || modeParam === 'light' || modeParam === 'dark' ? modeParam : fixedAppearance);
  } else {
    for (const btn of modeButtons) {
      btn.addEventListener('click', () => applyColorMode(btn.dataset.mode));
    }
    if (autoButton) {
      autoButton.addEventListener('click', () => applyColorMode('auto'));
    }
    if (hcButton) {
      hcButton.addEventListener('click', () => {
        const nextHc = hcButton.getAttribute('aria-pressed') !== 'true';
        root.setAttribute('data-light-theme', nextHc ? 'light_high_contrast' : 'light');
        root.setAttribute('data-dark-theme', nextHc ? 'dark_high_contrast' : 'dark');
        updateReadout();
      });
    }
    applyColorMode(initialMode);
  }

  applyPalette(activePalette);

  const form = document.getElementById('release-form');
  const group = document.getElementById('checksum-group');
  const input = document.getElementById('checksum-input');
  const errMsg = document.getElementById('checksum-error');
  if (form && group && input && errMsg) {
    form.addEventListener('submit', event => {
      event.preventDefault();
      const valid = /^[0-9a-f]{64}$/.test(input.value.trim());
      group.classList.toggle('errored', !valid);
      group.classList.toggle('successed', valid);
      input.setAttribute('aria-invalid', String(!valid));
      errMsg.hidden = valid;
    });
  }
})();

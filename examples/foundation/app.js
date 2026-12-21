(function () {
  'use strict';

  const palettes = window.FOUNDATION_QUALIFICATION_PALETTES || [];
  const params = new URLSearchParams(window.location.search);
  const appearanceParam = params.get('appearance');
  const fixedAppearance = appearanceParam === 'light' || appearanceParam === 'dark' ? appearanceParam : null;
  const initialMode = fixedAppearance || (params.get('mode') === 'dark' ? 'dark' : 'light');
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
  const paletteTag = document.getElementById('active-palette-tag');
  const modeButtons = [...document.querySelectorAll('.mode-control button[data-mode]')];

  function applyMode(mode) {
    root.dataset.theme = mode;
    for (const btn of modeButtons) {
      btn.setAttribute('aria-pressed', String(btn.dataset.mode === mode));
    }
  }

  function applyPalette(id) {
    const info = palettes.find(p => p.id === id);
    if (paletteTag && info) paletteTag.textContent = info.label;
    if (fixedAppearance) {
      themeLink.href = 'dist/fixed-' + fixedAppearance + '/theme.css';
    } else {
      themeLink.href = 'dist/palettes/' + encodeURIComponent(id) + '/theme.css';
    }
  }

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
    // Fixed exports omit appearance controls and load the single-mode stylesheet only.
    if (modeControlWrap) modeControlWrap.remove();
    if (modeControlLink) modeControlLink.remove();
    if (palettePickerWrap) palettePickerWrap.hidden = true;
    if (fixedBadge) {
      fixedBadge.hidden = false;
      fixedBadge.textContent = 'Fixed ' + fixedAppearance + ' export';
    }
  } else {
    for (const btn of modeButtons) {
      btn.addEventListener('click', () => applyMode(btn.dataset.mode));
    }
  }

  applyMode(initialMode);
  applyPalette(activePalette);

  // Interactive Abide-style validation toggle for account code input.
  const form = document.getElementById('account-form');
  const label = document.getElementById('account-code-label');
  const input = document.getElementById('account-code');
  const errMsg = document.getElementById('account-code-error');
  if (form && label && input && errMsg) {
    form.addEventListener('submit', event => {
      event.preventDefault();
      const valid = /^[A-Z]{2,4}-\d{4}$/.test(input.value.trim());
      label.classList.toggle('is-invalid-label', !valid);
      input.classList.toggle('is-invalid-input', !valid);
      input.setAttribute('aria-invalid', String(!valid));
      errMsg.classList.toggle('is-visible', !valid);
    });
  }
})();

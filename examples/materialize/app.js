(function () {
  'use strict';

  const palettes = window.MATERIALIZE_QUALIFICATION_PALETTES || [];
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
    root.setAttribute('theme', mode);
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

  // Initialize Materialize 2.4 interactive tabs and synchronize hidden state on panels.
  const tabsEl = document.getElementById('demo-tabs');
  if (tabsEl && window.M && window.M.Tabs) {
    const panels = [...document.querySelectorAll('.qual-tab-panel')];
    const syncPanels = activeEl => {
      for (const panel of panels) {
        panel.hidden = panel !== activeEl;
      }
    };
    window.M.Tabs.init(tabsEl, {
      duration: 0,
      onShow(newContent) {
        syncPanels(newContent);
      },
    });
    syncPanels(document.getElementById('tab-overview'));
  }

  // Interactive validation toggle for the release tag field.
  const form = document.getElementById('profile-form');
  const wrap = document.getElementById('error-field-wrap');
  const input = document.getElementById('field-invalid');
  const helper = document.getElementById('helper-invalid');
  if (form && wrap && input && helper) {
    form.addEventListener('submit', event => {
      event.preventDefault();
      const ok = /^v\d+\.\d+\.\d+$/.test(input.value.trim());
      wrap.classList.toggle('error', !ok);
      input.classList.toggle('invalid', !ok);
      input.classList.toggle('valid', ok);
      input.setAttribute('aria-invalid', String(!ok));
      if (ok) {
        helper.removeAttribute('data-error');
        helper.setAttribute('data-success', 'Valid semantic version tag');
      } else {
        helper.removeAttribute('data-success');
        helper.setAttribute('data-error', 'Enter a tag matching vX.Y.Z (for example, v2.4.0)');
      }
    });
  }
})();

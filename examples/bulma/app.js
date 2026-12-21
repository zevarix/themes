(function () {
  'use strict';

  const palettes = window.BULMA_QUALIFICATION_PALETTES || [];
  const params = new URLSearchParams(window.location.search);
  const appearanceParam = params.get('appearance');
  const fixedAppearance = appearanceParam === 'light' || appearanceParam === 'dark' ? appearanceParam : null;
  const modeParam = params.get('mode');
  const staleParam = params.get('stale');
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

  function clearRootThemeHooks() {
    delete root.dataset.theme;
    root.classList.remove('theme-light', 'theme-dark');
  }

  function applyMode(mode) {
    clearRootThemeHooks();
    if (mode === 'class-light') {
      root.classList.add('theme-light');
    } else if (mode === 'class-dark') {
      root.classList.add('theme-dark');
    } else if (mode === 'light' || mode === 'dark') {
      root.dataset.theme = mode;
    }
    const active = mode === 'dark' || mode === 'class-dark' ? 'dark'
      : mode === 'light' || mode === 'class-light' ? 'light'
      : (window.matchMedia('(prefers-color-scheme: dark)').matches ? 'dark' : 'light');
    for (const btn of modeButtons) {
      btn.setAttribute('aria-pressed', String(btn.dataset.mode === active));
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
    if (modeControlWrap) modeControlWrap.remove();
    if (modeControlLink) modeControlLink.remove();
    if (palettePickerWrap) palettePickerWrap.hidden = true;
    if (fixedBadge) {
      fixedBadge.hidden = false;
      fixedBadge.textContent = 'Fixed ' + fixedAppearance + ' export';
    }
    clearRootThemeHooks();
    if (staleParam === 'light' || staleParam === 'dark') {
      root.dataset.theme = staleParam;
    } else if (staleParam === 'class-light' || staleParam === 'class-dark') {
      root.classList.add(staleParam === 'class-light' ? 'theme-light' : 'theme-dark');
    } else if (staleParam !== 'none') {
      root.dataset.theme = fixedAppearance;
    }
  } else {
    for (const btn of modeButtons) {
      btn.addEventListener('click', () => applyMode(btn.dataset.mode));
    }
    if (modeParam === 'system') {
      applyMode('system');
    } else if (modeParam === 'class-light' || modeParam === 'class-dark' || modeParam === 'dark' || modeParam === 'light') {
      applyMode(modeParam);
    } else {
      applyMode('light');
    }
  }

  applyPalette(activePalette);

  // Bulma mobile navbar burger toggle
  const burger = document.getElementById('navbar-burger');
  const menu = document.getElementById('main-navbar-menu');
  if (burger && menu) {
    burger.addEventListener('click', () => {
      const active = burger.classList.toggle('is-active');
      menu.classList.toggle('is-active', active);
      burger.setAttribute('aria-expanded', String(active));
    });
  }

  // Interactive notification dismiss button (optional demo polish)
  for (const del of document.querySelectorAll('.notification > .delete')) {
    del.addEventListener('click', () => {
      del.parentElement?.setAttribute('hidden', '');
    });
  }

  // Interactive release tag validation toggle
  const form = document.getElementById('release-form');
  const tagInput = document.getElementById('release-tag');
  const tagError = document.getElementById('release-tag-error');
  if (form && tagInput && tagError) {
    form.addEventListener('submit', event => {
      event.preventDefault();
      const valid = /^v\d+\.\d+\.\d+$/.test(tagInput.value.trim());
      tagInput.classList.toggle('is-danger', !valid);
      tagInput.classList.toggle('is-success', valid);
      tagInput.setAttribute('aria-invalid', String(!valid));
      tagError.classList.toggle('is-danger', !valid);
      tagError.classList.toggle('is-success', valid);
      tagError.textContent = valid
        ? 'Semantic version tag is valid.'
        : 'Enter a semantic version tag such as v1.4.0.';
    });
  }
})();

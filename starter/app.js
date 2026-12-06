(() => {
  'use strict';

  // The generated metadata is a classic script, so this also runs on file://.
  const themes = window.ZEVARIX_STARTER_THEMES;
  if (!Array.isArray(themes) || !themes.length) return;
  const root = document.documentElement;
  const $ = id => document.getElementById(id);
  const storageKey = 'zevarix-starter-appearance';
  let saved = {};
  try { saved = JSON.parse(localStorage.getItem(storageKey) || '{}') ?? {}; } catch { /* Preferences are optional. */ }
  const initialTheme = themes.find(theme => theme.key === saved.palette) ?? themes[0];
  const initialMode = ['light', 'dark'].includes(saved.mode) ? saved.mode : 'light';

  $('palette').replaceChildren(...themes.map(theme => {
    const option = document.createElement('option');
    option.value = theme.key;
    option.textContent = theme.name;
    return option;
  }));
  $('palette').value = initialTheme.key;
  $('mode').value = initialMode;

  function applyAppearance() {
    const theme = themes.find(item => item.key === $('palette').value) ?? themes[0];
    const mode = $('mode').value === 'dark' ? 'dark' : 'light';
    root.dataset.palette = theme.key;
    root.dataset.theme = mode;
    $('palette-description').textContent = `${theme.name}${theme.inspiration ? ` · ${theme.inspiration}` : ''}`;
    $('palette-credit').textContent = theme.credit;
    $('swatches').replaceChildren(...theme.pop.map((swatch, index) => {
      const dot = document.createElement('span');
      dot.style.background = `var(--pop-${index + 1})`;
      dot.title = `${swatch.label}: ${swatch.hex}`;
      return dot;
    }));
    try { localStorage.setItem(storageKey, JSON.stringify({ palette: theme.key, mode })); } catch { /* Keep the current tab usable without storage. */ }
  }
  $('palette').addEventListener('change', applyAppearance);
  $('mode').addEventListener('change', applyAppearance);
  applyAppearance();

  const initialIdeas = [
    { title: 'Sketch the next homepage', status: 'ready' },
    { title: 'Collect a few references', status: 'draft' },
    { title: 'Try a quieter color palette', status: 'ready' },
  ];
  let ideas = initialIdeas.map(idea => ({ ...idea }));

  function notify(message, success = false) {
    $('feedback').textContent = message;
    $('feedback').classList.toggle('success', success);
  }

  function renderIdeas() {
    $('idea-list').replaceChildren(...ideas.map((idea, index) => {
      const item = document.createElement('li');
      const content = document.createElement('div');
      const title = document.createElement('h3');
      title.textContent = idea.title;
      const badge = document.createElement('span');
      badge.className = `badge ${idea.status}`;
      badge.textContent = idea.status === 'ready' ? 'Ready to try' : 'A first thought';
      content.append(title, badge);
      const remove = document.createElement('button');
      remove.className = 'remove-idea';
      remove.type = 'button';
      remove.textContent = '×';
      remove.setAttribute('aria-label', `Remove ${idea.title}`);
      remove.addEventListener('click', () => {
        ideas.splice(index, 1);
        renderIdeas();
        const buttons = $('idea-list').querySelectorAll('button');
        (buttons[Math.min(index, buttons.length - 1)] ?? $('idea-title')).focus();
        notify(`Removed “${idea.title}”.`);
      });
      item.append(content, remove);
      return item;
    }));
    $('idea-count').textContent = `${ideas.length} ${ideas.length === 1 ? 'idea' : 'ideas'}`;
    $('ready-count').textContent = `${ideas.filter(idea => idea.status === 'ready').length} ready to try`;
    $('empty-state').hidden = ideas.length !== 0;
  }

  $('idea-title').addEventListener('input', () => $('idea-title').setCustomValidity(''));
  $('idea-form').addEventListener('submit', event => {
    event.preventDefault();
    const title = $('idea-title').value.trim();
    if (!title) {
      $('idea-title').setCustomValidity('Write a name for your idea.');
      $('idea-title').reportValidity();
      return;
    }
    ideas.push({ title, status: $('idea-status').value === 'ready' ? 'ready' : 'draft' });
    renderIdeas();
    $('idea-form').reset();
    $('idea-title').focus();
    notify(`Added “${title}”. Your ideas stay in this tab.`, true);
  });
  $('reset').addEventListener('click', () => {
    ideas = initialIdeas.map(idea => ({ ...idea }));
    $('idea-form').reset();
    $('idea-title').setCustomValidity('');
    renderIdeas();
    notify('Sample ideas restored.');
  });
  renderIdeas();
  document.querySelectorAll('[disabled]').forEach(control => { control.disabled = false; });
})();

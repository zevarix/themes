(() => {
  'use strict';

  // Classic scripts keep this example usable directly from disk, with no server.
  const themes = window.ZEVARIX_STARTER_THEMES;
  if (!Array.isArray(themes) || !themes.length) return;

  const root = document.documentElement;
  const $ = id => document.getElementById(id);
  const preferenceKey = 'zevarix-tailwind-appearance';
  let saved = {};
  try { saved = JSON.parse(localStorage.getItem(preferenceKey) || '{}') ?? {}; } catch { /* Storage is optional. */ }

  $('palette').replaceChildren(...themes.map(theme => {
    const option = document.createElement('option');
    option.value = theme.key;
    option.textContent = theme.name;
    return option;
  }));
  $('palette').value = (themes.find(theme => theme.key === saved.palette) ?? themes[0]).key;
  $('mode').value = saved.mode === 'dark' ? 'dark' : 'light';

  function applyAppearance() {
    const theme = themes.find(item => item.key === $('palette').value) ?? themes[0];
    const mode = $('mode').value === 'dark' ? 'dark' : 'light';
    root.dataset.palette = theme.key;
    root.dataset.theme = mode;
    $('palette-name').textContent = theme.name;
    $('palette-description').textContent = theme.inspiration;
    $('palette-credit').textContent = theme.credit;
    $('palette-source').href = `https://github.com/zevarix/themes/blob/main/${theme.sourcePath}`;
    $('swatches').replaceChildren(...theme.pop.map((swatch, index) => {
      const item = document.createElement('li');
      item.className = 'size-5 rounded-full border border-line';
      item.style.backgroundColor = `var(--pop-${index + 1})`;
      item.title = `${swatch.label}: ${swatch.hex}`;
      const label = document.createElement('span');
      label.className = 'sr-only';
      label.textContent = `${swatch.label}: ${swatch.hex}`;
      item.append(label);
      return item;
    }));
    try { localStorage.setItem(preferenceKey, JSON.stringify({ palette: theme.key, mode })); } catch { /* Keep the current tab usable. */ }
  }

  $('palette').addEventListener('change', applyAppearance);
  $('mode').addEventListener('change', applyAppearance);
  applyAppearance();

  const sampleNotes = [
    { title: 'Collect a few references', state: 'idea' },
    { title: 'Sketch the first screen', state: 'ready' },
    { title: 'Make space for a quiet morning', state: 'idea' },
  ];
  let notes = sampleNotes.map(note => ({ ...note }));

  function feedback(tone, title, message) {
    $('feedback').dataset.tone = tone;
    $('feedback-title').textContent = title;
    $('feedback-message').textContent = message;
  }

  function renderNotes() {
    $('note-list').replaceChildren(...notes.map((note, index) => {
      const item = $('note-template').content.firstElementChild.cloneNode(true);
      item.querySelector('[data-note-title]').textContent = note.title;
      item.querySelector('[data-note-state]').dataset.state = note.state;
      item.querySelector('[data-note-label]').textContent = note.state === 'ready' ? 'Ready to try' : 'A first thought';
      const remove = item.querySelector('[data-note-remove]');
      remove.setAttribute('aria-label', `Remove ${note.title}`);
      remove.addEventListener('click', () => {
        notes.splice(index, 1);
        renderNotes();
        const buttons = $('note-list').querySelectorAll('button');
        (buttons[Math.min(index, buttons.length - 1)] ?? $('note-title')).focus();
        feedback('info', 'A little more room.', `Removed “${note.title}”.`);
      });
      return item;
    }));
    $('note-count').textContent = `${notes.length} ${notes.length === 1 ? 'note' : 'notes'} · ${notes.filter(note => note.state === 'ready').length} ready to try`;
    $('empty-state').hidden = notes.length !== 0;
  }

  $('note-title').addEventListener('input', () => $('note-title').removeAttribute('aria-invalid'));
  $('note-form').addEventListener('submit', event => {
    event.preventDefault();
    const title = $('note-title').value.trim();
    if (!title) {
      $('note-title').setAttribute('aria-invalid', 'true');
      feedback('error', 'Give your note a name.', 'Write a thought before adding it to your notes.');
      $('note-title').focus();
      return;
    }
    if (notes.some(note => note.title.toLowerCase() === title.toLowerCase())) {
      feedback('warning', 'That thought is already here.', 'Try a new idea, or make this one a little more specific.');
      $('note-title').focus();
      return;
    }
    notes.push({ title, state: $('note-state').value === 'ready' ? 'ready' : 'idea' });
    renderNotes();
    $('note-form').reset();
    $('note-title').removeAttribute('aria-invalid');
    $('note-title').focus();
    feedback('success', 'A good place to begin.', `Added “${title}”.`);
  });

  $('reset-notes').addEventListener('click', () => {
    notes = sampleNotes.map(note => ({ ...note }));
    $('note-form').reset();
    $('note-title').removeAttribute('aria-invalid');
    renderNotes();
    feedback('info', 'Back to a fresh start.', 'The three sample notes are restored.');
  });

  renderNotes();
  document.querySelectorAll('[disabled]').forEach(control => { control.disabled = false; });
})();

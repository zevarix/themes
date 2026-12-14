import assert from 'node:assert/strict';
import test from 'node:test';
import { readFile } from 'node:fs/promises';
import '../preview/explorer-state.js';
import validation from '../shared/theme-validation.js';

const pack = JSON.parse(await readFile(new URL('../development/terminals/themes.json', import.meta.url), 'utf8'));
const { contrastPairs, contrastRatio } = globalThis.ThemeExplorerState;

test('terminal palette intended text, navigation, and control pairs retain contrast', () => {
  validation.assertPack(pack);
  const textPairs = [
    ...contrastPairs,
    ...['ground', 'panel'].flatMap(bg => ['ink', 'ink-2', 'ink-3', 'detail'].map(fg => [fg + '/' + bg, fg, bg])),
    ['Documentation link', 'detail', 'card'],
    ['Hovered primary action', 'on-ink', 'ink-hover'],
    ['Selected navigation', 'side-strong', 'sidebar-2'],
    ['Muted navigation', 'side-dim', 'sidebar'],
    ['Selected navigation text', 'sidebar-text', 'sidebar-2'],
  ];
  const controls = [['Control border', 'line-2', 'card'], ['Focus indicator', 'detail', 'card']];
  for (const palette of pack.colorations) for (const mode of validation.modes) {
    const tokens = { ...pack.semantic[mode], ...palette[mode] };
    for (const [label, fg, bg] of textPairs) {
      const ratio = contrastRatio(tokens[fg], tokens[bg]);
      assert.ok(ratio >= 4.5, [palette.id, mode, label, ratio].join(' '));
    }
    for (const [label, fg, bg] of controls) {
      const ratio = contrastRatio(tokens[fg], tokens[bg]);
      assert.ok(ratio >= 3, [palette.id, mode, label, ratio].join(' '));
    }
  }
});

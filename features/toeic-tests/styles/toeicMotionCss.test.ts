import fs from 'node:fs';
import path from 'node:path';
import { expect, it } from 'vitest';

const globalsCssPath = path.resolve(process.cwd(), 'app/globals.css');

it('defines custom easing tokens and GPU motion primitives without transition: all or scale(0)', () => {
  const css = fs.readFileSync(globalsCssPath, 'utf8');
  const cssNoComments = css.replace(/\/\*[\s\S]*?\*\//g, '');

  expect(cssNoComments).toContain('--ease-out: cubic-bezier(0.23, 1, 0.32, 1)');
  expect(cssNoComments).toContain('--ease-drawer: cubic-bezier(0.32, 0.72, 0, 1)');
  expect(cssNoComments).not.toMatch(/transition\s*:\s*all\b/i);
  expect(cssNoComments).not.toMatch(/scale\(\s*0\s*\)/);

  expect(cssNoComments).toMatch(/@media\s*\(hover:\s*hover\)\s*and\s*\(pointer:\s*fine\)\s*\{[\s\S]*\.soft-card:hover/);
  expect(cssNoComments).toContain('@media (prefers-reduced-motion: reduce)');
  expect(cssNoComments).toContain('animation-delay: 0ms !important');

  for (const className of [
    '.toeic-pressable',
    '.toeic-option',
    '.toeic-backdrop',
    '.toeic-modal-panel',
    '.toeic-drawer-right',
    '.toeic-popover',
    '.toeic-feedback-enter',
    '.toeic-result-stagger',
  ]) {
    expect(css).toContain(className);
  }
});

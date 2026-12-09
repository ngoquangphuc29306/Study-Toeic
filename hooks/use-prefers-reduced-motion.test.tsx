// @vitest-environment jsdom
import { act } from 'react';
import { hydrateRoot, type Root } from 'react-dom/client';
import { renderToString } from 'react-dom/server';
import { afterEach, expect, it, vi } from 'vitest';
import { usePrefersReducedMotion } from './use-prefers-reduced-motion';
let root: Root | undefined;
afterEach(async () => { await act(async () => root?.unmount()); root = undefined; document.body.innerHTML = ''; vi.restoreAllMocks(); vi.unstubAllGlobals(); });
it('hydrates with the server snapshot before applying reduced motion and cleans up its listener', async () => {
  vi.stubGlobal('IS_REACT_ACT_ENVIRONMENT', true);
  const actualWindow = window;
  let matches = true; let changed: (() => void) | undefined;
  const remove = vi.fn();
  vi.stubGlobal('matchMedia', () => ({ get matches() { return matches; },
    addEventListener: (_event: string, callback: () => void) => { changed = callback; }, removeEventListener: remove }));
  function Probe() { return <span data-reduced={String(usePrefersReducedMotion())}>Motion</span>; }
  vi.stubGlobal('window', undefined); const serverHtml = renderToString(<Probe />); vi.stubGlobal('window', actualWindow);
  const container = document.createElement('div'); container.innerHTML = serverHtml; document.body.append(container);
  const errors = vi.spyOn(console, 'error').mockImplementation(() => undefined);
  await act(async () => { root = hydrateRoot(container, <Probe />); });
  expect(errors).not.toHaveBeenCalled(); expect(container.firstElementChild?.getAttribute('data-reduced')).toBe('true');
  await act(async () => { matches = false; changed?.(); });
  expect(container.firstElementChild?.getAttribute('data-reduced')).toBe('false');
  await act(async () => root?.unmount()); root = undefined; expect(remove).toHaveBeenCalled();
});

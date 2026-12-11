// @vitest-environment jsdom
import { afterEach, beforeEach, describe, expect, it } from 'vitest';

import {
  THEME_STORAGE_KEY,
  applyTheme,
  buildThemeInitScript,
  nextThemeChoice,
  parseStoredTheme,
  readRenderedScheme,
  resolveSystemScheme,
} from './theme';

function runInitScript(followSystem: boolean) {
  new Function(buildThemeInitScript(followSystem))();
}

beforeEach(() => {
  localStorage.clear();
  delete document.documentElement.dataset.theme;
  Object.defineProperty(window, 'matchMedia', {
    configurable: true,
    value: (query: string) => ({ matches: false, media: query, addEventListener() {}, removeEventListener() {} }),
  });
});

afterEach(() => {
  localStorage.clear();
  delete document.documentElement.dataset.theme;
});

describe('theme choice', () => {
  it('only accepts light and dark as stored values', () => {
    expect(parseStoredTheme('dark')).toBe('dark');
    expect(parseStoredTheme('light')).toBe('light');
    expect(parseStoredTheme('system')).toBeNull();
    expect(parseStoredTheme(null)).toBeNull();
  });

  it('stays light while the site is not following the system', () => {
    expect(resolveSystemScheme(true, false)).toBe('light');
    expect(resolveSystemScheme(true, true)).toBe('dark');
    expect(resolveSystemScheme(false, true)).toBe('light');
  });

  it('stores an override only when it differs from the system scheme', () => {
    expect(nextThemeChoice('light', 'light')).toEqual({ target: 'dark', stored: 'dark' });
    expect(nextThemeChoice('dark', 'light')).toEqual({ target: 'light', stored: null });
    expect(nextThemeChoice('light', 'dark')).toEqual({ target: 'dark', stored: null });
    expect(nextThemeChoice('dark', 'dark')).toEqual({ target: 'light', stored: 'light' });
  });
});

describe('theme init script', () => {
  it('applies a stored scheme before paint', () => {
    localStorage.setItem(THEME_STORAGE_KEY, 'dark');
    runInitScript(false);
    expect(document.documentElement.dataset.theme).toBe('dark');
  });

  it('pins light when nothing is stored and the system is not followed', () => {
    runInitScript(false);
    expect(document.documentElement.dataset.theme).toBe('light');
  });

  it('leaves the attribute unset when following the system with nothing stored', () => {
    runInitScript(true);
    expect(document.documentElement.dataset.theme).toBeUndefined();
  });

  it('ignores an invalid stored value and still pins light', () => {
    localStorage.setItem(THEME_STORAGE_KEY, 'purple');
    runInitScript(false);
    expect(document.documentElement.dataset.theme).toBe('light');
  });

  it('still applies the fallback when storage throws', () => {
    const original = Storage.prototype.getItem;
    Storage.prototype.getItem = () => { throw new Error('blocked'); };
    try {
      runInitScript(false);
      expect(document.documentElement.dataset.theme).toBe('light');
    } finally {
      Storage.prototype.getItem = original;
    }
  });
});

describe('applyTheme', () => {
  it('persists and applies an override, and notifies listeners', () => {
    let notified = 0;
    window.addEventListener('easytoeic-theme-change', () => { notified += 1; });
    applyTheme('dark');
    expect(localStorage.getItem(THEME_STORAGE_KEY)).toBe('dark');
    expect(readRenderedScheme()).toBe('dark');
    expect(notified).toBe(1);
  });

  it('clears the stored override and returns to the default scheme', () => {
    applyTheme('dark');
    applyTheme(null);
    expect(localStorage.getItem(THEME_STORAGE_KEY)).toBeNull();
    expect(readRenderedScheme()).toBe('light');
  });

  it('applies the theme even when storage is blocked', () => {
    const original = Storage.prototype.setItem;
    Storage.prototype.setItem = () => { throw new Error('blocked'); };
    try {
      applyTheme('dark');
      expect(readRenderedScheme()).toBe('dark');
    } finally {
      Storage.prototype.setItem = original;
    }
  });
});

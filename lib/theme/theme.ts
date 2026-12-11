export type ThemeScheme = 'light' | 'dark';

export const THEME_STORAGE_KEY = 'easytoeic-theme';
export const THEME_CHANGE_EVENT = 'easytoeic-theme-change';

/**
 * While screens are still being moved onto the semantic color tokens, the site is pinned to
 * light. Flip this to true once every screen reads tokens so a dark OS preference is honored.
 */
export const FOLLOW_SYSTEM_THEME = false;

export function oppositeScheme(scheme: ThemeScheme): ThemeScheme {
  return scheme === 'dark' ? 'light' : 'dark';
}

export function parseStoredTheme(value: unknown): ThemeScheme | null {
  return value === 'light' || value === 'dark' ? value : null;
}

/** The scheme the site follows when nothing is stored. */
export function resolveSystemScheme(prefersDark: boolean, followSystem = FOLLOW_SYSTEM_THEME): ThemeScheme {
  return followSystem && prefersDark ? 'dark' : 'light';
}

/**
 * Two-state toggle: the target is the opposite of what is rendered right now. It is stored only
 * when it differs from the system scheme; matching the system clears the override so the site
 * keeps following the OS afterwards.
 */
export function nextThemeChoice(rendered: ThemeScheme, system: ThemeScheme): { target: ThemeScheme; stored: ThemeScheme | null } {
  const target = oppositeScheme(rendered);
  return { target, stored: target === system ? null : target };
}

/** Tiny inline script that applies the stored theme before first paint (no module, no defer). */
export function buildThemeInitScript(followSystem = FOLLOW_SYSTEM_THEME): string {
  const fallback = followSystem ? '' : "d.dataset.theme='light';";
  return `(function(){var d=document.documentElement;try{var v=localStorage.getItem(${JSON.stringify(THEME_STORAGE_KEY)});if(v==='light'||v==='dark'){d.dataset.theme=v;return}}catch(e){}${fallback}})();`;
}

export function readRenderedScheme(): ThemeScheme {
  const attr = parseStoredTheme(document.documentElement.dataset.theme);
  if (attr) return attr;
  const prefersDark = typeof window.matchMedia === 'function' && window.matchMedia('(prefers-color-scheme: dark)').matches;
  return resolveSystemScheme(prefersDark);
}

/** Applies a stored choice (null = follow system) to the document and persists it when possible. */
export function applyTheme(stored: ThemeScheme | null): void {
  const root = document.documentElement;
  try {
    if (stored) localStorage.setItem(THEME_STORAGE_KEY, stored);
    else localStorage.removeItem(THEME_STORAGE_KEY);
  } catch {
    // Storage can be blocked; the theme still applies for this page view.
  }
  if (stored) root.dataset.theme = stored;
  else if (FOLLOW_SYSTEM_THEME) delete root.dataset.theme;
  else root.dataset.theme = 'light';
  window.dispatchEvent(new Event(THEME_CHANGE_EVENT));
}

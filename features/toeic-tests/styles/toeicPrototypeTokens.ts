/**
 * Presentation-only class tokens for the TOEIC CBT reconstruction.
 * These are deliberately scoped to the TOEIC feature so the main application
 * theme stays untouched.
 */
export const toeicPrototype = {
  page: 'min-h-[100dvh] bg-canvas text-ink',
  canvas: 'bg-canvas',
  surface: 'border border-line bg-surface shadow-[0_8px_24px_rgba(236,72,153,0.08)]',
  panel: 'rounded-3xl border border-line bg-surface shadow-[0_8px_24px_rgba(236,72,153,0.08)]',
  mutedPanel: 'rounded-2xl border border-line bg-canvas-2',
  primaryButton: 'toeic-pressable inline-flex min-h-11 items-center justify-center gap-2 rounded-xl bg-accent px-4 text-sm font-extrabold text-on-accent shadow-[0_5px_12px_rgba(236,72,153,0.2)] hover:bg-accent-hover focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-accent focus-visible:ring-offset-2 disabled:cursor-not-allowed disabled:opacity-50 motion-reduce:transition-none',
  secondaryButton: 'toeic-pressable inline-flex min-h-11 items-center justify-center gap-2 rounded-xl border border-line bg-surface px-4 text-sm font-bold text-ink-2 hover:bg-tint hover:text-accent-text focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-accent focus-visible:ring-offset-2 disabled:cursor-not-allowed disabled:opacity-50 motion-reduce:transition-none',
  iconButton: 'toeic-pressable inline-flex min-h-10 min-w-10 items-center justify-center rounded-xl border border-line bg-surface text-ink-2 hover:border-accent/50 hover:bg-tint hover:text-accent-text focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-accent focus-visible:ring-offset-2 disabled:cursor-not-allowed disabled:opacity-50 motion-reduce:transition-none',
  activeTab: 'bg-accent text-on-accent shadow-[0_4px_10px_rgba(236,72,153,0.18)]',
  inactiveTab: 'border border-line bg-surface text-ink-2 hover:border-accent hover:bg-tint hover:text-accent-text',
  focusRing: 'focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-accent focus-visible:ring-offset-2',
} as const;

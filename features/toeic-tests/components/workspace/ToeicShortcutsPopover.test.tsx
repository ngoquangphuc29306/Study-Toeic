// @vitest-environment jsdom
import { act } from 'react';
import { expect, it, vi } from 'vitest';
import { click, mount } from '../../../synonym-practice/components/test-utils/dom';
import { ToeicShortcutsPopover } from './ToeicShortcutsPopover';

it('opens shortcuts popover on click, shows mode-appropriate keys, and closes on Escape', async () => {
  vi.stubGlobal('IS_REACT_ACT_ENVIRONMENT', true);
  const dom = await mount(<ToeicShortcutsPopover mode="practice" isListening={true} />);
  try {
    const trigger = dom.container.querySelector<HTMLButtonElement>('[aria-label="Phím tắt"]')!;
    expect(trigger.getAttribute('aria-expanded')).toBe('false');

    await click(trigger);
    expect(trigger.getAttribute('aria-expanded')).toBe('true');
    const dialog = dom.container.querySelector('[role="dialog"]');
    expect(dialog).toBeTruthy();
    expect(dialog!.textContent).toContain('Space');
    expect(dialog!.textContent).toContain('1–4');
    expect(dialog!.textContent).toContain('F');
    expect(dialog!.textContent).not.toContain('Xóa annotation');

    await act(async () => {
      window.dispatchEvent(new KeyboardEvent('keydown', { key: 'Escape', bubbles: true }));
    });
    expect(dom.container.querySelector('[role="dialog"]')).toBeNull();
  } finally {
    await dom.unmount();
    vi.unstubAllGlobals();
  }
});

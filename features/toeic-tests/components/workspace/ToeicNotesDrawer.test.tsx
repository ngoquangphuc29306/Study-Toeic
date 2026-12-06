// @vitest-environment jsdom
import { act } from 'react';
import { expect, it, vi } from 'vitest';
import { click, mount } from '../../../synonym-practice/components/test-utils/dom';
import { ToeicNotesDrawer } from './ToeicNotesDrawer';

vi.mock('@/lib/supabase/client', () => ({ createClient: vi.fn() }));
vi.mock('../../services/toeicToolService', () => ({
  listToeicNotes: vi.fn().mockResolvedValue([]),
  upsertToeicNote: vi.fn(),
  deleteToeicNote: vi.fn(),
}));

it('returns null when closed and renders slide-over drawer with WCAG AA active tab when open', async () => {
  vi.stubGlobal('IS_REACT_ACT_ENVIRONMENT', true);
  const domClosed = await mount(
    <ToeicNotesDrawer
      open={false}
      testId="t1"
      questionId="q1"
      noteScope="question"
      onNoteScopeChange={vi.fn()}
      onClose={vi.fn()}
    />,
  );
  expect(domClosed.container.querySelector('aside')).toBeNull();
  await domClosed.unmount();

  const domOpen = await mount(
    <ToeicNotesDrawer
      open={true}
      testId="t1"
      questionId="q1"
      noteScope="question"
      onNoteScopeChange={vi.fn()}
      onClose={vi.fn()}
    />,
  );
  try {
    const aside = domOpen.container.querySelector('aside[aria-label="Sổ tay bài thi"]');
    expect(aside).toBeTruthy();
    const activeTab = domOpen.container.querySelector<HTMLButtonElement>('button[aria-pressed="true"]');
    expect(activeTab?.className).toContain('bg-amber-700');
  } finally {
    await domOpen.unmount();
    vi.unstubAllGlobals();
  }
});

it('closes on Escape key and backdrop click', async () => {
  vi.stubGlobal('IS_REACT_ACT_ENVIRONMENT', true);
  const onClose = vi.fn();
  const dom = await mount(
    <ToeicNotesDrawer
      open={true}
      testId="t1"
      questionId="q1"
      noteScope="question"
      onNoteScopeChange={vi.fn()}
      onClose={onClose}
    />,
  );
  try {
    await act(async () => {
      window.dispatchEvent(new KeyboardEvent('keydown', { key: 'Escape', bubbles: true }));
    });
    expect(onClose).toHaveBeenCalledTimes(1);

    const backdrop = dom.container.querySelector<HTMLElement>('[data-toeic-notes-backdrop]')!;
    await click(backdrop);
    expect(onClose).toHaveBeenCalledTimes(2);
  } finally {
    await dom.unmount();
    vi.unstubAllGlobals();
  }
});

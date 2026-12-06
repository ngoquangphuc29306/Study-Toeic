// @vitest-environment jsdom
import { act } from 'react';
import { expect, it, vi } from 'vitest';
import { mount } from '../../synonym-practice/components/test-utils/dom';
import { ToeicAnnotatorToolbar } from './ToeicAnnotatorToolbar';

vi.mock('@/lib/supabase/client', () => ({ createClient: vi.fn() }));
vi.mock('../services/toeicToolService', () => ({
  createToeicAnnotatorAnnotation: vi.fn(),
  deleteToeicAnnotation: vi.fn(),
}));

function renderToolbar() {
  return (
    <ToeicAnnotatorToolbar
      testId="t1"
      annotations={[]}
      selection={null}
      mode="select"
      color="#FDE68A"
      strokeWidth={2}
      annotationsVisible={true}
      onCreated={vi.fn()}
      onDeleted={vi.fn()}
      onClearSelection={vi.fn()}
      onClose={vi.fn()}
      onModeChange={vi.fn()}
      onColorChange={vi.fn()}
      onStrokeWidthChange={vi.fn()}
      onToggleVisibility={vi.fn()}
      onDeleteCurrentQuestion={vi.fn().mockResolvedValue(undefined)}
    />
  );
}

it('delays first tooltip by 300ms and shows subsequent adjacent tooltip instantly at 0ms', async () => {
  vi.stubGlobal('IS_REACT_ACT_ENVIRONMENT', true);
  vi.useFakeTimers();
  const dom = await mount(renderToolbar());
  try {
    const highlightBtn = dom.container.querySelector<HTMLButtonElement>('[aria-label="Highlight"]')!;
    const underlineBtn = dom.container.querySelector<HTMLButtonElement>('[aria-label="Gạch chân"]')!;

    await act(async () => {
      highlightBtn.dispatchEvent(new MouseEvent('mouseover', { bubbles: true }));
    });
    await act(async () => {
      await vi.advanceTimersByTimeAsync(150);
    });
    expect(dom.container.querySelector('[role="tooltip"]')).toBeNull();

    await act(async () => {
      await vi.advanceTimersByTimeAsync(160);
    });
    expect(dom.container.querySelector('[role="tooltip"]')?.textContent).toBe('Highlight');

    // Moving to an adjacent button skips the 300ms delay (instant 0ms)
    await act(async () => {
      underlineBtn.dispatchEvent(new MouseEvent('mouseover', { bubbles: true }));
    });
    expect(dom.container.querySelector('[role="tooltip"]')?.textContent).toBe('Gạch chân');
  } finally {
    await dom.unmount();
    vi.useRealTimers();
    vi.unstubAllGlobals();
  }
});

it('visually groups tools with separators and distinguishes delete-selected vs clear-all buttons', async () => {
  vi.stubGlobal('IS_REACT_ACT_ENVIRONMENT', true);
  const dom = await mount(renderToolbar());
  try {
    expect(dom.container.querySelectorAll('[role="separator"]').length).toBeGreaterThanOrEqual(2);
    expect(dom.container.querySelector('[aria-label="Xóa annotation đã chọn"]')).toBeTruthy();
    expect(dom.container.querySelector('[aria-label="Xóa tất cả đánh dấu câu này"]')).toBeTruthy();

    const rail = dom.container.querySelector<HTMLElement>('[aria-label="Thanh công cụ Annotator"]')!;
    expect(rail.className).not.toContain('overflow-y-auto');
    expect(rail.innerHTML).toContain('grid-cols-2');

    const root = dom.container.firstElementChild as HTMLElement;
    expect(root.style.transform).toContain('translate3d(');
  } finally {
    await dom.unmount();
    vi.unstubAllGlobals();
  }
});

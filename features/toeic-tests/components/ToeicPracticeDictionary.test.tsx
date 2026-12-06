// @vitest-environment jsdom
import { act } from 'react';
import { expect, it, vi } from 'vitest';
import { button, click, mount } from '../../synonym-practice/components/test-utils/dom';
import { ToeicPracticeDictionary } from './ToeicPracticeDictionary';
import { lookupToeicTerm } from '../services/toeicToolService';

vi.mock('@/lib/supabase/client', () => ({ createClient: vi.fn() }));
vi.mock('../services/toeicToolService', () => ({ lookupToeicTerm: vi.fn() }));

it('looks up a selection in an answer option without choosing the answer', async () => {
  vi.stubGlobal('IS_REACT_ACT_ENVIRONMENT', true);
  vi.stubGlobal('ResizeObserver', class { observe() {} disconnect() {} });
  vi.useFakeTimers();
  vi.mocked(lookupToeicTerm).mockResolvedValue({
    term: 'contract', phonetic: null, partOfSpeech: 'noun', definitions: ['hợp đồng'], examples: [],
  });
  const onAnswer = vi.fn();
  const dom = await mount(<><div data-toeic-lookup-content><button onClick={onAnswer}>contract</button></div>
    <ToeicPracticeDictionary enabledForSelection testId="test" /></>);
  try {
    expect(button(dom.container, 'Tra từ').getAttribute('aria-pressed')).toBe('true');
    const answer = button(dom.container, 'contract');
    const range = document.createRange();
    range.selectNodeContents(answer);
    Object.defineProperty(Range.prototype, 'getBoundingClientRect', { value: () => new DOMRect(40, 40, 90, 20), configurable: true });
    window.getSelection()!.addRange(range);
    answer.dispatchEvent(new MouseEvent('pointerup', { bubbles: true }));
    answer.dispatchEvent(new MouseEvent('click', { bubbles: true, cancelable: true, detail: 1 }));
    await act(async () => { await vi.advanceTimersByTimeAsync(300); });
    expect(onAnswer).not.toHaveBeenCalled();
    expect(lookupToeicTerm).toHaveBeenCalledWith('contract', undefined);
    expect(document.querySelector('[data-toeic-lookup-popup]')?.textContent).toContain('hợp đồng');
    await click(document.querySelector<HTMLButtonElement>('[aria-label="Đóng tra từ"]')!);
    expect(document.querySelector('[data-toeic-lookup-popup]')).toBeNull();
  } finally {
    await dom.unmount();
    window.getSelection()?.removeAllRanges();
    Reflect.deleteProperty(Range.prototype, 'getBoundingClientRect');
    vi.useRealTimers();
    vi.unstubAllGlobals();
  }
});

it('selects an answer option immediately on normal single click without a 450ms delay', async () => {
  vi.stubGlobal('IS_REACT_ACT_ENVIRONMENT', true);
  vi.stubGlobal('ResizeObserver', class { observe() {} disconnect() {} });
  vi.useFakeTimers();
  vi.mocked(lookupToeicTerm).mockClear();
  const onAnswer = vi.fn();
  const dom = await mount(
    <>
      <div data-toeic-lookup-content>
        <button type="button" onClick={onAnswer}>
          <span data-toeic-answer-text>contract</span>
        </button>
      </div>
      <ToeicPracticeDictionary enabledForSelection testId="test" />
    </>,
  );
  try {
    const span = dom.container.querySelector<HTMLElement>('[data-toeic-answer-text]')!;
    await act(async () => {
      span.dispatchEvent(new MouseEvent('click', { bubbles: true, cancelable: true, detail: 1 }));
    });
    expect(onAnswer).toHaveBeenCalledTimes(1);
    expect(lookupToeicTerm).not.toHaveBeenCalled();
  } finally {
    await dom.unmount();
    vi.useRealTimers();
    vi.unstubAllGlobals();
  }
});

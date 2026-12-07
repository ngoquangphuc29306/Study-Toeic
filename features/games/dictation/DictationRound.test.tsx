// @vitest-environment jsdom
import { act } from 'react';
import { describe, expect, it, vi } from 'vitest';
import { click, mount } from '../../synonym-practice/components/test-utils/dom';
import { DictationRound, parseDictationRoundPrompt } from './DictationRound';

function setTextareaValue(el: HTMLTextAreaElement, value: string) {
  const setter = Object.getOwnPropertyDescriptor(HTMLTextAreaElement.prototype, 'value')!.set!;
  setter.call(el, value);
  el.dispatchEvent(new Event('input', { bubbles: true }));
}

describe('DictationRound (Phase 12)', () => {
  it('renders audio replay button, dotted word-length hints, and submits on Enter or Nộp', async () => {
    vi.stubGlobal('IS_REACT_ACT_ENVIRONMENT', true);
    const onSubmit = vi.fn();
    const prompt = parseDictationRoundPrompt({
      audioPath: 'https://cdn.example.com/clip.mp3',
      testId: null,
      wordLengths: [4, 4, 6, 4, 5, 4, 2],
    })!;

    const dom = await mount(
      <DictationRound
        round={1}
        prompt={prompt}
        submitted={false}
        disabled={false}
        onSubmit={onSubmit}
      />,
    );
    try {
      expect(dom.container.textContent).toContain('Nghe lại');
      expect(dom.container.textContent).toContain('Ctrl: nghe lại · Enter: nộp');
      expect(dom.container.querySelectorAll('[data-dictation-word-hint]')).toHaveLength(7);

      const textarea = dom.container.querySelector<HTMLTextAreaElement>('textarea')!;
      await act(async () => {
        setTextareaValue(textarea, 'Well most buyers seem happy with it');
      });
      const submitBtn = Array.from(
        dom.container.querySelectorAll<HTMLButtonElement>('button'),
      ).find((b) => b.textContent?.includes('Nộp'))!;
      await click(submitBtn);

      expect(onSubmit).toHaveBeenCalledTimes(1);
      expect(onSubmit).toHaveBeenCalledWith('Well most buyers seem happy with it');
    } finally {
      await dom.unmount();
      vi.unstubAllGlobals();
    }
  });

  it('renders word-by-word red/green diff and typed transcript during reveal (Ảnh 2)', async () => {
    vi.stubGlobal('IS_REACT_ACT_ENVIRONMENT', true);
    const prompt = parseDictationRoundPrompt({
      audioPath: 'https://cdn.example.com/clip.mp3',
      testId: null,
    })!;

    const dom = await mount(
      <DictationRound
        round={1}
        prompt={prompt}
        submitted={true}
        disabled={true}
        reveal={{
          round: 1,
          accuracy: 0,
          points: 0,
          answerKey: ['Well, most buyers seem happy with it.'],
          answer: 'hello, im phuc',
          timedOut: false,
        }}
        onSubmit={vi.fn()}
      />,
    );
    try {
      expect(dom.container.querySelector('[data-dictation-reveal="true"]')).not.toBeNull();
      expect(dom.container.querySelectorAll('[data-diff-status="missing"]')).toHaveLength(7);
      expect(dom.container.textContent).toContain('Bạn gõ: “hello, im phuc”');
    } finally {
      await dom.unmount();
      vi.unstubAllGlobals();
    }
  });

  it('replays audio on a standalone Ctrl tap, but not on Ctrl combos used to edit the answer', async () => {
    vi.stubGlobal('IS_REACT_ACT_ENVIRONMENT', true);
    const playSpy = vi
      .spyOn(window.HTMLMediaElement.prototype, 'play')
      .mockImplementation(() => Promise.resolve());
    vi.spyOn(window.HTMLMediaElement.prototype, 'pause').mockImplementation(() => undefined);

    const prompt = parseDictationRoundPrompt({
      audioPath: 'https://cdn.example.com/clip.mp3',
      testId: null,
    })!;

    const dom = await mount(
      <DictationRound round={1} prompt={prompt} submitted={false} disabled={false} onSubmit={vi.fn()} />,
    );
    try {
      playSpy.mockClear();

      // Ctrl+Backspace / Ctrl+Z are common text-editing shortcuts while typing the
      // answer — the bare "Control" keydown must not be mistaken for a lone tap.
      await act(async () => {
        window.dispatchEvent(new KeyboardEvent('keydown', { key: 'Control' }));
        window.dispatchEvent(new KeyboardEvent('keydown', { key: 'Backspace', ctrlKey: true }));
        window.dispatchEvent(new KeyboardEvent('keyup', { key: 'Control' }));
      });
      expect(playSpy).not.toHaveBeenCalled();

      await act(async () => {
        window.dispatchEvent(new KeyboardEvent('keydown', { key: 'Control' }));
        window.dispatchEvent(new KeyboardEvent('keydown', { key: 'z', ctrlKey: true }));
        window.dispatchEvent(new KeyboardEvent('keyup', { key: 'Control' }));
      });
      expect(playSpy).not.toHaveBeenCalled();

      // A lone Control press-then-release (nothing else pressed while held) replays.
      await act(async () => {
        window.dispatchEvent(new KeyboardEvent('keydown', { key: 'Control' }));
        window.dispatchEvent(new KeyboardEvent('keyup', { key: 'Control' }));
      });
      expect(playSpy).toHaveBeenCalledTimes(1);
    } finally {
      await dom.unmount();
      vi.unstubAllGlobals();
      vi.restoreAllMocks();
    }
  });
});

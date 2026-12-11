// @vitest-environment jsdom
import { expect, it, vi } from 'vitest';
import { mount } from '../../synonym-practice/components/test-utils/dom';
import { ToeicPracticeFeedbackPanel } from './ToeicPracticeFeedbackPanel';
import type { ToeicPracticeFeedback } from '../learningContracts';

function makeFeedback(overrides: Partial<ToeicPracticeFeedback> = {}): ToeicPracticeFeedback {
  return {
    questionId: 'q1',
    selectedAnswer: 'B',
    correctAnswer: 'B',
    isCorrect: true,
    explanationEn: null,
    explanationVi: null,
    aiExplanation: null,
    transcript: null,
    translation: null,
    vocabulary: null,
    ...overrides,
  };
}

it('uses emerald styling for selected answer when feedback is correct', async () => {
  vi.stubGlobal('IS_REACT_ACT_ENVIRONMENT', true);
  const dom = await mount(
    <ToeicPracticeFeedbackPanel
      feedback={makeFeedback({ isCorrect: true, selectedAnswer: 'B', correctAnswer: 'B' })}
      loading={false}
      error={null}
      onRetry={vi.fn()}
      onReset={vi.fn()}
    />,
  );
  try {
    const dt = Array.from(dom.container.querySelectorAll('dt')).find(
      (node) => node.textContent?.trim() === 'Bạn chọn',
    );
    expect(dt).toBeTruthy();
    const card = dt!.parentElement!;
    expect(card.className).toContain('bg-ok-bg');
    expect(card.className).not.toContain('rose');
  } finally {
    await dom.unmount();
    vi.unstubAllGlobals();
  }
});

it('uses rose styling for selected answer when feedback is incorrect', async () => {
  vi.stubGlobal('IS_REACT_ACT_ENVIRONMENT', true);
  const dom = await mount(
    <ToeicPracticeFeedbackPanel
      feedback={makeFeedback({ isCorrect: false, selectedAnswer: 'A', correctAnswer: 'B' })}
      loading={false}
      error={null}
      onRetry={vi.fn()}
      onReset={vi.fn()}
    />,
  );
  try {
    const dt = Array.from(dom.container.querySelectorAll('dt')).find(
      (node) => node.textContent?.trim() === 'Bạn chọn',
    );
    expect(dt).toBeTruthy();
    const card = dt!.parentElement!;
    expect(card.className).toContain('bg-rose-bg');
    expect(card.className).not.toContain('emerald');
  } finally {
    await dom.unmount();
    vi.unstubAllGlobals();
  }
});

// @vitest-environment jsdom
import { expect, it, vi } from 'vitest';
import { click, mount } from '../../synonym-practice/components/test-utils/dom';
import { ToeicSubmitDialog } from './ToeicSubmitDialog';

it('invokes onReviewUnanswered and onReviewFlagged when counts > 0', async () => {
  vi.stubGlobal('IS_REACT_ACT_ENVIRONMENT', true);
  const onReviewUnanswered = vi.fn();
  const onReviewFlagged = vi.fn();
  const dom = await mount(
    <ToeicSubmitDialog
      open={true}
      answered={10}
      unanswered={3}
      flagged={2}
      remainingLabel="10:00"
      onReviewUnanswered={onReviewUnanswered}
      onReviewFlagged={onReviewFlagged}
      onCancel={vi.fn()}
      onConfirm={vi.fn()}
    />,
  );
  try {
    const unansweredBtn = dom.container.querySelector<HTMLButtonElement>(
      'dl button[aria-label="Xem các câu chưa trả lời"]',
    );
    const flaggedBtn = dom.container.querySelector<HTMLButtonElement>(
      'dl button[aria-label="Xem các câu đã đánh dấu"]',
    );
    expect(unansweredBtn).toBeTruthy();
    expect(flaggedBtn).toBeTruthy();

    await click(unansweredBtn!);
    await click(flaggedBtn!);
    expect(onReviewUnanswered).toHaveBeenCalledTimes(1);
    expect(onReviewFlagged).toHaveBeenCalledTimes(1);
  } finally {
    await dom.unmount();
    vi.unstubAllGlobals();
  }
});

it('does not render clickable review buttons inside dl when counts are 0', async () => {
  vi.stubGlobal('IS_REACT_ACT_ENVIRONMENT', true);
  const dom = await mount(
    <ToeicSubmitDialog
      open={true}
      answered={10}
      unanswered={0}
      flagged={0}
      remainingLabel="10:00"
      onReviewUnanswered={vi.fn()}
      onReviewFlagged={vi.fn()}
      onCancel={vi.fn()}
      onConfirm={vi.fn()}
    />,
  );
  try {
    expect(dom.container.querySelectorAll('dl button')).toHaveLength(0);
  } finally {
    await dom.unmount();
    vi.unstubAllGlobals();
  }
});

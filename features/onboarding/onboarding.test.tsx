// @vitest-environment jsdom
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import {
  AI_EXCEL_PROMPT,
  ONBOARDING_TOUR_STEPS,
  OnboardingChecklistCard,
  OnboardingGuideModal,
  OnboardingSpotlightTour,
  STARTER_VOCABULARIES,
  dismissOnboardingChecklist,
  isOnboardingChecklistDismissed,
  markOnboardingTourCompleted,
  shouldAutoStartOnboardingTour,
} from './index';
import { button, click, mount } from '../synonym-practice/components/test-utils/dom';

beforeEach(() => {
  HTMLDialogElement.prototype.showModal = function () { this.setAttribute('open', ''); };
  HTMLDialogElement.prototype.close = function () { this.removeAttribute('open'); };
});

describe('onboarding starter pack & storage helpers', () => {
  beforeEach(() => {
    window.localStorage.clear();
  });

  it('provides 15 complete, unique TOEIC starter vocabularies', () => {
    expect(STARTER_VOCABULARIES).toHaveLength(15);
    const words = new Set(STARTER_VOCABULARIES.map((v) => v.word.toLowerCase()));
    expect(words.size).toBe(15);
    for (const item of STARTER_VOCABULARIES) {
      expect(item.word.length).toBeGreaterThan(0);
      expect(item.meaning.length).toBeGreaterThan(0);
      expect(item.phonetic_uk).toBeTruthy();
      expect(item.phonetic_us).toBeTruthy();
      expect(item.example).toBeTruthy();
      expect(item.example_translation).toBeTruthy();
      expect(item.synonyms).toBeTruthy();
      expect(item.collocations).toBeTruthy();
      expect(item.part_of_speech).toBeTruthy();
    }
  });

  it('auto-starts tour only for brand-new accounts and stops once completed', () => {
    expect(
      shouldAutoStartOnboardingTour({
        userId: 'new-user',
        totalVocabularies: 0,
        studiedToday: false,
        studyStreak: 0,
      })
    ).toBe(true);

    expect(
      shouldAutoStartOnboardingTour({
        userId: 'existing-user',
        totalVocabularies: 5,
        studiedToday: false,
        studyStreak: 0,
      })
    ).toBe(false);

    markOnboardingTourCompleted('new-user');
    expect(
      shouldAutoStartOnboardingTour({
        userId: 'new-user',
        totalVocabularies: 0,
        studiedToday: false,
        studyStreak: 0,
      })
    ).toBe(false);
  });

  it('persists checklist dismissal per user', () => {
    expect(isOnboardingChecklistDismissed('user-1')).toBe(false);
    dismissOnboardingChecklist('user-1');
    expect(isOnboardingChecklistDismissed('user-1')).toBe(true);
    expect(isOnboardingChecklistDismissed('user-2')).toBe(false);
  });
});

describe('OnboardingGuideModal', () => {
  let dom: Awaited<ReturnType<typeof mount>> | undefined;

  beforeEach(() => {
    vi.stubGlobal('IS_REACT_ACT_ENVIRONMENT', true);
  });

  afterEach(async () => {
    if (dom) await dom.unmount();
    dom = undefined;
    vi.restoreAllMocks();
    vi.unstubAllGlobals();
  });

  it('renders AI Excel prompt tab and copies prompt to clipboard', async () => {
    const writeText = vi.fn().mockResolvedValue(undefined);
    Object.defineProperty(navigator, 'clipboard', {
      value: { writeText },
      configurable: true,
    });
    const onClose = vi.fn();
    const onOpenExcelImport = vi.fn();

    dom = await mount(
      <OnboardingGuideModal
        isOpen
        initialTab="ai-excel"
        onClose={onClose}
        onOpenExcelImport={onOpenExcelImport}
      />
    );

    expect(dom.container.textContent).toContain('VocabTemplate');
    expect(dom.container.textContent).toContain('IPA-UK');
    expect(dom.container.textContent).toContain('Loại từ');

    await click(button(dom.container, 'Sao chép Prompt'));
    expect(writeText).toHaveBeenCalledWith(AI_EXCEL_PROMPT);
    expect(dom.container.textContent).toContain('Đã sao chép!');

    await click(button(dom.container, 'Mở Nhập Excel ngay'));
    expect(onClose).toHaveBeenCalledTimes(1);
    expect(onOpenExcelImport).toHaveBeenCalledTimes(1);
  });
});

describe('OnboardingChecklistCard & OnboardingSpotlightTour', () => {
  let dom: Awaited<ReturnType<typeof mount>> | undefined;

  beforeEach(() => {
    vi.stubGlobal('IS_REACT_ACT_ENVIRONMENT', true);
  });

  afterEach(async () => {
    if (dom) await dom.unmount();
    dom = undefined;
    vi.unstubAllGlobals();
  });

  it('shows progress and fires starter pack + AI Excel callbacks', async () => {
    const onSeedStarterPack = vi.fn();
    const onOpenAiExcelGuide = vi.fn();
    const onDismiss = vi.fn();

    dom = await mount(
      <OnboardingChecklistCard
        hasVocabulary={false}
        hasStudied={false}
        hasPlayedGame={false}
        isSeedingStarterPack={false}
        onSeedStarterPack={onSeedStarterPack}
        onOpenAiExcelGuide={onOpenAiExcelGuide}
        onStartFlashcard={vi.fn()}
        onOpenToeicTests={vi.fn()}
        onOpenGames={vi.fn()}
        onStartTour={vi.fn()}
        onDismiss={onDismiss}
      />
    );

    expect(dom.container.textContent).toContain('0/3');
    await click(button(dom.container, 'Dùng 15 từ TOEIC mẫu'));
    expect(onSeedStarterPack).toHaveBeenCalledTimes(1);

    await click(button(dom.container, 'Tạo Excel bằng AI'));
    expect(onOpenAiExcelGuide).toHaveBeenCalledTimes(1);
  });

  it('walks through all 4 tour steps and calls onComplete at the end', async () => {
    const onComplete = vi.fn();
    dom = await mount(<OnboardingSpotlightTour isOpen onComplete={onComplete} />);

    expect(dom.container.textContent).toContain(ONBOARDING_TOUR_STEPS[0]!.title);
    await click(button(dom.container, 'Tiếp theo'));
    expect(dom.container.textContent).toContain(ONBOARDING_TOUR_STEPS[1]!.title);
    await click(button(dom.container, 'Tiếp theo'));
    expect(dom.container.textContent).toContain(ONBOARDING_TOUR_STEPS[2]!.title);
    await click(button(dom.container, 'Tiếp theo'));
    expect(dom.container.textContent).toContain(ONBOARDING_TOUR_STEPS[3]!.title);
    await click(button(dom.container, 'Bắt đầu học'));
    expect(onComplete).toHaveBeenCalledTimes(1);
  });
});

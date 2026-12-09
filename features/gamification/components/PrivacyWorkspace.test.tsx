// @vitest-environment jsdom
import { act, type ReactNode } from 'react';
import { createRoot } from 'react-dom/client';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';

import type { LearningPrivacyValue } from './LearningPrivacySettings';
import {
  PrivacyWorkspace,
  type PrivacyAdjustmentHistoryItem,
  type PrivacyWorkspaceProps,
} from './PrivacyWorkspace';

async function mount(node: ReactNode) {
  const container = document.createElement('div');
  document.body.append(container);
  const root = createRoot(container);
  const render = async (next: ReactNode) => {
    await act(async () => root.render(next));
  };
  await render(node);
  return {
    container,
    render,
    unmount: async () => {
      await act(async () => root.unmount());
      container.remove();
    },
  };
}

async function click(element: HTMLElement) {
  await act(async () => {
    element.click();
  });
}

function stubReducedMotion(matches: boolean) {
  vi.stubGlobal(
    'matchMedia',
    vi.fn().mockImplementation((query: string) => ({
      matches,
      media: query,
      onchange: null,
      addEventListener: vi.fn(),
      removeEventListener: vi.fn(),
      addListener: vi.fn(),
      removeListener: vi.fn(),
      dispatchEvent: vi.fn(),
    })),
  );
}

const privacyFixture: LearningPrivacyValue = {
  version: 4,
  leaderboard: false,
  hall: true,
  activity: false,
  profile: false,
};

const historyFixture: PrivacyAdjustmentHistoryItem[] = [
  {
    id: 'adj_hist_1',
    objectKind: 'receipt',
    objectId: 'rcpt_private_001',
    createdAt: '2026-12-08T14:20:00+07:00',
    reason: 'Đối soát loại bỏ biên nhận trùng lặp từ phiên đồng bộ lỗi',
    before: {
      totalXp: 420,
      level: 5,
      activeMs: 5_400_000,
      actorEmail: 'secret-admin@internal.local',
      actorLabel: 'ops_admin_9',
      privateNote: 'ghi chú từ vựng cá nhân bí mật',
      flashcardWord: 'ubiquitous',
    },
    after: {
      totalXp: 418,
      level: 4,
      activeMs: 4_500_000,
      performedBy: 'staff_42',
      rawContent: 'nội dung câu trả lời riêng tư',
    },
  },
];

function makeProps(
  overrides: Partial<PrivacyWorkspaceProps> = {},
): PrivacyWorkspaceProps {
  return {
    privacy: privacyFixture,
    loading: false,
    error: null,
    history: historyFixture,
    historyError: null,
    onSave: vi.fn().mockResolvedValue(undefined),
    onReload: vi.fn(),
    onBack: vi.fn(),
    accessExpired: false,
    supportEmail: 'support@studytoeic.example',
    ...overrides,
  };
}

let dom: Awaited<ReturnType<typeof mount>> | null = null;

beforeEach(() => {
  vi.stubGlobal('IS_REACT_ACT_ENVIRONMENT', true);
  stubReducedMotion(false);
});

afterEach(async () => {
  if (dom) {
    await dom.unmount();
    dom = null;
  }
  vi.restoreAllMocks();
  vi.unstubAllGlobals();
});

describe('PrivacyWorkspace (U04)', () => {
  it('hides all previous privacy settings, history, and support details when accessExpired becomes true', async () => {
    const onBack = vi.fn();
    const props = makeProps({ onBack });
    dom = await mount(<PrivacyWorkspace {...props} />);

    // Confirm data is visible before expiry
    expect(dom.container.querySelectorAll('input[role="switch"]')).toHaveLength(4);
    expect(dom.container.textContent).toContain('420 XP');
    expect(dom.container.textContent).toContain('Đối soát loại bỏ biên nhận trùng lặp');
    expect(dom.container.textContent).toContain('support@studytoeic.example');

    // Transition to expired session -> must not leak any prior content
    await dom.render(<PrivacyWorkspace {...props} accessExpired={true} />);

    const text = dom.container.textContent ?? '';
    expect(dom.container.querySelector('[data-workspace-state="access-expired"]')).not.toBeNull();
    expect(dom.container.querySelectorAll('input[role="switch"]')).toHaveLength(0);
    expect(dom.container.querySelectorAll('a[href^="mailto:"]')).toHaveLength(0);
    expect(dom.container.querySelectorAll('a[href^="https://mail.google.com/"]')).toHaveLength(0);
    expect(text).not.toContain('420 XP');
    expect(text).not.toContain('418 XP');
    expect(text).not.toContain('Đối soát loại bỏ biên nhận trùng lặp');
    expect(text).not.toContain('support@studytoeic.example');
    expect(text).not.toContain('Phiên bản v4');

    const backBtn = [...dom.container.querySelectorAll<HTMLButtonElement>('button')].find(
      (btn) => btn.textContent?.includes('Quay lại'),
    );
    expect(backBtn).toBeDefined();
    await click(backBtn!);
    expect(onBack).toHaveBeenCalledTimes(1);
  });

  it('keeps history error independent from privacy settings error and allows reloading', async () => {
    const onReload = vi.fn();
    const onSave = vi.fn().mockResolvedValue(undefined);

    // Case 1: historyError set while privacy settings remain loaded & interactive
    dom = await mount(
      <PrivacyWorkspace
        {...makeProps({
          privacy: privacyFixture,
          error: null,
          history: null,
          historyError: 'Không thể tải lịch sử hiệu chỉnh từ máy chủ.',
          onReload,
          onSave,
        })}
      />,
    );

    const historySection = dom.container.querySelector<HTMLElement>(
      '[data-section="private-adjustment-history"]',
    )!;
    const historyAlert = historySection.querySelector('[role="alert"]');
    expect(historyAlert?.textContent).toContain(
      'Không thể tải lịch sử hiệu chỉnh từ máy chủ.',
    );
    expect(historySection.querySelector('[data-history-empty]')).toBeNull();

    // Privacy settings switches are unaffected and still save normally
    const profileSwitch = dom.container.querySelector<HTMLInputElement>(
      'input[role="switch"][name="profile"]',
    )!;
    expect(profileSwitch).not.toBeNull();
    await click(profileSwitch);
    const saveBtn = dom.container.querySelector<HTMLButtonElement>('button[type="submit"]')!;
    await click(saveBtn);
    expect(onSave).toHaveBeenCalledWith({ profile: true }, 4);

    // Reload button inside history alert calls onReload
    const historyReloadBtn = [
      ...historySection.querySelectorAll<HTMLButtonElement>('button'),
    ].find((btn) => btn.textContent?.includes('Tải lại'));
    expect(historyReloadBtn).toBeDefined();
    await click(historyReloadBtn!);
    expect(onReload).toHaveBeenCalledTimes(1);

    // Case 2: privacy error set while history still renders cleanly without history alert
    await dom.render(
      <PrivacyWorkspace
        {...makeProps({
          privacy: null,
          error: 'Lỗi tải quyền riêng tư.',
          history: historyFixture,
          historyError: null,
          onReload,
        })}
      />,
    );

    expect(dom.container.textContent).toContain('Lỗi tải quyền riêng tư.');
    expect(historySection.querySelector('[role="alert"]')).toBeNull();
    expect(historySection.textContent).toContain('420 XP');
    expect(historySection.textContent).toContain('418 XP');
  });

  it('opens preaddressed Gmail compose links with a native email fallback without claiming sent', async () => {
    dom = await mount(
      <PrivacyWorkspace
        {...makeProps({
          supportEmail: 'help@studytoeic.example',
        })}
      />,
    );

    const supportSection = dom.container.querySelector<HTMLElement>(
      '[data-section="privacy-support"]',
    )!;
    const mailtoLinks = [
      ...supportSection.querySelectorAll<HTMLAnchorElement>('a[href^="mailto:"]'),
    ];
    expect(mailtoLinks).toHaveLength(1);
    expect(mailtoLinks[0].href).toContain('mailto:help@studytoeic.example?subject=');
    const browserLinks = [...supportSection.querySelectorAll<HTMLAnchorElement>('a[href^="https://mail.google.com/"]')];
    expect(browserLinks).toHaveLength(2);
    expect(browserLinks.map(link => new URL(link.href).searchParams.get('su'))).toEqual([
      'Báo cáo sự cố / Phản ánh dữ liệu học tập', 'Yêu cầu xóa tài khoản và dữ liệu cá nhân',
    ]);
    for (const link of browserLinks) {
      expect(new URL(link.href).searchParams.get('to')).toBe('help@studytoeic.example');
      expect(link.target).toBe('_blank');
      expect(link.rel).toContain('noopener');
      expect(link.rel).toContain('noreferrer');
    }
    expect(supportSection.textContent).toContain('Gmail');
    expect(supportSection.textContent).toContain('mở ứng dụng email');
    expect(supportSection.textContent).toContain('không tự động gửi');
    expect(supportSection.textContent).toContain('không xác nhận đã nhận');
    // No ticket form or fake submit
    expect(supportSection.querySelector('form')).toBeNull();
    expect(supportSection.querySelector('button[type="submit"]')).toBeNull();

    // When supportEmail is null: explain not configured and render zero mailto links or fake addresses
    await dom.render(
      <PrivacyWorkspace
        {...makeProps({
          supportEmail: null,
        })}
      />,
    );

    expect(supportSection.querySelectorAll('a[href^="mailto:"]')).toHaveLength(0);
    expect(supportSection.querySelectorAll('a[href^="https://mail.google.com/"]')).toHaveLength(0);
    expect(supportSection.textContent).toContain('chưa được cấu hình');
    expect(supportSection.textContent).not.toContain('help@studytoeic.example');
    expect(supportSection.textContent).not.toContain('@');
  });

  it('renders private adjustment history totals without raw private content, actor identity, or edit inputs, and shows explicit empty state', async () => {
    const onBack = vi.fn();
    dom = await mount(<PrivacyWorkspace {...makeProps({ onBack })} />);

    const historySection = dom.container.querySelector<HTMLElement>(
      '[data-section="private-adjustment-history"]',
    )!;
    const historyText = historySection.textContent ?? '';

    // Neutral short reason, date, and meaningful before/after totals
    expect(historyText).toContain('Biên nhận học tập');
    expect(historyText).toContain('Đối soát loại bỏ biên nhận trùng lặp từ phiên đồng bộ lỗi');
    expect(historyText).toContain('420 XP');
    expect(historyText).toContain('418 XP');
    expect(historyText).toContain('Lv.5');
    expect(historyText).toContain('Lv.4');
    expect(historyText).toContain('1g 30p');
    expect(historyText).toContain('1g 15p');

    const timeNode = historySection.querySelector('time');
    expect(timeNode?.getAttribute('dateTime')).toBe('2026-12-08T14:20:00+07:00');

    // Never expose actor identity or raw private source content
    expect(historyText).not.toContain('secret-admin@internal.local');
    expect(historyText).not.toContain('ops_admin_9');
    expect(historyText).not.toContain('staff_42');
    expect(historyText).not.toContain('ghi chú từ vựng cá nhân bí mật');
    expect(historyText).not.toContain('ubiquitous');
    expect(historyText).not.toContain('nội dung câu trả lời riêng tư');
    expect(historyText).not.toContain('rcpt_private_001');

    // Read-only: no inputs or textareas to edit totals
    expect(historySection.querySelectorAll('input, textarea, select')).toHaveLength(0);

    // Header back button calls onBack
    const backBtn = [...dom.container.querySelectorAll<HTMLButtonElement>('button')].find(
      (btn) => btn.textContent?.includes('Quay lại'),
    );
    expect(backBtn).toBeDefined();
    await click(backBtn!);
    expect(onBack).toHaveBeenCalledTimes(1);

    // Explicit empty state when history is []
    await dom.render(<PrivacyWorkspace {...makeProps({ history: [] })} />);
    expect(historySection.querySelector('[data-history-empty]')).not.toBeNull();
    expect(historySection.textContent).toContain('Chưa có bản ghi hiệu chỉnh nào');
  });
});

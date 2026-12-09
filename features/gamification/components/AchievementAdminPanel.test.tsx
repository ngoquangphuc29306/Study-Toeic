// @vitest-environment jsdom
import { act, type ReactNode } from 'react';
import { createRoot } from 'react-dom/client';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';

import {
  AchievementAdminPanel,
  type AchievementAdminPanelProps,
  type AdminAccountSummary,
  type AdminAdjustmentHistoryItem,
} from './AchievementAdminPanel';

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

async function setInputValue(input: HTMLInputElement, value: string) {
  await act(async () => {
    const setter = Object.getOwnPropertyDescriptor(
      HTMLInputElement.prototype,
      'value',
    )?.set;
    setter?.call(input, value);
    input.dispatchEvent(new Event('input', { bubbles: true }));
    input.dispatchEvent(new Event('change', { bubbles: true }));
  });
}

async function setTextareaValue(textarea: HTMLTextAreaElement, value: string) {
  await act(async () => {
    const setter = Object.getOwnPropertyDescriptor(
      HTMLTextAreaElement.prototype,
      'value',
    )?.set;
    setter?.call(textarea, value);
    textarea.dispatchEvent(new Event('input', { bubbles: true }));
    textarea.dispatchEvent(new Event('change', { bubbles: true }));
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

const summaryFixture: AdminAccountSummary = {
  userId: 'usr_learner_42',
  displayLabel: 'Học viên #42',
  accountVersion: 11,
  totalXp: 420,
  level: 5,
  learningDays: 14,
  activeMs: 5_400_000,
  freezeCount: 2,
  asOf: '2026-12-09T10:30:00+07:00',
};

const historyFixture: AdminAdjustmentHistoryItem[] = [
  {
    id: 'adj_01',
    objectKind: 'receipt',
    objectId: 'rcpt_9001',
    action: 'exclude',
    reason: 'Trùng biên nhận do lỗi mạng client cũ',
    actorLabel: 'admin_ops',
    createdAt: '2026-12-08T15:00:00+07:00',
    status: 'applied',
  },
];

function makeProps(
  overrides: Partial<AchievementAdminPanelProps> = {},
): AchievementAdminPanelProps {
  return {
    loading: false,
    error: null,
    accountSummary: summaryFixture,
    history: historyFixture,
    onInspect: vi.fn().mockResolvedValue(undefined),
    onPreview: vi.fn().mockResolvedValue({
      token: 'prv_tok_abc123',
      before: { totalXp: 420, level: 5 },
      after: { totalXp: 418, level: 5 },
    }),
    onApply: vi.fn().mockResolvedValue(undefined),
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

describe('AchievementAdminPanel (U04)', () => {
  it('renders read-only account summary without direct total editing inputs, inspects userId, and explains receipt-only add contract', async () => {
    const onInspect = vi.fn().mockResolvedValue(undefined);
    dom = await mount(<AchievementAdminPanel {...makeProps({ onInspect })} />);

    // Summary shows read-only metrics and never exposes totalXp/level/freeze inputs
    expect(dom.container.textContent).toContain('420 XP');
    expect(dom.container.textContent).toContain('Lv.5');
    expect(dom.container.textContent).toContain(
      'Bổ sung tại nguồn (add): chỉ hỗ trợ cho biên nhận (receipt)',
    );
    expect(dom.container.textContent).toContain('Source Receipt ID');
    expect(dom.container.textContent).toContain('pending/error');
    expect(dom.container.textContent).toContain('không hỗ trợ add');
    expect(dom.container.querySelector('input[name="totalXp"]')).toBeNull();

    const addRadio = dom.container.querySelector<HTMLInputElement>(
      'input[name="action"][value="add"]',
    );
    expect(addRadio).not.toBeNull();
    expect(addRadio!.disabled).toBe(false);

    // Inspect lookup invokes onInspect with trimmed userId
    const inspectInput = dom.container.querySelector<HTMLInputElement>(
      'input[name="inspectUserId"]',
    )!;
    await setInputValue(inspectInput, '  usr_target_99  ');
    const inspectBtn = [...dom.container.querySelectorAll<HTMLButtonElement>('button')].find(
      (btn) => btn.textContent?.includes('Tra cứu tài khoản'),
    )!;
    await click(inspectBtn);

    expect(onInspect).toHaveBeenCalledTimes(1);
    expect(onInspect).toHaveBeenCalledWith('usr_target_99');
  });

  it('allows add for receipt with Source Receipt ID and required reason, but disables add and resets action for time', async () => {
    const onPreview = vi.fn().mockResolvedValue({
      token: 'prv_tok_add_receipt',
      before: { totalXp: 420, level: 5 },
      after: { totalXp: 430, level: 5 },
    });
    const onApply = vi.fn().mockResolvedValue(undefined);

    dom = await mount(
      <AchievementAdminPanel {...makeProps({ onPreview, onApply })} />,
    );

    const addRadio = dom.container.querySelector<HTMLInputElement>(
      'input[name="action"][value="add"]',
    )!;
    const timeRadio = dom.container.querySelector<HTMLInputElement>(
      'input[name="objectKind"][value="time"]',
    )!;
    const receiptRadio = dom.container.querySelector<HTMLInputElement>(
      'input[name="objectKind"][value="receipt"]',
    )!;
    const objectIdInput = dom.container.querySelector<HTMLInputElement>(
      'input[name="objectId"]',
    )!;
    const reasonInput = dom.container.querySelector<HTMLTextAreaElement>(
      'textarea[name="reason"]',
    )!;
    const previewBtn = [...dom.container.querySelectorAll<HTMLButtonElement>('button')].find(
      (btn) => btn.textContent?.includes('Xem trước ảnh hưởng'),
    )!;
    const applyBtn = [...dom.container.querySelectorAll<HTMLButtonElement>('button')].find(
      (btn) => btn.textContent?.includes('Áp dụng điều chỉnh'),
    )!;

    // Select add while objectKind is receipt -> helper explains Source Receipt ID requirement
    await click(addRadio);
    expect(addRadio.checked).toBe(true);
    expect(dom.container.textContent).toContain('Mã biên nhận nguồn (Source Receipt ID)');

    // Missing source receipt ID still blocks preview
    await click(previewBtn);
    expect(onPreview).not.toHaveBeenCalled();
    expect(dom.container.querySelector('[role="alert"]')?.textContent).toContain(
      'Source Receipt ID',
    );

    // Fill source receipt ID + reason -> preview & apply succeed with action: 'add'
    await setInputValue(objectIdInput, 'rcpt_pending_77');
    await setTextareaValue(reasonInput, 'Khôi phục phân bổ bị thiếu từ biên nhận pending #77');
    await click(previewBtn);

    expect(onPreview).toHaveBeenCalledTimes(1);
    expect(onPreview).toHaveBeenCalledWith({
      subjectId: 'usr_learner_42',
      objectKind: 'receipt',
      objectId: 'rcpt_pending_77',
      action: 'add',
      reason: 'Khôi phục phân bổ bị thiếu từ biên nhận pending #77',
    });
    expect(applyBtn.disabled).toBe(false);

    // Switching objectKind to time disables add, resets action away from add, and invalidates preview
    await click(timeRadio);
    expect(addRadio.disabled).toBe(true);
    expect(addRadio.checked).toBe(false);
    expect(applyBtn.disabled).toBe(true);

    // Switch back to receipt -> add is re-enabled and can be previewed & applied
    await click(receiptRadio);
    expect(addRadio.disabled).toBe(false);
    await click(addRadio);
    await click(previewBtn);
    await click(applyBtn);
    expect(onApply).toHaveBeenCalledTimes(1);
    expect(onApply).toHaveBeenCalledWith('prv_tok_add_receipt');
  });

  it('cannot apply without a valid preview and requires source ID plus reason before previewing', async () => {
    const onPreview = vi.fn().mockResolvedValue({
      token: 'prv_tok_abc123',
      before: { totalXp: 420 },
      after: { totalXp: 418 },
    });
    const onApply = vi.fn().mockResolvedValue(undefined);

    dom = await mount(
      <AchievementAdminPanel {...makeProps({ onPreview, onApply })} />,
    );

    const previewBtn = [...dom.container.querySelectorAll<HTMLButtonElement>('button')].find(
      (btn) => btn.textContent?.includes('Xem trước ảnh hưởng'),
    )!;
    const applyBtn = [...dom.container.querySelectorAll<HTMLButtonElement>('button')].find(
      (btn) => btn.textContent?.includes('Áp dụng điều chỉnh'),
    )!;

    // Apply must be disabled initially when there is no preview
    expect(applyBtn.disabled).toBe(true);
    await click(applyBtn);
    expect(onApply).not.toHaveBeenCalled();

    // Missing source ID blocks preview
    await click(previewBtn);
    expect(onPreview).not.toHaveBeenCalled();
    expect(dom.container.querySelector('[role="alert"]')?.textContent).toContain(
      'mã nguồn',
    );

    // Fill source ID, still missing reason
    const objectIdInput = dom.container.querySelector<HTMLInputElement>(
      'input[name="objectId"]',
    )!;
    await setInputValue(objectIdInput, 'rcpt_20261209_001');
    await click(previewBtn);
    expect(onPreview).not.toHaveBeenCalled();
    expect(dom.container.querySelector('[role="alert"]')?.textContent).toContain(
      'lý do điều chỉnh',
    );

    // Fill reason -> preview succeeds -> apply enabled -> invokes onApply with token
    const reasonInput = dom.container.querySelector<HTMLTextAreaElement>(
      'textarea[name="reason"]',
    )!;
    await setTextareaValue(reasonInput, 'Xác minh phiếu hỗ trợ #402');
    await click(previewBtn);

    expect(onPreview).toHaveBeenCalledTimes(1);
    expect(onPreview).toHaveBeenCalledWith({
      subjectId: 'usr_learner_42',
      objectKind: 'receipt',
      objectId: 'rcpt_20261209_001',
      action: 'exclude',
      reason: 'Xác minh phiếu hỗ trợ #402',
    });

    expect(dom.container.textContent).toContain('prv_tok_abc123');
    expect(dom.container.textContent).toContain('418');
    expect(applyBtn.disabled).toBe(false);

    await click(applyBtn);
    expect(onApply).toHaveBeenCalledTimes(1);
    expect(onApply).toHaveBeenCalledWith('prv_tok_abc123');
  });

  it('invalidates preview immediately when any form field changes and blocks apply until previewed again', async () => {
    const onPreview = vi.fn().mockResolvedValue({
      token: 'prv_tok_valid_1',
      before: { activeMs: 5_400_000 },
      after: { activeMs: 4_800_000 },
    });
    const onApply = vi.fn().mockResolvedValue(undefined);

    dom = await mount(
      <AchievementAdminPanel {...makeProps({ onPreview, onApply })} />,
    );

    const objectIdInput = dom.container.querySelector<HTMLInputElement>(
      'input[name="objectId"]',
    )!;
    const reasonInput = dom.container.querySelector<HTMLTextAreaElement>(
      'textarea[name="reason"]',
    )!;
    const previewBtn = [...dom.container.querySelectorAll<HTMLButtonElement>('button')].find(
      (btn) => btn.textContent?.includes('Xem trước ảnh hưởng'),
    )!;
    const applyBtn = [...dom.container.querySelectorAll<HTMLButtonElement>('button')].find(
      (btn) => btn.textContent?.includes('Áp dụng điều chỉnh'),
    )!;

    await setInputValue(objectIdInput, 'seg_20261209_07');
    await setTextareaValue(reasonInput, 'Loại đoạn thời gian không hợp lệ');
    const timeRadio = dom.container.querySelector<HTMLInputElement>(
      'input[name="objectKind"][value="time"]',
    )!;
    await click(timeRadio);

    await click(previewBtn);
    expect(applyBtn.disabled).toBe(false);

    // Edit reason after preview -> preview must be invalidated immediately
    await setTextareaValue(reasonInput, 'Loại đoạn thời gian không hợp lệ (đã bổ sung mã phiếu)');
    expect(applyBtn.disabled).toBe(true);
    expect(dom.container.textContent).toContain('không còn hiệu lực');

    await click(applyBtn);
    expect(onApply).not.toHaveBeenCalled();
  });

  it('invalidates preview on apply conflict and requires re-preview while retaining form inputs', async () => {
    const conflictErr = Object.assign(new Error('VERSION_CONFLICT'), {
      code: 'VERSION_CONFLICT',
    });
    const onPreview = vi
      .fn()
      .mockResolvedValueOnce({
        token: 'prv_tok_stale',
        before: { totalXp: 420 },
        after: { totalXp: 419 },
      })
      .mockResolvedValueOnce({
        token: 'prv_tok_fresh',
        before: { totalXp: 421 },
        after: { totalXp: 420 },
      });
    const onApply = vi
      .fn()
      .mockRejectedValueOnce(conflictErr)
      .mockResolvedValueOnce(undefined);

    dom = await mount(
      <AchievementAdminPanel {...makeProps({ onPreview, onApply })} />,
    );

    const objectIdInput = dom.container.querySelector<HTMLInputElement>(
      'input[name="objectId"]',
    )!;
    const reasonInput = dom.container.querySelector<HTMLTextAreaElement>(
      'textarea[name="reason"]',
    )!;
    const previewBtn = [...dom.container.querySelectorAll<HTMLButtonElement>('button')].find(
      (btn) => btn.textContent?.includes('Xem trước ảnh hưởng'),
    )!;
    const applyBtn = [...dom.container.querySelectorAll<HTMLButtonElement>('button')].find(
      (btn) => btn.textContent?.includes('Áp dụng điều chỉnh'),
    )!;

    await setInputValue(objectIdInput, 'rcpt_88');
    await setTextareaValue(reasonInput, 'Điều chỉnh biên nhận trùng');

    await click(previewBtn);
    expect(applyBtn.disabled).toBe(false);

    // First apply hits conflict -> preview is invalidated, Apply disabled, inputs preserved
    await click(applyBtn);
    expect(onApply).toHaveBeenCalledWith('prv_tok_stale');
    expect(applyBtn.disabled).toBe(true);
    expect(objectIdInput.value).toBe('rcpt_88');
    expect(reasonInput.value).toBe('Điều chỉnh biên nhận trùng');
    expect(dom.container.querySelector('[role="alert"]')?.textContent).toContain(
      'Xem trước ảnh hưởng',
    );

    // Re-preview obtains fresh token and allows apply
    await click(previewBtn);
    expect(applyBtn.disabled).toBe(false);
    await click(applyBtn);
    expect(onApply).toHaveBeenLastCalledWith('prv_tok_fresh');
  });
});

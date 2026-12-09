// @vitest-environment jsdom
import { act, type ReactNode } from 'react';
import { createRoot } from 'react-dom/client';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';

import {
  LearningPrivacySettings,
  type LearningPrivacySettingsProps,
  type LearningPrivacyValue,
} from './LearningPrivacySettings';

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

const defaultOffValue: LearningPrivacyValue = {
  version: 3,
  leaderboard: false,
  hall: false,
  activity: false,
  profile: false,
};

function makeProps(
  overrides: Partial<LearningPrivacySettingsProps> = {},
): LearningPrivacySettingsProps {
  return {
    value: defaultOffValue,
    loading: false,
    error: null,
    onSave: vi.fn().mockResolvedValue(undefined),
    onReload: vi.fn(),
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

describe('LearningPrivacySettings (U04)', () => {
  it('hides privacy switches when value is null during loading or error and exposes explicit reload', async () => {
    const onReload = vi.fn();
    dom = await mount(
      <LearningPrivacySettings
        {...makeProps({
          value: null,
          loading: true,
          error: null,
          onReload,
        })}
      />,
    );

    expect(dom.container.querySelectorAll('[role="switch"]')).toHaveLength(0);
    expect(dom.container.textContent).toContain('Đang tải cài đặt quyền riêng tư');

    await dom.render(
      <LearningPrivacySettings
        {...makeProps({
          value: null,
          loading: false,
          error: 'Không thể kết nối máy chủ.',
          onReload,
        })}
      />,
    );

    expect(dom.container.querySelectorAll('[role="switch"]')).toHaveLength(0);
    expect(dom.container.querySelector('[role="alert"]')?.textContent).toContain(
      'Không thể kết nối máy chủ.',
    );

    const reloadBtn = [...dom.container.querySelectorAll<HTMLButtonElement>('button')].find(
      (btn) => btn.textContent?.includes('Tải lại'),
    );
    expect(reloadBtn).toBeDefined();
    await click(reloadBtn!);
    expect(onReload).toHaveBeenCalledTimes(1);
  });

  it('renders four independent default-off switches and toggling one does not mutate others or call onSave until explicit Save', async () => {
    const onSave = vi.fn().mockResolvedValue(undefined);
    dom = await mount(
      <LearningPrivacySettings
        {...makeProps({
          value: defaultOffValue,
          onSave,
        })}
      />,
    );

    const switches = [
      ...dom.container.querySelectorAll<HTMLInputElement>('input[role="switch"]'),
    ];
    expect(switches).toHaveLength(4);
    expect(switches.map((s) => s.name)).toEqual([
      'leaderboard',
      'hall',
      'activity',
      'profile',
    ]);
    expect(switches.every((s) => s.checked === false)).toBe(true);

    // Toggle only "profile" — other 3 remain false and onSave is not called merely by selection
    const profileSwitch = switches.find((s) => s.name === 'profile')!;
    await click(profileSwitch);

    expect(profileSwitch.checked).toBe(true);
    expect(switches.find((s) => s.name === 'leaderboard')!.checked).toBe(false);
    expect(switches.find((s) => s.name === 'hall')!.checked).toBe(false);
    expect(switches.find((s) => s.name === 'activity')!.checked).toBe(false);
    expect(onSave).not.toHaveBeenCalled();

    // Explicit Save sends only changed patch with expectedVersion
    const saveBtn = dom.container.querySelector<HTMLButtonElement>('button[type="submit"]')!;
    expect(saveBtn.disabled).toBe(false);
    await click(saveBtn);

    expect(onSave).toHaveBeenCalledTimes(1);
    expect(onSave).toHaveBeenCalledWith({ profile: true }, 3);
  });

  it('retains dirty draft on version conflict and provides explicit reload action', async () => {
    const conflictError = Object.assign(new Error('VERSION_CONFLICT'), {
      code: 'VERSION_CONFLICT',
    });
    const onSave = vi.fn().mockRejectedValue(conflictError);
    const onReload = vi.fn();

    dom = await mount(
      <LearningPrivacySettings
        {...makeProps({
          value: defaultOffValue,
          onSave,
          onReload,
        })}
      />,
    );

    const hallSwitch = dom.container.querySelector<HTMLInputElement>(
      'input[role="switch"][name="hall"]',
    )!;
    const leaderboardSwitch = dom.container.querySelector<HTMLInputElement>(
      'input[role="switch"][name="leaderboard"]',
    )!;

    await click(hallSwitch);
    await click(leaderboardSwitch);

    const saveBtn = dom.container.querySelector<HTMLButtonElement>('button[type="submit"]')!;
    await click(saveBtn);

    expect(onSave).toHaveBeenCalledWith({ leaderboard: true, hall: true }, 3);
    // Dirty draft must remain intact after conflict
    expect(hallSwitch.checked).toBe(true);
    expect(leaderboardSwitch.checked).toBe(true);

    const alert = dom.container.querySelector('[role="alert"]');
    expect(alert?.textContent).toContain('Xung đột phiên bản');

    const reloadBtn = [...dom.container.querySelectorAll<HTMLButtonElement>('button')].find(
      (btn) => btn.textContent?.includes('Tải lại phiên bản mới'),
    );
    expect(reloadBtn).toBeDefined();
    await click(reloadBtn!);
    expect(onReload).toHaveBeenCalledTimes(1);
  });

  it('invokes onSave with all four permissions set to false on Revoke All', async () => {
    const onSave = vi.fn().mockResolvedValue(undefined);
    dom = await mount(
      <LearningPrivacySettings
        {...makeProps({
          value: {
            version: 7,
            leaderboard: true,
            hall: true,
            activity: false,
            profile: true,
          },
          onSave,
        })}
      />,
    );

    const revokeBtn = [...dom.container.querySelectorAll<HTMLButtonElement>('button')].find(
      (btn) => btn.textContent?.includes('Thu hồi tất cả'),
    );
    expect(revokeBtn).toBeDefined();
    await click(revokeBtn!);

    expect(onSave).toHaveBeenCalledTimes(1);
    expect(onSave).toHaveBeenCalledWith(
      {
        leaderboard: false,
        hall: false,
        activity: false,
        profile: false,
      },
      7,
    );

    const switches = [
      ...dom.container.querySelectorAll<HTMLInputElement>('input[role="switch"]'),
    ];
    expect(switches.every((s) => s.checked === false)).toBe(true);
  });
});

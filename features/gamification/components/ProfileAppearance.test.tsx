// @vitest-environment jsdom
import { act, type ReactNode } from 'react';
import { createRoot } from 'react-dom/client';
import gsap from 'gsap';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';

import {
  profileAppearanceAllUnlockedFixture,
  profileAppearanceFixture,
} from '../__fixtures__/personalProgress.fixtures';
import { ProfileAppearance } from './ProfileAppearance';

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

let dom: Awaited<ReturnType<typeof mount>> | null = null;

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

describe('ProfileAppearance (U03)', () => {
  it('respects existing Level 5 choice even when Level 20 is unlocked, disables unavailable 50/100 options, and has no public toggle', async () => {
    dom = await mount(
      <ProfileAppearance
        data={profileAppearanceFixture}
        onSave={vi.fn().mockResolvedValue(undefined)}
      />,
    );

    const text = dom.container.textContent ?? '';
    expect(text).toContain('Khởi sắc');
    expect(text).toContain('Bền bước');
    expect(text).toContain('Vững nhịp');
    expect(text).toContain('Đường dài');
    // No public setting toggle
    expect(text).not.toMatch(/công khai hồ sơ|hiển thị công khai/i);

    const frame5 = dom.container.querySelector<HTMLInputElement>(
      'input[name="avatarFrame"][value="5"]',
    )!;
    const frame20 = dom.container.querySelector<HTMLInputElement>(
      'input[name="avatarFrame"][value="20"]',
    )!;
    const frame50 = dom.container.querySelector<HTMLInputElement>(
      'input[name="avatarFrame"][value="50"]',
    )!;
    const frame100 = dom.container.querySelector<HTMLInputElement>(
      'input[name="avatarFrame"][value="100"]',
    )!;

    // Keeps existing Level 5 choice instead of auto-upgrading to 20
    expect(frame5.checked).toBe(true);
    expect(frame20.checked).toBe(false);
    expect(frame20.disabled).toBe(false);
    // Unavailable frames/titles are locked
    expect(frame50.disabled).toBe(true);
    expect(frame100.disabled).toBe(true);

    const title50 = dom.container.querySelector<HTMLInputElement>(
      'input[name="titleLevel"][value="50"]',
    )!;
    expect(title50.disabled).toBe(true);
  });

  it('saves selected frame, optional title, and celebration toggle, and preserves draft on error', async () => {
    const onSave = vi
      .fn()
      .mockRejectedValueOnce(new Error('Lỗi lưu tùy chỉnh'))
      .mockResolvedValueOnce(undefined);

    dom = await mount(
      <ProfileAppearance
        data={profileAppearanceAllUnlockedFixture}
        onSave={onSave}
      />,
    );

    const frameNone = dom.container.querySelector<HTMLInputElement>(
      'input[name="avatarFrame"][value="none"]',
    )!;
    const title20 = dom.container.querySelector<HTMLInputElement>(
      'input[name="titleLevel"][value="20"]',
    )!;
    const celebrationSwitch = dom.container.querySelector<HTMLInputElement>(
      'input[role="switch"]',
    )!;

    await click(frameNone);
    await click(title20);
    await click(celebrationSwitch);

    const saveBtn = dom.container.querySelector<HTMLButtonElement>('button[type="submit"]')!;
    await click(saveBtn);

    expect(onSave).toHaveBeenNthCalledWith(1, {
      avatarFrame: null,
      titleLevel: 20,
      celebrationEnabled: true,
    });
    // Error shown and draft preserved
    expect(dom.container.querySelector('[role="alert"]')?.textContent).toContain(
      'Lỗi lưu tùy chỉnh',
    );
    expect(frameNone.checked).toBe(true);
    expect(title20.checked).toBe(true);
    expect(celebrationSwitch.checked).toBe(true);

    // Retry succeeds
    await click(saveBtn);
    expect(onSave).toHaveBeenCalledTimes(2);
    expect(dom.container.querySelector('[role="status"]')?.textContent).toContain(
      'Đã lưu tùy chỉnh hiển thị cá nhân',
    );
  });

  it('respects prefers-reduced-motion on mount, frame switch, and save without resetting draft state', async () => {
    stubReducedMotion(true);
    const fromToSpy = vi.spyOn(gsap, 'fromTo');
    const onSave = vi.fn().mockResolvedValue(undefined);

    dom = await mount(
      <ProfileAppearance
        data={profileAppearanceAllUnlockedFixture}
        onSave={onSave}
      />,
    );

    expect(dom.container.querySelector('section')?.getAttribute('data-reduced-motion')).toBe('true');

    const frame50 = dom.container.querySelector<HTMLInputElement>(
      'input[name="avatarFrame"][value="50"]',
    )!;
    await click(frame50);
    expect(frame50.checked).toBe(true);
    expect(
      dom.container.querySelector('[data-preview-frame]')?.getAttribute('data-preview-frame'),
    ).toBe('50');

    const saveBtn = dom.container.querySelector<HTMLButtonElement>('button[type="submit"]')!;
    await click(saveBtn);

    expect(fromToSpy).not.toHaveBeenCalled();
    expect(frame50.checked).toBe(true);
    expect(dom.container.querySelector('[role="status"]')?.textContent).toContain(
      'Đã lưu tùy chỉnh hiển thị cá nhân',
    );
  });
});

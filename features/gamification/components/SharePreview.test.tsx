// @vitest-environment jsdom
import { act, type ReactNode } from 'react';
import { createRoot } from 'react-dom/client';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';

import { SharePreview, type SharePreviewProps } from './SharePreview';
import {
  sharePreviewSensitiveFixture,
  sharePreviewStandardFixture,
} from './__fixtures__/community.fixtures';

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

function makeProps(overrides: Partial<SharePreviewProps> = {}): SharePreviewProps {
  return {
    data: sharePreviewStandardFixture,
    loading: false,
    error: null,
    onPublish: vi.fn().mockResolvedValue(undefined),
    onCancel: vi.fn(),
    onRetry: vi.fn(),
    accessExpired: false,
    ...overrides,
  };
}

let dom: Awaited<ReturnType<typeof mount>> | null = null;

beforeEach(() => {
  vi.stubGlobal('IS_REACT_ACT_ENVIRONMENT', true);
  stubReducedMotion(true);
});

afterEach(async () => {
  if (dom) {
    await dom.unmount();
    dom = null;
  }
  vi.restoreAllMocks();
  vi.unstubAllGlobals();
});

describe('SharePreview (U05)', () => {
  it('never auto-publishes on mount and waits for server ACK before showing success', async () => {
    let resolvePublish!: () => void;
    const onPublish = vi.fn(
      () =>
        new Promise<void>((resolve) => {
          resolvePublish = resolve;
        }),
    );

    dom = await mount(<SharePreview {...makeProps({ onPublish })} />);

    expect(onPublish).not.toHaveBeenCalled();
    expect(dom.container.textContent).toContain('Chia sẻ không cộng thêm XP');

    const publishBtn = [...dom.container.querySelectorAll<HTMLButtonElement>('button')].find(
      (btn) => btn.textContent?.includes('Xác nhận chia sẻ'),
    );
    expect(publishBtn?.disabled).toBe(false);

    await click(publishBtn!);
    expect(onPublish).toHaveBeenCalledWith(sharePreviewStandardFixture);
    // Before ACK: must show pending state and NO success message
    expect(dom.container.textContent).toContain('Đang đăng chia sẻ...');
    expect(dom.container.textContent).not.toContain('Đã chia sẻ thành công');

    await act(async () => {
      resolvePublish();
    });

    expect(dom.container.textContent).toContain('Đã chia sẻ thành công');
  });

  it('requires explicit checkbox acknowledgment for sensitive previews and preserves preview on publish failure', async () => {
    const onPublish = vi.fn().mockRejectedValueOnce(new Error('Phiên bản quyền riêng tư đã thay đổi.'));
    dom = await mount(
      <SharePreview
        {...makeProps({
          data: sharePreviewSensitiveFixture,
          onPublish,
        })}
      />,
    );

    const publishBtn = [...dom.container.querySelectorAll<HTMLButtonElement>('button')].find(
      (btn) => btn.textContent?.includes('Xác nhận chia sẻ'),
    )!;
    expect(publishBtn.disabled).toBe(true);

    const checkbox = dom.container.querySelector<HTMLInputElement>('input[type="checkbox"]')!;
    expect(checkbox).not.toBeNull();
    expect(checkbox.checked).toBe(false);

    await click(checkbox);
    expect(checkbox.checked).toBe(true);
    expect(publishBtn.disabled).toBe(false);

    await click(publishBtn);
    expect(onPublish).toHaveBeenCalledTimes(1);
    expect(dom.container.querySelector('[role="alert"]')?.textContent).toContain(
      'Phiên bản quyền riêng tư đã thay đổi.',
    );
    expect(dom.container.textContent).not.toContain('Đã chia sẻ thành công');
    // Preview card and acknowledgment preserved for retry
    expect(dom.container.querySelector('[data-share-preview-card]')).not.toBeNull();
    expect(checkbox.checked).toBe(true);
  });

  it('hides preview card when accessExpired or error is present', async () => {
    dom = await mount(<SharePreview {...makeProps({ accessExpired: true })} />);
    expect(dom.container.querySelector('[data-share-preview-card]')).toBeNull();
    expect(dom.container.textContent).toContain('Phiên xem trước đã hết hạn');

    await dom.render(
      <SharePreview
        {...makeProps({
          accessExpired: false,
          error: 'Không thể tải dữ liệu xem trước.',
        })}
      />,
    );
    expect(dom.container.querySelector('[data-share-preview-card]')).toBeNull();
    expect(dom.container.querySelector('[role="alert"]')?.textContent).toContain(
      'Không thể tải dữ liệu xem trước.',
    );
  });
});

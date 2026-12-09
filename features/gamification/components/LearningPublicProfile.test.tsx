// @vitest-environment jsdom
import { act, type ReactNode } from 'react';
import { createRoot } from 'react-dom/client';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';

import {
  LearningPublicProfile,
  type LearningPublicProfileProps,
} from './LearningPublicProfile';
import {
  publicProfileFullFixture,
  publicProfileMinimalFixture,
  publicProfileOverflowBadgesFixture,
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

function makeProps(
  overrides: Partial<LearningPublicProfileProps> = {},
): LearningPublicProfileProps {
  return {
    data: publicProfileFullFixture,
    loading: false,
    error: null,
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

describe('LearningPublicProfile (U05)', () => {
  it('renders initials fallback without external placeholder images, plus selected frame and title', async () => {
    dom = await mount(<LearningPublicProfile {...makeProps()} />);

    expect(dom.container.querySelectorAll('img')).toHaveLength(0);
    expect(dom.container.querySelector('[data-avatar-initials]')?.textContent).toBe('MA');
    expect(dom.container.querySelector('[data-avatar-frame]')?.getAttribute('data-avatar-frame')).toBe(
      '20',
    );
    expect(dom.container.querySelector('[data-profile-title]')?.textContent).toContain('Bền bước');
    expect(dom.container.querySelectorAll('[data-featured-badge]')).toHaveLength(3);
  });

  it('strictly caps featured badges to at most 3 even when payload contains more', async () => {
    dom = await mount(
      <LearningPublicProfile
        {...makeProps({ data: publicProfileOverflowBadgesFixture })}
      />,
    );

    const badges = dom.container.querySelectorAll('[data-featured-badge]');
    expect(badges).toHaveLength(3);
    expect(dom.container.textContent).toContain('Huy hiệu nổi bật (3/3)');
    expect(dom.container.textContent).not.toContain('Từng từ một');
    expect(dom.container.textContent).not.toContain('Người đồng hành đầu tiên');
  });

  it('handles minimal profile (no frame, no title, no badges) and hides identity on accessExpired or error', async () => {
    dom = await mount(
      <LearningPublicProfile {...makeProps({ data: publicProfileMinimalFixture })} />,
    );
    expect(dom.container.querySelector('[data-profile-title]')).toBeNull();
    expect(dom.container.textContent).toContain('Người học chưa trưng bày huy hiệu nổi bật.');

    await dom.render(
      <LearningPublicProfile
        {...makeProps({
          data: publicProfileFullFixture,
          accessExpired: true,
        })}
      />,
    );
    expect(dom.container.textContent).not.toContain('Minh Anh');
    expect(dom.container.textContent).toContain('Hồ sơ công khai hiện không khả dụng');

    await dom.render(
      <LearningPublicProfile
        {...makeProps({
          data: publicProfileFullFixture,
          accessExpired: false,
          error: 'Không thể tải hồ sơ.',
        })}
      />,
    );
    expect(dom.container.textContent).not.toContain('Minh Anh');
    expect(dom.container.querySelector('[role="alert"]')?.textContent).toContain(
      'Không thể tải hồ sơ.',
    );
  });
});

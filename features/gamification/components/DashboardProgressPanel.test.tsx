// @vitest-environment jsdom
import { afterEach, describe, expect, it, vi } from 'vitest';

// GSAP ScrollTrigger reads matchMedia while the module loads.
vi.hoisted(() => {
  (globalThis as Record<string, unknown>).matchMedia = () => ({
    matches: false, media: '', onchange: null, addEventListener() {}, removeEventListener() {},
    addListener() {}, removeListener() {}, dispatchEvent: () => false,
  });
});
import { act } from 'react';
import { createRoot } from 'react-dom/client';
import { DashboardProgressPanel } from './DashboardProgressPanel';
import { loadedPersonalProgressFixture } from '../__fixtures__/personalProgress.fixtures';

vi.mock('@/lib/supabase/client', () => ({ createClient: () => ({}) }));

const OWNER = '11111111-1111-4111-8111-111111111111';

function mockFetch(ok: boolean, body: unknown) {
  vi.stubGlobal('fetch', vi.fn(async () => ({ ok, json: async () => body })));
}
function stubMatchMedia() {
  vi.stubGlobal('matchMedia', vi.fn().mockImplementation((query: string) => ({
    matches: false, media: query, onchange: null, addEventListener: vi.fn(), removeEventListener: vi.fn(),
    addListener: vi.fn(), removeListener: vi.fn(), dispatchEvent: vi.fn(),
  })));
}

let container: HTMLDivElement;
let root: ReturnType<typeof createRoot>;
async function mount() {
  container = document.createElement('div');
  document.body.append(container);
  root = createRoot(container);
  await act(async () => root.render(<DashboardProgressPanel userId={OWNER} />));
  await act(async () => { await new Promise(resolve => setTimeout(resolve, 20)); });
}

afterEach(async () => {
  await act(async () => root.unmount());
  container.remove();
  vi.unstubAllGlobals();
});

describe('DashboardProgressPanel', () => {
  it('shows the period tabs, goals and detail link from the personal service', async () => {
    stubMatchMedia();
    mockFetch(true, { ownerId: OWNER, data: { ...loadedPersonalProgressFixture, period: 'day' } });
    await mount();
    expect(container.querySelector('h2')?.textContent).toBe('Tiến độ học tập');
    expect(container.textContent).toContain('Mục tiêu ngày');
    const pressed = [...container.querySelectorAll('button[aria-pressed="true"]')].map(b => b.textContent);
    expect(pressed).toEqual(['Hôm nay']);
    expect(container.querySelector('a[href="/app/progress"]')).not.toBeNull();
  });

  it('shows a retryable error and no invented numbers when the request fails', async () => {
    stubMatchMedia();
    mockFetch(false, { error: 'SERVER' });
    await mount();
    expect(container.querySelector('[role="alert"]')).not.toBeNull();
    expect(container.textContent).toContain('Thử lại');
    expect(container.querySelector('dl')).toBeNull();
  });

  it('renders nothing when access is no longer granted', async () => {
    stubMatchMedia();
    mockFetch(false, { error: 'FORBIDDEN' });
    await mount();
    expect(container.querySelector('section')).toBeNull();
  });
});

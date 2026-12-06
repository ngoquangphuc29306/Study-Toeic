// @vitest-environment jsdom
import { act } from 'react';
import { beforeEach, expect, it, vi } from 'vitest';
import { mount } from '../../../synonym-practice/components/test-utils/dom';
import { ToeicSplitPaneLayout } from './ToeicSplitPaneLayout';

beforeEach(() => {
  window.localStorage.clear();
});

it('renders centered single-column layout without separator when hasLeftContent is false', async () => {
  vi.stubGlobal('IS_REACT_ACT_ENVIRONMENT', true);
  const dom = await mount(
    <ToeicSplitPaneLayout
      hasLeftContent={false}
      desktopHeightClass="lg:h-[calc(100dvh-8.25rem)]"
      left={<div data-left>Left passage</div>}
      right={<div data-right>Right question</div>}
    />,
  );
  try {
    expect(dom.container.querySelector('[role="separator"]')).toBeNull();
    expect(dom.container.querySelector('[data-left]')).toBeNull();
    expect(dom.container.querySelector('[data-right]')?.textContent).toBe('Right question');
    expect(dom.container.firstElementChild?.className).toContain('max-w-3xl');
  } finally {
    await dom.unmount();
    vi.unstubAllGlobals();
  }
});

it('renders split pane with keyboard-resizable separator clamped between 32 and 68', async () => {
  vi.stubGlobal('IS_REACT_ACT_ENVIRONMENT', true);
  const dom = await mount(
    <ToeicSplitPaneLayout
      hasLeftContent={true}
      desktopHeightClass="lg:h-[calc(100dvh-12.5rem)]"
      left={<div data-left>Left passage</div>}
      right={<div data-right>Right question</div>}
    />,
  );
  try {
    const sep = dom.container.querySelector<HTMLElement>('[role="separator"]')!;
    expect(sep).toBeTruthy();
    expect(sep.getAttribute('aria-valuenow')).toBe('55');

    await act(async () => {
      sep.dispatchEvent(new KeyboardEvent('keydown', { key: 'ArrowLeft', bubbles: true }));
    });
    expect(sep.getAttribute('aria-valuenow')).toBe('52');
    expect(window.localStorage.getItem('toeic.workspace.splitRatio')).toBe('52');

    await act(async () => {
      sep.dispatchEvent(new KeyboardEvent('keydown', { key: 'Home', bubbles: true }));
    });
    expect(sep.getAttribute('aria-valuenow')).toBe('32');

    await act(async () => {
      sep.dispatchEvent(new KeyboardEvent('keydown', { key: 'End', bubbles: true }));
    });
    expect(sep.getAttribute('aria-valuenow')).toBe('68');
  } finally {
    await dom.unmount();
    vi.unstubAllGlobals();
  }
});

it('clamps out-of-range and falls back on corrupted localStorage values', async () => {
  vi.stubGlobal('IS_REACT_ACT_ENVIRONMENT', true);
  window.localStorage.setItem('toeic.workspace.splitRatio', '999');
  const dom1 = await mount(
    <ToeicSplitPaneLayout
      hasLeftContent={true}
      desktopHeightClass="lg:h-[calc(100dvh-12.5rem)]"
      left={<div>Left</div>}
      right={<div>Right</div>}
    />,
  );
  try {
    expect(dom1.container.querySelector('[role="separator"]')?.getAttribute('aria-valuenow')).toBe('68');
  } finally {
    await dom1.unmount();
  }

  window.localStorage.setItem('toeic.workspace.splitRatio', '   ');
  const dom2 = await mount(
    <ToeicSplitPaneLayout
      hasLeftContent={true}
      desktopHeightClass="lg:h-[calc(100dvh-12.5rem)]"
      left={<div>Left</div>}
      right={<div>Right</div>}
    />,
  );
  try {
    expect(dom2.container.querySelector('[role="separator"]')?.getAttribute('aria-valuenow')).toBe('55');
  } finally {
    await dom2.unmount();
    vi.unstubAllGlobals();
  }
});

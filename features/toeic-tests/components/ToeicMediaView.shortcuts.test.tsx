// @vitest-environment jsdom
import { act } from 'react';
import { expect, it, vi } from 'vitest';
import { mount } from '../../synonym-practice/components/test-utils/dom';
import { ToeicMediaView } from './ToeicMediaView';

it('renders height-preserving skeleton while audio is loading', async () => {
  vi.stubGlobal('IS_REACT_ACT_ENVIRONMENT', true);
  const mediaClient = {
    get: vi.fn(() => new Promise<never>(() => {})),
    clear: vi.fn(),
  };
  const dom = await mount(
    <ToeicMediaView
      testId="t1"
      path="audio/q1.mp3"
      kind="audio"
      mode="practice"
      part={3}
      mediaClient={mediaClient}
    />,
  );
  try {
    const skeleton = dom.container.querySelector('[data-toeic-media-skeleton="audio"]');
    expect(skeleton).toBeTruthy();
    expect(skeleton!.className).toContain('animate-pulse');
  } finally {
    await dom.unmount();
    vi.unstubAllGlobals();
  }
});

it('handles Space, [, ], and 0 shortcuts in Practice audio and ignores bare Control/Shift or textarea focus', async () => {
  vi.stubGlobal('IS_REACT_ACT_ENVIRONMENT', true);
  const playSpy = vi.spyOn(HTMLMediaElement.prototype, 'play').mockResolvedValue(undefined);
  const pauseSpy = vi.spyOn(HTMLMediaElement.prototype, 'pause').mockImplementation(() => {});
  const mediaClient = {
    get: vi.fn().mockResolvedValue({
      path: 'audio/q1.mp3',
      signedUrl: 'https://example.com/q1.mp3',
      expiresAt: new Date(Date.now() + 60000).toISOString(),
    }),
    clear: vi.fn(),
  };
  const dom = await mount(
    <>
      <ToeicMediaView
        testId="t1"
        path="audio/q1.mp3"
        kind="audio"
        mode="practice"
        part={3}
        mediaClient={mediaClient}
      />
      <textarea data-note-input />
    </>,
  );
  try {
    await act(async () => {
      await Promise.resolve();
      await Promise.resolve();
    });
    const audio = dom.container.querySelector('audio')!;
    expect(audio).toBeTruthy();
    Object.defineProperty(audio, 'duration', { value: 60, configurable: true });
    audio.currentTime = 10;

    await act(async () => {
      window.dispatchEvent(new KeyboardEvent('keydown', { key: ' ', code: 'Space', bubbles: true }));
    });
    expect(playSpy).toHaveBeenCalledTimes(1);

    await act(async () => {
      window.dispatchEvent(new KeyboardEvent('keydown', { key: ']', bubbles: true }));
    });
    expect(audio.currentTime).toBe(15);

    await act(async () => {
      window.dispatchEvent(new KeyboardEvent('keydown', { key: '[', bubbles: true }));
    });
    expect(audio.currentTime).toBe(10);

    await act(async () => {
      window.dispatchEvent(new KeyboardEvent('keydown', { key: '0', bubbles: true }));
    });
    expect(audio.currentTime).toBe(0);

    playSpy.mockClear();
    // Bare Control and Shift must no longer toggle or seek
    await act(async () => {
      window.dispatchEvent(new KeyboardEvent('keydown', { key: 'Control', bubbles: true }));
      window.dispatchEvent(new KeyboardEvent('keyup', { key: 'Control', bubbles: true }));
      window.dispatchEvent(new KeyboardEvent('keydown', { key: 'Shift', bubbles: true }));
      window.dispatchEvent(new KeyboardEvent('keyup', { key: 'Shift', bubbles: true }));
    });
    expect(playSpy).not.toHaveBeenCalled();

    // Space inside textarea must be ignored
    const textarea = dom.container.querySelector<HTMLTextAreaElement>('[data-note-input]')!;
    textarea.focus();
    await act(async () => {
      textarea.dispatchEvent(new KeyboardEvent('keydown', { key: ' ', code: 'Space', bubbles: true }));
    });
    expect(playSpy).not.toHaveBeenCalled();
  } finally {
    await dom.unmount();
    playSpy.mockRestore();
    pauseSpy.mockRestore();
    vi.unstubAllGlobals();
  }
});

// @vitest-environment jsdom
import { act } from 'react';
import { expect, it, vi } from 'vitest';
import { mount } from '../../synonym-practice/components/test-utils/dom';
import { useAvatarUrls } from './useAvatarUrls';
const sign = vi.hoisted(() => vi.fn());
vi.mock('../server/avatarUrls', () => ({ signAvatarUrls: sign, invalidateAvatarUrls: vi.fn() }));
it('retries a transient image error once even when the signature URL is unchanged', async () => {
  vi.stubGlobal('IS_REACT_ACT_ENVIRONMENT', true);
  sign.mockResolvedValue({ path: 'https://example.com/avatar' });
  function Avatar() {
    const { resolve, markFailed } = useAvatarUrls(['path']);
    // eslint-disable-next-line @next/next/no-img-element
    return resolve('path') ? <img alt="player" src={resolve('path')} onError={() => markFailed('path')} /> : <span>Initials</span>;
  }
  const dom = await mount(<Avatar />);
  try {
    await act(async () => { dom.container.querySelector('img')!.dispatchEvent(new Event('error')); });
    expect(dom.container.querySelector('img')).not.toBeNull();
    await act(async () => { dom.container.querySelector('img')!.dispatchEvent(new Event('error')); });
    expect(dom.container.textContent).toBe('Initials');
    expect(sign).toHaveBeenCalledTimes(2);
  } finally { await dom.unmount(); vi.unstubAllGlobals(); }
});

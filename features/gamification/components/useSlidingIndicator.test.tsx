// @vitest-environment jsdom
import { afterEach, expect, it, vi } from 'vitest';
import { mount } from '@/features/synonym-practice/components/test-utils/dom';
import { useSlidingIndicator } from './useSlidingIndicator';

function Probe({ active }: { active: string }) {
  const { containerRef, indicatorStyle } = useSlidingIndicator(active);
  return <div ref={containerRef}>
    <button aria-pressed={active === 'first'} data-x="4" data-y="4" data-w="80" data-h="44">First</button>
    <button aria-pressed={active === 'wrapped'} data-x="4" data-y="52" data-w="120" data-h="44">Wrapped</button>
    <span data-indicator="" style={indicatorStyle} />
  </div>;
}
let dom: Awaited<ReturnType<typeof mount>> | undefined;
afterEach(async () => { await dom?.unmount(); dom = undefined; vi.restoreAllMocks(); vi.unstubAllGlobals(); });

it('keeps the highlight on the selected row when a narrow filter group wraps', async () => {
  vi.stubGlobal('IS_REACT_ACT_ENVIRONMENT', true);
  vi.stubGlobal('requestAnimationFrame', vi.fn(() => 1));
  vi.stubGlobal('cancelAnimationFrame', vi.fn());
  for (const [property, field] of [['offsetLeft', 'x'], ['offsetTop', 'y'], ['offsetWidth', 'w'], ['offsetHeight', 'h']] as const)
    vi.spyOn(HTMLElement.prototype, property, 'get').mockImplementation(function (this: HTMLElement) { return Number(this.dataset[field] ?? 0); });
  dom = await mount(<Probe active="first" />);
  await dom.render(<Probe active="wrapped" />);
  const indicator = dom.container.querySelector<HTMLElement>('[data-indicator]')!;
  expect(indicator.style.transform).toMatch(/^translate3d\(4px,\s*52px,\s*0(?:px)?\)$/);
  expect(indicator.style.height).toBe('44px');
  expect(indicator.style.top).toBe('0px');
  expect(indicator.style.bottom).toBe('auto');
});

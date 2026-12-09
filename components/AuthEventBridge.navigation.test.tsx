// @vitest-environment jsdom
import { act } from 'react';
import { afterEach, expect, it, vi } from 'vitest';
import { mount } from '@/features/synonym-practice/components/test-utils/dom';
import { clearNavigationSnapshot, readNavigationSnapshot, saveNavigationSnapshot } from '@/features/gamification/services/navigationSnapshot';
import type { AppCoreData } from '@/services/appDataService';
const mock = vi.hoisted(() => ({ listener: null as null | ((event: string, session: unknown) => void) }));
vi.mock('@/lib/supabase/client', () => ({ createClient: () => ({ auth: { onAuthStateChange: (callback: typeof mock.listener) => {
  mock.listener = callback; return { data: { subscription: { unsubscribe() {} } } };
} } }) }));
import { AuthEventBridge } from './AuthEventBridge';
let dom: Awaited<ReturnType<typeof mount>> | undefined;
afterEach(async () => { await dom?.unmount(); dom = undefined; clearNavigationSnapshot(); vi.unstubAllGlobals(); vi.unstubAllEnvs(); });
it.each(['development', 'production'].flatMap(mode => ['SIGNED_OUT', 'SIGNED_IN'].map(event => [mode, event])))('clears the previous account snapshot in %s on %s even away from the main page', async (mode, event) => {
  vi.stubGlobal('IS_REACT_ACT_ENVIRONMENT', true); vi.stubEnv('NODE_ENV', mode);
  saveNavigationSnapshot('a', {} as AppCoreData, Date.now()); dom = await mount(<AuthEventBridge />);
  await act(async () => mock.listener?.(event, event === 'SIGNED_OUT' ? null : { user: { id: 'b' } }));
  expect(readNavigationSnapshot('a')).toBeNull();
});

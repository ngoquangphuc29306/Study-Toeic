// @vitest-environment jsdom
import { act } from 'react';
import { afterEach, expect, it, vi } from 'vitest';
import { mount } from '@/features/synonym-practice/components/test-utils/dom';
const auth=vi.hoisted(()=>({getUser:vi.fn(),callback:null as null|((event:string,session:unknown)=>void),unsubscribe:vi.fn()}));
vi.mock('@/lib/supabase/client',()=>({createClient:()=>({auth:{getUser:auth.getUser,onAuthStateChange:(callback:typeof auth.callback)=>{auth.callback=callback;return {data:{subscription:{unsubscribe:auth.unsubscribe}}};}}})}));
import { KnowledgeProvider } from './KnowledgeProvider';
let dom:Awaited<ReturnType<typeof mount>>;
afterEach(async()=>{await dom?.unmount();vi.unstubAllGlobals();vi.clearAllMocks();});
it('keeps authorized reading available offline, but clears it on confirmed sign-out',async()=>{
 vi.stubGlobal('IS_REACT_ACT_ENVIRONMENT',true);vi.stubGlobal('fetch',vi.fn().mockRejectedValue(new Error('Offline')));auth.getUser.mockRejectedValue(new Error('Offline'));
 dom=await mount(<KnowledgeProvider ownerId="A"><p>Authorized lesson</p></KnowledgeProvider>);
 expect(dom.container.textContent).toContain('Authorized lesson');
 await act(async()=>auth.callback?.('INITIAL_SESSION',null));expect(dom.container.textContent).toContain('Authorized lesson');
 await act(async()=>auth.callback?.('SIGNED_OUT',null));expect(dom.container.textContent).not.toContain('Authorized lesson');
 expect(dom.container.textContent).toContain('Đăng nhập lại');
});

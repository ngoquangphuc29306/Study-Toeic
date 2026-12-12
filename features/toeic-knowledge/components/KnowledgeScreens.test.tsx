// @vitest-environment jsdom
import { act } from 'react';
import { afterEach, beforeEach, expect, it, vi } from 'vitest';
import { mount } from '@/features/synonym-practice/components/test-utils/dom';
import { KnowledgeContext, type KnowledgeStateContext } from './KnowledgeProvider';
import { KnowledgeLibrary } from './KnowledgeLibrary';
import { KnowledgeReader } from './KnowledgeReader';
import type { KnowledgeArticle } from '../types';
const article:KnowledgeArticle={meta:{id:'article-one',slug:'article-one',aliases:[],title:'Tính từ và trạng từ',description:'Phân biệt từ loại',category:'grammar',kind:'concept',exam:'toeic-lr',parts:[5],skills:[],level:'all',order:1,estimated_minutes:5,status:'published',revision:1,content_origin:'original',related_lessons:[],prerequisites:[],sources:[],last_verified_at:'2026-12-12'},toc:[{id:'first',title:'Lý thuyết',depth:2}],blocks:[{type:'markdown',markdown:'## Lý thuyết {#first}\nNội dung bài học.'}]};
let dom:Awaited<ReturnType<typeof mount>>;const mutate=vi.fn().mockResolvedValue(undefined);
const state=()=>({states:{},loading:false,hasLoaded:true,status:'synced',mutate,refresh:vi.fn(),retry:vi.fn(),conflict:null,acceptRemote:vi.fn()}) as KnowledgeStateContext;
beforeEach(()=>{vi.stubGlobal('IS_REACT_ACT_ENVIRONMENT',true);Element.prototype.scrollIntoView=vi.fn();});
afterEach(async()=>{await dom?.unmount();vi.unstubAllGlobals();vi.clearAllMocks();history.replaceState(null,'','/');});
it('filters without accents and preserves the filter on links; never confuses unavailable state with empty state',async()=>{
 dom=await mount(<KnowledgeContext.Provider value={state()}><KnowledgeLibrary articles={[article.meta]}/></KnowledgeContext.Provider>);
 const search=dom.container.querySelector('input')!;
 await act(async()=>{Object.getOwnPropertyDescriptor(HTMLInputElement.prototype,'value')!.set!.call(search,'tinh tu');search.dispatchEvent(new Event('input',{bubbles:true}));});
 expect(dom.container.querySelector('a')?.href).toContain('article-one');
 await dom.render(<KnowledgeContext.Provider value={{...state(),hasLoaded:false,status:'error'}}><KnowledgeLibrary articles={[article.meta]}/></KnowledgeContext.Provider>);
 expect(dom.container.textContent).toContain('Chưa tải được vị trí đọc');expect(dom.container.textContent).not.toContain('Chưa có bài để đọc tiếp');
 expect([...dom.container.querySelectorAll('button')].find(b=>b.textContent?.startsWith('Yêu thích'))?.disabled).toBe(true);
});
it('reading and scrolling never marks read; only explicit read click does',async()=>{
 dom=await mount(<KnowledgeContext.Provider value={state()}><KnowledgeReader article={article} related={[]}/></KnowledgeContext.Provider>);
 await act(async()=>{window.dispatchEvent(new Event('scroll'));});expect(mutate).not.toHaveBeenCalled();
 const button=[...dom.container.querySelectorAll('button')].find(b=>b.textContent==='Đánh dấu đã đọc')!;
 await act(async()=>button.click());expect(mutate).toHaveBeenCalledWith({action:'read',articleId:'article-one',value:true,revision:1});
 expect(dom.container.querySelector('#first')).not.toBeNull();
});

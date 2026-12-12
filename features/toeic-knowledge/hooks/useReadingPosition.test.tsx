// @vitest-environment jsdom
import { act, StrictMode } from 'react';
import { beforeEach, afterEach, expect, it, vi } from 'vitest';
import { mount } from '@/features/synonym-practice/components/test-utils/dom';
import { useReadingPosition } from './useReadingPosition';
import type { KnowledgeUserState } from '../types';
let dom:Awaited<ReturnType<typeof mount>>;
beforeEach(()=>{vi.stubGlobal('IS_REACT_ACT_ENVIRONMENT',true);vi.useFakeTimers();});
afterEach(async()=>{if(dom)await dom.unmount();vi.useRealTimers();vi.unstubAllGlobals();});
it('restores once, never writes on mount, then debounces user scroll',async()=>{
 const scroll=vi.fn();vi.stubGlobal('IntersectionObserver',undefined);Element.prototype.scrollIntoView=scroll;
 const save=vi.fn().mockResolvedValue(undefined);
 const state:KnowledgeUserState={articleId:'article-one',isFavorite:false,readAt:null,readRevision:null,sectionId:'second',positionRevision:1,positionVersion:2,positionSavedAt:'now',updatedAt:'now'};
 let position!:ReturnType<typeof useReadingPosition>;
 function Fixture(){position=useReadingPosition({articleId:'article-one',revision:1,toc:[{id:'first',title:'First',depth:2},{id:'second',title:'Second',depth:2}],state,enabled:true,save});return <><h2 id="first" data-knowledge-section>First</h2><h2 id="second" data-knowledge-section>Second</h2></>;}
 dom=await mount(<Fixture/>);await act(async()=>{await vi.advanceTimersByTimeAsync(100);});
 expect(scroll).toHaveBeenCalledTimes(1);expect(save).not.toHaveBeenCalled();
 await dom.render(<Fixture/>);expect(scroll).toHaveBeenCalledTimes(1);
 vi.spyOn(dom.container.querySelector('#second')!, 'getBoundingClientRect').mockReturnValue({top:1000} as DOMRect);
 await act(async()=>{window.dispatchEvent(new Event('wheel'));window.dispatchEvent(new Event('scroll'));await vi.advanceTimersByTimeAsync(1600);});
 expect(save).toHaveBeenCalledWith(expect.objectContaining({action:'position',expectedPositionVersion:2}));
 expect(position.activeSection).toBeTruthy();
});
it('restores after strict-mode effect replay and tolerates malformed hashes',async()=>{
 const scroll=vi.fn();Element.prototype.scrollIntoView=scroll;history.replaceState(null,'','#%invalid');
 const toc=[{id:'first',title:'First',depth:2 as const}];
 function Fixture(){useReadingPosition({articleId:'article-one',revision:1,toc,state:{articleId:'article-one',sectionId:'first',positionVersion:1} as KnowledgeUserState,enabled:true,save:vi.fn()});return <h2 id="first">First</h2>;}
 dom=await mount(<StrictMode><Fixture/></StrictMode>);await act(async()=>vi.advanceTimersByTimeAsync(100));
 expect(scroll).toHaveBeenCalledOnce();history.replaceState(null,'',location.pathname);
});
it('keeps the dirty intent CAS version on focus refresh and schedules the last section after a slow save',async()=>{
 Element.prototype.scrollIntoView=vi.fn();vi.stubGlobal('IntersectionObserver',undefined);
 const toc=['first','second','third'].map(id=>({id,title:id,depth:2 as const}));
 let resolve!:()=>void;const save=vi.fn().mockImplementationOnce(()=>new Promise<void>(r=>{resolve=r;})).mockResolvedValue(undefined);
 function Fixture({version}:{version:number}){useReadingPosition({articleId:'article-one',revision:1,toc,state:{sectionId:'first',positionVersion:version} as KnowledgeUserState,enabled:true,save});return <>{toc.map(s=><h2 key={s.id} id={s.id}>{s.id}</h2>)}</>;}
 dom=await mount(<Fixture version={2}/>);await act(async()=>vi.advanceTimersByTimeAsync(100));
 let current='second';toc.forEach(s=>vi.spyOn(document.getElementById(s.id)!,'getBoundingClientRect').mockImplementation(()=>({top:s.id===current?0:1000}) as DOMRect));
 await act(async()=>{window.dispatchEvent(new Event('wheel'));window.dispatchEvent(new Event('scroll'));});
 await dom.render(<Fixture version={9}/>);
 await act(async()=>vi.advanceTimersByTimeAsync(1600));expect(save.mock.calls[0][0].expectedPositionVersion).toBe(2);
 current='third';await act(async()=>{window.dispatchEvent(new Event('scroll'));await vi.advanceTimersByTimeAsync(1600);resolve();});
 await act(async()=>vi.advanceTimersByTimeAsync(11000));
 expect(save).toHaveBeenCalledTimes(2);expect(save.mock.calls[1][0]).toMatchObject({sectionId:'third',expectedPositionVersion:3});
});

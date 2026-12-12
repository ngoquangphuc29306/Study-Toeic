// @vitest-environment jsdom
import { act } from 'react';
import { afterEach, beforeEach, expect, it, vi } from 'vitest';
import { mount } from '@/features/synonym-practice/components/test-utils/dom';
import { useKnowledgeState } from './useKnowledgeState';
import type { KnowledgeUserState } from '../types';
const state:KnowledgeUserState={articleId:'article-one',isFavorite:false,readAt:null,readRevision:null,sectionId:null,positionRevision:null,positionVersion:0,positionSavedAt:null,updatedAt:'now'};
let dom:Awaited<ReturnType<typeof mount>>;
beforeEach(()=>vi.stubGlobal('IS_REACT_ACT_ENVIRONMENT',true));afterEach(async()=>{if(dom)await dom.unmount();vi.unstubAllGlobals();});
it('ignores a late response from a previous owner',async()=>{
 let resolveA!:(v:{ownerId:string;states:KnowledgeUserState[]})=>void;
 const api={load:vi.fn().mockImplementation(()=>new Promise(r=>{resolveA=r;})),patch:vi.fn()};
 let current!:ReturnType<typeof useKnowledgeState>;
 function Fixture({owner}:{owner:string}){current=useKnowledgeState(owner,api);return <span>{Object.keys(current.states).join(',')}</span>;}
 dom=await mount(<Fixture owner="A"/>);
 api.load.mockResolvedValue({ownerId:'B',states:[]});await dom.render(<Fixture owner="B"/>);
 await act(async()=>resolveA({ownerId:'A',states:[state]}));expect(current.states).toEqual({});
});
it('orders GET snapshots and prevents a stale GET from overwriting an acknowledged write',async()=>{
 const reads:Array<(value:{ownerId:string;states:KnowledgeUserState[]})=>void>=[];
 const api={load:vi.fn().mockImplementation(()=>new Promise(r=>reads.push(r))),patch:vi.fn().mockResolvedValue({ownerId:'A',state:{...state,isFavorite:true}})};
 let current!:ReturnType<typeof useKnowledgeState>;
 function Fixture(){current=useKnowledgeState('A',api);return null;}
 dom=await mount(<Fixture/>);let refresh!:Promise<void>;await act(async()=>{refresh=current.refresh();});
 await act(async()=>{reads[1]({ownerId:'A',states:[{...state,isFavorite:true}]});await refresh;reads[0]({ownerId:'A',states:[state]});});
 expect(current.states['article-one'].isFavorite).toBe(true);
 await act(async()=>{refresh=current.refresh();await current.mutate({action:'favorite',articleId:'article-one',value:true});reads[2]({ownerId:'A',states:[state]});await refresh;});
 expect(current.states['article-one'].isFavorite).toBe(true);
});
it('updates only explicit read/favorite actions, keeps authoritative state on errors',async()=>{
 const api={load:vi.fn().mockResolvedValue({ownerId:'A',states:[state]}),patch:vi.fn().mockResolvedValue({ownerId:'A',state:{...state,isFavorite:true}})};
 let current!:ReturnType<typeof useKnowledgeState>;
 function Fixture(){current=useKnowledgeState('A',api);return null;}
 dom=await mount(<Fixture/>);await act(async()=>{await current.mutate({action:'favorite',articleId:'article-one',value:true});});
 expect(current.states['article-one'].isFavorite).toBe(true);expect(current.states['article-one'].readAt).toBeNull();
 api.patch.mockRejectedValue(new Error('Offline'));await act(async()=>{await current.mutate({action:'read',articleId:'article-one',value:true,revision:1}).catch(()=>undefined);});
 expect(current.states['article-one'].readAt).toBeNull();expect(current.status).toBe('error');
});

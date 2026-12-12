'use client';
import { useCallback, useEffect, useRef, useState } from 'react';
import type { KnowledgeAction, KnowledgeStates, KnowledgeUserState } from '../types';
import { KnowledgeStateError, loadKnowledgeState, patchKnowledgeState } from '../services/knowledgeStateService';
const defaultApi={load:loadKnowledgeState,patch:patchKnowledgeState};
interface StateApi {load(signal?:AbortSignal):Promise<{ownerId:string;states:KnowledgeUserState[]}>;patch(action:KnowledgeAction,signal?:AbortSignal,ownerId?:string):Promise<{ownerId:string;state:KnowledgeUserState}>}
export function useKnowledgeState(ownerId:string,api:StateApi=defaultApi){
 const [snapshot,setSnapshot]=useState<{ownerId:string;states:KnowledgeStates}>({ownerId,states:{}});
 const [loading,setLoading]=useState(true);const [status,setStatus]=useState<'saving'|'synced'|'error'>('saving');
 const [hasLoaded,setHasLoaded]=useState(false);
 const [conflict,setConflict]=useState<{articleId:string;state:KnowledgeUserState}|null>(null);
 const life=useRef({ownerId,active:false,epoch:0,mutation:0});const queues=useRef(new Map<string,Promise<unknown>>());const pending=useRef(0);const failed=useRef<KnowledgeAction|null>(null);
 const controllers=useRef(new Set<AbortController>());
 const readGeneration=useRef(0);const conflicted=useRef(false);
 const refresh=useCallback(async()=>{
  if(pending.current>0)return;
  const epoch=life.current.epoch;const mutation=life.current.mutation;const generation=++readGeneration.current;
  const controller=new AbortController();controllers.current.add(controller);
  try{const data=await api.load(controller.signal);if(!life.current.active||epoch!==life.current.epoch||data.ownerId!==ownerId||mutation!==life.current.mutation||generation!==readGeneration.current||pending.current>0)return;
   setSnapshot({ownerId,states:Object.fromEntries(data.states.map(s=>[s.articleId,s]))});setLoading(false);setHasLoaded(true);if(!conflicted.current&&!failed.current)setStatus('synced');
  }catch{if(life.current.active&&epoch===life.current.epoch&&generation===readGeneration.current){setLoading(false);setStatus('error');}}finally{controllers.current.delete(controller);}
 },[ownerId,api]);
 useEffect(()=>{
  const requests=controllers.current;
  life.current={ownerId,active:true,epoch:life.current.epoch+1,mutation:0};queues.current.clear();failed.current=null;pending.current=0;conflicted.current=false;
  const epoch=life.current.epoch;queueMicrotask(()=>{if(life.current.active&&epoch===life.current.epoch)void refresh();});const refetch=()=>{if(document.visibilityState==='visible'&&pending.current===0&&!failed.current)void refresh();};
  window.addEventListener('focus',refetch);window.addEventListener('online',refetch);
  return()=>{life.current.active=false;life.current.epoch++;requests.forEach(c=>c.abort());requests.clear();window.removeEventListener('focus',refetch);window.removeEventListener('online',refetch);};
 },[ownerId,refresh]);
 const mutate=useCallback(async(action:KnowledgeAction):Promise<void>=>{
  const epoch=life.current.epoch;if(!life.current.active||life.current.ownerId!==ownerId)throw new Error('Account changed');
  const key=action.articleId+':'+action.action;const previous=queues.current.get(key)??Promise.resolve();
  life.current.mutation++;pending.current++;setStatus('saving');
  const task=previous.catch(()=>undefined).then(async()=>{
   if(!life.current.active||epoch!==life.current.epoch)throw new Error('Account changed');
   const controller=new AbortController();controllers.current.add(controller);
   try{const result=await api.patch(action,controller.signal,ownerId);if(!life.current.active||epoch!==life.current.epoch||result.ownerId!==ownerId)throw new Error('Account changed');
    life.current.mutation++;
    setSnapshot(old=>{
     if(old.ownerId!==ownerId)return {ownerId,states:{[action.articleId]:result.state}};
     const existing=old.states[action.articleId];let next=result.state;
     if(existing){
      next=action.action==='favorite'?{...existing,isFavorite:result.state.isFavorite,updatedAt:result.state.updatedAt}
       :action.action==='read'?{...existing,readAt:result.state.readAt,readRevision:result.state.readRevision,updatedAt:result.state.updatedAt}
       :{...existing,sectionId:result.state.sectionId,positionRevision:result.state.positionRevision,positionVersion:result.state.positionVersion,positionSavedAt:result.state.positionSavedAt,updatedAt:result.state.updatedAt};
     }return {ownerId,states:{...old.states,[action.articleId]:next}};
    });if(failed.current?.articleId===action.articleId&&failed.current?.action===action.action)failed.current=null;if(action.action==='position')conflicted.current=false;setConflict(c=>c?.articleId===action.articleId&&action.action==='position'?null:c);
   }catch(error){
    if(life.current.active&&epoch===life.current.epoch){
     if(error instanceof KnowledgeStateError&&error.status===409&&error.state&&error.ownerId===ownerId){conflicted.current=true;setConflict({articleId:action.articleId,state:error.state});failed.current=null;}
     else failed.current=action;
     setStatus('error');
    }throw error;
   }finally{controllers.current.delete(controller);}
  }).finally(()=>{if(life.current.active&&epoch===life.current.epoch){pending.current--;if(pending.current===0&&!failed.current)setStatus(s=>s==='error'?'error':'synced');}});
  queues.current.set(key,task);return task;
 },[api,ownerId]);
 const retry=useCallback(async()=>{if(failed.current){const action=failed.current;failed.current=null;await mutate(action);}else await refresh();},[mutate,refresh]);
 const acceptRemote=useCallback(()=>{if(!conflict)return;setSnapshot(old=>({ownerId,states:{...old.states,[conflict.articleId]:{...old.states[conflict.articleId],...(!old.states[conflict.articleId]?conflict.state:{}),sectionId:conflict.state.sectionId,positionRevision:conflict.state.positionRevision,positionVersion:conflict.state.positionVersion,positionSavedAt:conflict.state.positionSavedAt}}}));conflicted.current=false;setConflict(null);setStatus('synced');},[conflict,ownerId]);
 return {states:snapshot.ownerId===ownerId?snapshot.states:{},loading,hasLoaded,status,mutate,refresh,retry,conflict,acceptRemote};
}

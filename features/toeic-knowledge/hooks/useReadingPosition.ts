'use client';
import { useEffect, useLayoutEffect, useRef, useState } from 'react';
import type { KnowledgeAction, KnowledgeSection, KnowledgeUserState } from '../types';
interface Props {articleId:string;revision:number;toc:KnowledgeSection[];state?:KnowledgeUserState;enabled:boolean;save(action:KnowledgeAction):Promise<void>}
export function useReadingPosition({articleId,revision,toc,state,enabled,save}:Props){
 const [activeSection,setActiveSection]=useState(toc[0]?.id??'');const [restored,setRestored]=useState<string|null>(null);
 const values=useRef({state,enabled,save});useLayoutEffect(()=>{values.current={state,enabled,save};},[state,enabled,save]);
 const restoredOnce=useRef(false);const interacted=useRef(false);const dirty=useRef(false);const active=useRef(toc[0]?.id??'');
 const lastSaved=useRef('');const lastTime=useRef(0);const timer=useRef<ReturnType<typeof setTimeout>|null>(null);const blocked=useRef(false);const inFlight=useRef(false);
 const baseVersion=useRef<number|null>(null);
 useEffect(()=>{
  if(!enabled||restoredOnce.current)return;
  let hash='';try{hash=decodeURIComponent(window.location.hash.slice(1));}catch{/* Malformed external hash must not break the reader. */}
  const target=toc.find(s=>s.id===hash)?.id??state?.sectionId;
  const id=target&&toc.some(s=>s.id===target)?target:null;
  const job=setTimeout(()=>{
   restoredOnce.current=true;
   lastSaved.current=state?.sectionId??'';
   if(interacted.current)return;
   if(id){document.getElementById(id)?.scrollIntoView({behavior:'instant',block:'start'});active.current=id;setActiveSection(id);setRestored(toc.find(s=>s.id===id)?.title??null);}
   else if(target)setRestored('Bài đã cập nhật; mục cũ không còn. Bạn có thể đọc từ đầu.');
  },50);
  return()=>clearTimeout(job);
 },[enabled,state?.sectionId,toc]);
 useEffect(()=>{
  let alive=true;
  const flush=async()=>{
   if(!dirty.current||!interacted.current||!values.current.enabled||blocked.current||inFlight.current)return;
   const section=active.current;if(section===lastSaved.current){dirty.current=false;return;}
   inFlight.current=true;
   const version=baseVersion.current??values.current.state?.positionVersion??0;
   try{await values.current.save({action:'position',articleId,sectionId:section,revision,expectedPositionVersion:version});
    lastSaved.current=section;lastTime.current=Date.now();dirty.current=active.current!==section;baseVersion.current=dirty.current?version+1:null;
   }catch{blocked.current=true;}finally{inFlight.current=false;if(dirty.current&&!blocked.current){if(alive)schedule();else void flush();}}
  };
  const schedule=()=>{
   if(timer.current)clearTimeout(timer.current);
   timer.current=setTimeout(()=>{timer.current=null;if(document.visibilityState==='visible')void flush();},Math.max(1500,lastTime.current+10000-Date.now()));
  };
  const measure=()=>{
   if(document.visibilityState!=='visible')return;
   const elements=toc.map(s=>document.getElementById(s.id)).filter((x):x is HTMLElement=>!!x);
   const visible=elements.filter(e=>e.getBoundingClientRect().top<=140).at(-1)??elements[0];
   if(visible){active.current=visible.id;setActiveSection(visible.id);if(interacted.current){if(!dirty.current)baseVersion.current=values.current.state?.positionVersion??0;dirty.current=true;schedule();}}
  };
  const user=()=>{interacted.current=true;};
  const key=(event:KeyboardEvent)=>{if(['PageDown','PageUp','ArrowDown','ArrowUp','Home','End',' '].includes(event.key))user();};
  const visibility=()=>{if(document.visibilityState==='hidden')void flush();};
  window.addEventListener('wheel',user,{passive:true});window.addEventListener('touchmove',user,{passive:true});window.addEventListener('pointerdown',user,{passive:true});window.addEventListener('keydown',key);
  window.addEventListener('scroll',measure,{passive:true});document.addEventListener('visibilitychange',visibility);
  const observer=typeof IntersectionObserver==='function'?new IntersectionObserver(measure,{rootMargin:'-90px 0px -60% 0px'}):null;
  toc.forEach(s=>{const e=document.getElementById(s.id);if(e)observer?.observe(e);});
  return()=>{void flush();alive=false;if(timer.current)clearTimeout(timer.current);observer?.disconnect();window.removeEventListener('wheel',user);window.removeEventListener('touchmove',user);window.removeEventListener('pointerdown',user);window.removeEventListener('keydown',key);window.removeEventListener('scroll',measure);document.removeEventListener('visibilitychange',visibility);};
 },[articleId,revision,toc]);
 // An explicit server refresh/conflict resolution can enable a later user scroll; no automatic overwrite.
 useEffect(()=>{if(enabled&&blocked.current){blocked.current=false;dirty.current=false;baseVersion.current=null;lastSaved.current=state?.sectionId??'';}},[enabled,state?.positionVersion,state?.sectionId]);
 return {activeSection,restored,dismissRestore:()=>setRestored(null)};
}

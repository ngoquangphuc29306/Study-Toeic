import type { KnowledgeAction, KnowledgeUserState } from '../types';
export class KnowledgeStateError extends Error {
  constructor(public status:number,public state:KnowledgeUserState|null=null,public ownerId:string|null=null){super(status===409?'Vị trí đã được cập nhật từ thiết bị khác.':'Chưa đồng bộ được dữ liệu.');}
}
function validState(value:unknown):value is KnowledgeUserState {
  if(!value || typeof value!=='object')return false;
  const s=value as KnowledgeUserState;
  return typeof s.articleId==='string' && typeof s.isFavorite==='boolean' && Number.isSafeInteger(s.positionVersion) && s.positionVersion>=0
    && (s.readAt===null||typeof s.readAt==='string') && (s.sectionId===null||typeof s.sectionId==='string');
}
export async function loadKnowledgeState(signal?:AbortSignal):Promise<{ownerId:string;states:KnowledgeUserState[]}>{
 const r=await fetch('/api/knowledge/state',{signal,cache:'no-store',credentials:'same-origin'});if(!r.ok)throw new KnowledgeStateError(r.status);
 const data=await r.json();if(typeof data.ownerId!=='string'||!Array.isArray(data.states)||!data.states.every(validState))throw new KnowledgeStateError(502);return data;
}
export async function patchKnowledgeState(action:KnowledgeAction,signal?:AbortSignal,ownerId?:string):Promise<{ownerId:string;state:KnowledgeUserState}>{
 const r=await fetch('/api/knowledge/state',{method:'POST',signal,credentials:'same-origin',headers:{'Content-Type':'application/json','X-Knowledge-Owner':ownerId??''},body:JSON.stringify(action)});
 const data=await r.json().catch(()=>null);
 if(!r.ok)throw new KnowledgeStateError(r.status,data&&validState(data.state)&&data.ownerId===ownerId?data.state:null,typeof data?.ownerId==='string'?data.ownerId:null);
 if(typeof data?.ownerId!=='string'||!validState(data.state))throw new KnowledgeStateError(502);return data;
}

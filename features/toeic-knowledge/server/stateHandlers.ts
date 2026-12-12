import type { KnowledgeAction, KnowledgeUserState } from '../types';
interface ArticleTarget { meta:{id:string;revision:number;status:string}; toc:{id:string}[] }
export interface StateDependencies {
  authenticate():Promise<string|null>;
  findArticle(id:string):ArticleTarget|null;
  listStates():Promise<Record<string,unknown>[]>;
  patch(action:KnowledgeAction):Promise<{status:string;state:Record<string,unknown>}>;
}
export function mapKnowledgeState(row:Record<string,unknown>): KnowledgeUserState {
  return { articleId:String(row.article_id),isFavorite:row.is_favorite===true,readAt:row.read_at as string|null,readRevision:row.read_revision as number|null,
    sectionId:row.section_id as string|null,positionRevision:row.position_revision as number|null,positionVersion:Number(row.position_version),
    positionSavedAt:row.position_saved_at as string|null,updatedAt:String(row.updated_at) };
}
export async function handleKnowledgeState(request:Request,deps:StateDependencies):Promise<Response> {
  const respond=(body:unknown,status=200)=>Response.json(body,{status,headers:{'Cache-Control':'private, no-store'}});
  try {
    const ownerId=await deps.authenticate(); if(!ownerId) return respond({error:'UNAUTHENTICATED'},401);
    if(request.method==='GET') return respond({ownerId,states:(await deps.listStates()).filter(s=>deps.findArticle(String(s.article_id))?.meta.status==='published').map(mapKnowledgeState)});
    if(request.method!=='POST') return respond({error:'METHOD_NOT_ALLOWED'},405);
    if(request.headers.get('origin')!==new URL(request.url).origin) return respond({error:'INVALID_ORIGIN'},403);
    if(request.headers.get('x-knowledge-owner')!==ownerId)return respond({error:'ACCOUNT_CHANGED'},412);
    const reader=request.body?.getReader();const chunks:Uint8Array[]=[];let size=0;
    if(reader){try{for(;;){const {value,done}=await reader.read();if(done)break;size+=value.byteLength;if(size>8192){await reader.cancel();return respond({error:'BODY_TOO_LARGE'},413);}chunks.push(value);}}finally{reader.releaseLock();}}
    const bytes=new Uint8Array(size);let offset=0;for(const chunk of chunks){bytes.set(chunk,offset);offset+=chunk.length;}const raw=new TextDecoder().decode(bytes);
    let value:unknown;try{value=JSON.parse(raw);}catch{return respond({error:'INVALID_INPUT'},400);}
    if(!value || typeof value!=='object' || Array.isArray(value))return respond({error:'INVALID_INPUT'},400);
    const b=value as Record<string,unknown>;
    const fields=b.action==='favorite'?['articleId','action','value']:b.action==='read'?['articleId','action','value','revision']:['articleId','action','sectionId','revision','expectedPositionVersion'];
    if(Object.keys(b).some(k=>!fields.includes(k)) || typeof b.articleId!=='string' || !['favorite','read','position'].includes(String(b.action)))return respond({error:'INVALID_INPUT'},400);
    const article=deps.findArticle(b.articleId);if(!article || article.meta.status!=='published')return respond({error:'NOT_FOUND'},404);
    if(b.action==='favorite' || b.action==='read') {if(typeof b.value!=='boolean')return respond({error:'INVALID_INPUT'},400);}
    if(b.action!=='favorite' && b.revision!==article.meta.revision)return respond({error:'INVALID_REVISION'},400);
    if(b.action==='position' && (!Number.isSafeInteger(b.expectedPositionVersion) || Number(b.expectedPositionVersion)<0 || !article.toc.some(s=>s.id===b.sectionId)))return respond({error:'INVALID_POSITION'},400);
    const result=await deps.patch(b as unknown as KnowledgeAction);
    return respond({ownerId,state:mapKnowledgeState(result.state)},result.status==='conflict'?409:200);
  } catch {return respond({error:'STATE_UNAVAILABLE'},503);}
}

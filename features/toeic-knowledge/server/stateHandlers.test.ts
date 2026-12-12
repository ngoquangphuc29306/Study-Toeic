import { expect, it, vi } from 'vitest';
import { handleKnowledgeState } from './stateHandlers';
const article={meta:{id:'article-one',revision:1,status:'published'},toc:[{id:'section'}]};
const deps=()=>({ authenticate:vi.fn().mockResolvedValue('user-a'), findArticle:vi.fn().mockReturnValue(article), listStates:vi.fn().mockResolvedValue([]), patch:vi.fn().mockResolvedValue({status:'ok',state:{article_id:'article-one',is_favorite:true,read_at:null,read_revision:null,section_id:null,position_revision:null,position_version:0,position_saved_at:null,updated_at:'2026-12-12'}}) });
const request=(body:unknown)=>new Request('https://app.test/api/knowledge/state',{method:'POST',headers:{origin:'https://app.test','content-type':'application/json','x-knowledge-owner':'user-a'},body:JSON.stringify(body)});
it('rejects a stale owner precondition before touching the signed-in account',async()=>{
 const d=deps();d.authenticate.mockResolvedValue('user-b');
 expect((await handleKnowledgeState(request({action:'favorite',articleId:'article-one',value:true}),d)).status).toBe(412);
 expect(d.patch).not.toHaveBeenCalled();
});
it('rejects unauthenticated and cross-origin callers',async()=>{
 const d=deps();d.authenticate.mockResolvedValue(null);expect((await handleKnowledgeState(request({}),d)).status).toBe(401);
 const r=new Request('https://app.test/api/knowledge/state',{method:'POST',headers:{origin:'https://evil.test'},body:'{}'});
 expect((await handleKnowledgeState(r,deps())).status).toBe(403);
});
it('rejects supplied owner IDs, unknown lessons and invalid anchors/revisions',async()=>{
 for(const body of [{action:'favorite',articleId:'article-one',value:true,userId:'other'},{action:'position',articleId:'article-one',sectionId:'missing',revision:1,expectedPositionVersion:0},{action:'read',articleId:'article-one',value:true,revision:99}]){
  const d=deps();expect((await handleKnowledgeState(request(body),d)).status).toBe(400);expect(d.patch).not.toHaveBeenCalled();
 }
 const d=deps();d.findArticle.mockReturnValue(null);expect((await handleKnowledgeState(request({action:'favorite',articleId:'unknown',value:true}),d)).status).toBe(404);
});
it('returns real acknowledgement, no-store and typed position conflict',async()=>{
 const d=deps();const r=await handleKnowledgeState(request({action:'favorite',articleId:'article-one',value:true}),d);
 expect(r.status).toBe(200);expect(r.headers.get('cache-control')).toContain('no-store');expect((await r.json()).ownerId).toBe('user-a');
 d.patch.mockResolvedValue({...await d.patch(),status:'conflict'});
 expect((await handleKnowledgeState(request({action:'position',articleId:'article-one',sectionId:'section',revision:1,expectedPositionVersion:0}),d)).status).toBe(409);
});
it('limits UTF-8 bytes before parsing a request body',async()=>{
 const d=deps();expect((await handleKnowledgeState(request({action:'favorite',articleId:'article-one',value:true,padding:'🙂'.repeat(3000)}),d)).status).toBe(413);expect(d.patch).not.toHaveBeenCalled();
});

import { expect, it } from 'vitest';
import { buildKnowledgeCatalog } from './buildCatalog';
it('publishes all 42 original articles with complete practice and consistent answer keys', async()=>{
 const articles=await buildKnowledgeCatalog(process.cwd());
 expect(articles.filter(a=>a.meta.status==='published')).toHaveLength(42);
 const questions=(id:string)=>articles.find(a=>a.meta.id===id)!.blocks.flatMap(b=>b.type==='quiz'?b.quiz.questions:[]);
 expect(questions('nen-tang-phat-am-ipa-va-giong-doc').map(q=>q.answerId)).toEqual(['B','B','C','D','B','C','A','B']);
 expect(questions('part-4-bai-noi-ngan')).toHaveLength(9);
 expect(questions('part-7-ky-thuat-doc-va-dang-cau-hoi')).toHaveLength(6);
 for(const a of articles)for(const b of a.blocks)if(b.type==='quiz'){
  expect(b.quiz.contextMarkdown??'',a.meta.id).not.toMatch(/Đáp án:/);
  for(const q of b.quiz.questions){
   const key=/\*\*\(?([A-D])\)/.exec(q.explanationMarkdown)??/Đáp án:\s*\(?([A-D])\)/.exec(q.explanationMarkdown);
   if(key)expect(q.answerId,a.meta.id+':'+q.id).toBe(key[1]);
  }
 }
},30000);

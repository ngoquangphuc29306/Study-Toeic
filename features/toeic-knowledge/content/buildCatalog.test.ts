import { afterEach, expect, it } from 'vitest';
import { mkdtemp, mkdir, writeFile, rm, cp, readFile, rename } from 'node:fs/promises';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { buildKnowledgeCatalog } from './buildCatalog';
let root = '';
afterEach(async () => { if(root) await rm(root,{recursive:true,force:true}); });
it('loads all source files, allows a 43rd article without code changes, and rejects invalid corpus', async () => {
  root = await mkdtemp(join(tmpdir(),'knowledge-')); await mkdir(join(root,'docs/tai_lieu_toeic'),{recursive:true});
  const header={ id:'article-one',slug:'article-one',title:'Bài học',description:'Mô tả',category:'grammar',kind:'concept',exam:'toeic-lr',parts:[5],skills:[],level:'all',order:1,estimated_minutes:5,status:'published',revision:1,content_origin:'original',aliases:[],related_lessons:[],prerequisites:[],sources:[{title:'Reference',url:'https://example.com',checked_at:'2026-12-12'}],last_verified_at:'2026-12-12' };
  const source = '---\n'+JSON.stringify(header)+'\n---\n## Mục {#section}\nNội dung';
  await writeFile(join(root,'docs/tai_lieu_toeic/one.md'),source);
  expect(await buildKnowledgeCatalog(root)).toHaveLength(1);
  const second = source.replaceAll('article-one','article-forty-three');
  await writeFile(join(root,'docs/tai_lieu_toeic/another.md'),second);
  expect(await buildKnowledgeCatalog(root)).toHaveLength(2);
  await writeFile(join(root,'docs/tai_lieu_toeic/broken.md'),'invalid');
  await expect(buildKnowledgeCatalog(root)).rejects.toThrow(/frontmatter/);
});
it('onboards the actual template as article 43 and preserves identity through a file rename',async()=>{
 root=await mkdtemp(join(tmpdir(),'knowledge-author-'));await mkdir(join(root,'docs'),{recursive:true});
 await cp('docs/tai_lieu_toeic',join(root,'docs/tai_lieu_toeic'),{recursive:true});
 const template=(await readFile('docs/knowledge-authoring/article-template.md','utf8')).replace('status: draft','status: published');
 const first=join(root,'docs/tai_lieu_toeic/43.md');await writeFile(first,template);
 const before=await buildKnowledgeCatalog(root);expect(before.filter(a=>a.meta.status==='published')).toHaveLength(43);
 await rename(first,join(root,'docs/tai_lieu_toeic/renamed.md'));
 const after=await buildKnowledgeCatalog(root);expect(after.find(a=>a.meta.id==='new-lesson')?.meta.slug).toBe('new-lesson');
 expect(after.find(a=>a.meta.id==='new-lesson')?.blocks.some(b=>b.type==='quiz')).toBe(true);
},30000);

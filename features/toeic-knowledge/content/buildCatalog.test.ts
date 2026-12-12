import { afterEach, expect, it } from 'vitest';
import { mkdtemp, mkdir, writeFile, rm } from 'node:fs/promises';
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

import { readdir, readFile, realpath } from 'node:fs/promises';
import { join, relative, isAbsolute } from 'node:path';
import { parseKnowledgeArticle } from './parseArticle.ts';
import { validateKnowledgeCatalog } from './validateCatalog.ts';
import type { KnowledgeArticle } from '../types.ts';
export async function buildKnowledgeCatalog(rootDir: string): Promise<KnowledgeArticle[]> {
  const dir = await realpath(join(rootDir,'docs/tai_lieu_toeic')); const articles:KnowledgeArticle[]=[];
  for (const entry of await readdir(dir,{withFileTypes:true})) {
    if (entry.isSymbolicLink()) throw new Error(`Symlink not allowed: ${entry.name}`);
    if (!entry.isFile() || !entry.name.endsWith('.md')) continue;
    const path=await realpath(join(dir,entry.name)); const rel=relative(dir,path);
    if(rel.startsWith('..') || isAbsolute(rel)) throw new Error('Content outside corpus');
    articles.push(parseKnowledgeArticle(await readFile(path,'utf8'),entry.name));
  }
  validateKnowledgeCatalog(articles);
  return articles.sort((a,b)=>a.meta.order-b.meta.order || a.meta.slug.localeCompare(b.meta.slug));
}

import { mkdir, writeFile, rename } from 'node:fs/promises';
import { buildKnowledgeCatalog } from '../features/toeic-knowledge/content/buildCatalog.ts';
const articles = await buildKnowledgeCatalog(process.cwd());
const dir = 'features/toeic-knowledge/generated';
await mkdir(dir,{recursive:true});
await writeFile(`${dir}/catalog.tmp`,JSON.stringify(articles.filter(a=>a.meta.status==='published')));
await rename(`${dir}/catalog.tmp`,`${dir}/catalog.json`);
console.log(`Knowledge catalog built: ${articles.filter(a=>a.meta.status==='published').length} published articles.`);

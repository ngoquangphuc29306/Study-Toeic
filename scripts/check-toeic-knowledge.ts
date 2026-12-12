import { buildKnowledgeCatalog } from '../features/toeic-knowledge/content/buildCatalog.ts';
const articles = await buildKnowledgeCatalog(process.cwd());
console.log(`Knowledge validation passed: ${articles.length} articles, ${articles.reduce((n,a)=>n+a.blocks.filter(b=>b.type==='quiz').reduce((s,b)=>s+(b.type==='quiz'?b.quiz.questions.length:0),0),0)} quiz questions.`);

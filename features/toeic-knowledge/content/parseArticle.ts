import { parseDocument } from 'yaml';
import { unified } from 'unified';
import remarkParse from 'remark-parse';
import remarkGfm from 'remark-gfm';
import type { Root, RootContent } from 'mdast';
import { CATEGORIES, type KnowledgeArticle, type KnowledgeArticleMeta, type KnowledgeBlock, type KnowledgeQuestion, type KnowledgeQuizBlock } from '../types.ts';
import { parseSectionHeading } from './sectionAnchors.ts';

export const ID_PATTERN = /^[a-z][a-z0-9-]{2,99}$/;
const processor = unified().use(remarkParse).use(remarkGfm);
function assert(condition: unknown, message: string): asserts condition { if (!condition) throw new Error(message); }
function object(value: unknown): Record<string, unknown> { assert(value && typeof value === 'object' && !Array.isArray(value), 'Expected object'); return value as Record<string, unknown>; }
function text(value: unknown): asserts value is string { assert(typeof value === 'string' && value.trim().length > 0, 'Expected non-empty text'); }
function list(value: unknown): asserts value is string[] { assert(Array.isArray(value) && value.every(v => typeof v === 'string'), 'Expected text array'); }
function integer(value: unknown, min: number, max = 100000) { assert(Number.isSafeInteger(value) && Number(value) >= min && Number(value) <= max, 'Invalid integer'); }
function date(value: unknown) { text(value); assert(/^\d{4}-\d{2}-\d{2}$/.test(value) && !Number.isNaN(Date.parse(value)), 'Invalid date'); }
function url(value: unknown) { text(value); assert(/^https:\/\//.test(value), 'Unsafe reference URL'); new URL(value); }
export function assertSafeMarkdown(markdown: string): Root {
  const tree = processor.parse(markdown);
  function walk(node: { type: string; url?: string; children?: unknown[] }) {
    assert(node.type !== 'html' && !node.type.startsWith('mdx'), 'Raw HTML/JSX is not supported');
    if (node.url) assert(/^(https?:\/\/|#[a-z]|\/app\/knowledge\/)/.test(node.url), `Unsafe URL: ${node.url}`);
    if (node.type === 'image') throw new Error('Images require an explicit reviewed media pipeline; use text illustrations');
    node.children?.forEach(n => walk(n as Parameters<typeof walk>[0]));
  }
  walk(tree);
  return tree;
}
function validateMeta(value: unknown): KnowledgeArticleMeta {
  const m = object(value);
  for (const key of ['id', 'slug', 'title', 'description']) text(m[key]);
  assert(ID_PATTERN.test(String(m.id)) && ID_PATTERN.test(String(m.slug)), 'Invalid article id/slug');
  assert(Object.hasOwn(CATEGORIES, String(m.category)), 'Invalid category');
  assert(['overview','part-guide','concept','study-method','roadmap','reference'].includes(String(m.kind)), 'Invalid kind');
  assert(['toeic-lr','toeic-sw','both'].includes(String(m.exam)), 'Invalid exam');
  assert(['foundation','intermediate','advanced','all'].includes(String(m.level)), 'Invalid level');
  assert(['draft','published'].includes(String(m.status)) && m.content_origin === 'original', 'Invalid status/origin');
  assert(Array.isArray(m.parts) && m.parts.every(p => Number.isInteger(p) && p >= 1 && p <= 7) && new Set(m.parts).size === m.parts.length, 'Invalid parts');
  assert(m.exam !== 'toeic-sw' || m.parts.length === 0, 'S&W is separate from L&R Parts');
  for (const key of ['aliases','skills','related_lessons','prerequisites']) { list(m[key]); assert(new Set(m[key]).size === m[key].length, `Duplicate ${key}`); }
  integer(m.order, 0); integer(m.estimated_minutes, 1, 180); integer(m.revision, 1);
  date(m.last_verified_at);
  assert(Array.isArray(m.sources) && (m.status !== 'published' || m.sources.length > 0), 'Published articles need references');
  for (const source of m.sources) { const r = object(source); text(r.title); url(r.url); date(r.checked_at); }
  for (const a of m.aliases as string[]) assert(ID_PATTERN.test(a), 'Invalid alias');
  return m as unknown as KnowledgeArticleMeta;
}
function validateQuiz(value: unknown): KnowledgeQuizBlock {
  const q = object(value); text(q.id); assert(ID_PATTERN.test(q.id), 'Invalid quiz ID'); text(q.instruction);
  if (q.contextMarkdown !== undefined) { text(q.contextMarkdown); assertSafeMarkdown(q.contextMarkdown); }
  assert(Array.isArray(q.questions) && q.questions.length > 0, 'Quiz needs questions');
  const ids = new Set<string>();
  for (const item of q.questions) {
    const question = object(item); text(question.id); assert(!ids.has(question.id), 'Duplicate question ID'); ids.add(question.id);
    text(question.promptMarkdown); text(question.explanationMarkdown);
    assertSafeMarkdown(question.promptMarkdown); assertSafeMarkdown(question.explanationMarkdown);
    assert(Array.isArray(question.options) && question.options.length >= 2 && question.options.length <= 4, 'Quiz needs 2–4 options');
    const options = new Set<string>();
    for (const option of question.options) { const o = object(option); text(o.id); text(o.text); assert(!options.has(o.id), 'Duplicate option ID'); options.add(o.id); }
    assert(options.has(String(question.answerId)), 'Invalid quiz answerId');
  }
  return q as unknown as KnowledgeQuizBlock;
}
function nodeText(node: RootContent | { value?: string; children?: unknown[] }): string { return ('value' in node && typeof node.value === 'string') ? node.value : 'children' in node && node.children ? node.children.map(n => nodeText(n as RootContent)).join('') : ''; }
export function parseKnowledgeArticle(source: string, sourcePath: string): KnowledgeArticle {
  try {
    const match = /^---\r?\n([\s\S]*?)\r?\n---\r?\n/.exec(source);
    assert(match, 'Missing frontmatter');
    const yaml = parseDocument(match[1], { uniqueKeys: true, schema: 'core' });
    assert(yaml.errors.length === 0 && yaml.warnings.length === 0, 'Invalid YAML');
    const meta = validateMeta(yaml.toJS({ maxAliasCount: 0 }));
    const body = source.slice(match[0].length); const tree = assertSafeMarkdown(body);
    const toc: KnowledgeArticle['toc'] = []; const seen = new Set<string>(); const blocks: KnowledgeBlock[] = [];
    for (const node of tree.children) if (node.type === 'heading' && (node.depth === 2 || node.depth === 3)) {
      const heading = parseSectionHeading(nodeText(node)); assert(!seen.has(heading.id), 'Duplicate heading anchor'); seen.add(heading.id);
      toc.push({ ...heading, depth: node.depth });
    }
    let cursor = 0; const blockIds = new Set<string>();
    for (const node of tree.children) if (node.type === 'code' && ['toeic-quiz','toeic-self-check'].includes(node.lang ?? '')) {
      const start = node.position!.start.offset!; const end = node.position!.end.offset!;
      if (body.slice(cursor,start).trim()) blocks.push({ type: 'markdown', markdown: body.slice(cursor,start) });
      if (node.lang === 'toeic-quiz') {
        const quiz = validateQuiz(JSON.parse(node.value)); assert(!blockIds.has(quiz.id), 'Duplicate block ID'); blockIds.add(quiz.id); blocks.push({ type: 'quiz', quiz });
      } else {
        const s = object(JSON.parse(node.value)); text(s.id); text(s.promptMarkdown); text(s.solutionMarkdown);
        assert(!blockIds.has(s.id), 'Duplicate block ID'); blockIds.add(s.id);
        assertSafeMarkdown(s.promptMarkdown); assertSafeMarkdown(s.solutionMarkdown);
        blocks.push({ type: 'self-check', id: s.id, promptMarkdown: s.promptMarkdown, solutionMarkdown: s.solutionMarkdown });
      }
      cursor = end;
    }
    if (body.slice(cursor).trim()) blocks.push({ type: 'markdown', markdown: body.slice(cursor) });
    assert(toc.length > 0, 'Article needs at least one section');
    return { meta, toc, blocks };
  } catch (cause) { throw new Error(`${sourcePath}: ${cause instanceof Error ? cause.message : String(cause)}`); }
}
export type { KnowledgeQuestion };

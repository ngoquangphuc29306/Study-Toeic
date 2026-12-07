import { pathToFileURL } from 'node:url';
import { grammarIssue, sentenceCandidates, vocabularyPool } from '../features/games/content/eligibility.ts';

type Query = <T>(sql: string) => Promise<T[]>;
type Catalog = { id: string; year: number; name: string; total_questions: number };
type Question = {
  n: number; part: number; stem: string | null; options: Record<string, unknown> | null;
  answer: string | null; audio: boolean; items: Parameters<typeof vocabularyPool>[0] | null;
};
type Passage = { part: number; transcript: string | null; audio: boolean; bodies: string[] };

const years = [2023, 2024, 2026];
const expected = [6, 25, 39, 30, 30, 16, 54];
const catalogFilter = "source = 'ETS' and status = 'published' and year in (2023,2024,2026) and name ~ '^Test ([1-9]|10)$'";

async function pages<T>(query: Query, orderedSelect: string) {
  const rows: T[] = [];
  const size = 80;
  for (;;) {
    const page = await query<T>(orderedSelect + ' limit ' + size + ' offset ' + rows.length);
    rows.push(...page);
    if (page.length < size) return rows;
  }
}

function ranges(numbers: number[]) {
  const runs: [number, number][] = [];
  for (const n of numbers) {
    const previous = runs.at(-1);
    if (previous && previous[1] + 1 === n) previous[1] = n;
    else runs.push([n, n]);
  }
  return runs.map(([a, b]) => a === b ? String(a) : a + '-' + b).join(',');
}

function metrics(questions: Question[], passages: Passage[]) {
  const pool = vocabularyPool(questions.flatMap(q => q.items ?? []));
  const sentences = new Set([
    ...questions.flatMap(q => sentenceCandidates(q.stem)),
    ...passages.flatMap(p => [p.transcript, ...p.bodies].flatMap(sentenceCandidates)),
  ]);
  return {
    questions: questions.length, ...pool, sentences: sentences.size,
    grammar: questions.filter(q => !grammarIssue(q.part, q.stem, q.options, q.answer)).length,
    questionAudio: questions.filter(q => q.audio).length,
    passageAudio: passages.filter(p => p.audio).length,
    passageAudioTranscript: passages.filter(p => p.audio && p.transcript?.trim()).length,
    // Published ETS records expose audio references and passage text, with no reviewed alignment field.
    verifiedClips: 0,
  };
}

export async function auditGameContent(query: Query) {
  const catalog = await pages<Catalog>(query,
    'select id,year,name,total_questions from public.toeic_tests where ' + catalogFilter + ' order by year,name,id');
  const allQuestions: Question[] = [];
  const allPassages: Passage[] = [];
  const tests = [];
  for (const year of years) {
    for (let test = 1; test <= 10; test++) {
      const matching = catalog.filter(t => t.year === year && t.name === 'Test ' + test);
      if (matching.length !== 1) {
        tests.push({ year, test, problem: matching.length ? 'ambiguous_published_test' : 'missing_published_test' });
        continue;
      }
      const { id, total_questions } = matching[0];
      if (!/^[0-9a-f]{8}(?:-[0-9a-f]{4}){3}-[0-9a-f]{12}$/i.test(id)) throw new Error('Invalid ETS source ID');
      const [questions, passages] = await Promise.all([
        pages<Question>(query, `select q.question_number n,q.part,q.question_text stem,
          case when q.part=5 then q.options end options,k.correct_answer answer,
          nullif(trim(q.audio_path),'') is not null audio,q.vocabulary_content->'items' items
          from public.toeic_questions q join public.toeic_tests t on t.id=q.test_id
          left join public.toeic_question_answer_keys k on k.question_id=q.id and q.part=5
          where t.id='${id}' and t.status='published' order by q.question_number`),
        pages<Passage>(query, `select p.part,p.transcript,nullif(trim(p.audio_path),'') is not null audio,
          array(select doc->>'body' from jsonb_array_elements(p.content->'documents') doc where doc->>'body' is not null) bodies
          from public.toeic_passages p join public.toeic_tests t on t.id=p.test_id
          where t.id='${id}' and t.status='published' order by p.position,p.id`),
      ]);
      allQuestions.push(...questions);
      allPassages.push(...passages);
      const parts = expected.map((expectedCount, index) => {
        const part = index + 1;
        const qs = questions.filter(q => q.part === part);
        const defects: Record<string, number[]> = {};
        function flag(reason: string, n: number) {
          (defects[reason] ??= []).push(n);
        }
        for (const q of qs) {
          if (!q.items?.length) flag('no_items', q.n);
          else if (vocabularyPool(q.items).incomplete) flag('incomplete_item', q.n);
          const issue = part === 5 && grammarIssue(part, q.stem, q.options, q.answer);
          if (issue) flag(issue, q.n);
        }
        const first = 1 + expected.slice(0, index).reduce((a, b) => a + b, 0);
        const observed = new Set(qs.map(q => q.n));
        for (let n = first; n < first + expectedCount; n++) {
          if (!observed.has(n)) flag('missing_question', n);
        }
        for (const q of qs) if (q.n < first || q.n >= first + expectedCount) flag('unexpected_number', q.n);
        return { part, ...metrics(qs, passages.filter(p => p.part === part)),
          defects: Object.fromEntries(Object.entries(defects).map(([reason, ns]) => [reason, ranges(ns)])) };
      });
      tests.push({ year, test, declaredQuestions: total_questions, ...metrics(questions, passages), parts });
    }
  }
  return { totals: metrics(allQuestions, allPassages), tests };
}

async function main() {
  const token = process.env.SUPABASE_ACCESS_TOKEN;
  const url = process.env.NEXT_PUBLIC_SUPABASE_URL ?? process.env.SUPABASE_URL;
  if (!token || !url) throw new Error('Set SUPABASE_ACCESS_TOKEN (database:read) and NEXT_PUBLIC_SUPABASE_URL.');
  const project = /^([a-z0-9]+).supabase.co$/.exec(new URL(url).hostname)?.[1];
  if (!project) throw new Error('Expected a hosted Supabase project URL.');
  const report = await auditGameContent(async sql => {
    const response = await fetch('https://api.supabase.com/v1/projects/' + project + '/database/query/read-only', {
      method: 'POST', headers: { Authorization: 'Bearer ' + token, 'Content-Type': 'application/json' },
      body: JSON.stringify({ query: sql }),
    });
    if (!response.ok) throw new Error('Read-only ETS query failed (HTTP ' + response.status + ').');
    return response.json();
  });
  console.log(JSON.stringify(report, null, 2));
}

if (process.argv[1] && import.meta.url === pathToFileURL(process.argv[1]).href) {
  main().catch((error: Error) => { console.error(error.message); process.exitCode = 1; });
}

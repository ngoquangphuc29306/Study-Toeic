import { expect, it } from 'vitest';
import { auditGameContent } from './audit-game-content';

it('pages by question number, reports missing sources and keeps text and keys out of the result', async () => {
  const calls: string[] = [];
  const questions = Array.from({ length: 81 }, (_, i) => ({
    n: i + 1, part: i < 6 ? 1 : i < 31 ? 2 : i < 70 ? 3 : 4,
    stem: 'A special fixture prompt.', options: null, answer: null, audio: false,
    items: [{ word: 'invoice', meaningVi: 'hóa đơn' }],
  }));
  const report = await auditGameContent(async <T>(sql: string) => {
    calls.push(sql);
    const offset = Number(/offset (\d+)$/.exec(sql)?.[1]);
    const rows = sql.includes('from public.toeic_questions') ? questions.slice(offset, offset + 80)
      : sql.includes('from public.toeic_passages') ? []
      : [{ id: '00000000-0000-0000-0000-000000000001', year: 2023, name: 'Test 1', total_questions: 200 }];
    return rows as T[];
  });
  expect(calls.every(sql => sql.startsWith('select ') && sql.includes('order by'))).toBe(true);
  expect(calls.some(sql => sql.endsWith('offset 80'))).toBe(true);
  expect(report.tests).toHaveLength(30);
  expect(report.tests[1].problem).toBe('missing_published_test');
  expect(report.tests[0].parts?.[3].defects.missing_question).toBe('82-100');
  expect(report.totals).toMatchObject({ questions: 81, distinct: 1, sentences: 1, fourChoiceCandidates: 0, verifiedClips: 0 });
  expect(JSON.stringify(report)).not.toMatch(/special fixture prompt|invoice|hóa đơn/);
});

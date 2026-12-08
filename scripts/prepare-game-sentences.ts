import { createClient } from '@supabase/supabase-js';
import { prepareSentences } from '../features/games/sentence/prepare.ts';

const admin = createClient(process.env.NEXT_PUBLIC_SUPABASE_URL!, process.env.SUPABASE_SERVICE_ROLE_KEY!,
  { auth: { persistSession: false, autoRefreshToken: false } });
const { data: tests, error } = await admin.from('toeic_tests').select('id,year,name')
  .eq('source', 'ETS').eq('status', 'published').order('year').order('name');
if (error) throw new Error(error.code);
for (const test of tests ?? []) {
  let ready = 0;
  for (let batch = 0; batch < 12; batch++) {
    try {
      const result = await prepareSentences(test.id, 24);
      ready = result.ready;
      if (ready >= 24) break;
      if (!result.processed) await new Promise(r => setTimeout(r, 2000));
    } catch (cause) {
      console.error(`${test.year} ${test.name}: ${cause instanceof Error ? cause.message : 'unavailable'}`);
      await new Promise(r => setTimeout(r, 3000));
    }
  }
  console.log(`${test.year} ${test.name}: ready=${ready}`);
  if (ready < 24) process.exitCode = 1;
}

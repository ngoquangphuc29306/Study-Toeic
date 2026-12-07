import { createClient } from '@supabase/supabase-js';
import { prepareDictation } from '../features/games/dictation/prepare.ts';

// Run with node --env-file=.env.local --experimental-strip-types scripts/prepare-game-dictation.ts [test UUID] [5|10|15|20]
const testId = process.argv[2];
const target = Number(process.argv[3] ?? 5);
if ((testId && !/^[0-9a-f]{8}(-[0-9a-f]{4}){3}-[0-9a-f]{12}$/i.test(testId)) || ![5,10,15,20].includes(target))
  throw new Error('Expected optional test UUID and length 5, 10, 15 or 20.');
const client = createClient(process.env.NEXT_PUBLIC_SUPABASE_URL!, process.env.SUPABASE_SERVICE_ROLE_KEY!,
  { auth: { persistSession: false, autoRefreshToken: false } });
let query = client.from('toeic_tests').select('id,year,name').eq('source','ETS').eq('status','published').order('year').order('name');
if (testId) query = query.eq('id',testId);
const { data: tests, error } = await query;
if (error || !tests?.length) throw new Error('Cannot read published ETS tests.');
for (const test of tests) {
  let ready = 0;
  let rateRetries = 0;
  for (let attempt = 0; attempt < target * 4 && ready < target; attempt++) {
    let result;
    try {
      result = await prepareDictation(test.id,target,true);
      rateRetries = 0;
    } catch (cause) {
      if (!(cause instanceof Error) || cause.message !== 'DICTATION_RATE_LIMITED' || ++rateRetries > 3) throw cause;
      console.log(JSON.stringify({ year:test.year, test:test.name, status:'provider_rate_limit', retrySeconds:45 }));
      await new Promise(resolve => setTimeout(resolve,45000));
      attempt--;
      continue;
    }
    ready = result.ready;
    if (ready < target && result.processed === 0) break;
  }
  console.log(JSON.stringify({year:test.year,test:test.name,ready,target}));
  if (ready < target) process.exitCode = 1;
}

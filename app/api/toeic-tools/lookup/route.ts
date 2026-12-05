import { NextResponse } from 'next/server';
import { createClient } from '@/lib/supabase/server';
import { ToeicToolError } from '@/features/toeic-tests/toolContracts';

const MAX_TERM_LENGTH = 80;
const MAX_CONTEXT_LENGTH = 500;

function errorResponse(error: ToeicToolError) {
  const status = error.code === 'UNAUTHENTICATED' ? 401 : error.code === 'INVALID_INPUT' ? 400 : error.code === 'LOOKUP_RATE_LIMITED' ? 429 : error.code === 'LOOKUP_UNAVAILABLE' ? 503 : 500;
  return NextResponse.json({ code: error.code, message: error.code === 'LOOKUP_UNAVAILABLE' ? 'Tra tá»« hiá»‡n chÆ°a kháº£ dá»¥ng.' : error.message }, { status, headers: { 'Cache-Control': 'private, no-store' } });
}

export async function POST(request: Request) {
  try {
    const supabase = await createClient();
    const { data: { user } } = await supabase.auth.getUser();
    if (!user) throw new ToeicToolError('UNAUTHENTICATED', 'Báº¡n cáº§n Ä‘Äƒng nháº­p Ä‘á»ƒ tra tá»«.');
    const body: unknown = await request.json();
    if (!body || typeof body !== 'object' || Array.isArray(body)) throw new ToeicToolError('INVALID_INPUT', 'Dá»¯ liá»‡u tra tá»« khÃ´ng há»£p lá»‡.');
    const input = body as { term?: unknown; context?: unknown };
    const term = typeof input.term === 'string' ? input.term.trim() : '';
    const context = input.context === undefined ? undefined : typeof input.context === 'string' ? input.context.trim() : null;
    if (!term || term.length > MAX_TERM_LENGTH || context === null || (context && context.length > MAX_CONTEXT_LENGTH)) throw new ToeicToolError('INVALID_INPUT', 'Tá»« hoáº·c ngá»¯ cáº£nh tra cá»©u khÃ´ng há»£p lá»‡.');
    const pattern = term.replace(/[\\%_]/g, '\\$&');
    const { data, error } = await supabase.from('vocabularies')
      .select('word,meaning,part_of_speech,phonetic_uk,phonetic_us,example')
      .eq('user_id', user.id).ilike('word', pattern).limit(20);
    if (error) throw new ToeicToolError('LOOKUP_UNAVAILABLE', 'Tra từ hiện chưa khả dụng.');
    const first = data?.[0];
    const result = {
      term, phonetic: first?.phonetic_uk || first?.phonetic_us || null,
      partOfSpeech: first?.part_of_speech || null,
      definitions: [...new Set(data?.map(row => row.meaning).filter(Boolean))],
      examples: [...new Set(data?.map(row => row.example).filter(Boolean))],
    };
    return NextResponse.json(result, { headers: { 'Cache-Control': 'private, no-store' } });
  } catch (cause) {
    if (cause instanceof ToeicToolError) return errorResponse(cause);
    return errorResponse(new ToeicToolError('LOOKUP_UNAVAILABLE', 'Tra tá»« hiá»‡n chÆ°a kháº£ dá»¥ng.', { cause }));
  }
}

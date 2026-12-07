import { NextResponse } from 'next/server';
import { createClient } from '@/lib/supabase/server';
import { ToeicToolError } from '@/features/toeic-tests/toolContracts';

import { lookupEnglishDefinition } from '@/features/toeic-tests/server/toeicEnglishDefinition';

import { lookupToeicAI } from "@/features/toeic-tests/server/toeicGeminiLookup";

const MAX_TERM_LENGTH = 80;
const MAX_CONTEXT_LENGTH = 500;

function errorResponse(error: ToeicToolError) {
  const status = error.code === 'UNAUTHENTICATED' ? 401 : error.code === 'INVALID_INPUT' ? 400 : error.code === 'LOOKUP_RATE_LIMITED' ? 429 : error.code === 'LOOKUP_UNAVAILABLE' ? 503 : 500;
  return NextResponse.json({ code: error.code, message: error.code === 'LOOKUP_UNAVAILABLE' ? 'Tra từ hiện chưa khả dụng.' : error.message }, { status, headers: { 'Cache-Control': 'private, no-store' } });
}

export async function POST(request: Request) {
  try {
    const supabase = await createClient();
    const { data: { user } } = await supabase.auth.getUser();
    if (!user) throw new ToeicToolError('UNAUTHENTICATED', 'Bạn cần đăng nhập để tra từ.');
    let withinLimit = true;
    try {
      const { data, error } = await supabase.rpc('check_rate_limit', { p_bucket: 'toeic_lookup', p_limit: 20, p_window_seconds: 60 });
      if (!error) withinLimit = data !== false;
    } catch { /* fail open: don't let limiter infra errors block the lookup */ }
    if (!withinLimit) throw new ToeicToolError('LOOKUP_RATE_LIMITED', 'Bạn tra từ quá nhanh, vui lòng thử lại sau một chút.');
    const body: unknown = await request.json();
    if (!body || typeof body !== 'object' || Array.isArray(body)) throw new ToeicToolError('INVALID_INPUT', 'Dữ liệu tra từ không hợp lệ.');
    const input = body as { term?: unknown; context?: unknown };
    const term = typeof input.term === 'string' ? input.term.trim() : '';
    const context = input.context === undefined ? undefined : typeof input.context === 'string' ? input.context.trim() : null;
    if (!term || term.length > MAX_TERM_LENGTH || context === null || (context && context.length > MAX_CONTEXT_LENGTH)) throw new ToeicToolError('INVALID_INPUT', 'Từ hoặc ngữ cảnh tra cứu không hợp lệ.');
    let hasAiAccess = false;
    try {
      const { data, error } = await supabase.rpc('has_ai_access');
      hasAiAccess = !error && data === true;
    } catch { /* fail closed: no access on limiter/grant infra errors */ }
    if (hasAiAccess && (process.env.GEMINI_API_KEY || process.env.GROQ_API_KEY || process.env.OPENROUTER_API_KEY)) return NextResponse.json(await lookupToeicAI(term, context), {headers:{"Cache-Control":"private, no-store"}});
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
    return NextResponse.json(result.definitions.length ? result : await lookupEnglishDefinition(term), { headers: { 'Cache-Control': 'private, no-store' } });
  } catch (cause) {
    if (cause instanceof ToeicToolError) return errorResponse(cause);
    return errorResponse(new ToeicToolError('LOOKUP_UNAVAILABLE', 'Tra từ hiện chưa khả dụng.', { cause }));
  }
}

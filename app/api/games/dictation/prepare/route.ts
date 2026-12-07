import { NextResponse } from 'next/server';
import { createClient } from '@/lib/supabase/server';
import { prepareDictation } from '@/features/games/dictation/prepare';

export const maxDuration = 60;
export async function POST(request: Request) {
  const headers = { 'Cache-Control': 'private, no-store' };
  try {
    if (request.headers.get('origin') && request.headers.get('origin') !== new URL(request.url).origin)
      return NextResponse.json({ message: 'Yêu cầu không hợp lệ.' }, { status: 403, headers });
    const client = await createClient();
    const { data: { user } } = await client.auth.getUser();
    if (!user) return NextResponse.json({ message: 'Bạn cần đăng nhập để chơi.' }, { status: 401, headers });
    let hasAiAccess = false;
    try {
      const { data, error } = await client.rpc('has_ai_access');
      hasAiAccess = !error && data === true;
    } catch { /* fail closed: no access on grant-check infra errors */ }
    if (!hasAiAccess) return NextResponse.json({ message: 'Bạn chưa được cấp quyền chơi Nghe chép.' }, { status: 403, headers });
    let withinLimit = true;
    try {
      const { data, error } = await client.rpc('check_rate_limit', { p_bucket: 'dictation_prepare', p_limit: 6, p_window_seconds: 60 });
      if (!error) withinLimit = data !== false;
    } catch { /* fail open: don't let limiter infra errors block the game */ }
    if (!withinLimit) return NextResponse.json({ message: 'Bạn đang mở ván Nghe chép quá nhanh. Vui lòng thử lại sau một chút.' }, { status: 429, headers });
    const raw = await request.text();
    if (raw.length > 1024) return NextResponse.json({ message: 'Yêu cầu quá lớn.' }, { status: 400, headers });
    let input;
    try { input = JSON.parse(raw); }
    catch { return NextResponse.json({ message: 'Yêu cầu không hợp lệ.' }, { status: 400, headers }); }
    if (!input || ![5, 10, 15, 20].includes(input.length) ||
      (input.testId !== null && (typeof input.testId !== 'string' ||
        !/^[0-9a-f]{8}(-[0-9a-f]{4}){3}-[0-9a-f]{12}$/i.test(input.testId))))
      return NextResponse.json({ message: 'Nguồn hoặc độ dài ván không hợp lệ.' }, { status: 400, headers });
    return NextResponse.json(await prepareDictation(input.testId, input.length), { headers });
  } catch (cause) {
    const limited = cause instanceof Error && cause.message === 'DICTATION_RATE_LIMITED';
    return NextResponse.json({ message: limited
      ? 'Dịch vụ căn chỉnh audio đang đạt giới hạn. Vui lòng thử lại sau.'
      : 'Chưa chuẩn bị được audio Nghe chép. Vui lòng thử lại sau.' }, { status: limited ? 429 : 503, headers });
  }
}

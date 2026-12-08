import { after, NextResponse } from 'next/server';
import { createClient } from '@/lib/supabase/server';
import { prepareNextSentenceTest, prepareSentences } from '@/features/games/sentence/prepare';

export const maxDuration = 60;
export async function POST(request: Request) {
  const headers = { 'Cache-Control': 'private, no-store' };
  try {
    if (request.headers.get('origin') && request.headers.get('origin') !== new URL(request.url).origin)
      return NextResponse.json({ message: 'Yêu cầu không hợp lệ.' }, { status: 403, headers });
    const client = await createClient();
    const { data: { user } } = await client.auth.getUser();
    if (!user) return NextResponse.json({ message: 'Bạn cần đăng nhập để chơi.' }, { status: 401, headers });
    const raw = await request.text();
    if (raw.length > 1024) return NextResponse.json({ message: 'Yêu cầu quá lớn.' }, { status: 400, headers });
    let input;
    try { input = JSON.parse(raw); } catch { input = null; }
    if (!input || ![6, 12, 18, 24].includes(input.length) ||
      (input.testId !== null && (typeof input.testId !== 'string' ||
        !/^[0-9a-f]{8}(-[0-9a-f]{4}){3}-[0-9a-f]{12}$/i.test(input.testId))))
      return NextResponse.json({ message: 'Nguồn hoặc độ dài ván không hợp lệ.' }, { status: 400, headers });
    const result = await prepareSentences(input.testId, input.length);
    if (result.ready >= input.length && result.processed === 0) after(async () => {
      try { await prepareNextSentenceTest(); } catch { /* A future import can retry on the next game request. */ }
    });
    return NextResponse.json(result, { headers });
  } catch {
    return NextResponse.json({ message: 'Chưa chuẩn bị được câu Xây câu. Vui lòng thử lại sau ít phút.' }, { status: 503, headers });
  }
}

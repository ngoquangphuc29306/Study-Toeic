import { NextResponse } from 'next/server';
import { createClient } from '@/lib/supabase/server';
import { signAvatarPaths } from '@/features/games/server/avatarSigning';

export const dynamic = 'force-dynamic';
export const revalidate = 0;

const MAX_PATHS = 50;
const MAX_BODY_LENGTH = 8192;
const headers = { 'Cache-Control': 'private, no-store' };

export async function POST(request: Request): Promise<NextResponse> {
  try {
    const supabase = await createClient();
    const { data: { user } } = await supabase.auth.getUser();
    if (!user) return NextResponse.json({ message: 'Bạn cần đăng nhập.' }, { status: 401, headers });

    const rawBody = await request.text();
    if (rawBody.length > MAX_BODY_LENGTH)
      return NextResponse.json({ message: 'Yêu cầu quá lớn.' }, { status: 400, headers });

    let body: unknown;
    try { body = JSON.parse(rawBody); }
    catch { return NextResponse.json({ message: 'Yêu cầu không hợp lệ.' }, { status: 400, headers }); }
    if (!body || typeof body !== 'object' || Array.isArray(body))
      return NextResponse.json({ message: 'Yêu cầu không hợp lệ.' }, { status: 400, headers });

    const paths = (body as { paths?: unknown }).paths;
    if (!Array.isArray(paths) || paths.length === 0 || paths.length > MAX_PATHS ||
        paths.some((path) => typeof path !== 'string'))
      return NextResponse.json({ message: 'Danh sách ảnh đại diện không hợp lệ.' }, { status: 400, headers });

    const urls = await signAvatarPaths(paths);
    return NextResponse.json({ urls }, { headers });
  } catch {
    return NextResponse.json({ message: 'Không thể tải ảnh đại diện lúc này.' }, { status: 503, headers });
  }
}

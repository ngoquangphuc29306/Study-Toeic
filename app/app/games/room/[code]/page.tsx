import { FriendRoomPage } from '@/features/games/components/FriendRoomPage';

export const dynamic = 'force-dynamic';

export default async function GameRoomRoute({
  params,
}: {
  params: Promise<{ code: string }>;
}) {
  const { code } = await params;
  return <FriendRoomPage code={code} />;
}

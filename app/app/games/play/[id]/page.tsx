import { GameShell } from '@/features/games/components/GameShell';

export default async function GamePlayRoute({
  params,
}: {
  params: Promise<{ id: string }>;
}) {
  const { id } = await params;
  return <GameShell sessionId={id} />;
}

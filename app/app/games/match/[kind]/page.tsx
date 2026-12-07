import { QuickMatchPage } from '@/features/games/components/QuickMatchPage';
import { GAME_CATALOG, type GameKind } from '@/features/games/config/gameCatalog';

export const dynamic = 'force-dynamic';

export default async function GameMatchRoute({
  params,
  searchParams,
}: {
  params: Promise<{ kind: string }>;
  searchParams: Promise<{ length?: string }>;
}) {
  const { kind } = await params;
  const { length } = await searchParams;
  const validKind: GameKind = GAME_CATALOG.some((g) => g.kind === kind)
    ? (kind as GameKind)
    : 'grammar';
  const parsedLength = Number(length);
  const safeLength =
    Number.isInteger(parsedLength) && parsedLength > 0 ? parsedLength : 10;

  return <QuickMatchPage kind={validKind} length={safeLength} />;
}

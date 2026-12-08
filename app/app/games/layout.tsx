import { GameChrome } from '@/features/games/components/GameChrome';

export default function GamesLayout({ children }: { children: React.ReactNode }) {
  return <GameChrome>{children}</GameChrome>;
}

import { redirect } from 'next/navigation';

export default function GamesLobbyRoute() {
  redirect('/app?tab=games');
}

import { redirect } from 'next/navigation';
import AppPageContent from './AppPageContent';

export default async function AppPage({ searchParams }: {
  searchParams: Promise<{ tab?: string }>;
}) {
  const params = await searchParams;
  if (params.tab === 'games') redirect('/app/games');
  return <AppPageContent />;
}

import { notFound } from 'next/navigation';
import { personalPreviewAccess } from '@/features/gamification/server/previewAccess';
import { CommunityPreview } from '@/features/gamification/components/CommunityPreview';
export const dynamic = 'force-dynamic';
export default async function CommunityPage({ searchParams }: { searchParams: Promise<{ share?: string | string[] }> }) {
  const access = await personalPreviewAccess();
  if (!access) notFound();
  const { share } = await searchParams;
  if (share !== undefined && (typeof share !== 'string' || !/^[0-9a-f]{8}(-[0-9a-f]{4}){3}-[0-9a-f]{12}$/i.test(share))) notFound();
  return <CommunityPreview userId={access.userId} shareReference={share ?? null} />;
}

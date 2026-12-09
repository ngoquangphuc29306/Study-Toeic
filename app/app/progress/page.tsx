import { notFound } from 'next/navigation';
import { personalPreviewAccess } from '@/features/gamification/server/previewAccess';
import { PersonalPreview } from '@/features/gamification/components/PersonalPreview';

export const dynamic = 'force-dynamic';
export default async function PersonalProgressPage({ searchParams }: {
  searchParams: Promise<{ activity?: string | string[] }>;
}) {
  const access = await personalPreviewAccess();
  if (!access) notFound();
  const { activity } = await searchParams;
  if (activity !== undefined && (typeof activity !== 'string'
    || !/^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i.test(activity))) notFound();
  return <PersonalPreview userId={access.userId} activityReference={activity ?? null} />;
}

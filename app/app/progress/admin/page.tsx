import { notFound } from 'next/navigation';
import { personalPreviewAccess } from '@/features/gamification/server/previewAccess';
import { LearningAdminPreview } from '@/features/gamification/components/LearningAdminPreview';
export const dynamic = 'force-dynamic';
export default async function Page() {
  const access = await personalPreviewAccess();
  if (!access) notFound();
  const { data, error } = await access.client.rpc('has_learning_admin_access');
  if (error || data !== true) notFound();
  return <LearningAdminPreview userId={access.userId} />;
}

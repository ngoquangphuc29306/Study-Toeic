import { notFound } from 'next/navigation';
import { personalPreviewAccess } from '@/features/gamification/server/previewAccess';
import { ProgressChrome } from '@/features/gamification/components/ProgressChrome';
export default async function ProgressLayout({ children }: { children: React.ReactNode }) {
  const access = await personalPreviewAccess();
  if (!access) notFound();
  return <ProgressChrome key={access.userId} userId={access.userId}>{children}</ProgressChrome>;
}

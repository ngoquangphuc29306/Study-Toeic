import { notFound } from 'next/navigation';
import { personalPreviewAccess } from '@/features/gamification/server/previewAccess';
import { PrivateFlashcardPreview } from '@/features/gamification/components/PrivateFlashcardPreview';

export const dynamic = 'force-dynamic';
export default async function PrivateFlashcardPage() {
  const access = await personalPreviewAccess();
  if (!access) notFound();
  return <PrivateFlashcardPreview userId={access.userId} />;
}

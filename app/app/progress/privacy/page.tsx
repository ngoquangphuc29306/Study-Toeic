import { notFound } from 'next/navigation';
import { personalPreviewAccess } from '@/features/gamification/server/previewAccess';
import { LearningPrivacyPreview } from '@/features/gamification/components/LearningPrivacyPreview';
export const dynamic = 'force-dynamic';
export default async function Page() {
  const access = await personalPreviewAccess();
  if (!access) notFound();
  const email = process.env.GAMIFICATION_SUPPORT_EMAIL?.trim();
  return <LearningPrivacyPreview userId={access.userId} supportEmail={email && /^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email) ? email : null} />;
}

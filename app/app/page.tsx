import AppPageContent from './AppPageContent';

// Production keeps the auth-neutral static shell; only the local dev menu checks preview access.
export default function AppPage() {
  if (process.env.NODE_ENV !== 'development') return <AppPageContent />;
  return import('@/features/gamification/server/previewAccess').then(module => module.personalPreviewAccess())
    .catch(() => null).then(access => <AppPageContent localProgressUserId={access?.userId} />);
}

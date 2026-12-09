import { InvitationListener } from '@/features/games/components/InvitationListener';
import { LearningRolloutProvider } from '@/features/gamification/components/LearningRollout';

/**
 * Scoped to the authenticated /app/** route tree only. InvitationListener
 * creates a Supabase client and polls Game invitations/presence on mount —
 * real work only a signed-in user inside the app needs, so it must not load
 * on the public marketing/login/signup pages that share the root layout.
 */
export default function AppLayout({ children }: { children: React.ReactNode }) {
  return (
    <LearningRolloutProvider>
      <InvitationListener />
      {children}
    </LearningRolloutProvider>
  );
}

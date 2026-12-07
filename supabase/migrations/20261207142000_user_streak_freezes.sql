-- Streak Freeze: protects a user's study streak when they miss a day.
-- Each user starts with 1 free Freeze, can hold up to 3, and earns +1 every 7-day streak milestone.

CREATE TABLE IF NOT EXISTS public.user_streak_freezes (
  user_id UUID PRIMARY KEY REFERENCES auth.users(id) ON DELETE CASCADE,
  freeze_count INTEGER NOT NULL DEFAULT 1 CHECK (freeze_count >= 0 AND freeze_count <= 3),
  frozen_dates TEXT[] NOT NULL DEFAULT '{}'::TEXT[],
  last_milestone_awarded INTEGER NOT NULL DEFAULT 0 CHECK (last_milestone_awarded >= 0),
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

ALTER TABLE public.user_streak_freezes ENABLE ROW LEVEL SECURITY;

DROP POLICY IF EXISTS "Users can view own streak freezes" ON public.user_streak_freezes;
CREATE POLICY "Users can view own streak freezes"
  ON public.user_streak_freezes
  FOR SELECT
  USING (auth.uid() = user_id);

DROP POLICY IF EXISTS "Users can insert own streak freezes" ON public.user_streak_freezes;
CREATE POLICY "Users can insert own streak freezes"
  ON public.user_streak_freezes
  FOR INSERT
  WITH CHECK (auth.uid() = user_id);

DROP POLICY IF EXISTS "Users can update own streak freezes" ON public.user_streak_freezes;
CREATE POLICY "Users can update own streak freezes"
  ON public.user_streak_freezes
  FOR UPDATE
  USING (auth.uid() = user_id)
  WITH CHECK (auth.uid() = user_id);

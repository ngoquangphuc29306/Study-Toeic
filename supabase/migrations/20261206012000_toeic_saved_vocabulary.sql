CREATE TABLE public.toeic_saved_vocabulary (
  user_id UUID NOT NULL DEFAULT auth.uid() REFERENCES auth.users(id) ON DELETE CASCADE,
  test_id UUID NOT NULL REFERENCES public.toeic_tests(id) ON DELETE CASCADE,
  word TEXT NOT NULL CHECK (length(btrim(word)) BETWEEN 1 AND 200),
  meaning_vi TEXT NOT NULL CHECK (length(btrim(meaning_vi)) BETWEEN 1 AND 2000),
  part_of_speech TEXT CHECK (length(part_of_speech)<=100),
  created_at TIMESTAMPTZ NOT NULL DEFAULT now(),
  PRIMARY KEY(user_id,test_id,word)
);
ALTER TABLE public.toeic_saved_vocabulary ENABLE ROW LEVEL SECURITY;
REVOKE ALL ON public.toeic_saved_vocabulary FROM PUBLIC,anon,authenticated;
GRANT SELECT,INSERT,UPDATE,DELETE ON public.toeic_saved_vocabulary TO authenticated;
CREATE POLICY toeic_saved_vocabulary_owner ON public.toeic_saved_vocabulary
  FOR ALL TO authenticated USING (user_id=(SELECT auth.uid())) WITH CHECK (user_id=(SELECT auth.uid()));

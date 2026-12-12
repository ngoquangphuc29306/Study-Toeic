CREATE TABLE public.toeic_knowledge_user_state (
  user_id uuid NOT NULL DEFAULT auth.uid() REFERENCES auth.users(id) ON DELETE CASCADE,
  article_id text NOT NULL CHECK (article_id ~ '^[a-z][a-z0-9-]{2,99}$'),
  is_favorite boolean NOT NULL DEFAULT false,
  read_at timestamptz,
  read_revision integer CHECK (read_revision > 0),
  section_id text CHECK (section_id ~ '^[a-z][a-z0-9-]{0,99}$'),
  position_revision integer CHECK (position_revision > 0),
  position_version bigint NOT NULL DEFAULT 0 CHECK (position_version >= 0),
  position_saved_at timestamptz,
  updated_at timestamptz NOT NULL DEFAULT now(),
  PRIMARY KEY (user_id, article_id),
  CHECK ((read_at IS NULL) = (read_revision IS NULL))
);
CREATE INDEX toeic_knowledge_recent ON public.toeic_knowledge_user_state(user_id, position_saved_at DESC);
ALTER TABLE public.toeic_knowledge_user_state ENABLE ROW LEVEL SECURITY;
REVOKE ALL ON public.toeic_knowledge_user_state FROM PUBLIC, anon, authenticated;
GRANT SELECT, INSERT, UPDATE ON public.toeic_knowledge_user_state TO authenticated;
CREATE POLICY knowledge_owner ON public.toeic_knowledge_user_state FOR ALL TO authenticated
  USING (user_id=(SELECT auth.uid())) WITH CHECK (user_id=(SELECT auth.uid()));

CREATE FUNCTION public.patch_toeic_knowledge_state(
  p_article_id text, p_action text, p_value boolean DEFAULT NULL, p_revision integer DEFAULT NULL,
  p_section_id text DEFAULT NULL, p_expected_position_version bigint DEFAULT NULL
) RETURNS jsonb LANGUAGE plpgsql SECURITY INVOKER SET search_path = pg_catalog, public AS $$
DECLARE v_user uuid := auth.uid(); v_row public.toeic_knowledge_user_state;
BEGIN
  IF v_user IS NULL THEN RAISE EXCEPTION 'UNAUTHENTICATED'; END IF;
  IF p_article_id IS NULL OR p_article_id !~ '^[a-z][a-z0-9-]{2,99}$'
    OR p_action IS NULL OR p_action NOT IN ('favorite','read','position') THEN RAISE EXCEPTION 'INVALID_INPUT'; END IF;
  IF p_action IN ('favorite','read') AND p_value IS NULL THEN RAISE EXCEPTION 'INVALID_INPUT'; END IF;
  IF p_action IN ('read','position') AND (p_revision IS NULL OR p_revision < 1) THEN RAISE EXCEPTION 'INVALID_INPUT'; END IF;
  IF p_action='position' AND (p_section_id IS NULL OR p_section_id !~ '^[a-z][a-z0-9-]{0,99}$'
    OR p_expected_position_version IS NULL OR p_expected_position_version<0) THEN RAISE EXCEPTION 'INVALID_INPUT'; END IF;
  INSERT INTO public.toeic_knowledge_user_state(user_id,article_id) VALUES(v_user,p_article_id) ON CONFLICT DO NOTHING;
  SELECT * INTO STRICT v_row FROM public.toeic_knowledge_user_state WHERE user_id=v_user AND article_id=p_article_id FOR UPDATE;
  IF p_action='position' AND v_row.position_version<>p_expected_position_version THEN
    RETURN jsonb_build_object('status','conflict','state',to_jsonb(v_row));
  END IF;
  IF p_action='favorite' THEN
    UPDATE public.toeic_knowledge_user_state SET is_favorite=p_value,updated_at=clock_timestamp() WHERE user_id=v_user AND article_id=p_article_id;
  ELSIF p_action='read' THEN
    UPDATE public.toeic_knowledge_user_state SET read_at=CASE WHEN p_value THEN clock_timestamp() ELSE NULL END,
      read_revision=CASE WHEN p_value THEN p_revision ELSE NULL END,updated_at=clock_timestamp() WHERE user_id=v_user AND article_id=p_article_id;
  ELSE
    UPDATE public.toeic_knowledge_user_state SET section_id=p_section_id,position_revision=p_revision,position_version=position_version+1,
      position_saved_at=clock_timestamp(),updated_at=clock_timestamp() WHERE user_id=v_user AND article_id=p_article_id;
  END IF;
  SELECT * INTO STRICT v_row FROM public.toeic_knowledge_user_state WHERE user_id=v_user AND article_id=p_article_id;
  RETURN jsonb_build_object('status','ok','state',to_jsonb(v_row));
END;
$$;
REVOKE ALL ON FUNCTION public.patch_toeic_knowledge_state(text,text,boolean,integer,text,bigint) FROM PUBLIC, anon;
GRANT EXECUTE ON FUNCTION public.patch_toeic_knowledge_state(text,text,boolean,integer,text,bigint) TO authenticated;

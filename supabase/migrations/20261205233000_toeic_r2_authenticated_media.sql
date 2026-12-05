-- Read only published TOEIC media references using the caller's authenticated session.
CREATE OR REPLACE FUNCTION public.get_toeic_media_references(p_test_id UUID)
RETURNS JSONB LANGUAGE plpgsql SECURITY DEFINER SET search_path = public, pg_temp AS $$
DECLARE v_test public.toeic_tests%ROWTYPE;
BEGIN
  IF auth.uid() IS NULL THEN RAISE EXCEPTION 'UNAUTHENTICATED'; END IF;
  SELECT * INTO v_test FROM public.toeic_tests WHERE id = p_test_id AND status = 'published';
  IF NOT FOUND THEN RAISE EXCEPTION 'TEST_NOT_FOUND'; END IF;
  RETURN jsonb_build_object('id',v_test.id,'status',v_test.status,'media_folder',v_test.media_folder,
    'paths',(SELECT coalesce(jsonb_agg(DISTINCT path),'[]'::jsonb) FROM (
      SELECT audio_path AS path FROM public.toeic_questions WHERE test_id=p_test_id
      UNION SELECT image_path FROM public.toeic_questions WHERE test_id=p_test_id
      UNION SELECT audio_path FROM public.toeic_passages WHERE test_id=p_test_id
      UNION SELECT image_path FROM public.toeic_passages WHERE test_id=p_test_id
    ) refs WHERE path IS NOT NULL));
END;
$$;
REVOKE ALL ON FUNCTION public.get_toeic_media_references(UUID) FROM PUBLIC,anon,authenticated;
GRANT EXECUTE ON FUNCTION public.get_toeic_media_references(UUID) TO authenticated;

CREATE OR REPLACE FUNCTION public.delete_toeic_attempt_history(p_test_id UUID)
RETURNS INTEGER LANGUAGE plpgsql SECURITY DEFINER SET search_path=public,pg_temp AS $$
DECLARE v_user UUID := auth.uid(); v_count INTEGER;
BEGIN
  IF v_user IS NULL THEN RAISE EXCEPTION 'UNAUTHENTICATED'; END IF;
  IF p_test_id IS NULL THEN RAISE EXCEPTION 'INVALID_INPUT'; END IF;
  PERFORM id FROM public.toeic_test_attempts WHERE user_id=v_user AND test_id=p_test_id FOR UPDATE;
  UPDATE public.toeic_test_attempts SET wrong_retry_source_attempt_id=NULL
    WHERE user_id=v_user AND test_id=p_test_id AND wrong_retry_source_attempt_id IN
    (SELECT id FROM public.toeic_test_attempts WHERE user_id=v_user AND test_id=p_test_id AND mode='practice' AND status<>'in_progress');
  DELETE FROM public.toeic_test_attempts WHERE user_id=v_user AND test_id=p_test_id AND mode='practice' AND status<>'in_progress';
  GET DIAGNOSTICS v_count=ROW_COUNT;
  RETURN v_count;
END; $$;
REVOKE ALL ON FUNCTION public.delete_toeic_attempt_history(UUID) FROM PUBLIC,anon,authenticated;
GRANT EXECUTE ON FUNCTION public.delete_toeic_attempt_history(UUID) TO authenticated;

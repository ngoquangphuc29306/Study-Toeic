-- Only expose the seven counts for a published test, using the same read
-- boundary as get_published_toeic_test_part.
CREATE FUNCTION public.get_published_toeic_part_counts(p_test_id uuid)
RETURNS jsonb
LANGUAGE plpgsql STABLE SECURITY DEFINER
SET search_path = public, pg_temp
AS $$
BEGIN
  IF auth.uid() IS NULL THEN RAISE EXCEPTION 'UNAUTHENTICATED'; END IF;
  IF NOT EXISTS (SELECT 1 FROM public.toeic_tests WHERE id = p_test_id AND status = 'published') THEN
    RAISE EXCEPTION 'TEST_NOT_PUBLISHED';
  END IF;
  RETURN (
    SELECT jsonb_object_agg(parts.part, coalesce(counts.total, 0))
    FROM generate_series(1, 7) AS parts(part)
    LEFT JOIN (
      SELECT part, count(*) AS total FROM public.toeic_questions
      WHERE test_id = p_test_id GROUP BY part
    ) AS counts USING (part)
  );
END;
$$;

REVOKE ALL ON FUNCTION public.get_published_toeic_part_counts(uuid) FROM PUBLIC, anon;
GRANT EXECUTE ON FUNCTION public.get_published_toeic_part_counts(uuid) TO authenticated;

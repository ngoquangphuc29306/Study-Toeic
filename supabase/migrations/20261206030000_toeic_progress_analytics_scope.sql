-- Extend `get_toeic_progress_analytics` to support optional test-set / per-test scoping (`p_test_ids`).
-- Dropping the 2-argument signature avoids PostgREST overload ambiguity when `p_test_ids` is omitted.

DROP FUNCTION IF EXISTS public.get_toeic_progress_analytics(TEXT, INTEGER);

CREATE OR REPLACE FUNCTION public.get_toeic_progress_analytics(
    p_mode TEXT,
    p_days INTEGER DEFAULT NULL,
    p_test_ids UUID[] DEFAULT NULL
)
RETURNS JSONB
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public, pg_temp
AS $$
DECLARE
    v_user_id UUID := auth.uid();
    v_cutoff TIMESTAMPTZ := CASE
        WHEN p_days IS NOT NULL AND p_days > 0 THEN clock_timestamp() - make_interval(days => p_days)
        ELSE NULL
    END;
    v_result JSONB;
BEGIN
    IF v_user_id IS NULL THEN
        RAISE EXCEPTION 'UNAUTHENTICATED' USING ERRCODE = 'P0001';
    END IF;
    IF p_mode NOT IN ('practice', 'exam') THEN
        RAISE EXCEPTION 'INVALID_INPUT' USING ERRCODE = 'P0001';
    END IF;
    IF p_days IS NOT NULL AND (p_days < 1 OR p_days > 3650) THEN
        RAISE EXCEPTION 'INVALID_INPUT' USING ERRCODE = 'P0001';
    END IF;

    WITH scoped_attempts AS (
        SELECT
            a.id,
            a.test_id,
            a.started_at,
            a.submitted_at,
            a.selected_parts,
            GREATEST(0, EXTRACT(EPOCH FROM (COALESCE(a.submitted_at, a.started_at) - a.started_at))::INTEGER) AS duration_seconds,
            COALESCE((a.submission_result ->> 'answeredQuestions')::INTEGER, 0) AS answered_questions,
            COALESCE((a.submission_result ->> 'correctQuestions')::INTEGER, 0) AS correct_questions,
            COALESCE((a.submission_result ->> 'totalQuestions')::INTEGER, 0) AS total_questions,
            COALESCE((a.submission_result ->> 'listeningCorrect')::INTEGER, 0) AS listening_correct,
            COALESCE((a.submission_result ->> 'listeningTotal')::INTEGER, 0) AS listening_total,
            COALESCE((a.submission_result ->> 'readingCorrect')::INTEGER, 0) AS reading_correct,
            COALESCE((a.submission_result ->> 'readingTotal')::INTEGER, 0) AS reading_total
        FROM public.toeic_test_attempts AS a
        LEFT JOIN public.toeic_test_progress_preferences AS pref
          ON pref.user_id = v_user_id AND pref.test_id = a.test_id
        WHERE a.user_id = v_user_id
          AND a.mode = p_mode
          AND a.status = 'submitted'
          AND a.submission_result IS NOT NULL
          AND COALESCE(pref.hidden, FALSE) = FALSE
          AND (v_cutoff IS NULL OR a.submitted_at >= v_cutoff)
          AND (p_test_ids IS NULL OR a.test_id = ANY(p_test_ids))
    ),
    summary AS (
        SELECT
            COUNT(*)::INTEGER AS total_attempts,
            COUNT(DISTINCT test_id)::INTEGER AS distinct_tests,
            COALESCE(SUM(answered_questions), 0)::INTEGER AS total_answered,
            COALESCE(SUM(correct_questions), 0)::INTEGER AS total_correct,
            COALESCE(SUM(GREATEST(0, answered_questions - correct_questions)), 0)::INTEGER AS total_wrong,
            COALESCE(SUM(duration_seconds), 0)::INTEGER AS total_duration_seconds,
            COALESCE(SUM(listening_correct), 0)::INTEGER AS listening_correct,
            COALESCE(SUM(listening_total), 0)::INTEGER AS listening_total,
            COALESCE(SUM(reading_correct), 0)::INTEGER AS reading_correct,
            COALESCE(SUM(reading_total), 0)::INTEGER AS reading_total
        FROM scoped_attempts
    ),
    part_stats AS (
        SELECT
            aq.part::INTEGER AS part,
            COUNT(*)::INTEGER AS total_questions,
            COUNT(*) FILTER (WHERE ans.selected_answer IS NOT NULL)::INTEGER AS answered_questions,
            COUNT(*) FILTER (WHERE ans.is_correct IS TRUE)::INTEGER AS correct_questions
        FROM scoped_attempts AS sa
        JOIN public.toeic_attempt_questions AS aq ON aq.attempt_id = sa.id
        LEFT JOIN public.toeic_test_answers AS ans
          ON ans.attempt_id = aq.attempt_id AND ans.question_id = aq.question_id
        GROUP BY aq.part
        ORDER BY aq.part
    ),
    daily_stats AS (
        SELECT
            to_char((sa.submitted_at AT TIME ZONE 'Asia/Ho_Chi_Minh')::DATE, 'YYYY-MM-DD') AS day,
            COUNT(*)::INTEGER AS attempts,
            COALESCE(SUM(sa.answered_questions), 0)::INTEGER AS answered_questions,
            COALESCE(SUM(sa.correct_questions), 0)::INTEGER AS correct_questions,
            COALESCE(SUM(sa.listening_correct), 0)::INTEGER AS listening_correct,
            COALESCE(SUM(sa.listening_total), 0)::INTEGER AS listening_total,
            COALESCE(SUM(sa.reading_correct), 0)::INTEGER AS reading_correct,
            COALESCE(SUM(sa.reading_total), 0)::INTEGER AS reading_total,
            COALESCE(SUM(sa.duration_seconds), 0)::INTEGER AS duration_seconds
        FROM scoped_attempts AS sa
        WHERE sa.submitted_at IS NOT NULL
        GROUP BY (sa.submitted_at AT TIME ZONE 'Asia/Ho_Chi_Minh')::DATE
        ORDER BY day ASC
    ),
    all_active_days AS (
        SELECT DISTINCT (a.submitted_at AT TIME ZONE 'Asia/Ho_Chi_Minh')::DATE AS d
        FROM public.toeic_test_attempts AS a
        WHERE a.user_id = v_user_id
          AND a.status = 'submitted'
          AND a.submitted_at IS NOT NULL
          AND (p_test_ids IS NULL OR a.test_id = ANY(p_test_ids))
    )
    SELECT jsonb_build_object(
        'mode', p_mode,
        'days', p_days,
        'source', 'server',
        'summary', (SELECT to_jsonb(summary) FROM summary),
        'parts', COALESCE((SELECT jsonb_agg(to_jsonb(part_stats) ORDER BY part_stats.part) FROM part_stats), '[]'::JSONB),
        'daily', COALESCE((SELECT jsonb_agg(to_jsonb(daily_stats) ORDER BY daily_stats.day) FROM daily_stats), '[]'::JSONB),
        'activeDays', COALESCE((SELECT jsonb_agg(to_char(d, 'YYYY-MM-DD') ORDER BY d DESC) FROM all_active_days), '[]'::JSONB)
    ) INTO v_result;

    RETURN v_result;
END;
$$;

REVOKE ALL ON FUNCTION public.get_toeic_progress_analytics(TEXT, INTEGER, UUID[]) FROM PUBLIC, anon, authenticated;
GRANT EXECUTE ON FUNCTION public.get_toeic_progress_analytics(TEXT, INTEGER, UUID[]) TO authenticated;

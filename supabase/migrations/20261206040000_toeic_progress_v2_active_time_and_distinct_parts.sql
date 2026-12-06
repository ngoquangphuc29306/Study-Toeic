-- Progress v2:
-- 1. Measure real active study duration (`active_duration_seconds`), paused on exit/hidden tab.
-- 2. Support `in_progress` + `submitted` analytics without double-counting (same `attempt_id`).
-- 3. Count unique answered questions (`COUNT(DISTINCT question_id)`) per Part against total Part questions in scope.
-- 4. Compute Exam best/average estimated scores per submitted attempt.

ALTER TABLE public.toeic_test_attempts
  ADD COLUMN IF NOT EXISTS active_duration_seconds INTEGER NOT NULL DEFAULT 0
  CHECK (active_duration_seconds >= 0);

CREATE OR REPLACE FUNCTION public.record_toeic_active_duration(
    p_attempt_id UUID,
    p_delta_seconds INTEGER
)
RETURNS INTEGER
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public, pg_temp
AS $$
DECLARE
    v_user_id UUID := auth.uid();
    v_clamped INTEGER := GREATEST(0, LEAST(COALESCE(p_delta_seconds, 0), 300));
    v_total INTEGER;
BEGIN
    IF v_user_id IS NULL THEN
        RAISE EXCEPTION 'UNAUTHENTICATED' USING ERRCODE = 'P0001';
    END IF;
    IF v_clamped <= 0 THEN
        SELECT active_duration_seconds INTO v_total
        FROM public.toeic_test_attempts
        WHERE id = p_attempt_id AND user_id = v_user_id;
        RETURN COALESCE(v_total, 0);
    END IF;

    UPDATE public.toeic_test_attempts
    SET active_duration_seconds = active_duration_seconds + v_clamped
    WHERE id = p_attempt_id
      AND user_id = v_user_id
      AND status = 'in_progress'
    RETURNING active_duration_seconds INTO v_total;

    RETURN COALESCE(v_total, 0);
END;
$$;

REVOKE ALL ON FUNCTION public.record_toeic_active_duration(UUID, INTEGER) FROM PUBLIC, anon, authenticated;
GRANT EXECUTE ON FUNCTION public.record_toeic_active_duration(UUID, INTEGER) TO authenticated;

DROP FUNCTION IF EXISTS public.get_toeic_progress_analytics(TEXT, INTEGER, UUID[]);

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

    WITH visible_attempts AS (
        SELECT
            a.id,
            a.test_id,
            a.mode,
            a.status,
            a.started_at,
            a.submitted_at,
            a.updated_at,
            a.total_questions AS attempt_total_questions,
            COALESCE(a.active_duration_seconds, 0)::INTEGER AS active_duration_seconds,
            COALESCE((a.submission_result ->> 'answeredQuestions')::INTEGER, 0) AS answered_questions,
            COALESCE((a.submission_result ->> 'correctQuestions')::INTEGER, 0) AS correct_questions,
            COALESCE((a.submission_result ->> 'totalQuestions')::INTEGER, a.total_questions, 0) AS total_questions,
            COALESCE((a.submission_result ->> 'listeningCorrect')::INTEGER, 0) AS listening_correct,
            COALESCE((a.submission_result ->> 'listeningTotal')::INTEGER, 0) AS listening_total,
            COALESCE((a.submission_result ->> 'readingCorrect')::INTEGER, 0) AS reading_correct,
            COALESCE((a.submission_result ->> 'readingTotal')::INTEGER, 0) AS reading_total
        FROM public.toeic_test_attempts AS a
        LEFT JOIN public.toeic_test_progress_preferences AS pref
          ON pref.user_id = v_user_id AND pref.test_id = a.test_id
        WHERE a.user_id = v_user_id
          AND a.mode = p_mode
          AND COALESCE(pref.hidden, FALSE) = FALSE
          AND (p_test_ids IS NULL OR a.test_id = ANY(p_test_ids))
    ),
    submitted_attempts AS (
        SELECT *
        FROM visible_attempts
        WHERE status = 'submitted'
          AND (v_cutoff IS NULL OR submitted_at >= v_cutoff)
    ),
    in_progress_attempts AS (
        SELECT *
        FROM visible_attempts
        WHERE status = 'in_progress'
    ),
    -- Practice mode includes both submitted and in_progress attempts (each attempt_id appears once -> zero double-count).
    -- Exam mode includes ONLY submitted attempts in graded metrics.
    graded_attempts AS (
        SELECT * FROM submitted_attempts
        UNION ALL
        SELECT * FROM in_progress_attempts WHERE p_mode = 'practice'
    ),
    graded_answer_rows AS (
        SELECT
            ga.id AS attempt_id,
            ga.test_id,
            ga.status AS attempt_status,
            aq.part::INTEGER AS part,
            aq.question_id,
            ans.selected_answer,
            ans.is_correct,
            COALESCE(ans.updated_at, ga.submitted_at, ga.updated_at) AS activity_at
        FROM graded_attempts AS ga
        JOIN public.toeic_attempt_questions AS aq ON aq.attempt_id = ga.id
        LEFT JOIN public.toeic_test_answers AS ans
          ON ans.attempt_id = aq.attempt_id AND ans.question_id = aq.question_id
    ),
    in_progress_answer_stats AS (
        SELECT
            COUNT(DISTINCT ia.id)::INTEGER AS attempts,
            COALESCE(SUM(ia.attempt_total_questions), 0)::INTEGER AS total_questions,
            COUNT(ans.question_id) FILTER (WHERE ans.selected_answer IS NOT NULL)::INTEGER AS answered_questions,
            COUNT(ans.question_id) FILTER (WHERE ans.selected_answer IS NOT NULL AND ans.is_correct IS NOT NULL)::INTEGER AS checked_questions,
            COUNT(ans.question_id) FILTER (WHERE ans.selected_answer IS NOT NULL AND ans.is_correct IS TRUE)::INTEGER AS correct_questions,
            (SELECT id FROM in_progress_attempts ORDER BY updated_at DESC LIMIT 1) AS latest_attempt_id,
            (SELECT test_id FROM in_progress_attempts ORDER BY updated_at DESC LIMIT 1) AS latest_test_id
        FROM in_progress_attempts AS ia
        LEFT JOIN public.toeic_test_answers AS ans ON ans.attempt_id = ia.id
    ),
    -- Latest answer per distinct question_id across graded attempts for accurate coverage & mastery
    latest_distinct_answers AS (
        SELECT DISTINCT ON (gar.question_id)
            gar.question_id,
            gar.part,
            gar.selected_answer,
            gar.is_correct
        FROM graded_answer_rows AS gar
        WHERE gar.selected_answer IS NOT NULL
        ORDER BY gar.question_id, gar.activity_at DESC
    ),
    scope_test_ids AS (
        SELECT unnest(p_test_ids) AS test_id
        WHERE p_test_ids IS NOT NULL
        UNION
        SELECT DISTINCT test_id FROM graded_attempts WHERE p_test_ids IS NULL
    ),
    scope_part_totals AS (
        SELECT
            q.part::INTEGER AS part,
            COUNT(DISTINCT q.id)::INTEGER AS scope_total_questions
        FROM public.toeic_questions AS q
        JOIN scope_test_ids AS st ON st.test_id = q.test_id
        GROUP BY q.part
    ),
    part_stats AS (
        SELECT
            p.part,
            COALESCE(spt.scope_total_questions, 0)::INTEGER AS scope_total_questions,
            COUNT(DISTINCT lda.question_id)::INTEGER AS unique_answered_questions,
            COUNT(DISTINCT lda.question_id) FILTER (WHERE lda.is_correct IS NOT NULL)::INTEGER AS checked_questions,
            COUNT(DISTINCT lda.question_id) FILTER (WHERE lda.is_correct IS TRUE)::INTEGER AS correct_questions,
            COALESCE((
                SELECT COUNT(*)::INTEGER
                FROM graded_answer_rows AS gar
                WHERE gar.part = p.part AND gar.selected_answer IS NOT NULL
            ), 0)::INTEGER AS practice_reps
        FROM (VALUES (1), (2), (3), (4), (5), (6), (7)) AS p(part)
        LEFT JOIN scope_part_totals AS spt ON spt.part = p.part
        LEFT JOIN latest_distinct_answers AS lda ON lda.part = p.part
        GROUP BY p.part, spt.scope_total_questions
        ORDER BY p.part
    ),
    summary AS (
        SELECT
            (SELECT COUNT(*)::INTEGER FROM submitted_attempts) AS submitted_attempts,
            (SELECT COUNT(*)::INTEGER FROM in_progress_attempts) AS in_progress_attempts,
            (SELECT COUNT(DISTINCT test_id)::INTEGER FROM graded_attempts) AS distinct_tests,
            CASE
                WHEN p_mode = 'exam' THEN COALESCE((SELECT SUM(answered_questions)::INTEGER FROM submitted_attempts), 0)
                ELSE (SELECT COUNT(*)::INTEGER FROM graded_answer_rows WHERE selected_answer IS NOT NULL)
            END AS total_answered,
            CASE
                WHEN p_mode = 'exam' THEN COALESCE((SELECT SUM(total_questions)::INTEGER FROM submitted_attempts), 0)
                ELSE (SELECT COUNT(*)::INTEGER FROM graded_answer_rows)
            END AS total_questions_attempted,
            CASE
                WHEN p_mode = 'exam' THEN COALESCE((SELECT SUM(answered_questions)::INTEGER FROM submitted_attempts), 0)
                ELSE (SELECT COUNT(*)::INTEGER FROM graded_answer_rows WHERE selected_answer IS NOT NULL AND is_correct IS NOT NULL)
            END AS checked_answered,
            CASE
                WHEN p_mode = 'exam' THEN COALESCE((SELECT SUM(correct_questions)::INTEGER FROM submitted_attempts), 0)
                ELSE (SELECT COUNT(*)::INTEGER FROM graded_answer_rows WHERE selected_answer IS NOT NULL AND is_correct IS TRUE)
            END AS total_correct,
            CASE
                WHEN p_mode = 'exam' THEN COALESCE((SELECT SUM(GREATEST(0, answered_questions - correct_questions))::INTEGER FROM submitted_attempts), 0)
                ELSE (SELECT COUNT(*)::INTEGER FROM graded_answer_rows WHERE selected_answer IS NOT NULL AND is_correct IS FALSE)
            END AS total_wrong,
            CASE
                WHEN p_mode = 'exam' THEN COALESCE((SELECT SUM(GREATEST(0, total_questions - answered_questions))::INTEGER FROM submitted_attempts), 0)
                ELSE 0
            END AS total_unanswered,
            COALESCE((SELECT SUM(active_duration_seconds)::INTEGER FROM graded_attempts), 0) AS total_active_duration_seconds,
            CASE
                WHEN p_mode = 'exam' THEN COALESCE((SELECT SUM(listening_correct)::INTEGER FROM submitted_attempts), 0)
                ELSE (SELECT COUNT(*)::INTEGER FROM graded_answer_rows WHERE part <= 4 AND selected_answer IS NOT NULL AND is_correct IS TRUE)
            END AS listening_correct,
            CASE
                WHEN p_mode = 'exam' THEN COALESCE((SELECT SUM(listening_total)::INTEGER FROM submitted_attempts), 0)
                ELSE (SELECT COUNT(*)::INTEGER FROM graded_answer_rows WHERE part <= 4 AND selected_answer IS NOT NULL AND is_correct IS NOT NULL)
            END AS listening_total,
            CASE
                WHEN p_mode = 'exam' THEN COALESCE((SELECT SUM(reading_correct)::INTEGER FROM submitted_attempts), 0)
                ELSE (SELECT COUNT(*)::INTEGER FROM graded_answer_rows WHERE part >= 5 AND selected_answer IS NOT NULL AND is_correct IS TRUE)
            END AS reading_correct,
            CASE
                WHEN p_mode = 'exam' THEN COALESCE((SELECT SUM(reading_total)::INTEGER FROM submitted_attempts), 0)
                ELSE (SELECT COUNT(*)::INTEGER FROM graded_answer_rows WHERE part >= 5 AND selected_answer IS NOT NULL AND is_correct IS NOT NULL)
            END AS reading_total
    ),
    exam_submissions AS (
        SELECT
            sa.id,
            sa.listening_correct,
            sa.listening_total,
            sa.reading_correct,
            sa.reading_total
        FROM submitted_attempts AS sa
        WHERE p_mode = 'exam'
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
            COALESCE(SUM(sa.active_duration_seconds), 0)::INTEGER AS duration_seconds
        FROM submitted_attempts AS sa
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
        'inProgress', (SELECT to_jsonb(in_progress_answer_stats) FROM in_progress_answer_stats),
        'examSubmissions', COALESCE((SELECT jsonb_agg(to_jsonb(exam_submissions)) FROM exam_submissions), '[]'::JSONB),
        'parts', COALESCE((SELECT jsonb_agg(to_jsonb(part_stats) ORDER BY part_stats.part) FROM part_stats), '[]'::JSONB),
        'daily', COALESCE((SELECT jsonb_agg(to_jsonb(daily_stats) ORDER BY daily_stats.day) FROM daily_stats), '[]'::JSONB),
        'activeDays', COALESCE((SELECT jsonb_agg(to_char(d, 'YYYY-MM-DD') ORDER BY d DESC) FROM all_active_days), '[]'::JSONB)
    ) INTO v_result;

    RETURN v_result;
END;
$$;

REVOKE ALL ON FUNCTION public.get_toeic_progress_analytics(TEXT, INTEGER, UUID[]) FROM PUBLIC, anon, authenticated;
GRANT EXECUTE ON FUNCTION public.get_toeic_progress_analytics(TEXT, INTEGER, UUID[]) TO authenticated;

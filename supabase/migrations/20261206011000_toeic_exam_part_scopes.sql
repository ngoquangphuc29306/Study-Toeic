DROP INDEX IF EXISTS public.idx_toeic_active_exam_per_user_test;
CREATE UNIQUE INDEX idx_toeic_active_exam_per_user_test ON public.toeic_test_attempts(user_id,test_id,selected_parts) WHERE status='in_progress' AND mode='exam';
CREATE OR REPLACE FUNCTION public.start_toeic_attempt(
    p_test_id UUID,
    p_mode TEXT,
    p_selected_parts SMALLINT[],
    p_idempotency_key UUID
)
RETURNS JSONB
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public, pg_temp
AS $$
DECLARE
    v_user_id UUID := auth.uid();
    v_test RECORD;
    v_existing RECORD;
    v_active RECORD;
    v_started_at TIMESTAMPTZ;
    v_deadline_at TIMESTAMPTZ;
    v_expected_count INTEGER;
    v_snapshot_count INTEGER;
    v_server_now TIMESTAMPTZ := clock_timestamp();
    v_selected_parts SMALLINT[] := p_selected_parts;
    v_attempt_id UUID;
BEGIN
    IF v_user_id IS NULL THEN
        RAISE EXCEPTION 'UNAUTHENTICATED' USING ERRCODE = 'P0001';
    END IF;
    IF p_test_id IS NULL OR p_idempotency_key IS NULL
       OR p_mode NOT IN ('exam', 'practice') THEN
        RAISE EXCEPTION 'INVALID_INPUT' USING ERRCODE = 'P0001';
    END IF;
    IF NOT public.is_valid_toeic_parts(v_selected_parts) THEN
        RAISE EXCEPTION 'INVALID_INPUT' USING ERRCODE = 'P0001';
    END IF;


    -- Serialize retries for the same logical start action. This prevents a
    -- concurrent retry from creating a second attempt before the unique index
    -- is consulted.
    PERFORM pg_advisory_xact_lock(
        hashtextextended(v_user_id::TEXT || ':' || p_idempotency_key::TEXT, 0)
    );

    SELECT test.id, test.status, test.duration_seconds, test.total_questions
    INTO v_test
    FROM public.toeic_tests AS test
    WHERE test.id = p_test_id;

    IF NOT FOUND THEN
        RAISE EXCEPTION 'TEST_NOT_FOUND' USING ERRCODE = 'P0001';
    END IF;
    IF v_test.status <> 'published' THEN
        RAISE EXCEPTION 'TEST_NOT_PUBLISHED' USING ERRCODE = 'P0001';
    END IF;

    -- Idempotency is checked before active-attempt reuse.
    SELECT *
    INTO v_existing
    FROM public.toeic_test_attempts AS attempt
    WHERE attempt.user_id = v_user_id
      AND attempt.start_idempotency_key = p_idempotency_key
    FOR UPDATE;

    IF FOUND THEN
        IF v_existing.test_id <> p_test_id
           OR v_existing.mode <> p_mode
           OR v_existing.selected_parts <> v_selected_parts THEN
            RAISE EXCEPTION 'INVALID_INPUT' USING ERRCODE = 'P0001';
        END IF;
        PERFORM public.expire_toeic_attempt_if_due(v_existing.id, v_server_now);
        RETURN public.toeic_attempt_session_json(v_existing.id, clock_timestamp());
    END IF;

    -- Active attempts are unique per user/test/mode/selected-parts. A different start key gets a stable
    -- conflict instead of being silently associated with an existing key.
    SELECT *
    INTO v_active
    FROM public.toeic_test_attempts AS attempt
    WHERE attempt.user_id = v_user_id
      AND attempt.test_id = p_test_id
      AND attempt.status = 'in_progress'
      AND (
          (p_mode = 'exam' AND attempt.mode = 'exam' AND attempt.selected_parts = v_selected_parts)
          OR (
              p_mode = 'practice'
              AND attempt.mode = 'practice'
              AND attempt.selected_parts = v_selected_parts
          )
      )
    ORDER BY attempt.created_at ASC, attempt.id ASC
    LIMIT 1
    FOR UPDATE;

    IF FOUND THEN
        IF v_active.deadline_at IS NOT NULL AND v_active.deadline_at <= v_server_now THEN
            PERFORM public.expire_toeic_attempt_if_due(v_active.id, v_server_now);
        ELSE
            RAISE EXCEPTION 'DUPLICATE_ACTIVE_ATTEMPT' USING ERRCODE = 'P0001';
        END IF;
    END IF;

    v_started_at := clock_timestamp();
    v_deadline_at := CASE
        WHEN p_mode = 'exam'
        THEN v_started_at + make_interval(secs => CASE
          WHEN v_selected_parts = ARRAY[1,2,3,4,5,6,7]::SMALLINT[] THEN v_test.duration_seconds
          ELSE (SELECT sum(CASE WHEN part<=4 THEN 27 ELSE 45 END)::INTEGER FROM public.toeic_questions WHERE test_id=p_test_id AND part=ANY(v_selected_parts))
        END)
        ELSE NULL
    END;

    INSERT INTO public.toeic_test_attempts (
        user_id,
        test_id,
        mode,
        status,
        selected_parts,
        started_at,
        deadline_at,
        start_idempotency_key
    )
    VALUES (
        v_user_id,
        p_test_id,
        p_mode,
        'in_progress',
        v_selected_parts,
        v_started_at,
        v_deadline_at,
        p_idempotency_key
    )
    RETURNING id INTO v_attempt_id;

    INSERT INTO public.toeic_attempt_questions (
        attempt_id,
        test_id,
        question_id,
        part,
        position
    )
    SELECT
        v_attempt_id,
        question.test_id,
        question.id,
        question.part,
        question.position
    FROM public.toeic_questions AS question
    WHERE question.test_id = p_test_id
      AND question.part = ANY(v_selected_parts)
    ORDER BY question.position ASC, question.question_number ASC, question.id ASC;

    SELECT count(*)::INTEGER
    INTO v_snapshot_count
    FROM public.toeic_attempt_questions AS snapshot
    WHERE snapshot.attempt_id = v_attempt_id;

    SELECT count(*)::INTEGER
    INTO v_expected_count
    FROM public.toeic_questions AS question
    WHERE question.test_id = p_test_id
      AND question.part = ANY(v_selected_parts);

    IF v_expected_count = 0 OR v_snapshot_count <> v_expected_count THEN
        RAISE EXCEPTION 'INVALID_INPUT' USING ERRCODE = 'P0001';
    END IF;

    RETURN public.toeic_attempt_session_json(v_attempt_id, clock_timestamp());
EXCEPTION
    WHEN unique_violation THEN
        -- A concurrent active-attempt race is resolved by a stable conflict,
        -- never by creating a duplicate.
        SELECT *
        INTO v_active
        FROM public.toeic_test_attempts AS attempt
        WHERE attempt.user_id = v_user_id
          AND attempt.test_id = p_test_id
          AND attempt.status = 'in_progress'
          AND (
              (p_mode = 'exam' AND attempt.mode = 'exam' AND attempt.selected_parts = v_selected_parts)
              OR (
                  p_mode = 'practice'
                  AND attempt.mode = 'practice'
                  AND attempt.selected_parts = v_selected_parts
              )
          )
        ORDER BY attempt.created_at ASC, attempt.id ASC
        LIMIT 1;
        IF FOUND THEN
            RAISE EXCEPTION 'DUPLICATE_ACTIVE_ATTEMPT' USING ERRCODE = 'P0001';
        END IF;
        RAISE EXCEPTION 'INVALID_INPUT' USING ERRCODE = 'P0001';
END;
$$;

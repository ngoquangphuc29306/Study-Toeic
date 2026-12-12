BEGIN;
DO $$
DECLARE owner_a uuid; other_owner uuid := '22222222-2222-4222-8222-222222222222'; result jsonb; changed integer; denied boolean := false;
BEGIN
 SELECT id INTO owner_a FROM auth.users ORDER BY id LIMIT 1;
 IF owner_a IS NULL THEN RAISE EXCEPTION 'Need an existing user for transactional verification'; END IF;
 IF owner_a=other_owner THEN other_owner := '33333333-3333-4333-8333-333333333333'; END IF;
 IF EXISTS(SELECT 1 FROM public.toeic_knowledge_user_state WHERE article_id='knowledge-migration-verification') THEN RAISE EXCEPTION 'Verification ID already exists; no test writes performed'; END IF;
 PERFORM set_config('request.jwt.claim.sub',owner_a::text,true);
 PERFORM set_config('request.jwt.claims',jsonb_build_object('sub',owner_a,'role','authenticated')::text,true);
 SET LOCAL ROLE authenticated;
 result:=public.patch_toeic_knowledge_state('knowledge-migration-verification','favorite',true);
 IF result->>'status'<>'ok' OR (result->'state'->>'is_favorite')::boolean IS NOT TRUE THEN RAISE EXCEPTION 'Favorite failed'; END IF;
 result:=public.patch_toeic_knowledge_state('knowledge-migration-verification','read',true,1);
 IF result->'state'->>'read_at' IS NULL THEN RAISE EXCEPTION 'Manual read failed'; END IF;
 result:=public.patch_toeic_knowledge_state('knowledge-migration-verification','position',NULL,1,'section-one',0);
 IF result->>'status'<>'ok' OR (result->'state'->>'position_version')::integer<>1 OR (result->'state'->>'is_favorite')::boolean IS NOT TRUE OR result->'state'->>'read_at' IS NULL THEN RAISE EXCEPTION 'Field preservation failed'; END IF;
 result:=public.patch_toeic_knowledge_state('knowledge-migration-verification','position',NULL,1,'stale-section',0);
 IF result->>'status'<>'conflict' OR result->'state'->>'section_id'<>'section-one' THEN RAISE EXCEPTION 'CAS failed'; END IF;
 result:=public.patch_toeic_knowledge_state('knowledge-migration-verification','read',false,1);
 IF result->'state'->>'read_at' IS NOT NULL OR result->'state'->>'section_id'<>'section-one' THEN RAISE EXCEPTION 'Unread preservation failed'; END IF;
 PERFORM set_config('request.jwt.claim.sub',other_owner::text,true);
 PERFORM set_config('request.jwt.claims',jsonb_build_object('sub',other_owner,'role','authenticated')::text,true);
 IF EXISTS(SELECT 1 FROM public.toeic_knowledge_user_state WHERE article_id='knowledge-migration-verification') THEN RAISE EXCEPTION 'RLS cross-owner read failed'; END IF;
 UPDATE public.toeic_knowledge_user_state SET is_favorite=false WHERE user_id=owner_a AND article_id='knowledge-migration-verification';
 GET DIAGNOSTICS changed=ROW_COUNT;
 IF changed<>0 THEN RAISE EXCEPTION 'RLS cross-owner update failed'; END IF;
 SET LOCAL ROLE anon;
 BEGIN
  PERFORM 1 FROM public.toeic_knowledge_user_state;
 EXCEPTION WHEN insufficient_privilege THEN denied:=true;
 END;
 IF NOT denied THEN RAISE EXCEPTION 'Anonymous access was not denied'; END IF;
 RESET ROLE;
END $$;
ROLLBACK;
SELECT true AS transaction_checks_passed, NOT EXISTS(SELECT 1 FROM public.toeic_knowledge_user_state WHERE article_id='knowledge-migration-verification') AS no_test_rows_remaining;

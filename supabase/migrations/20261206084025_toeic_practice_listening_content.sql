ALTER TABLE public.toeic_questions ADD COLUMN listening_translation TEXT;

CREATE OR REPLACE FUNCTION public.import_toeic_test(
    p_test JSONB,
    p_passages JSONB,
    p_questions JSONB,
    p_answer_keys JSONB,
    p_replace_draft BOOLEAN DEFAULT FALSE
)
RETURNS JSONB
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public, pg_temp
AS $$
DECLARE
    v_test_id UUID;
    v_existing_status TEXT;
    v_replaced_draft BOOLEAN := FALSE;
    v_expected_questions INTEGER;
    v_passage_count INTEGER;
    v_question_count INTEGER;
    v_answer_key_count INTEGER;
BEGIN
    IF jsonb_typeof(p_test) <> 'object'
       OR jsonb_typeof(p_passages) <> 'array'
       OR jsonb_typeof(p_questions) <> 'array'
       OR jsonb_typeof(p_answer_keys) <> 'array' THEN
        RAISE EXCEPTION 'TOEIC import payload must contain one test object and three arrays';
    END IF;

    IF p_test->>'status' IS DISTINCT FROM 'draft' THEN
        RAISE EXCEPTION 'TOEIC imports must remain draft';
    END IF;

    v_test_id := (p_test->>'id')::UUID;
    v_expected_questions := (p_test->>'total_questions')::INTEGER;

    SELECT status
    INTO v_existing_status
    FROM public.toeic_tests
    WHERE id = v_test_id
    FOR UPDATE;

    IF FOUND THEN
        IF v_existing_status IN ('published', 'archived') THEN
            RAISE EXCEPTION 'Published or archived TOEIC tests cannot be overwritten';
        END IF;

        IF NOT p_replace_draft THEN
            RAISE EXCEPTION 'Draft TOEIC test already exists; pass replace-draft explicitly';
        END IF;

        IF EXISTS (
            SELECT 1
            FROM public.toeic_test_attempts
            WHERE test_id = v_test_id
        ) THEN
            RAISE EXCEPTION 'TOEIC test cannot be replaced after an attempt exists';
        END IF;

        DELETE FROM public.toeic_tests
        WHERE id = v_test_id;
        v_replaced_draft := TRUE;
    END IF;

    INSERT INTO public.toeic_tests (
        id,
        name,
        set_name,
        year,
        source,
        description,
        is_free,
        status,
        media_folder,
        total_questions,
        duration_seconds
    )
    SELECT id, name, set_name, year, source, description, is_free, status,
           media_folder, total_questions, duration_seconds
    FROM jsonb_to_record(p_test) AS test_row(
        id UUID,
        name TEXT,
        set_name TEXT,
        year INTEGER,
        source TEXT,
        description TEXT,
        is_free BOOLEAN,
        status TEXT,
        media_folder TEXT,
        total_questions INTEGER,
        duration_seconds INTEGER
    );

    INSERT INTO public.toeic_passages (
        id,
        test_id,
        part,
        passage_type,
        title,
        content,
        transcript,
        translation,
        audio_path,
        image_path,
        position
    )
    SELECT id, test_id, part, passage_type, title, content, transcript,
           translation, audio_path, image_path, position
    FROM jsonb_to_recordset(p_passages) AS passage_row(
        id UUID,
        test_id UUID,
        part SMALLINT,
        passage_type TEXT,
        title TEXT,
        content JSONB,
        transcript TEXT,
        translation TEXT,
        audio_path TEXT,
        image_path TEXT,
        position INTEGER
    );

    INSERT INTO public.toeic_questions (
        id,
        test_id,
        passage_id,
        part,
        section,
        question_number,
        question_text,
        options,
        listening_translation,
        explanation_en,
        explanation_vi,
        ai_explanation,
        vocabulary_content,
        audio_path,
        image_path,
        position
    )
    SELECT id, test_id, passage_id, part, section, question_number,
           question_text, options, listening_translation, explanation_en, explanation_vi,
           ai_explanation, vocabulary_content, audio_path, image_path, position
    FROM jsonb_to_recordset(p_questions) AS question_row(
        id UUID,
        test_id UUID,
        passage_id UUID,
        part SMALLINT,
        section TEXT,
        question_number INTEGER,
        question_text TEXT,
        options JSONB,
        listening_translation TEXT,
        explanation_en TEXT,
        explanation_vi TEXT,
        ai_explanation TEXT,
        vocabulary_content JSONB,
        audio_path TEXT,
        image_path TEXT,
        position INTEGER
    );

    INSERT INTO public.toeic_question_answer_keys (question_id, correct_answer)
    SELECT question_id, correct_answer
    FROM jsonb_to_recordset(p_answer_keys) AS answer_key_row(
        question_id UUID,
        correct_answer TEXT
    );

    SELECT count(*)::INTEGER INTO v_passage_count
    FROM public.toeic_passages
    WHERE test_id = v_test_id;

    SELECT count(*)::INTEGER INTO v_question_count
    FROM public.toeic_questions
    WHERE test_id = v_test_id;

    SELECT count(*)::INTEGER INTO v_answer_key_count
    FROM public.toeic_question_answer_keys AS answer_key
    JOIN public.toeic_questions AS question
      ON question.id = answer_key.question_id
    WHERE question.test_id = v_test_id;

    IF v_question_count <> v_expected_questions
       OR v_answer_key_count <> v_question_count
       OR v_passage_count <> jsonb_array_length(p_passages) THEN
        RAISE EXCEPTION 'TOEIC import count verification failed: passages %, questions %, answer keys %, expected questions %',
            v_passage_count, v_question_count, v_answer_key_count, v_expected_questions;
    END IF;

    RETURN jsonb_build_object(
        'status', 'success',
        'test_id', v_test_id,
        'replaced_draft', v_replaced_draft,
        'counts', jsonb_build_object(
            'passages', v_passage_count,
            'questions', v_question_count,
            'answer_keys', v_answer_key_count
        )
    );
END;
$$;

-- Restore translations omitted by the original ETS 2026 Test 1 import.
UPDATE public.toeic_questions AS question
SET listening_translation = source.translation
FROM (VALUES
    ('75ea6524-27c0-44a9-bcaf-6ac549817371'::uuid, $vi$(A) Người phụ nữ đang bê một khay thức ăn.

(B) Người phụ nữ đang mặc một chiếc áo khoác.

(C) Người phụ nữ đang buộc tóc.

(D) Người phụ nữ đang tháo mũ của mình.$vi$),
    ('439fc795-188a-4586-8e64-3a28739a40c7'::uuid, $vi$(A) Một vài người đang đứng cạnh tủ đựng hồ sơ.

(B) Một vài người đang tìm kiếm thứ gì đó trong bàn làm việc.

(C) Một vài người đang xem một bài thuyết trình.

(D) Một vài người đang nhìn vào một cuốn sách.$vi$),
    ('8f860818-2000-4a69-b459-eb336bc022de'::uuid, $vi$(A) Một người phụ nữ đang áp điện thoại lên tai.

(B) Một người phụ nữ đang rót đồ uống vào ly.

(C) Một số đèn trang trí đang treo trên trần nhà.

(D) Một số viên gạch lát đang được lắp đặt ở hành lang.$vi$),
    ('79f177fa-d70a-4f6c-ba18-762f47d1e177'::uuid, $vi$(A) Một thùng gỗ chứa đầy rau củ.

(B) Một trong những người đàn ông đang cho rau vào túi mua hàng.

(C) Một chiếc ba lô đã được đặt trên mặt đất.

(D) Một trong những người đàn ông đang với tay vào một cái xô.$vi$),
    ('dc6b6107-3cee-435a-94e2-46902adf89b2'::uuid, $vi$(A) Dụng cụ sơn đã được bày ra trên sàn.

(B) Anh ấy đang đặt một chiếc cọ xuống bậu cửa sổ.

(C) Anh ấy đang nhấc một lon sơn bằng tay cầm.

(D) Những lon sơn đã được đặt trên một chiếc ghế thang.$vi$),
    ('2aa79151-a02b-48c4-b0de-848f9fffef04'::uuid, $vi$(A) Một con đường bị phủ đầy bởi những cành cây gãy.

(B) Một cái cây đang nằm chắn ngang khu vực thảm cỏ.

(C) Một ít nước đọng lại thành vũng trên đường.

(D) Một số người đi xe đạp đang đạp xe qua một cánh đồng.$vi$),
    ('9eb55496-eab1-4854-ab0d-af1834f49888'::uuid, $vi$Hội nghị được tổ chức ở đâu?

(A) Một kỳ nghỉ kéo dài ba ngày.

(B) Tại khách sạn Riverview.

(C) Trong tủ đựng đồ dùng.$vi$),
    ('8ef35a4e-12a3-46fb-bc9e-c1bc8140cd67'::uuid, $vi$Quản lý kho hàng đến lúc mấy giờ?

(A) Chắc chắn rồi, không vấn đề gì.

(B) Khoảng mười hai thùng hàng.

(C) Phải đến tận chiều nay.$vi$),
    ('22b6a17c-c515-48f0-90a5-8b4661f24474'::uuid, $vi$Gần đây có một công viên đẹp, đúng không?

(A) Bạn đã đặt giấy cho máy photocopy chưa?

(B) Có - nó nằm cạnh hồ Greendale.

(C) Chúng ở trong nhà để xe.$vi$),
    ('8b958263-baab-4869-8d93-599c266593c0'::uuid, $vi$Ai đã gửi biên bản cuộc họp cho phòng kế toán?

(A) Trợ lý văn phòng của chúng tôi.

(B) Họ có một tài khoản tiết kiệm.

(C) Tiền mặt và thẻ tín dụng.$vi$),
    ('21ce0d50-1387-439f-9834-af186966a398'::uuid, $vi$Tôi muốn biết bạn nghĩ gì về chuyên viên phân tích tài chính mới của chúng ta.

(A) Tôi đã chuẩn bị đồ trang trí cho ngày mai.

(B) Anh ấy có vẻ rất có năng lực.

(C) Cuối cùng thì trời cũng đã tạnh mưa.$vi$),
    ('d6986c9a-f911-4ab0-b4ec-349192c94035'::uuid, $vi$Chúng ta đi chuyến nghỉ dưỡng của công ty đi.

(A) Ồ, anh ấy đã làm vậy sao?

(B) Vâng, đó là một ý kiến hay.

(C) Anh ấy đã cố gắng giải quyết vấn đề đó.$vi$),
    ('81701533-193e-4b07-8f65-c23534bf064b'::uuid, $vi$Mấy giờ tôi có thể đến lấy kính?

(A) Không, nó không nặng lắm.

(B) Khoảng hai mươi mét.

(C) Chúng tôi đóng cửa lúc sáu giờ.$vi$),
    ('6d08e3b4-4c30-42b1-ac49-ddc1351177d7'::uuid, $vi$Đội bán hàng biết cách sử dụng phần mềm theo dõi, đúng không?

(A) Nó ở trên kệ dưới.

(B) Chuyến khởi hành lúc mười hai giờ ba mươi.

(C) Tôi vẫn chưa thấy họ sử dụng nó.$vi$),
    ('49f061d6-e2be-44e6-bea7-f2de36cc2d7c'::uuid, $vi$Bạn có định đến cửa hàng ngũ kim trên đường Mill không?

(A) Cửa hàng đó vẫn chưa mở cửa.

(B) Gói hàng màu xanh mà bạn đã gửi cho tôi.

(C) Một vài chiếc đinh và một cây búa.$vi$),
    ('7664bcf4-4f24-4f41-a94e-65cb79d1c9fe'::uuid, $vi$Bạn có thể viết phần giới thiệu cho buổi hội thảo không?

(A) Đó là một cuốn sách tuyệt vời.

(B) Được chứ, tôi rất sẵn lòng.

(C) Anh ấy không còn cái nào nữa.$vi$),
    ('03429533-f87a-4ec1-9bf0-fd6422dbbbaf'::uuid, $vi$Tôi đã mua một ít hoa cho bữa tiệc nghỉ hưu của Tunji.

(A) Không, hãy chọn bất kỳ ngày nào.

(B) Thật là chu đáo.

(C) Một nhân viên giao hàng.$vi$),
    ('ed88b8b5-e4db-4171-8e49-3121d8da181c'::uuid, $vi$Bạn đã bảo các thực tập sinh đến phòng họp nào?

(A) Phòng Jefferson.

(B) Cuộc họp rất vui, cảm ơn.

(C) Vâng, đó là một cuộc gọi hội nghị.$vi$),
    ('d7f64fe9-6e1d-4192-bab4-2ba448d642f0'::uuid, $vi$Lịch hẹn nha sĩ của bạn vào thứ Ba tới phải không?

(A) Bạn có thể mượn cái của tôi.

(B) Tôi sẽ phải kiểm tra lịch của mình.

(C) Vâng, đó là một cuộc họp tốt.$vi$),
    ('8717e201-bb1b-4be6-9e70-154032fd50dd'::uuid, $vi$Tại sao không có tờ rơi quảng cáo nào ở sảnh chờ?

(A) Không, tôi vẫn chưa nhận được email xác nhận.

(B) Áo khoác mùa đông của tôi.

(C) Bởi vì ai đó vừa mới lấy cái cuối cùng rồi.$vi$),
    ('f6349380-735b-4a24-9089-abadfedef358'::uuid, $vi$Quy trình nộp báo cáo chi phí của tôi là gì?

(A) Bạn gửi nó cho bộ phận tài chính.

(B) Cuối ngày.

(C) Điều đó đúng.$vi$),
    ('165fd0f6-7fdc-408e-ba55-85ba56b9ab9e'::uuid, $vi$Bạn bán sản phẩm trực tuyến hay tại cửa hàng?

(A) Giảm giá khoảng hai mươi phần trăm.

(B) Một buổi trình diễn sản phẩm.

(C) Chỉ trực tuyến thôi.$vi$),
    ('76c976e2-cf25-4d5d-a961-a82c882c18e9'::uuid, $vi$Bạn sạc thiết bị này thường xuyên như thế nào?

(A) Bất cứ khi nào đèn chuyển sang màu đỏ.

(B) Một cái không dây.

(C) Tại cửa hàng ngũ kim.$vi$),
    ('fa6d6f75-ba95-4973-a959-32a31471a3fd'::uuid, $vi$Vé xem buổi hòa nhạc tối thứ Sáu giá mười đô la mỗi vé.

(A) Thực ra, chúng có giá mười lăm đô la.

(B) Không, tôi không biết chơi ghi-ta.

(C) Nó ở lối đi số năm.$vi$),
    ('fdc8c5da-4d4e-46f1-9163-a1b3462ee50f'::uuid, $vi$Bạn không thể cập nhật cơ sở dữ liệu hôm nay sao?

(A) Tôi đã làm nó vào ngày hôm qua rồi.

(B) Đó là một bộ phim thú vị.

(C) Không, chỉ mình tôi thôi.$vi$),
    ('d21446e4-a0fb-4a7c-a830-7fd8d17efa63'::uuid, $vi$Làm sao chúng ta nhét thêm đồ dùng vào tủ đó được?

(A) Tôi đã đọc chúng rồi.

(B) Natalie chịu trách nhiệm về vật tư.

(C) Đó là cánh cửa ở cuối hành lang.$vi$),
    ('f3d089ca-1b49-46ac-9188-bd75a7047955'::uuid, $vi$Tất cả các cửa sổ mới đã được lắp đặt chưa?

(A) Chắc chắn rồi, tôi sẽ đóng rèm lại.

(B) Đội xây dựng gần như đã hoàn thành xong.

(C) Đây không phải là chiếc thang cao nhất hiện có.$vi$),
    ('170016f4-88eb-47fb-a22c-58b93c8436c1'::uuid, $vi$Bạn muốn đi ăn trưa bây giờ hay lúc giữa trưa?

(A) Tôi đang đưa một khách hàng đi ăn trưa.

(B) Ở góc đường số 4 và đường Main.

(C) Món đặc biệt hàng ngày là súp và bánh mì kẹp.$vi$),
    ('bf1cdb3c-fdc4-460e-8918-5109fee42418'::uuid, $vi$Bạn sẽ tham gia buổi đào tạo vào buổi chiều, đúng không?

(A) Trưởng phòng kế toán mới.

(B) Không, tôi uống cà phê đen.

(C) À, nó còn tùy thuộc vào lịch trình của tôi.$vi$),
    ('9e6b4ca1-7901-4a66-bbe4-171aba48d38e'::uuid, $vi$Cô Ishida có nên xem qua các dự báo tài chính không?

(A) Tôi vừa mới nhận được cái màn hình này.

(B) Đến lối vào phía Nam.

(C) Tôi sẽ gặp cô ấy lúc mười giờ.$vi$),
    ('4e22f6a1-6ee0-409e-90e2-0ac96fdd6081'::uuid, $vi$Khi nào bạn sẽ chọn một quản lý dự án mới?

(A) Máy chiếu đang hoạt động không đúng cách.

(B) Cạnh lối vào phía trước.

(C) Tuần này tôi thực sự rất bận.$vi$)
) AS source(id, translation)
WHERE question.id = source.id
  AND question.test_id = 'ad780150-f675-42b9-8ced-246862b0d0a8'::uuid
  AND question.part IN (1, 2)
  AND question.listening_translation IS NULL;

CREATE FUNCTION public.get_toeic_practice_listening_content(p_attempt_id uuid, p_question_id uuid)
RETURNS jsonb LANGUAGE sql STABLE SECURITY DEFINER SET search_path = ''
AS $$
    SELECT CASE WHEN q.part IN (1, 2) THEN jsonb_build_object(
        'part', q.part, 'options', q.options, 'prompt', q.question_text,
        'translation', coalesce(q.listening_translation, p.translation)
    ) ELSE jsonb_build_object(
        'part', q.part, 'transcript', p.transcript
    ) END
    FROM public.toeic_test_attempts a
    JOIN public.toeic_attempt_questions s ON s.attempt_id = a.id AND s.test_id = a.test_id
    JOIN public.toeic_questions q ON q.id = s.question_id AND q.test_id = s.test_id AND q.part = s.part
    LEFT JOIN public.toeic_passages p ON p.id = q.passage_id AND p.test_id = q.test_id
    WHERE a.id = p_attempt_id AND a.user_id = auth.uid()
      AND a.mode = 'practice' AND a.status = 'in_progress'
      AND s.question_id = p_question_id AND q.part BETWEEN 1 AND 4;
$$;

REVOKE ALL ON FUNCTION public.get_toeic_practice_listening_content(uuid, uuid) FROM PUBLIC, anon, authenticated;
GRANT EXECUTE ON FUNCTION public.get_toeic_practice_listening_content(uuid, uuid) TO authenticated;

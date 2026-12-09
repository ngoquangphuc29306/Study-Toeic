# EasyTOEIC · Gamification Technical Specification

**Trạng thái: APPROVED để lập Implementation Plan.** Phạm vi là MVP trong ứng dụng Next.js và Supabase PostgreSQL hiện tại. Database Design đã được duyệt với 20 bảng dùng lại, 2 bảng mở rộng và 19 bảng mới. Tên RPC mới bên dưới là hợp đồng cần triển khai. Tên bảng, cột, constraint và quyền đọc lấy theo Data Dictionary.

**Baseline.** [PRD](GAMIFICATION_PRD.md) · [Business Rules](GAMIFICATION_BUSINESS_RULES.md) · [Acceptance Criteria](GAMIFICATION_ACCEPTANCE_CRITERIA.md) · [Decision Log](GAMIFICATION_DECISION_LOG.md) · [Bảng XP thử nghiệm B](GAMIFICATION_P03_XP_ECONOMY.md) · [System Design](GAMIFICATION_SYSTEM_DESIGN.md) · [Database Design](GAMIFICATION_DATABASE_DESIGN.md). BR hiện hành được ưu tiên khi lịch sử thảo luận có nhiều phương án.

## 1. Cấu trúc và quyền sở hữu đường ghi

| Vị trí trong repo | Công việc và chiều phụ thuộc |
|---|---|
| [AppPage](../app/app/page.tsx), [Dashboard](../components/Dashboard.tsx), [Navbar](../components/Navbar.tsx), [AccountPage](../components/account/AccountPage.tsx) | Mở rộng điều hướng và các vị trí đã có. Trang gọi hook, hook gọi service, service gọi RPC bằng [client Supabase hiện tại](../lib/supabase/client.ts). Đổi tài khoản hủy hoặc bỏ response cũ. |
| Mới trong `features/gamification/` | `types.ts` mô tả DTO và trạng thái. `services/gamificationService.ts` ánh xạ RPC, lỗi và cursor. `hooks/useGamificationProgress.ts` phụ trách tải/làm mới dữ liệu riêng. `hooks/useStudyTime.ts` gắn vòng đời học/player vào checkpoint dùng chung. `components/` có màn Tiến bộ, Bảng xếp hạng, Đại sảnh, Bộ sưu tập và phần tổng kết gắn vào màn kết quả hiện có. Màn đơn giản có thể gọi service trực tiếp. |
| [Rating service](../services/progressService.ts), [hook flashcard](../hooks/useFlashcardSession.ts), [pending theo user](../lib/session/storage.ts) | Giữ đường rating/SRS và khóa retry. Gửi thêm ngữ cảnh nhiệm vụ khi có. Xác nhận lượt, lịch SRS và receipt trong một giao dịch. Thay đường xóa trực tiếp của resetProgress bằng reset có kiểm ownership, giữ quyền XP đã dùng. |
| [Đồng nghĩa](../features/synonym-practice/services/synonymPracticeService.ts), [hook](../features/synonym-practice/hooks/useSynonymPracticeSession.ts), [màn kết quả](../features/synonym-practice/components/SynonymPracticeHome.tsx) | Hiện tính kết quả trong browser. Giữ bài tập và phản hồi, bổ sung xác nhận cơ hội/đáp án trên server qua phiên học và RPC đơn vị. |
| [Game service](../features/games/services/gameSessionService.ts), [RPC game](../supabase/migrations/20261207020200_game_sessions.sql) | Receipt theo người và đơn vị thực sự final. Dùng source_ids, đáp án và revision của game. get_game_state, submit, leave và expire đều có thể gọi advance. Kiểm toàn bộ đường chốt để không bỏ sót hoặc cấp hai lần. Giữ bảng điểm game riêng. |
| TOEIC [autosave](../features/toeic-tests/services/toeicAutosaveController.ts), [attempt](../features/toeic-tests/services/toeicAttemptService.ts), [submit](../features/toeic-tests/services/toeicSubmissionService.ts) | Practice ghi nhận câu đã trả lời được server xác nhận. Exam phát receipt khi nộp. Autosave và submit dùng chung phiên bản đáp án dưới khóa attempt. |
| [Dashboard service](../services/dashboardService.ts), [Freeze service](../services/streakFreezeService.ts), [tracker cũ](../lib/studyTimeTracker.ts) | Đọc projection server cho XP, thời gian, streak và Freeze. Ngừng tin tick Navbar/localStorage, delta record_toeic_active_duration, fallback Freeze=0 và upsert số dư từ browser. Giữ phép đo domain phụ trợ riêng nếu caller cũ còn cần. |
| PostgreSQL | RPC nguồn gọi helper riêng trong schema gamification để ghi receipt. Sau commit, batch phân bổ và tạo projection. UI không tính lại quyền thưởng. Helper nội bộ, batch và quyền quản trị tách khỏi các RPC gọi được bởi người học. |

## 2. Hợp đồng RPC

### Rollout riêng tư T13 sau sự cố production

`/app/progress` và `/app/progress/learn` kiểm server `GAMIFICATION_PREVIEW_USER_IDS` qua `getUser()`. Danh sách rỗng mặc định đóng; không dùng biến NEXT_PUBLIC hoặc consent làm quyền rollout. `/api/gamification/personal` kiểm cùng gate và owner từng request, response `private, no-store`; POST kiểm same-origin, chỉ nhận operation định sẵn. Không có RPC tùy ý hoặc thay đổi quyền công khai qua API này.

Trang tiến bộ nối overview/goals/badges/history và kết quả theo Activity Receipt, không giả tổng phiên. Goal giữ revision lúc mở form, preference write tuần tự; đổi user hủy/ẩn dữ liệu cũ. Lịch sử điều chỉnh do T15 bổ sung. Lesson riêng tái sử dụng Flashcard và SRS hiện có, đọc từ vựng owner cùng progress đã lưu; không thay lịch SRS. Hook ghi thời gian/đọc Gamification mặc định tắt ở caller cũ, lesson mới opt-in. Không mount vào Navbar/Dashboard/Account đang phục vụ production, không tự bật XP game. Hợp nhất nhắc học legacy vẫn là điều kiện trước mở rộng frontend, không sửa luồng cũ trong pilot.

### 2.1 Quy ước chung

RPC cho người học yêu cầu authenticated. Lấy actor từ auth.uid(); đối chiếu owner/membership **trước khi trả kết quả kể cả replay**. Chỉ nhận trường đã định nghĩa, kiểm kiểu, độ dài, số phần tử, trạng thái phiên, phiên bản và quyền tới nguồn. ID cơ hội do server tạo hoặc xác minh từ nguồn. UUID request do client tạo dùng chống gửi lại, riêng nó không chứng minh việc học. Server xác định ngày Việt Nam, config, quyền, số XP và mốc thời gian. Bảo toàn kiểu kết quả cũ của domain, phần bổ sung là tùy chọn với client cũ.

Mọi mutation nguồn mới trả kết quả đã commit hoặc lỗi. Khi thích hợp kèm `activity={status: pending|confirmed, reference}` cho chủ sở hữu. Lỗi batch sau commit giữ kết quả học và reference. Đọc lại projection lấy số chính thức. Khi response mất, gửi lại cùng key và payload. So key/hash và trả snapshot gốc trước khi so version hiện tại. Cùng key khác nghĩa trả conflict. Không tự cấp key mới khi timeout. Dùng ràng buộc duy nhất nghiệp vụ bên cạnh key vận chuyển.

Nếu đã xóa nội dung hoặc lịch sử domain, xác thực qua owner của receipt/snapshot bền vững theo key. Chỉ trả ack và trạng thái còn được phép lưu, không dựng lại nội dung đã xóa hoặc chạy lại SRS. Nếu tài khoản đã xóa thì chặn cả replay lẫn pending cũ. Với Exam chưa nộp có autosave chưa được ack, flush cùng mutation_key, đọc answers_version đã xác nhận; conflict giữ thay đổi chưa lưu cho người học đối chiếu. Bản client cũ có thể tiếp tục lưu nháp qua wrapper tương thích theo ngữ nghĩa save hiện tại, không được dùng version do server tự điền để nộp đề thay người học.

| Mã ở service/DTO | Hành động |
|---|---|
| AUTH_REQUIRED / FORBIDDEN / NOT_FOUND | Làm mới phiên theo helper hiện có khi phiên hết hạn. Đọc ID người khác trả lỗi không tiết lộ việc ID có tồn tại. Không retry ghi khi thiếu quyền. |
| INVALID_INPUT / SOURCE_CLOSED | Chỉ ra trường hoặc trạng thái cần sửa. Với attempt đã nộp, tải kết quả đã xác nhận. |
| KEY_CONFLICT / VERSION_CONFLICT | Cùng key khác payload bị từ chối. Version cũ trả version có thể đọc của chính người dùng, tải lại trước khi xác nhận thay đổi. |
| RETRYABLE_BUSY / NETWORK_UNKNOWN | Lock timeout, serialization failure hoặc deadlock rollback toàn transaction. Backoff có giới hạn, giữ key. Sau mất mạng, tra hoặc replay trước khi báo thất bại. |
| PENDING / UNSUPPORTED_EVIDENCE | Trạng thái dữ liệu. Cho tiếp tục học. Không suy số 0 hoặc hiển thị đã đạt. |

### 2.2 Nguồn học, thời gian và thứ tự commit

Tên đối số trong bảng là tên logic. RPC có sẵn giữ các đối số `p_*` đang dùng. Các trường context mới có thể bỏ qua với client cũ, trừ xác nhận phiên bản lúc nộp Exam.

| RPC và caller | Input → output | Ranh giới xác nhận |
|---|---|---|
| submit_vocabulary_rating · owner | vocabulary_id, rating, idempotency_key, context tùy chọn (session, opportunity, mode, câu trả lời theo mode) → snapshot rating hiện tại + reference | Dưới khóa đọc due trước khi chạy thuật toán SRS hiện tại. Lưu progress, review_log và receipt cùng transaction. Cơ hội rating liên kết review ổn định. Rating chỉ tự khai hỗ trợ nền của lượt hợp lệ và thưởng đến hạn. Chỉ dùng mức theo mode khi chứng minh được nhiệm vụ. |
| confirm_synonym_unit · owner, mới | session_id, opportunity, mode, source refs, answer theo mode → reference, trạng thái | Kiểm phiên học thuộc user, luật xây bài, vocab/quan hệ đang được phép và đơn vị có trong bài. Gắn opportunity với phiên/đơn vị server đã xác nhận khi mở bài (tham chiếu nguồn + vị trí có thể tái tạo từ cấu hình bài). Chấm trên server, khóa theo phiên/đơn vị, một receipt cho một cặp kể cả có nhiều lựa chọn. Không nhận correct hoặc elapsed làm kết quả. |
| submit_game_answer và các caller của advance · member hoặc job expiry nội bộ | session, round, answer, revision → round/revision/finalized hoặc trạng thái cũ | Mọi đường cùng dùng một điểm xác nhận final. Khóa tự nhiên (user,session,round,unit). Sửa matching chưa final không cấp. Replay đọc trạng thái xác nhận. Không cấp từ points hay từ việc phiên tự hết hạn nếu người học chưa thực hiện đơn vị hợp lệ. |
| save_toeic_attempt_answers · owner | attempt_id, answers (1–50), mutation_key, expected_answers_version → snapshot save + answers_version | Kiểm câu thuộc attempt, dữ liệu đáp án, in_progress. So version trước ghi mới, chỉ tăng khi có đổi. Lưu mutation.result. Practice ghi receipt cho câu có câu trả lời hợp lệ đầu tiên trong cơ hội đó, sửa lại cùng câu không mở quyền. Exam autosave chỉ lưu đáp án. |
| submit_toeic_attempt · owner | attempt_id, idempotency_key, expected_answers_version → submission_result gốc + submitted_answers_version | Cùng khóa attempt với save. Replay thành công trả kết quả ban đầu. Nộp mới sai version trả conflict. Ghi submitted_at, đáp án đã chấm, kết quả và receipt từng câu Exam đã trả lời trong cùng commit. Receipt dùng (attempt,question), effective_at là submitted_at gốc. Client cũ thiếu version yêu cầu tải lại khi nộp nếu không có dấu xác nhận server tương đương. Giữ đáp án đã lưu. |
| open_study_session · owner, mới | client_session_key, feature, source_ref/context có giới hạn → session_id, server_now, last_sequence, time_control_version, paused | Kiểm ownership/context theo domain. Key phiên duy nhất trong tài khoản. Khi retry trả cùng ID. Với bài đồng nghĩa, server ràng buộc nguồn/cách tái tạo danh sách cơ hội với phiên trước khi nhận đơn vị. |
| checkpoint_study_session · owner, mới | session, sequence, control_version, sự kiện focus/interaction/play/pause/seek/end và số đo tương đối giữa hai neo → ack_sequence, trạng thái đoạn, server_now, control_version | Server kiểm sequence, hash và neo thời gian. Cùng sequence mới nhất và hash trả ack cũ, khác hash trả conflict. Sequence cũ hơn watermark chỉ báo đã xử lý tới đâu, không ghi lại. Có khoảng hổng thì giữ phần chưa đủ căn cứ pending hoặc yêu cầu gửi lại đoạn thiếu theo thứ tự. End dùng cùng đường. |
| set_study_pause · owner, mới | paused, expected_control_version → paused, version, changed_at | Đặt trạng thái tuyệt đối dưới khóa account, ghi hoặc đóng cửa sổ pause duy nhất. Retry cùng trạng thái không ghi cửa sổ mới. Ý định cũ khác trạng thái hiện hành trả conflict. |

**Thứ tự khóa.** Transaction nguồn lấy shared writer gate → account_state theo user_id tăng dần → request key → nguồn domain → Target/quyền → các period liên quan theo id tăng dần → dẫn xuất còn lại. Đọc roster game trước khi khóa nguồn, lấy các account bị tác động theo thứ tự, khóa phiên rồi kiểm lại roster, nếu khác thì nhả và chạy lại. Với expiry chọn ID ứng viên trước, tránh giữ khóa session của vòng quét rồi mới xin account lock. Chốt nhiều phiên dùng transaction nhỏ độc lập. Giao dịch nguồn ghi kết quả + receipt pending + source_version + đánh dấu kỳ bị tác động. Giao dịch sau ghi quyền, Ledger, tổng, ngày/mốc bị tác động, trạng thái processed và revision cùng commit. Nếu đang xử lý một phần thì giữ dấu pending cho phần còn lại. derived_version chỉ bắt kịp source_version khi hết công việc tương ứng. Không giữ khóa DB trong lúc gọi mạng.

### 2.3 RPC cá nhân, cộng đồng và vận hành

Các tên sau đề xuất trong public cho projection hoặc thao tác cụ thể. Đối số `cursor` có thứ tự ổn định và giới hạn kích thước trang phía server. Cursor phải gắn đúng filter/generation, không cấp quyền đọc. Tuổi tài khoản, gói phí và game_moderator không phải quyền quản lý thành tích.

| RPC | Input → output | Quyền, chống trùng hoặc xung đột |
|---|---|---|
| get_learning_progress | view (overview, progress, session, badges, history), kỳ, session_id/cursor khi cần → confirmed values, pending, as_of, mục tiêu/mốc, next_cursor | Owner. History chi tiết 90 ngày. Thiếu lịch sử trả unknown. Chỉ trả dữ liệu của view đã chọn. |
| set_learning_goal | kỳ, metric, target, focus/repeat hoặc cancel, expected_revision → bản có hiệu lực, ngày áp dụng | Owner. Khóa current goal theo kỳ, thêm revision nếu khác. Retry mong muốn trùng bản hiện hành trả bản đó. |
| set_learning_preferences | patch được phép cho nhắc học, chúc mừng, khung, danh hiệu, huy hiệu → thiết lập đã xác nhận | Owner. Đặt giá trị tuyệt đối dưới khóa account, kiểm đã mở và tối đa ba huy hiệu. Không cập nhật quyền công khai ở đây. |
| claim_learning_feedback | context (results/overview), session_id tùy chọn → một tổng kết cần hiển thị hoặc rỗng | Owner. Claim thành tựu chưa announced dưới khóa, nhắc theo last_reminder_day, thay đổi trạng thái theo last_status_seen_version. Claim mất response có thể bỏ một Toast, lịch sử vẫn đọc được. |
| set_learning_privacy | bốn cờ thay đổi, lựa chọn loại mốc chia sẻ, expected_privacy_version → current, version | Owner. Kiểm phiên bản, thay lịch sử quyền/đánh dấu thu hồi trong một commit. Không làm mới share cũ. |
| preview_learning_share / publish_learning_share / revoke_learning_share | surface, loại, source_ref (hoặc share_id với revoke), source_revision và privacy_version lúc xác nhận → preview hoặc trạng thái thẻ | Owner. Publish kiểm lại quyền, hiệu lực nguồn và quota, xác nhận riêng mục nhạy cảm. Unique theo nhóm/ngày/surface trong DB. Revoke lặp trả đã gỡ. |
| get_learning_leaderboard | criterion, period, mốc lịch sử tùy chọn, cursor/generation → chỉ số, Top gồm mọi người đồng hạng, hàng cá nhân/lân cận, as_of, generation, trạng thái | Authenticated. Tính eligibility trước rank. Cho người chưa tham gia xem projection công khai, vị trí riêng để trống. |
| get_learning_hall / get_learning_activity / get_learning_profile | kỳ, nhóm hoặc cursor theo màn; profile_ref cho hồ sơ → thẻ đã cho phép, as_of, next_cursor | Authenticated. Kiểm quyền hiện tại theo surface và từng mục ở mỗi lần đọc, kể cả deep link. Feed cộng đồng 7 ngày. |
| inspect_learning_account / preview_learning_adjustment / apply_learning_adjustment | subject, nguồn, loại exclude/restore/add, căn cứ và reason khi sửa → lịch sử giới hạn / before-after và expected_version / adjustment_id + kết quả | Chỉ quyền quản trị thành tích riêng, xác minh còn hiệu lực ở server. Apply thêm request_key, kiểm lại version/căn cứ, snapshot trước–sau, actor và nguồn trong transaction. Cùng key/payload trả lần đã áp dụng. Không nhận tổng XP/Freeze thay thế. |

Wrapper chỉ grant EXECUTE cho đúng vai trò. Bảng nội bộ không expose, RLS/FORCE RLS, FK kèm owner. Hàm nâng quyền cố định search_path và schema-qualified names, owner tối thiểu như DB §7. Role chạy job không lộ ra browser. Cứ mỗi lần gọi API/Server Component có dữ liệu cá nhân dùng no-store, bỏ cache state theo user/consent khi đăng xuất, đổi tài khoản hoặc thu hồi. Tải avatar/tệp qua điểm kiểm quyền tương ứng, tránh URL công khai bền vững vượt qua quyền đã gỡ.

## 3. Thuật toán có thẩm quyền

**Bổ sung T15/T16 đã kiểm chứng khi triển khai.** Quyền quản trị đọc từ `auth.users.raw_app_meta_data.achievement_admin` hiện hành, không kế thừa game_moderator hoặc tin user_metadata/JWT cũ. Preview trả `expectedVersion` và `expectedFingerprint` của metadata nguồn/derived liên quan. Apply nhận cả hai cùng request key; job có thể đổi kết quả mà không tăng source_version, nên fingerprint khác cũng trả VERSION_CONFLICT. Replay cùng key/payload vẫn trả audit trước khi so phiên bản mới. Dry-run dùng subtransaction rollback; không tạo kho preview. Bổ sung khoản thiếu chỉ xử lý lại Receipt hợp lệ đang pending/error, không nhận XP hoặc bằng chứng do client tự đặt. Lịch sử hiệu chỉnh riêng đọc bằng `get_learning_adjustment_history()`; API quản trị tiếp tục nằm sau gate tài khoản thử nghiệm, còn RPC luôn kiểm quyền riêng.

Các đoạn dưới mô tả hành vi của helper PostgreSQL. Client chỉ định dạng kết quả. Mọi khoảng thời gian dùng dạng [đầu, cuối), dấu thời gian server, ngày lịch Asia/Ho_Chi_Minh. Mốc hạn nhận bằng cuối kỳ + 24 giờ được xét theo received_at bất biến, kể cả khi job chạy muộn.

### 3.1 Learning Target, XP và Level

~~~text
resolve(unit, user):
  kiểm nhiệm vụ nguồn và alias của chính user
  tìm Target theo nguồn ổn định hoặc fingerprint chuẩn hóa chắc chắn
  TOEIC: dùng cả nội dung nhiệm vụ/câu và ngữ cảnh thiết yếu của passage/audio
  từ nhiều nghĩa: giữ Target riêng khi có căn cứ nghĩa
  thiếu nghĩa: nhóm từ/cụm ổn định dùng anchor của nghĩa xác nhận liên kết đầu tiên
             hoặc dùng chính nhóm khi chưa có liên kết
  trả (target thực, reward_anchor, mapping_version)

allocate(user, affected_target):
  dưới khóa account, nạp trạng thái ngay trước nguồn sớm nhất bị ảnh hưởng
  xét receipt valid theo occurred_at, rồi khóa định danh ổn định đã ghi
  với mỗi receipt, đọc config_id, anchor và bằng chứng trước lượt
    nếu chưa có nền ngày: mở nếu lần đầu, SRS đến hạn, hoặc đã đủ 168h tự chọn
    nếu dùng một quyền nền cùng ngày: nâng lên mức B của nhiệm vụ hợp lệ nếu cao hơn
    chỉ lần đầu thực sự dùng quyền đặt first_base_at
    xét độc lập các mức đến hạn +1, sửa lỗi +1, recall +2 đủ căn cứ
    đặt bonus ngày bằng mức cao nhất đã đạt, ghi chứng cứ claim theo quy tắc bên dưới
  tính tới khi quyền/ngày, cooldown, bằng chứng và các kết quả phụ thuộc hội tụ
  diff phân bổ mong muốn với Ledger theo receipt, component và effective_at
  ghi delta ròng có revision, claim, entitlement, tổng và processed nguyên tử

level(total_xp):
  còn = total_xp; L = 1
  khi chi phí(L) < 300 và còn >= chi phí(L): trừ chi phí(L) khỏi còn; tăng L
  khi chi phí(L) = 300: tăng L thêm phần nguyên(còn/300); còn = còn mod 300
  trả L, còn trong level, chi phí(L) - còn, total_xp
~~~

Chi phí TRIAL là min(60+20×(L−1),300). Khi chỉ có 59 XP, còn thiếu 1; tại 60 XP là Lv.2 và tiến độ 0/80. XP từ trước cutover bằng 0. Lượt nhận sau dùng config gắn với nguồn lúc học. Điểm game hoặc đổi chế độ không tạo danh tính mới. Gõ 15h đã được 2, sau mới nhận flashcard 09h cùng ngày đủ điều kiện thì tổng 2, quyền mở 09h, Ledger chuyển 1 XP từ 15h về 09h. Phải tính lại cả ngày sau nếu mốc này thay đổi kết quả ở biên 168h.

**Mức B TRIAL trên một đơn vị:** 1 cho flashcard, trắc nghiệm từ/đồng nghĩa/game, nối cặp đồng nghĩa/game, Word Blast. 2 cho gõ từ, phát âm, đồng nghĩa chọn nhiều/gõ, ngữ pháp game, Mưa từ, collocation, TOEIC 1/2/5. 3 cho xây câu và TOEIC 3/4. 4 cho nghe chép và TOEIC 6/7. Nhiệm vụ nguồn giống nhau giữ cùng mức giữa các cửa vào. Học sai hợp lệ vẫn có nền. Chỉ bù phần chênh, cả ngày tối đa 2 XP thưởng trên quyền. Không có trần tổng XP.

**Claim bằng chứng.** Trên Target thực và đúng nhiệm vụ, lượt đúng độc lập, không Again, không được lộ đáp án mới được xét. Sửa lỗi lấy lỗi khách quan gần nhất chưa dùng, cách ít nhất 24h, một thưởng sửa/Target/7 ngày. Lỗi mới thay mốc đang xét. Sửa ngay để học vẫn giữ cơ hội xác minh sau. Khi thực trả/bù +1 sửa, ghi repair_error_receipt_id, repair_consumed_at và claim duy nhất trên lỗi. Nếu chỉ đủ điều kiện nhưng không được cấp phần thưởng sửa thì không tiêu lỗi. Recall TRIAL cần hai lượt đúng độc lập theo lịch có sẵn trên hai ngày Việt Nam khác nhau, chỉ một claim/Target; lưu cả receipt hỗ trợ. Sai khách quan ngắt chuỗi bằng chứng chưa đạt. Đúng + Again vẫn xét nền/đến hạn. Nâng +1 lên +2 giữ claim sửa đã dùng dù winner hiện tại đổi. Đổi mapping giữ lịch sử quyền, cooldown và claim gốc, chỉ tính lại phạm vi liên quan, không gộp SRS/claim hai nghĩa. Replay đọc claim đã gắn chính receipt như kết quả cũ, không tự loại receipt vì thấy claim của chính nó. Việc loại/khôi phục nguồn sai có adjustment và tính lại các claim bị ảnh hưởng.

### 3.2 Active Learning Time, Streak và Freeze

~~~text
accept_checkpoint:
  kiểm owner, neo server, thời gian trôi, đối tượng bài và sequence
  chặn đoạn ở giới hạn idle/ngắt foreground hoặc lúc pause/end/error
  audio nền chỉ lấy thời gian thực phát giữa hai neo của bài đã chủ động mở
  tách tại nửa đêm, thay ngữ cảnh, tương tác làm đổi ưu tiên, ranh giới đối soát
  đủ căn cứ -> confirmed; cần đối soát -> pending với received_at ban đầu
  trừ mọi cửa sổ account_pause (kể cả đang mở)
  phiên version cũ chỉ xét phần quá khứ có căn cứ; nhận lại control_version khi tiếp tục

aggregate_day:
  lấy learning segments confirmed, valid giao với ngày, trừ pause
  chia thành khoảng nhỏ ở mọi điểm bắt đầu/kết thúc/đổi thứ tự ưu tiên
  mỗi khoảng chọn foreground > audio nền > tương tác gần nhất > ID ổn định
  cộng ms đúng một lần vào active_ms và vào đúng một nhóm của mỗi trục feature/focus
  giữ provenance nguồn; khi loại A, tính lại trên các nguồn còn hợp lệ

reconcile_days:
  từ checkpoint đáng tin trước ngày sớm nhất bị ảnh hưởng, đi tới khi hội tụ
  nếu ngày còn mở: đặt qualified khi đủ 300000 ms, nếu thiếu thì open
    trả tiến độ hiện hành; không chốt ngày hoặc tạm trừ Freeze
  ngược lại nếu active_ms >= 300000: áp nhánh học thật, tăng Current và Longest nếu vượt
    mỗi 7 ngày thật cộng dồn: cấp 1 nếu balance < 3, còn lại ghi grant_skipped
    đặt lại progress chu kỳ cấp dù túi đầy
  ngược lại nếu có sự cố đã xác nhận: bảo vệ chuỗi đang có, giữ balance và số ngày học
  ngược lại nếu có chuỗi, balance > 0 và chưa đủ 3 ngày cá nhân liên tiếp:
    bảo vệ bằng 1 Freeze, giữ độ dài chuỗi
  còn lại: missed, Current về 0, giữ Longest
  ghi khác biệt ròng vào freeze_moves và checkpoint ngày trong một giao dịch
~~~

Không tính tua, thời lượng danh nghĩa, tăng tốc phát hoặc autoplay bài sau như thời gian thật. Idle TRIAL 2 phút cho thao tác ngắn, 5 phút cho đọc dài; manual replay hợp lệ. Pause toàn tài khoản cắt đồng thời mọi thiết bị, resume không tự cộng phần đã nghỉ. Hai trục thống kê đều có tổng bằng hợp thời gian. Giữ đoạn tối thiểu, không lưu heartbeat dài hạn.

Khi 00:00 đóng ngày, Freeze tạm trừ một lần. Bằng chứng đã tiếp nhận đúng cửa sổ được xử lý hết trước chốt. Nếu chuyển protected → learned thì hoàn/điều chỉnh một lần, tính lại ngày sau, mục tiêu tuần và mốc bị ảnh hưởng. Bảo vệ sự cố không tiêu Freeze và có thể quá ba ngày. Opening dùng số dư legacy đã xác nhận, kể cả >3; tài khoản mới có 1. Sau chốt, dùng luồng hiệu chỉnh truy vết. Khi chưa có baseline Longest xác minh, hiển thị phạm vi lịch sử biết được.

### 3.3 Mục tiêu, huy hiệu và thông báo

~~~text
daily_goal(day):
  lấy revision hiện hành của ngày -> so active_ms hoặc DISTINCT từ/cụm
  chỉ coi là từ mới khi có căn cứ lần học hợp lệ đầu; đổi mục tiêu xét lại cả ngày
weekly_goal(week):
  đếm ngày learned thực, loại protected; chỉ tiêu 1..7
  sau cuối tuần +24h và hết pending liên quan: xác nhận một kết quả/tuần
  orientation hoặc cancelled không đóng góp vào huy hiệu
achievements:
  level/chuỗi/thời gian <- tổng, ngày và mốc đã xác nhận
  nhớ lại/gỡ lỗi <- DISTINCT Target thật có bằng chứng đủ điều kiện
  từ/đồng nghĩa/game/TOEIC <- DISTINCT đơn vị hợp lệ tương ứng
  giữ lời <- số tuần hoàn thành; tri ân <- tài khoản tồn tại trước launch
  với từng mốc vượt: upsert duy nhất (user,kind,group,milestone) kèm căn cứ
~~~

Đổi kế hoạch tuần có hiệu lực từ thứ Hai tới, tắt lặp giữ tuần hiện tại. Mốc đủ dù hết quyền nền. Mười nhóm, mốc và biểu tượng dùng đúng bảng BR-BADGE-01. Nguồn còn pending hiển thị đang xác nhận, thiếu phương thức xác minh hiển thị “Chưa hỗ trợ”. Trao mốc không đổi lựa chọn trưng bày, không phát XP/Freeze. Tại tổng kết/overview, claim gộp mốc sau khi xác nhận. Nhắc ôn SRS và nhắc học dùng chung quota account. Chọn giờ/ngày Việt Nam, chỉ claim trên overview sau giờ đã chọn khi không học/thi. Bỏ qua nếu đã đạt mục tiêu ngày, hoặc đã đạt ngày học khi không đặt mục tiêu. Kết quả còn chờ thì hoãn.

**Hai bổ sung đã duyệt cho mục tiêu và chia sẻ.** Hợp đồng dưới đây dùng goals.announced_at và shares.goal_id như Data Dictionary hiện hành.

| Thao tác đã duyệt | Bổ sung vào bảng hiện có khi triển khai | Kiểm tra |
|---|---|---|
| Chúc mừng mục tiêu đúng một lần, dù đổi revision hoặc thiết bị | `goals.announced_at` nullable, server-only, cùng nghĩa với dấu claim trong achievements. Trong claim_learning_feedback dưới khóa account, kiểm mọi revision cùng user/kind/starts_on chưa có dấu, kiểm mục tiêu hiện hành đã đạt trên dữ liệu xác nhận, ghi dấu một revision rồi mới trả thông báo. Có thể hiển thị trạng thái đạt dù đã claim. | Hai thiết bị cùng claim hoặc đổi mục tiêu đã đạt sang revision khác chỉ có một lời chúc trong kỳ. |
| Chia sẻ một tuần hoàn thành chưa chạm mốc huy hiệu (ví dụ tuần thứ hai) | `shares.goal_id` nullable, FK cùng owner tới đúng revision goals; mở rộng CHECK “đúng một nguồn” cho ref này. Chỉ cho share milestone/feed với goal tuần đã chốt completed, còn quyền; group_key ổn định theo tuần. Hall chỉ vinh danh mốc hành trình đã duyệt. | Đăng tuần 2 dù chưa có huy hiệu 4 tuần; correction làm mất kết quả thì ẩn thẻ, bật quyền lại không đăng lại. |

Hai trường đã được đồng bộ vào DB §4.12 và §4.17; số bảng và điều kiện nhận thưởng giữ nguyên.

### 3.4 Bảng xếp hạng, Đại sảnh và chia sẻ

Triển khai T19 bổ sung projection owner `get_learning_share_sources(surface,cursor)` để người học chọn thành tích bằng tên và mốc, không nhập UUID. `get_learning_share(id)` áp cùng quyền hiện hành cho deep link. Nhóm milestone cùng người/ngày thành một hoạt động, giữ timestamp sớm nhất; revoke nhóm chỉ gỡ các milestone feed của đúng người/ngày, không ảnh hưởng Hall. `resolve_learning_avatar(user,surface,reference)` chỉ service_role được gọi; Next.js phải xác thực người xem qua gate trước, kiểm đường dẫn owner và trả ảnh no-store, không cung cấp signed Storage URL cho cộng đồng.

~~~text
rank(criterion, period, cutoff):
  lấy tập tham gia hợp lệ tại mốc xét
  XP = tổng ledger theo effective_at trong kỳ
  time = floor(tổng ms hợp lệ trong kỳ / 1000); cộng baseline xác minh trước chia ở All
  regularity = Today: Current nếu đã đạt ngày; Week/Month: số ngày học; All: Longest
  lọc value > 0, RANK theo value giảm dần; trả tất cả rank <= 3
  sắp ổn định bên trong nhóm hòa chỉ để phân trang
  delta = rank tại mốc so - rank hiện tại nếu cả hai có mặt và cùng kỳ
hall(cutoff đã chốt):
  tuần/tháng: chọn mọi entry.rank = 1, sau đó kiểm quyền Hall và mục được công khai
  record ngày: so tất cả ứng viên tại cùng cutoff với ngưỡng lịch sử hợp lệ tiền nhiệm
  vượt ngưỡng: cập nhật nhóm giữ; hòa ngưỡng: ghi đồng giữ đủ điều kiện
  giữ liền mạch cùng người/tiêu chí -> cập nhật giai đoạn thay vì tạo lần mới
  hành trình: lấy share Hall hợp lệ của 5 nhóm BR-HALL-01, độc lập tham gia bảng
~~~

Tuần từ thứ Hai 00:00. Mặc định XP tuần. Today so đầu giờ hiện tại, Week/Month/All so ngày trước trong cùng kỳ. Thiếu snapshot hợp lệ trả delta=null. Người rời bảng được gỡ ngay; live xếp lại cả nhóm hòa và lân cận theo opt-in hiện hành, hoặc trả updating cho đến khi có thứ hạng đúng. Kỳ chốt giữ hạng lịch sử, ẩn định danh khi cần; Hall không chuyển danh hiệu cho người kế. Rời bảng không tiếp tục nâng kỷ lục bằng hoạt động riêng. Tham gia lại có thể xét tổng hợp lệ ở cutoff kế tiếp. Hiệu chỉnh hoặc xóa xử lý cả ngưỡng lịch sử khi căn cứ không còn được phép giữ.

Thẻ đọc published_snapshot tại as_of, kiểm consent hiện hành, revoked_at và display_validity. Khi sửa nguồn, ẩn thẻ bị ảnh hưởng cùng transaction, chỉ dùng lại sau kiểm nguồn/quyền. Không phục hồi lịch sử chia sẻ bằng thao tác bật quyền. Feed gộp các mốc đã cho phép theo người/nhóm/ngày; tổng kết phiên thủ công ≥5 phút xác minh, một thẻ/người/ngày. Giữ published_at khi gộp, khối xem nhanh tối đa năm người khác nhau, mới trước. Hai phần Đại sảnh nổi bật ngang nhau.

## 4. Jobs PostgreSQL và điều kiện công bố

Repo khai báo game-content-sync mỗi phút, game-content-reconcile mỗi ngày nếu pg_cron khả dụng, và game-session-expiry khi extension đã cài. Đây là bằng chứng về mẫu tích hợp. Khi triển khai trên staging phải kiểm extension thực đã bật, role chạy, lịch đã đăng ký đúng một lần, thời điểm lần chạy gần nhất, kết quả thực thi và khả năng chạy lại sau lỗi. [Lịch content](../supabase/migrations/20261207010000_game_content.sql) · [Lịch phiên game](../supabase/migrations/20261207020200_game_sessions.sql)

Dùng cron.job để đối chiếu cấu hình và cron.job_run_details để kiểm lần chạy thực. Nếu cần commit nhiều phase trong một procedure, xác minh scheduler gọi CALL ở top level với quyền tối thiểu; một RPC chạy bằng SELECT không thể tự commit giữa chừng. [Supabase Cron](https://supabase.com/docs/guides/cron) · [PostgreSQL transaction management](https://www.postgresql.org/docs/current/plpgsql-transactions.html)

| Tác vụ nội bộ dự kiến | Input → kết quả | Khi chạy và khi lỗi |
|---|---|---|
| process_learning_pending(batch_limit) | Receipt, segment và phạm vi còn bẩn → số xử lý/chờ/lỗi | Thử xử lý sau commit nguồn bằng giao dịch riêng; cron quét lại theo retry_at. Chọn ứng viên có giới hạn, recheck dưới khóa account theo §2. Một nguồn lỗi có error_code và retry_at, không giữ transaction của các user khác. |
| reconcile_learning_days(batch_limit, through) | Ngày/tuần cần đóng hoặc hiệu chỉnh → daily checkpoint, moves, goals, achievements | Kiểm ngày đến hạn theo giờ Việt Nam, kể cả khi user không mở web. Tiếp nối checkpoint, gồm người đang có chuỗi nhưng hôm đó không phát receipt. Job chạy muộn duyệt tuần tự ngày bị bỏ lỡ. |
| refresh_learning_period(period_id, cutoff) | period/revision → staged generation → published, wait hoặc superseded | Live khoảng 5 phút TRIAL, mốc so theo giờ/ngày, final sau cửa sổ 24h. Dùng cùng bộ tính cho cutoff lịch sử. Khi job chết giữ generation đã công bố, job sau thay candidate dở bằng generation mới. |
| confirm_learning_records(criterion, day_end) | Cutoff ngày và predecessor → holder/đồng giữ chính thức | Gọi cùng cổng publish với final. Chạy theo thứ tự ngày từng tiêu chí; correction kỳ cũ đánh dấu chuỗi cutoff phụ thuộc để tính lại. |

Các tên job chỉ định trách nhiệm và đối số cho hàm nội bộ. Chỉ role vận hành được gọi. Tách **giao dịch** đăng ký, cấp generation, build, publish. Không bọc mọi phase hoặc mọi account trong một lời gọi SQL giữ transaction tới hết batch. Có thể dùng thủ tục theo mẫu scheduler PostgreSQL gọi ở top level với transaction ngắn từng phase, hoặc các lượt cron độc lập tiếp nối bằng trạng thái sẵn có; chọn cách môi trường staging hỗ trợ. Nếu pg_cron không chạy được, dùng **một** lịch vận hành được cấp quyền gọi các bước này và kiểm tra một lần chạy thực trước public. Không cần worker riêng.

### 4.1 Final, comparison và kỷ lục

**Hàng rào tiếp nhận đúng hạn.** Cần xử lý tình huống writer đã gắn received_at trước hạn nhưng chưa commit lúc job đọc snapshot. Dùng một advisory transaction lock shared theo **ngày tiếp nhận Việt Nam**, lấy ngay khi server tiếp nhận nguồn, trước khi đóng dấu received_at bằng clock_timestamp. Nếu sang ngày trong lúc xin khóa, lấy khóa ngày mới rồi mới đóng dấu. Cùng giao dịch lưu receipt/segment hoặc rollback. Replay của nguồn đã commit đọc lại dấu cũ. Sau receive_until (nửa đêm), trước snapshot chốt, đợi các admission có khóa của ngày nhận đã kết thúc trước hạn commit/rollback: job có thể kiểm các khóa shared còn giữ của những bucket ngày cũ trong namespace cố định qua pg_locks, nếu có thì nhường lượt. Tạo **snapshot đọc mới sau khi hàng rào đã qua**. Writer tới sau fence không thể tự cấp timestamp của ngày cũ, còn correction có căn cứ vẫn tăng revision kỳ bị ảnh hưởng. Cách này không cần khóa writer ngày mới, quét receipt bên trong khóa, hoặc thêm bảng. Kiểm trên staging bằng một writer giữ transaction qua đúng nửa đêm. Với comparison chỉ cần mốc so và tính nhất quán nguồn, không áp điều kiện hết cửa sổ vinh danh.

1. Đăng ký metadata period lần đầu bằng try-exclusive writer gate, thất bại nhường và thử lại. Có thể tạo trước các kỳ sắp mở ngoài giờ tải cao. Những lần build sau dùng shared gate và row period. Writer invalidation dùng statement mới READ COMMITTED, trong cùng transaction thay đổi nguồn.
2. Cấp generation G, cố định cutoff C, reset build_complete và built_input_revision. Snapshot nhất quán chụp revision R, nguồn đúng kỳ, quyền tại mốc, trạng thái nguồn và predecessor nếu có. Với thời gian cắt đúng khoảng ở C. Với XP dùng effective_at, các ngày hoàn chỉnh có thể dùng daily, phần ngày bị cắt dùng ledger/segment đúng mốc. Không dùng tổng cuối ngày hoặc hiện tại cho đầu giờ quá khứ.
3. **Hai điều kiện độc lập:** candidate đã ghi xong và tập đầu vào đủ để chốt. Trong **cùng snapshot** tính danh sách/kết luận còn receipt pending/error, segment chờ xác thực, day/goal hoặc correction có khả năng đổi chỉ số của ứng viên ở C; tính cả người chưa lên bảng và bằng chứng nhận trong hạn nhưng chưa xử lý. Không xét pending ngoài phạm vi hoặc offline chưa từng nhận. Nếu còn nguồn ảnh hưởng thì lưu lý do chờ ngắn vào periods.error_code, giữ candidate không publishable, lên lịch nguồn, xét lại. Không cho timeout tự biến thành đủ căn cứ.
4. Stage entries ngoài khóa publish. Khi kết thúc, cập nhật có điều kiện đúng G: build_complete=true, built_input_revision=R, kết luận nguồn được biểu diễn bằng error_code rỗng khi đã đủ, WAIT_SOURCE/WAIT_WINDOW nếu còn chờ. Khởi tạo G mới luôn reset cả kết luận; lỗi/vẫn chờ chỉ được xóa bởi build kiểm tra nguồn lại. Đối với final/record, snapshot đánh giá đủ **sau** khi đóng cửa sổ nhận. Không thăng cấp bản dựng trước hạn chỉ vì đồng hồ vừa qua hạn. Comparison là ảnh tại mốc so riêng, không trao danh hiệu.
5. Publish trong transaction ngắn: shared gate → period row; với record, shared gate → khóa hẹp criterion → predecessor và current theo cutoff tăng dần. Kiểm G, build_complete, built_input_revision=R=input_revision, kết luận đủ nguồn, cutoff và cửa sổ; với record kiểm predecessor liền trước đúng lịch đã publish, sạch và generation còn khớp. Nếu đúng, đổi pointer + metadata và cập nhật các holder đã tính sẵn trong cùng commit. Nếu sai, nhả, retry ngoài khóa. Không scan pending hoặc hash toàn bảng trong đoạn khóa. Kiểm pending vẫn có hiệu lực lúc commit vì mọi thay đổi ảnh hưởng kết luận, kể cả xử lý/reject nguồn pending, tăng revision trong giao dịch nguồn.
6. Khóa unique period/generation/user và mốc holder giữ retry idempotent. Sửa sau chốt chuyển correction_pending và duyệt lại; bảo toàn kết quả, lý do và quyền hiển thị tương ứng. Cleanup candidate lỗi/phiên bản cũ chỉ sau khi kiểm tham chiếu còn dùng.

Khi hết hạn nhận, job đối soát dùng mọi chứng cứ đã nhận đúng hạn. Đủ thì confirm, thực sự thiếu sau khi đã xét hết thì reject có mã lý do. Phân biệt thiếu bằng chứng với lỗi xử lý có thể retry. Một lỗi xử lý kỹ thuật chưa được giải quyết vẫn có thể chặn chốt kỳ.

### 4.2 Live khi người dùng tiếp tục học

**Điểm cần cụ thể hóa từ DB §6.5.** Nếu dùng mọi lần ghi trong cả tuần để tăng revision *của bản dựng đang chạy*, so sánh revision khi publish có thể thất bại mãi dù toàn bộ lượt mới xảy ra sau C. Giữ nguyên một row/slot, CAS generation/revision và các trường đã duyệt. Thu hẹp **invalidation của candidate live đang dựng** theo build_cutoff cố định. Toàn kỳ vẫn được đọc lại ở nhịp kế; job luôn chạy khi cutoff tiến, kể cả không có cờ dirty. Đây là tinh chỉnh giao thức live duy nhất so với việc tăng revision vô điều kiện cho mọi ghi trong khoảng starts_at/ends_at.

~~~text
bắt đầu nhịp live: khóa ngắn row, đặt G và C mới rồi commit
build từ snapshot sau đăng ký G; lấy toàn bộ dữ liệu xác nhận trong kỳ đến C
writer: tìm các period theo TOÀN khoảng starts_at/ends_at, không lọc bằng data_cutoff cũ
  dưới row lock, đọc lại build_cutoff/generation mới nhất trước khi phân loại
  nếu có thể đổi kết quả ở C: tăng input_revision trong cùng commit
  nếu mọi ảnh hưởng chỉ từ C trở đi: giữ candidate, nguồn vẫn đã lưu cho nhịp tới
publish G khi revision khớp; trả as_of=C và trạng thái live
~~~

Phân loại theo khoảng **bị ảnh hưởng**, không theo lúc request đến. Ví dụ C=10:00, XP effective_at=10:01 được đọc ở nhịp tới. Correction tới 10:02 nhưng sửa 09:58, đoạn 09:59–10:01, thay eligibility, xóa tài khoản hoặc bất kỳ nguồn nào chưa xác định được biên ảnh hưởng đều làm bẩn candidate tương ứng. Nếu writer commit trước lúc cấp G, snapshot mới thấy kết quả; nếu sau, writer phân loại theo row đang khóa. Không lọc hoạt động tương lai bằng data_cutoff đã publish rồi bỏ quên. Giữ nguyên revision chụp lúc build, không gán revision mới vào candidate cũ để vượt kiểm tra.

Live công bố **phần đã xác nhận** đến C, có nhãn tạm nếu còn nguồn chờ. Nguồn chờ sau đó được xác nhận sẽ làm mới đúng phạm vi. Chỉ final/record có giá trị vinh danh. Đọc live sau đổi consent phải re-rank trên tập đủ quyền hiện tại hoặc trả updating; loại ngay kết quả cũ trên UI. Nếu liên tục có *hiệu chỉnh quá khứ thực sự*, giữ bản gần nhất còn an toàn, hiện as_of/đang cập nhật và đo độ trễ. Không chặn giao dịch học để buộc bảng tiến.

Chỉ một builder cho mỗi period tại một thời điểm. Với procedure của cron trên kết nối riêng, dùng session advisory try-lock hẹp theo period, giữ qua các phase, nhả khi xong/lỗi hoặc khi kết nối chết. Chỉ các job lấy khóa này; writer học không tham gia. Tick thứ hai bỏ lượt khi builder còn chạy. Không giữ row lock trong khi build và không dùng session lock qua transaction pool của web. Nếu dùng lịch ngoài, một lệnh gọi trên kết nối DB chuyên cho lần chạy phải có cùng bảo đảm.

## 5. Tích hợp giao diện

Luồng tiếp tục học dùng FR-01, trang Tiến bộ dùng FR-02, bảng và Đại sảnh dùng FR-03, trưng bày/chia sẻ dùng FR-04, mục tiêu và nhắc học dùng FR-05, quản trị/hỗ trợ dùng FR-06. Khi mở cài đặt, projection riêng của get_learning_progress trả thiết lập hiện hành, privacy_version, bản goal đang áp dụng và revision để client có thể gửi mutation tương ứng.

| Màn/điểm vào | Dữ liệu và hành động | Trạng thái khi chờ hoặc lỗi |
|---|---|---|
| Dashboard, kết quả flashcard/đồng nghĩa/game/TOEIC | Tiếp tục học trước, kết quả domain hiển thị ngay khi lưu. Sau phiên đọc reference và claim một lần cho tổng kết XP, level, huy hiệu, mục tiêu. | Chưa lưu: giữ thao tác và cho thử lại. Đã lưu: “Đã lưu bài học · Đang cập nhật thành tích”. Không buộc làm lại. Không toast từng XP hay popup khi đang thi. |
| Tiến bộ của tôi, cài đặt | Kỳ ngày/tuần/tháng/toàn bộ, hai trục thời gian, trung bình ngày, heatmap, Current/Longest/Learning/Protected Days, túi Freeze, tiến độ ngày và mục tiêu; báo cáo tuần trên web; XP trong level và còn thiếu, lịch sử 90 ngày. So kỳ trước đến cùng phần kỳ. | Skeleton khi tải, “Chưa đủ dữ liệu” cho lịch sử thiếu, tách pending/đã xác nhận. Mục tiêu mặc định tắt. Tích hợp [nhắc ôn hiện có](../features/review-reminder) với quota server. |
| Cộng đồng, Đại sảnh | Bộ lọc → thẻ cá nhân/nhóm lân cận → Top và danh sách → Hall/feed thu gọn. Giữ generation lúc phân trang. Hall có dẫn đầu và hành trình, lọc nhóm, lịch sử và dấu mốc của tôi. | Rỗng khác lỗi và khác chưa tham gia. Có thế hệ mới thì cho cập nhật ở ranh giới tương tác, không tự nhảy hàng. Thu hồi quyền có hiệu lực ngay. |
| Hồ sơ, bộ sưu tập | Trạng thái đã đạt/chưa đạt/chưa hỗ trợ. Chọn tối đa 3 huy hiệu, một khung, danh hiệu tùy chọn và xem trước công khai. Khung Level 5/20/50/100; bậc III/100 đọc được riêng. | Từ chối chia sẻ vẫn giữ tiến bộ. Khi quyền hoặc nguồn đổi trước publish thì tải lại preview. |
| Quản trị Thành tích và hỗ trợ | Dùng shell/kiểu form quản trị hiện có khi phù hợp, lookup đúng tài khoản → preview → apply với lý do → audit; lịch sử riêng có kết quả điều chỉnh. | Conflict yêu cầu lấy preview mới. Chỉ xác nhận đã nhận phản ánh sau khi kênh có người phụ trách thực sự tiếp nhận. |

Tái sử dụng [ToastContext](../contexts/ToastContext.tsx), [CSS và token hiện tại](../app/globals.css), thẻ pastel, avatar, Lucide và component màn học. Mobile ưu tiên nội dung cá nhân trước bảng. Hỗ trợ bàn phím, focus, tên/bậc/đơn vị bằng chữ, reduced motion. Dùng trạng thái đọc được cho lỗi và pending. Fetch có thể retry khi mở lại màn hoặc sau khi hoàn thành phiên; không polling trong bài thi để thay số trên bảng. Dữ liệu mỗi surface đều qua projection hiện hành.

## 6. Kiểm thử, đối chiếu và vận hành

### 6.1 Ma trận truy vết

Mã trong mỗi dòng chỉ phạm vi phải kiểm thử. Kết quả đạt cần bằng chứng thực thi trên bản triển khai. Dùng [Vitest hiện tại](../vitest.config.mts), test service/component lân cận và mẫu [SQL verification của game](../supabase/tests/game_sessions_verification.sql) trên DB test độc lập. Bài kiểm concurrency dùng ít nhất hai kết nối DB và điểm dừng giữa transaction xác định được; mock RPC chỉ kiểm được hành vi client.

| Đặc tả | Business Rules | Acceptance Criteria | SD | Phép kiểm chính |
|---|---|---|---|---|
| §2.2, §3.1 Target, XP, recall | BR-TARGET-01, BR-TARGET-02, BR-XP-01, BR-XP-02, BR-XP-03, BR-XP-04, BR-RECALL-01 | AC-TARGET-01, AC-TARGET-02, AC-XP-01, AC-XP-02, AC-XP-03, AC-XP-04, AC-RECALL-01 | SD-03, SD-04, SD-05 | Fixture qua mọi cửa vào, sai/Again/lộ đáp án, remap/xóa/nhập lại, đối chiếu Ledger với entitlement và tổng. |
| §3.1, §3.3 level và huy hiệu | BR-LEVEL-01, BR-BADGE-01, BR-BADGE-02 | AC-LEVEL-01, AC-BADGE-01, AC-BADGE-02, AC-E2E-02 | SD-02, SD-05 | Biên level/mốc, tính đúng sau retry, kiểm phụ thuộc chứng cứ và lựa chọn trang trí. |
| §2.2, §3.2 thời gian/ngày | BR-TIME-01, BR-TIME-02, BR-TIME-03, BR-DAY-01, BR-DAY-02, BR-FREEZE-01 | AC-TIME-01, AC-TIME-02, AC-TIME-03, AC-DAY-01, AC-DAY-02, AC-FREEZE-01, AC-E2E-01 | SD-03, SD-05, SD-07 | Hai thiết bị, pause, pending nhận đúng hạn, qua nửa đêm và chạy lại refund. Kiểm tổng hai trục độc lập, một giây thật chỉ được tính một lần. |
| §3.3, §5 mục tiêu/phản hồi | BR-GOAL-01, BR-GOAL-02, BR-NOTICE-01, BR-NOTICE-02 | AC-GOAL-01, AC-GOAL-02, AC-NOTICE-01, AC-NOTICE-02 | SD-02, SD-04 | Thiếu lịch sử mới, tuần orientation/cancel, claim hai thiết bị, không ngắt bài thi. |
| §3.4, §4 bảng và Hall | BR-RANK-01, BR-RANK-02, BR-RANK-03, BR-HALL-01, BR-HALL-02 | AC-RANK-01, AC-RANK-02, AC-RANK-03, AC-HALL-01, AC-HALL-02, AC-E2E-03 | SD-05, SD-06, SD-07 | Hòa giây sau cộng ms, so đúng kỳ, opt-out trong lúc build, chốt trễ, ngưỡng lịch sử và predecessor. |
| §2.3, §3.4, §5 chia sẻ | BR-FEED-01, BR-FEED-02, BR-PRIV-01 | AC-FEED-01, AC-FEED-02, AC-PRIV-01, AC-E2E-04 | SD-01, SD-02, SD-08 | Thẻ snapshot, quota, thu hồi từng surface qua API/link cũ/cache. E2E mobile/desktop, bàn phím và trạng thái pending. |
| §2, §6.2–6.3 quyền, dữ liệu và vận hành | BR-ADMIN-01, BR-ADMIN-02, BR-DATA-01, BR-DATA-02, BR-DATA-03 | AC-ADMIN-01, AC-ADMIN-02, AC-DATA-01, AC-DATA-02, AC-DATA-03, AC-REL-01, AC-REL-02, AC-REL-03 | SD-01, SD-03, SD-04, SD-07, SD-08 | Preview/apply retry, RLS, stale writer, backup/restore, kiểm chứng TRIAL và gate công khai. |

### 6.2 Những phép thử quyết định

1. **Transaction nguồn.** Mô phỏng lỗi giữa lưu SRS/Exam và insert receipt: cả hai rollback. Mất response sau commit: retry trả snapshot cũ. Dừng job sau khi nhận nguồn: bài học còn nguyên và pending được xử lý lại. Hai save đồng thời cùng expected_version và submit tranh chấp: chỉ dữ liệu server đã xác nhận được chấm. Retry sau nửa đêm giữ kỳ gốc. Game poll/expiry/submit cùng vòng chỉ cấp cho đơn vị final.
2. **Phân bổ.** Hoán đổi thứ tự nhận/xử lý của flashcard 09h và gõ 15h, so từng khoản theo receipt, quyền đầu và kỳ sau T+168h. Kiểm +1 sửa → +2 recall, dùng lại lỗi, cooldown, cấp lại sau correction có căn cứ; remap fallback không cấp thêm recall hoặc đổi SRS.
3. **Thời gian và Freeze.** Hai nguồn chồng 60 giây, loại một nguồn vẫn giữ phần hợp lệ nguồn kia. Pause ở thiết bị A khi B offline rồi resume, chỉ ghi phần có neo ngoài pause. 299→300 giây, nhiều ngày sự cố, túi legacy >3, bằng chứng nhận giờ thứ 23 xử lý giờ thứ 25. Đo audio nền trên thiết bị/trình duyệt thực; thiếu bằng chứng thì chỉ tính phần xác minh.
4. **Publish.** Giữ receipt đúng hạn chưa xử lý trong khi candidate final/record đã có đủ hàng: cả hai không được publish. Chèn correction đúng cutoff giữa stage/publish, đổi generation bằng job khác, đổi predecessor trong lúc build: bản cũ đều bị từ chối. Gửi liên tục nguồn có thời điểm sau C trong khi build live: G vẫn công bố và G kế tiếp có các nguồn mới. Cho thêm một receipt quá khứ trong cùng thử nghiệm: G cũ phải retry. Đo thời gian chờ row/gate và độ trễ live cùng transaction học. Thử backlog thực tế, job chết và cleanup generation còn được thẻ tham chiếu.
5. **Quyền và E2E.** Dùng anon, owner A/B, game_moderator, quản trị thành tích và role job. Thử gọi wrapper/truy cập bảng trực tiếp, dùng ref/cursor của B từ A, replay sau thu hồi quyền và đổi tài khoản ở tab cũ. Kiểm no-store, thẻ cũ, avatar và snapshot kỳ chốt sau khi tắt/bật lại quyền. Dùng luồng FR-01 đến FR-06 với dữ liệu mẫu, gồm cả opt-out, hỗ trợ gửi lỗi và xem audit đã lọc.
6. **TRIAL.** Chạy B trên các phiên 5/15/30/60 phút, người mới/lâu năm, yếu/giỏi, thiên từ vựng/game/TOEIC. Đối chiếu XP theo đơn vị và tốc độ lên level, xác nhận luồng đủ chứng cứ recall, số mục tiêu khác nhau thực có, idle và nhịp 5 phút. Chênh trung vị XP/phút >1,5 lần cho cùng nhiệm vụ hoặc >2 lần giữa phương pháp là tín hiệu điều tra. Lưu kết quả kèm config_id. Chỉ chuyển cấu hình sang validated sau khi có kết quả đánh giá.

### 6.3 Migration, cutover, rollback và điều kiện vận hành

| Mốc | Việc phải chứng minh trước bước tiếp |
|---|---|
| Bản sao thử nghiệm | Kiểm migration thực tế so với Data Dictionary, role/grant, cron, chu kỳ backup và khả năng restore. Đối chiếu ID/số bản ghi, SRS trước/sau, TOEIC/game, streak, Freeze, mục tiêu và pending theo mẫu. Chạy chuyển đổi hai lần phải cho cùng kết quả. |
| Seed có kiểm soát | Mỗi user có đúng một opening và account_state. XP=0/Lv.1 từ epoch ra mắt, bản cũ retry giữ mốc nguồn. Import mục tiêu hợp lệ đã lưu cho đúng user đúng một lần; giá trị mặc định giao diện chưa được người dùng đặt không thành mục tiêu. Tôn trọng dữ liệu xác minh, không dựng lịch sử Longest/thời gian thiếu. Bốn quyền công khai mặc định bật theo quyết định10/12/2026 (BR-PRIV-01); giữ lựa chọn đã ghi nhận của người học. |
| Chuyển writer | Triển khai wrapper tương thích trước, bảo toàn queue cục bộ. Dưới exclusive gate chuyển epoch và thu hồi mọi đường ghi tổng/số dư/lịch trực tiếp cũ trong cùng bước server; traffic cũ phải đi qua gate hoặc được drain/chặn trước flip. Test bằng tab mở từ trước cutover. Không để reset/legacy tự mở quyền thưởng, không sửa thuật toán SRS. |
| Tắt/bật lại giao diện | Rollback UI/ẩn bảng khi có lỗi; giữ server ghi kết quả học + receipt và khóa writer mới. Có thể tạm ngừng publish/batch rồi replay đúng phạm vi từ pending. Nếu DB cần khôi phục, cô lập, kiểm kê và giữ thay đổi hợp lệ sau backup, đối soát trước mở. Áp lại yêu cầu xóa/thu hồi, dọn Storage, pending và cache. |
| Theo dõi và phát hành | Dùng kết quả cron/log hiện có: lần chạy, tuổi pending lâu nhất, số lỗi/retry, lý do chờ nguồn, lag bản live, thời gian lock, chênh tổng Ledger/daily/Freeze. Điều tra theo ID/revision, không ghi nội dung riêng, answer key hoặc token. Thử correction và restore có người chịu trách nhiệm. Xác nhận kênh hỗ trợ, lưu giữ/xóa thực tế. Sự cố nghiêm trọng chưa kiểm soát về dữ liệu, giả mạo, cộng trùng hoặc quyền riêng tư chặn công khai. |

Xóa nội dung giữ dấu Target và căn cứ thành tích tối thiểu. Xóa tài khoản dọn dữ liệu cá nhân, projection, file, liên kết và pending của tài khoản, hiệu chỉnh kết quả phụ thuộc, không bỏ thành tích của người khác. Thời hạn hiển thị 7/90 ngày không làm hết quyền chống trùng. Audit điều chỉnh theo BR-DATA-02. Không cần thêm một nền tảng quan sát hay kho sự kiện.

**Kết quả review độc lập.** Bản sửa đã được đọc lại ở các điểm chốt kỳ khi có giao dịch chưa commit, cập nhật live dưới tải, chống chúc mừng trùng, chia sẻ mục tiêu tuần, phân nhánh trạng thái ngày và retry sau khi xóa nguồn. Không còn điểm chặn ở mức đặc tả trong phạm vi review. Các bổ sung ở §3.3 và cách xử lý live ở §4.2 đã được phê duyệt cùng đặc tả.

**Bàn giao.** Các hợp đồng và ca kiểm trên là baseline của [Implementation Plan](GAMIFICATION_IMPLEMENTATION_PLAN.md). Thời gian khóa, hiệu năng invalidation live, grant thực, lịch cron đang chạy, thiết bị hỗ trợ audio nền, bằng chứng recall và các cấu hình TRIAL cần được kiểm chứng trên staging. Kiểm tra tham chiếu tài liệu và review thiết kế là hai bước riêng với kiểm thử sản phẩm.

**Bổ sung triển khai T20–T22.** Transport Community chỉ qua `/api/gamification/community` sau server account gate; GET owner-bound, POST kiểm Origin/JSON/4KB và whitelist, không nhận score/snapshot. Service phân biệt NOT_PUBLIC với hết quyền truy cập. Cursor leaderboard gắn generation; dữ liệu kỳ/owner cũ không được merge. Avatar proxy kiểm gate, scope/quyền hiện tại trước và sau download, trả bytes no-store, không phát Storage key/signed URL. Nguồn chia sẻ owner-only qua `get_learning_share_sources`; giao diện chọn tên/mốc, không nhập UUID.

Thứ tự khóa invalidation giữa các tiêu chí là XP → time → regularity, rồi cutoff/ID trong từng tiêu chí; consent ban đầu false không invalidation. Kỳ đóng tính Learning Days/chuỗi từ toàn bộ bằng chứng đúng hạn, không đọc tổng ngày đã bị cập nhật bởi nguồn muộn. Chỉ cấp quyền metadata, không đổi lịch SRS. Helper `gamification.cutover_learning_account(uuid,bigint,date,integer,integer,integer)` chỉ cho operator: exclusive cutover gate → config → account → tạo/khóa Freeze row thực → kiểm epoch/số dư → cài baseline → reconcile ngày hiện tại. Không tự gọi helper khi áp migration32; không bật game capture, không reset XP hay consent. Hai race update/insert từ client cũ được kiểm chứng riêng. Mức độ chứng nhận vận hành nằm tại Implementation Plan, không suy từ việc helper đã tồn tại.

**Tích hợp Navbar local.** Nhóm route tiến độ có layout dùng Navbar hiện có và context nhẹ để nhận chỉ số từ DTO đã tải, không gọi loader collection/topic/vocabulary. Router/Link giữ document; layout giữ Navbar giữa các trang con. Chỉ local owner được chọn có cache core trong browser: một snapshot,5phút, đổi ngày/owner/logout thì hết hiệu lực. Không lưu cache này vào server hoặc localStorage; không cache quyền/Leaderboard hoặc dùng nó trả XP. Chặn đọc/lưu trong suốt mutation và xóa khi kết thúc; khi nguồn commit sau chuyển trang, sự kiện đúng owner khiến trang mới đọc lại, generation loại response cũ. Production giữ shell `/app` đồng bộ/static và đường tải cũ. Navbar trên tiến độ không tự ghi thời gian nhìn bảng thành thời gian học. Xem các kiểm chứng và giới hạn phát hành tại Implementation Plan.

### Bổ sung contract triển khai T13 · tổng kết toàn phiên

`get_learning_session_result(p_kind text, p_reference uuid, p_receipts uuid[] default null)` chỉ cấp authenticated owner. Game/TOEIC dùng UUID phiên/lượt thi bền vững, trả pending nếu nguồn chưa kết thúc; không nhận danh sách Receipt do client cho hai loại này. Đồng nghĩa dùng tối đa1000 UUID Receipt không trùng đã ACK, tất cả phải thuộc owner và loại synonym_unit; reference là UUID đầu tiên. Không tạo phiên học hoặc quyền thưởng mới.

RPC lấy shared source gate → initialize/account lock → Target theo thứ tự; dùng allocator hiện có, trả pending khi còn Receipt chưa xử lý. Kết quả confirmed gồm `reference`, `asOf`, `lessonSaved=true`, `xp` theo SessionResult và `feedbackReference` là Receipt đầu tiên hoặc null. XP phiên là tổng Ledger của mọi Receipt liên quan, tổng XP/Level từ account hiện tại. Lỗi quyền42501, input22023; frontend tự tải lại phần thành tích, tuyệt đối không resubmit nguồn vì lỗi summary. Không đổi thời điểm XP Exam đã xác nhận tại submit.

Hook `useLearningSessionResult` ràng buộc owner/nguồn, hủy response cũ và thử lại sau5giây khi pending/lỗi. Chỉ gọi feedback results sau confirmed khi trang visible, lỗi feedback không làm mất kết quả XP. `LearningSessionOutcome` nối GameShell/ToeicAttemptResultPage/SynonymPracticeHome vào component kết quả có sẵn; luồng legacy chưa được admission không mount phần mới. BR-XP-01/02, BR-NOTICE-01, BR-PRIV-01; AC-E2E-02, AC-NOTICE-01.


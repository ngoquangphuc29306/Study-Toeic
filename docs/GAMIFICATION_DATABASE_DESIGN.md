# EasyTOEIC · Gamification Database Design

## 1. Trạng thái và hiện trạng database

**APPROVED.** Đồng bộ với [Technical Specification đã duyệt](GAMIFICATION_TECHNICAL_SPECIFICATION.md), §3.3 và §4.1–4.2. Thiết kế theo [System Design SD-01–SD-08](GAMIFICATION_SYSTEM_DESIGN.md), [PRD](GAMIFICATION_PRD.md), [BR](GAMIFICATION_BUSINESS_RULES.md), [AC](GAMIFICATION_ACCEPTANCE_CRITERIA.md), [Decision Log](GAMIFICATION_DECISION_LOG.md), [XP B](GAMIFICATION_P03_XP_ECONOMY.md). Các giá trị TRIAL giữ trạng thái thử nghiệm.

Hướng mô hình 20 bảng tái sử dụng, 2 bảng mở rộng và 19 bảng mới đã được người dùng đồng ý. Bản hoàn thiện này bổ sung trong chính các bảng đó cho bốn nhóm thời gian, bằng chứng thưởng, concurrency và dữ liệu cộng đồng. Review độc lập cuối đã kiểm lại các findings và không còn mục cần sửa trong phạm vi này. Khả năng chạy PostgreSQL, hiệu năng và Mermaid render chưa được kiểm thử.

Đã rà soát inventory 50 migration và khai báo bảng, ALTER, ràng buộc, chỉ mục, policy, grant/revoke trong repository, đọc các đường RPC ghi liên quan cùng service đã đối chiếu ở System Design. Mô hình hiện trạng dưới đây là suy từ các migration được lưu. Chưa đối chiếu catalog database triển khai, extension, cron, quyền effective hoặc chạy DDL. Các file SQL bổ trợ/tests không được xem là migration đã áp dụng.

| Nhóm hiện có | Trường, khóa và đường ghi đáng chú ý |
|---|---|
| collections → topics → vocabularies | UUID PK, user_id → auth.users CASCADE. Composite FK theo owner giữa collection/topic/vocab. word/meaning có kiểm độ dài, chỉ mục owner, topic và lower(word). Nội dung không có định danh Learning Target dùng chung chế độ. |
| user_vocab_progress | UUID PK, UNIQUE(user_id,vocabulary_id), FK owner vocab CASCADE, status/interval/review_count/again_count có CHECK. Index next_review_at và status. RLS hiện cho chủ sở hữu INSERT/UPDATE/DELETE, cần giới hạn quyền ghi lịch/xóa-reset để tránh tạo quyền XP giả. |
| review_logs | UUID PK, UNIQUE(user_id,idempotency_key), FK vocabulary và user đều CASCADE, rating CHECK, interval trước/sau, reviewed_at và snapshot kết quả rating. Chưa giữ đủ next_review_at trước lượt và nhiệm vụ khách quan. SELECT own, ghi qua RPC rating. |
| profiles / avatar | id FK user CASCADE, display_name, avatar_path, timestamps. Avatar là Storage object riêng. Xóa profile không phải xóa tệp. |
| TOEIC content | tests/passages/questions UUID, answer_keys PK question_id. Unique số câu/vị trí theo đề, FK passage/câu bảo đảm cùng đề. Part 1–7 và section CHECK. Answer key và dữ liệu attempt được bảo vệ bằng RLS/RPC. |
| TOEIC attempts/answers | attempts UUID, user FK CASCADE, test FK RESTRICT, UNIQUE(user_id,submit_idempotency_key), status/mode/parts CHECK. attempt_questions PK(attempt_id,question_id), giữ liên kết câu nguồn RESTRICT. answers cùng PK, CASCADE theo snapshot câu. Mutation save có UNIQUE(user_id,mutation_key) và kết quả JSON. |
| TOEIC thay đổi sau | attempts có wrong_retry_source_attempt_id RESTRICT, active_duration_seconds ≥0. RPC record_toeic_active_duration cộng delta, chưa bảo đảm thời gian toàn tài khoản. delete_toeic_attempt_history bản mới chỉ xóa Practice kết thúc và dọn liên kết retry trong cùng nhóm đề. |
| Game content | items có identity_hash UNIQUE, state/version, source links/jobs, consent/shared_cards xóa theo bộ/từ. Đây là kho nguồn game, không phải danh tính thành tích theo tài khoản. |
| Game play | sessions có request_owner/request_id UNIQUE NULLS NOT DISTINCT. members PK(session,user), rounds PK(session,round), submissions PK(session,round,user), revision/finalized/accuracy, results PK(session,user). Cascade qua session/member. RPC khóa session/member, chấm bằng answer key server. |
| Freeze | user_streak_freezes PK user, freeze_count CHECK 0..3, frozen_dates text[], last_milestone_awarded. Có RLS owner ghi trực tiếp, khác yêu cầu writer server duy nhất. |
| Quyền và lịch | game_moderator lấy app_metadata, internal game schema revoke quyền trực tiếp, API public có grant RPC riêng. Public schema default privileges đã revoke EXECUTE từ PUBLIC cho hàm tạo sau bởi role áp dụng. Cron được khai báo trong migration game, chưa xác nhận runtime. |

Nguồn hiện trạng dùng [schema gốc](../supabase/migrations/20260730184631_initial_vertical_slice_schema.sql), [progress](../supabase/migrations/20260731093114_create_user_vocab_progress.sql), [progress RLS](../supabase/migrations/20260731093117_user_vocab_progress_rls.sql), [review](../supabase/migrations/20260731093115_create_review_logs.sql), [rating](../supabase/migrations/20260804000000_harden_rating_idempotency_contract.sql), [profiles](../supabase/migrations/20260801124424_create_profiles_and_avatars.sql), [TOEIC schema](../supabase/migrations/20260805000000_create_toeic_test_schema.sql), [save RPC](../supabase/migrations/20260805130000_create_toeic_attempt_lifecycle.sql), [submit RPC](../supabase/migrations/20260805150000_create_toeic_submission_result_review.sql), [history](../supabase/migrations/20260805170000_create_toeic_history_progress_retry.sql), [delete Practice](../supabase/migrations/20261206013000_toeic_delete_practice_history_only.sql), [duration](../supabase/migrations/20261206040000_toeic_progress_v2_active_time_and_distinct_parts.sql), [game](../supabase/migrations/20261207020200_game_sessions.sql), [game content](../supabase/migrations/20261207010000_game_content.sql), [Freeze](../supabase/migrations/20261207142000_user_streak_freezes.sql), [default grants](../supabase/migrations/20261207151000_public_schema_default_privileges.sql).

## 2. Quyết định dữ liệu và phạm vi bảng

Đề xuất schema riêng gamification theo mẫu game_content, không tự đưa bảng mới vào Data API. Hàm nội bộ ở schema này, wrapper public tối thiểu xác thực người gọi. Toàn bộ dictionary dưới đây là đề xuất, chưa phải cấu trúc hiện hữu.

- **20 bảng tái sử dụng trực tiếp, không thêm trường** gồm collections, topics, vocabularies, user_vocab_progress, review_logs, profiles, toeic_tests, toeic_passages, toeic_questions, toeic_question_answer_keys, toeic_attempt_questions, toeic_test_answers, toeic_attempt_mutations, game_content.items, links, sessions, members, rounds, submissions, results. Quyền/RPC của một số bảng vẫn cần cập nhật. Auth/Storage và các bảng phụ khác giữ vai trò hiện tại, không tính vào 20.
- **2 bảng mở rộng** gồm public.toeic_test_attempts và public.user_streak_freezes.
- **19 bảng mới** được định nghĩa đầy đủ ở mục 4. Gộp thiết lập, tiến độ tổng và trạng thái xử lý vào account_state. Claim mốc dùng achievements, claim mục tiêu dùng goals; ý định chia sẻ lưu ở shares. Dùng chung period/entries cho snapshot và kết quả kỳ, không tạo bảng lịch sử cho từng bộ lọc.
- XP Ledger là lịch sử thay đổi khoản XP. entitlement là kết quả phân bổ hiện hành có thể tính lại. Receipt là căn cứ lúc học, không sao chép đáp án/bài học. Khoảng học theo nguồn là căn cứ thời gian, daily là dẫn xuất chung.
- Level tính từ total_xp và config, không lưu một cột Level có thể lệch tổng. Điểm TOEIC/game, công thức SRS và kho nội dung vẫn ở hệ thống hiện có.

## 3. ERD

Quan hệ source_key trong receipt là liên kết logic được RPC kiểm và snapshot, không FK cascade tới review/attempt/submission có thể bị xóa.

```mermaid
erDiagram
  AUTH_USERS ||--o{ TARGETS : owns
  TARGETS ||--o{ TARGET_ALIASES : resolves
  TARGETS ||--o{ RECEIPTS : semantic_target
  TARGETS ||--o{ ENTITLEMENTS : reward_anchor
  TARGETS o|--o{ TARGETS : fallback_anchor
  RECEIPTS ||--o{ ENTITLEMENTS : evidence
  RECEIPTS o|--o{ RECEIPTS : repair_error_used
  RECEIPTS o|--o{ RECEIPTS : recall_support
  ENTITLEMENTS ||--o{ XP_LEDGER : revisions
  CONFIGS ||--o{ RECEIPTS : rules
  RECEIPTS }o..o| REVIEW_LOGS : logical_source
  RECEIPTS }o..o| TOEIC_ATTEMPTS : logical_source
  RECEIPTS }o..o| GAME_SUBMISSIONS : logical_source
  AUTH_USERS ||--|| ACCOUNT_STATE : derived_and_settings
```

```mermaid
erDiagram
  AUTH_USERS ||--o{ STUDY_SESSIONS : owns
  STUDY_SESSIONS o|--o{ TIME_SEGMENTS : learning_source
  ACCOUNT_STATE ||--o{ TIME_SEGMENTS : account_pause_windows
  AUTH_USERS ||--o{ LEARNING_DAYS : derived_union
  LEARNING_DAYS ||--o{ FREEZE_MOVES : causes
  AUTH_USERS ||--|| USER_STREAK_FREEZES : authoritative_balance
  AUTH_USERS ||--o{ GOALS : plans
  AUTH_USERS ||--o{ ACHIEVEMENTS : milestones
  PERIODS ||--o{ PERIOD_ENTRIES : snapshot
  AUTH_USERS ||--o{ PERIOD_ENTRIES : eligible_at_cutoff
  PERIODS ||--o{ RECORD_HOLDERS : validates
  AUTH_USERS ||--o{ PRIVACY_HISTORY : consent_intervals
  AUTH_USERS ||--o{ SHARES : publication
  ACHIEVEMENTS o|--o{ SHARES : selected
  GOALS o|--o{ SHARES : completed_week_revision
  AUTH_USERS ||--o{ ADJUSTMENTS : subject
```

## 4. Data Dictionary

Quy ước áp dụng rõ cho mọi bảng mới có user_id: user_id NOT NULL → auth.users(id) ON DELETE CASCADE. Mọi id UUID có UNIQUE(user_id,id) khi được composite FK tham chiếu. FK giữa hai bảng cá nhân phải mang user_id để không ghép hai tài khoản. Các FK nội bộ còn lại dùng NO ACTION DEFERRABLE INITIALLY DEFERRED, trừ chỗ ghi khác, nhằm bảo toàn nguồn khi xóa nội dung và cho phép dọn toàn tài khoản trong một transaction. Xóa tay một nguồn thành tích còn được tham chiếu bị chặn. RLS và revoke bảo vệ toàn bộ bảng.

Default “—” nghĩa không có default, caller server phải cung cấp nếu NOT NULL. Ngày Việt Nam được server suy từ timestamp, không nhận ngày client. JSON chỉ dùng cấu trúc nghiệp vụ cố định có kiểm kiểu/size/khóa, không lưu biểu thức rule hoặc mã thực thi.

### 4.1 gamification.configs

Cấu hình XP/Level có phiên bản và mốc writer. Schema hiện tại không có cấu hình Gamification. Payload phiên bản đã dùng bất biến, chỉ đổi trạng thái active qua vận hành có khóa.

| Trường | Kiểu dữ liệu | Nullable | Default | Ràng buộc | Ý nghĩa |
|---|---|---|---|---|---|
| id | uuid | Không | gen_random_uuid() | PK | Phiên bản cấu hình |
| effective_at | timestamptz | Không | — | UNIQUE | Mốc áp dụng |
| is_active | boolean | Không | false | UNIQUE partial WHERE is_active | Một bản writer active |
| writer_epoch | bigint | Không | — | >0, UNIQUE | Thế hệ cổng ghi |
| parameters | jsonb | Không | — | object ≤16KB, validator cố định | Bảng B, 168h, Level, idle, mốc và tham số TRIAL |
| validation_status | text | Không | trial | IN(trial,validated) | Trạng thái kiểm chứng |
| created_at | timestamptz | Không | clock_timestamp() | — | Audit cấu hình |

Bất biến effective_at/parameters sau receipt đầu tiên. parameters phải có đầy đủ khóa XP theo nhiệm vụ và Level đã duyệt. Partial unique chỉ bảo đảm tối đa một active, thao tác chuyển phải bảo đảm luôn có một khi writer mở.

### 4.2 gamification.account_state

Dẫn xuất tổng cá nhân và thiết lập mới, tách profile có quyền client hiện hữu. Một row/user là đầu khóa điều phối, không chứa số dư Freeze thứ hai.

| Trường | Kiểu dữ liệu | Nullable | Default | Ràng buộc | Ý nghĩa |
|---|---|---|---|---|---|
| user_id | uuid | Không | — | PK, user FK | Chủ tài khoản |
| initialized_at | timestamptz | Không | clock_timestamp() | immutable | Khởi tạo đúng một lần |
| xp_started_at | timestamptz | Không | — | — | Mốc ra mắt áp dụng |
| total_xp | bigint | Không | 0 | >=0 | Tổng Ledger hợp lệ |
| total_active_ms | bigint | Không | 0 | >=0 | Tổng daily đã xác thực |
| source_version | bigint | Không | 0 | >=0 | Tăng khi nguồn/correction thay đổi |
| derived_version | bigint | Không | 0 | 0..source_version | Phiên bản tổng đã xử lý |
| privacy_version | bigint | Không | 0 | >=0 | Phiên bản quyền hiện hành |
| reminder_enabled | boolean | Không | false | — | Opt-in nhắc |
| reminder_days | smallint[] | Không | {} | unique phần tử 1..7 | Ngày chọn |
| reminder_time | time | Có | NULL | bắt buộc khi enabled | Giờ Việt Nam |
| reminder_paused | boolean | Không | false | — | Tạm dừng |
| last_reminder_day | date | Có | NULL | server-only | Quota một lần/ngày |
| celebration_enabled | boolean | Không | true | — | Chúc mừng |
| selected_badges | uuid[] | Không | {} | distinct, cardinality<=3 | Achievement thuộc user đã đạt |
| avatar_frame | integer | Có | NULL | IN(5,20,50,100) | Khung đã mở |
| title_level | integer | Có | NULL | IN(5,20,50,100) | Danh hiệu tùy chọn đã mở |
| auto_share_types | text[] | Không | {} | whitelist milestone types | Loại mốc chủ động cho phép |
| last_status_seen_version | bigint | Không | 0 | >=0 | Gộp Freeze/hiệu chỉnh khi về tổng quan |
| time_paused | boolean | Không | false | server-only | Pause toàn tài khoản |
| time_control_version | bigint | Không | 0 | >=0 | Thế hệ pause/resume |
| time_control_changed_at | timestamptz | Không | clock_timestamp() | server | Mốc đổi trạng thái |
| baseline_active_ms | bigint | Không | 0 | >=0, migration verified | Thời gian cũ xác minh, không dựng ngày quá khứ |

Deferred constraint trigger kiểm selected_badges thuộc user, kind badge đã xác nhận, frame/title đã mở. Thiết lập chỉ sửa bằng RPC allowlist, không grant UPDATE account_state cho browser.

### 4.3 gamification.targets

Danh tính nhiệm vụ/nghĩa theo tài khoản, giữ qua xóa nội dung. items của game có scope và loại khác, không dùng làm Target chung.

| Trường | Kiểu dữ liệu | Nullable | Default | Ràng buộc | Ý nghĩa |
|---|---|---|---|---|---|
| id | uuid | Không | gen_random_uuid() | PK | Target |
| user_id | uuid | Không | — | user FK | Owner |
| identity_key | bytea | Không | — | UNIQUE(user_id,identity_key), length=32 | Fingerprint ổn định của nhiệm vụ/nghĩa |
| task_kind | text | Không | — | vocabulary,synonym,toeic,grammar,collocation,sentence,dictation | Đơn vị học |
| sense_status | text | Không | unresolved | IN(unresolved,confirmed) | Có căn cứ nghĩa |
| reward_target_id | uuid | Không | — | FK(user_id,id) self | Anchor quyền, self nếu độc lập |
| anchor_linked_at | timestamptz | Có | NULL | — | Mốc liên kết chắc chắn đầu tiên |
| mapping_version | bigint | Không | 1 | >0 | Phiên bản ánh xạ |
| created_at | timestamptz | Không | clock_timestamp() | immutable | Thứ tự tạo ổn định |

RPC bảo đảm anchor cùng task, anchor tự trỏ và không chu trình. Anchor fallback là nghĩa xác nhận liên kết đầu tiên theo (anchor_linked_at,id), ổn định tới khi có correction có căn cứ. ID chỉ biểu diễn quyền, không chuyển bằng chứng nghĩa.

### 4.4 gamification.target_aliases

Ánh xạ ID nguồn và fingerprint nhập lại sang Target. Giữ định danh tối thiểu, không copy nội dung riêng.

| Trường | Kiểu dữ liệu | Nullable | Default | Ràng buộc | Ý nghĩa |
|---|---|---|---|---|---|
| id | uuid | Không | gen_random_uuid() | PK | Alias |
| user_id | uuid | Không | — | user FK | Owner |
| source_kind | text | Không | — | whitelist | Vocab, câu, game source hoặc từ/cụm fallback |
| source_key | text | Không | — | length 1..256 | Khóa nguồn chuẩn hóa, giữ sau xóa |
| target_id | uuid | Không | — | owner FK targets | Target đã xác nhận |
| created_at | timestamptz | Không | clock_timestamp() | — | Mốc liên kết |

UNIQUE(user_id,source_kind,source_key). Fingerprint chuẩn hóa lưu bằng alias kind fingerprint, chỉ nguồn server tạo. Sửa hình thức giữ alias, đổi nghĩa thực sự tạo liên kết khác có căn cứ. Không FK tới nội dung bị xóa.

### 4.5 gamification.activity_receipts

Căn cứ tối thiểu độc lập nguồn, cùng transaction kết quả học. Không tái sử dụng review_logs vì cascade theo vocab và không bao phủ game/TOEIC/đồng nghĩa.

| Trường | Kiểu dữ liệu | Nullable | Default | Ràng buộc | Ý nghĩa |
|---|---|---|---|---|---|
| id | uuid | Không | gen_random_uuid() | PK | Receipt |
| user_id | uuid | Không | — | user FK | Owner |
| source_kind | text | Không | — | whitelist | Rating, synonym, game final, TOEIC practice/exam |
| source_key | text | Không | — | length 1..256 | Cơ hội ổn định theo nguồn, không request key ngẫu nhiên |
| source_version | bigint | Không | — | >=0 | Phiên bản nguồn đã xác nhận |
| payload_hash | bytea | Không | — | length=32 | Phát hiện cùng key khác payload |
| target_id | uuid | Không | — | owner FK targets | Target bằng chứng |
| reward_target_id | uuid | Không | — | owner FK targets | Anchor lúc học |
| mapping_version | bigint | Không | — | >0 | Mapping lúc học |
| session_id | uuid | Có | NULL | owner FK study_sessions | Phiên nguồn nếu có |
| occurred_at | timestamptz | Không | — | server validated | Mốc học, Exam là nộp hợp lệ |
| received_at | timestamptz | Không | clock_timestamp() | immutable | Nhận đúng hạn đối soát |
| local_day | date | Không | — | CHECK bằng occurred_at tại Asia/Ho_Chi_Minh | Ngày nghiệp vụ |
| config_id | uuid | Không | — | FK configs | Cấu hình khi học |
| mode | text | Không | — | whitelist | Mức XP nhiệm vụ |
| repair_error_receipt_id | uuid | Có | NULL | owner FK receipts | Lỗi khách quan được dùng |
| repair_consumed_at | timestamptz | Có | NULL | bằng occurred_at của lượt sửa khi đã trao | Mốc dùng lỗi, giữ qua nâng thưởng |
| repair_claim_valid | boolean | Không | false | server-only | Hiệu lực lần dùng lỗi |
| recall_support_receipt_id | uuid | Có | NULL | owner FK receipts | Lượt hỗ trợ mốc recall cùng Target |
| recall_confirmed_at | timestamptz | Có | NULL | mốc nghiệp vụ đã xác nhận | Recall đạt một lần |
| recall_claim_valid | boolean | Không | false | server-only | Hiệu lực mốc recall |
| due_at_before | timestamptz | Có | NULL | — | SRS đến hạn trước rating |
| due_eligible | boolean | Không | false | — | Kết luận lịch trước lượt |
| rating | text | Có | NULL | again,hard,good,easy,mastered | Tự chấm nếu có |
| objective_correct | boolean | Có | NULL | — | Đúng sai khách quan nếu đủ bằng chứng |
| evidence | jsonb | Không | {} | object≤2KB, whitelist | completion, independent, answer_exposed, schedule_ref, submitted_answer_version, new_word_known và căn cứ tối thiểu |
| validity | text | Không | valid | valid,excluded | Nguồn được xét |
| processing_status | text | Không | pending | pending,processed,error | Job |
| processed_version | bigint | Không | 0 | >=0 | Lần xử lý nguồn |
| retry_at | timestamptz | Có | NULL | — | Thời điểm retry |
| error_code | text | Có | NULL | length<=100 | Mã lỗi, không dump nội dung |

UNIQUE(user_id,source_kind,source_key). Phiên bản không tạo cơ hội thưởng mới, cùng source key khác payload trả conflict hoặc correction có log. Game matching chỉ phát khi final; Exam một receipt/câu tại mốc submit. Không FK review/vocab/attempt. Evidence cốt lõi bất biến, thay validity chỉ qua correction.

### 4.6 gamification.xp_entitlements

Kết quả phân bổ hiện hành theo Target/ngày, độc lập request ID. Không có bảng hiện tại quản lý quyền XP.

| Trường | Kiểu dữ liệu | Nullable | Default | Ràng buộc | Ý nghĩa |
|---|---|---|---|---|---|
| id | uuid | Không | gen_random_uuid() | PK | Quyền phân bổ |
| user_id | uuid | Không | — | user FK | Owner |
| reward_target_id | uuid | Không | — | owner FK targets | Quyền chung |
| local_day | date | Không | — | — | Ngày quyền |
| active | boolean | Không | true | — | Quyền còn dùng sau mapping correction |
| first_base_receipt_id | uuid | Có | NULL | owner FK receipts | Lần đầu thực sự dùng nền |
| first_base_at | timestamptz | Có | NULL | cặp NULL cùng receipt | Mốc 168h |
| base_xp | integer | Không | 0 | >=0 | Tổng nền đang có quyền |
| bonus_receipt_id | uuid | Có | NULL | owner FK receipts | Bằng chứng mức thưởng cao nhất |
| bonus_target_id | uuid | Có | NULL | owner FK targets | Target bằng chứng thực của thưởng |
| bonus_kind | text | Có | NULL | due,repair,recall | Loại được chọn |
| bonus_xp | smallint | Không | 0 | BETWEEN 0 AND 2 | Một mức cao nhất |
| revision | bigint | Không | 1 | >0 | Phiên bản phân bổ |

UNIQUE partial(user_id,reward_target_id,local_day) WHERE active. base_xp>0 đòi first receipt/time. Bonus>0 đòi receipt/kind, due/repair=1, recall=2. Retire quyền gộp nhầm đặt amount=0 và active=false có Ledger bù. Các cột bonus_* chỉ mô tả mức cao nhất hiện hành. Lịch sử lỗi đã dùng và mốc recall được giữ trên receipt, Ledger giữ các delta đã cấp và nâng. UNIQUE của receipt ở mục 6.2 bảo đảm không dùng lại bằng chứng. Evidence luôn theo target_id thật, không lấy anchor làm chứng cứ.

### 4.7 gamification.xp_ledger

Nhật ký delta có phiên bản, nguồn đối chiếu total_xp, giữ cả điều chỉnh. Mỗi dòng là một thay đổi phân bổ hoặc bù chênh có căn cứ.

| Trường | Kiểu dữ liệu | Nullable | Default | Ràng buộc | Ý nghĩa |
|---|---|---|---|---|---|
| id | uuid | Không | gen_random_uuid() | PK | Khoản XP |
| user_id | uuid | Không | — | user FK | Owner |
| entitlement_id | uuid | Không | — | owner FK xp_entitlements | Quyền nguồn |
| allocation_revision | bigint | Không | — | >0 | Revision quyền |
| component | text | Không | — | base,bonus | Phần bị đổi |
| receipt_id | uuid | Không | — | owner FK receipts | Receipt chịu tác động |
| delta_xp | integer | Không | — | <>0 | Tăng/giảm |
| effective_at | timestamptz | Không | — | — | Kỳ phát sinh gốc của khoản |
| config_id | uuid | Không | — | FK configs | Cấu hình thực áp dụng |
| adjustment_id | uuid | Có | NULL | owner FK adjustments | Sửa nguồn khi có |
| created_at | timestamptz | Không | clock_timestamp() | immutable | Thời điểm xử lý |

UNIQUE(entitlement_id,allocation_revision,component,receipt_id). Dòng bất biến, sửa bằng delta mới. Tổng Ledger bằng tổng base/bonus active. Một revision ghi duy nhất delta ròng cho mỗi receipt/component, không ghi hai dòng đảo và cấp lại cùng khóa. Khi phân bổ lại 09h/15h, ghi âm đảo phần cũ và dương phần đúng theo receipt trong cùng revision/giao dịch.

### 4.8 gamification.study_sessions

Phiên tham gia thống nhất cho nhận thời gian, hoạt động và chia sẻ. Phiên game/attempt vẫn giữ riêng nguồn domain.

| Trường | Kiểu dữ liệu | Nullable | Default | Ràng buộc | Ý nghĩa |
|---|---|---|---|---|---|
| id | uuid | Không | gen_random_uuid() | PK | Phiên |
| user_id | uuid | Không | — | user FK | Owner |
| client_session_key | uuid | Không | — | UNIQUE(user_id,client_session_key) | Retry tạo phiên |
| feature | text | Không | — | flashcard,synonym,game,toeic,other | Loại học |
| source_key | text | Có | NULL | length<=256 | Liên kết logic domain |
| started_at | timestamptz | Không | clock_timestamp() | server | Neo thời gian |
| ended_at | timestamptz | Có | NULL | >=started_at | Kết thúc |
| last_sequence | bigint | Không | 0 | >=0 | Chống checkpoint trùng |
| last_checkpoint_at | timestamptz | Không | clock_timestamp() | server | Checkpoint gần nhất |
| last_payload_hash | bytea | Có | NULL | length=32 | Retry cùng sequence khác payload |
| play_state | text | Không | paused | active,playing,paused,ended | Trạng thái đã nhận |
| checkpoint_context | jsonb | Không | {} | object≤1KB, server allowlist | Chỉ trạng thái checkpoint mới nhất để neo idle, tương tác và vị trí audio; ghi đè, không lưu lịch sử heartbeat |
| time_control_version | bigint | Không | — | >=0 | Phiên bản điều khiển thời gian được xác nhận |
| writer_epoch | bigint | Không | — | FK configs(writer_epoch) | Thế hệ đầu ghi |

RPC kiểm owner, source và tuần tự. Session không lấy elapsed tổng tự khai làm căn cứ. Sau xóa nguồn giữ khóa opaque nếu cần đối soát, không copy nội dung.

### 4.9 gamification.time_segments

Căn cứ đoạn thời gian theo nguồn, bằng chứng đã nhận đang chờ và cửa sổ pause toàn tài khoản. Gộp liên tiếp khi cùng căn cứ, giữ checkpoint thô tạm thời trong session.

| Trường | Kiểu dữ liệu | Nullable | Default | Ràng buộc | Ý nghĩa |
|---|---|---|---|---|---|
| id | uuid | Không | gen_random_uuid() | PK | Đoạn |
| user_id | uuid | Không | — | user FK | Owner |
| session_id | uuid | Có | NULL | owner FK study_sessions | Bắt buộc cho đoạn learning, NULL cho account_pause |
| segment_kind | text | Không | learning | learning,account_pause | Loại đoạn |
| time_control_version | bigint | Không | — | >=0 | Phiên bản pause/resume |
| received_at | timestamptz | Không | clock_timestamp() | immutable | Tiếp nhận bằng chứng, không đặt lại khi retry |
| verification_status | text | Không | pending | pending,confirmed,rejected | Xác thực thời gian |
| first_sequence | bigint | Có | NULL | >=0 | Đầu chuỗi checkpoint của đoạn học |
| last_sequence | bigint | Có | NULL | >=first_sequence | Cuối chuỗi checkpoint đã gộp |
| start_at | timestamptz | Không | — | — | Đầu khoảng server chấp nhận |
| end_at | timestamptz | Có | NULL | >start_at, NULL chỉ pause đang mở | Cuối khoảng |
| feature | text | Có | NULL | whitelist, bắt buộc với learning | Trục hoạt động, NULL cho pause |
| focus | text | Có | NULL | vocabulary,grammar,listening,reading,unknown | Bắt buộc với learning, NULL cho pause |
| activity_state | text | Có | NULL | foreground,background_audio | Bắt buộc với learning, NULL cho pause |
| last_interaction_at | timestamptz | Có | NULL | <=end_at | Phân định nguồn chồng |
| verification | jsonb | Không | {} | object≤1KB, whitelist | Căn cứ server neo/play, không transcript |
| validity | text | Không | valid | valid,excluded | Hiệu lực |
| revision | bigint | Không | 1 | >0 | Hiệu chỉnh |
| validity | text | Không | valid | valid,excluded | Giữ nguồn kỷ lục mất hiệu lực để bảo toàn liên kết thẻ và audit |
| adjustment_id | uuid | Có | NULL | owner FK adjustments | Nguồn điều chỉnh |

UNIQUE(session_id,start_at,end_at) cho đoạn learning; CHECK learning có session, sequence, end_at và đầy đủ ngữ cảnh ưu tiên; account_pause có session/ngữ cảnh NULL và trạng thái confirmed. Partial UNIQUE(user_id) WHERE segment_kind=account_pause AND end_at IS NULL. Pending không đóng góp daily hoặc bảng. Đoạn confirmed gộp chỉ khi cùng phiên/ngữ cảnh/căn cứ và không mất thông tin ưu tiên. received_at và chuỗi checkpoint đủ phân loại cửa sổ nhận phải được giữ, không gộp bằng chứng pending qua ranh giới ngày/cửa sổ 24 giờ.

### 4.10 gamification.learning_days

Một kết quả ngày dùng chung, tổng hợp theo nguồn và mốc mở đầu. Không dùng truy vấn review bị giới hạn làm Longest.

| Trường | Kiểu dữ liệu | Nullable | Default | Ràng buộc | Ý nghĩa |
|---|---|---|---|---|---|
| user_id | uuid | Không | — | PK part, user FK | Owner |
| local_day | date | Không | — | PK part | Ngày Việt Nam |
| active_ms | bigint | Không | 0 | 0..86400000 | Hợp khoảng |
| feature_ms | jsonb | Không | {} | whitelist keys, giá trị integer>=0 | Phân bổ trục hoạt động |
| focus_ms | jsonb | Không | {} | whitelist keys, giá trị integer>=0 | Phân bổ trọng tâm |
| xp_total | bigint | Không | 0 | >=0 | Tổng delta effective trong ngày |
| new_words | integer | Không | 0 | >=0 | Mới có căn cứ |
| state | text | Không | open | open,qualified,pending,learned,protected,missed | Tiến trình ngày |
| protection | text | Có | NULL | freeze,incident,legacy | Căn cứ bảo vệ |
| incident_ref | text | Có | NULL | length<=256 | Sự cố đã được quản trị xác nhận |
| confirmed_at | timestamptz | Có | NULL | — | Chốt chính thức |
| revision | bigint | Không | 0 | >=0 | Phiên bản ngày |
| source_version | bigint | Không | 0 | >=0 | Nguồn đã xử lý |
| streak_after | integer | Không | 0 | >=0 | Trạng thái tại cuối ngày |
| longest_after | integer | Không | 0 | >=streak_after | Kỷ lục sau ngày |
| freeze_balance_after | integer | Không | 0 | >=0 | Checkpoint đối soát |
| freeze_progress_after | smallint | Không | 0 | 0..6 | Ngày học tiến tới Freeze |
| legacy_verified | boolean | Không | false | server migration only | Ngày cũ đã công nhận, không suy 300 giây |

PK(user_id,local_day). Deferred validator tổng mỗi trục bằng active_ms, learned đòi >=300000ms hoặc baseline legacy có căn cứ, protected đòi protection. Snapshot ngày sau phải khớp phép tính nguồn/Freeze, không do browser sửa.

### 4.11 gamification.freeze_moves

Lịch cấp/dùng/hoàn/đầu kỳ và sửa, căn cứ đối chiếu freeze_count. Không suy số dư từ mảng ngày cũ.

| Trường | Kiểu dữ liệu | Nullable | Default | Ràng buộc | Ý nghĩa |
|---|---|---|---|---|---|
| id | uuid | Không | gen_random_uuid() | PK | Giao dịch |
| user_id | uuid | Không | — | user FK | Owner |
| local_day | date | Không | — | owner/day FK learning_days | Ngày liên quan |
| day_revision | bigint | Không | — | >=0 | Phiên bản kết quả ngày |
| reason | text | Không | — | opening,grant,spend,refund,correction,grant_skipped | Loại |
| delta | integer | Không | — | zero chỉ grant_skipped/opening | Thay số dư |
| adjustment_id | uuid | Có | NULL | owner FK adjustments | Hiệu chỉnh |
| created_at | timestamptz | Không | clock_timestamp() | — | Dấu xử lý |

UNIQUE(user_id,local_day,day_revision,reason). Opening chứa số dư verified từ mốc chuyển, chỉ một opening/user bằng partial unique. SUM delta phải bằng bảng Freeze. Checkpoint ngày và số dư cập nhật cùng transaction.

### 4.12 gamification.goals

Lịch cấu hình đã áp dụng theo ngày/tuần, thay đổi bằng revision để đối soát. Tái dùng local goal chỉ ở bước import một lần.

| Trường | Kiểu dữ liệu | Nullable | Default | Ràng buộc | Ý nghĩa |
|---|---|---|---|---|---|
| id | uuid | Không | gen_random_uuid() | PK | Bản mục tiêu |
| user_id | uuid | Không | — | user FK | Owner |
| period_kind | text | Không | — | day,week | Kỳ |
| starts_on | date | Không | — | Monday nếu week | Ngày đầu |
| metric | text | Không | — | active_minutes,new_words,learning_days | Đơn vị |
| target | integer | Không | — | >0, weekly1..7 | Mức tự chọn |
| focus | text | Có | NULL | whitelist | Trọng tâm tùy chọn |
| repeat_weekly | boolean | Không | false | chỉ week | Lặp tự nguyện |
| status | text | Không | active | active,orientation,cancelled | Kế hoạch |
| revision | bigint | Không | 1 | >0 | Bản thay đổi |
| is_current | boolean | Không | true | — | Bản áp dụng |
| confirmed_at | timestamptz | Có | NULL | — | Kết quả đã chốt |
| completed | boolean | Có | NULL | sau đối soát | Kết luận |
| announced_at | timestamptz | Có | NULL | server-only | Thời điểm claim lời chúc của kỳ trên một revision |
| created_at | timestamptz | Không | clock_timestamp() | — | Mốc thiết lập |

UNIQUE(user_id,period_kind,starts_on,revision), partial unique current/user/kind/start. Day chỉ minutes/new_words, week chỉ learning_days. Revision giữ bản cũ, hiệu lực tuần tới theo BR. Không đặt default mục tiêu. claim_learning_feedback khóa account, kiểm tất cả revision cùng (user_id,period_kind,starts_on), xác nhận mục tiêu hiện hành đã đạt rồi đặt announced_at trên một revision trước khi trả lời chúc. Đổi revision giữ dấu đã claim của kỳ.

Chi tiết triển khai T11: mốc bắt đầu thu đủ bằng chứng từ mới được cố định khi áp dụng migration trong helper private `new_word_capture_started_at()`, không suy từ ngày ra mắt XP danh nghĩa. Tài khoản/lịch sử không đủ căn cứ trả unknown; không ghi JSON null vào trường bằng chứng boolean. Lựa chọn mục tiêu ngày được tiếp nối sang ngày hiện tại bằng bản theo ngày, giữ lịch sử cũ; hủy thì dừng tiếp nối. Job chỉ chọn mục tiêu có thể đối soát, tránh mục tiêu chưa đủ bằng chứng chiếm hết batch.

### 4.13 gamification.achievements

Mốc level/huy hiệu đã xác nhận, lịch sử và trạng thái đã thông báo. Không có nhóm huy hiệu mới.

| Trường | Kiểu dữ liệu | Nullable | Default | Ràng buộc | Ý nghĩa |
|---|---|---|---|---|---|
| id | uuid | Không | gen_random_uuid() | PK | Mốc |
| user_id | uuid | Không | — | user FK | Owner |
| kind | text | Không | — | level,badge | Loại lịch sử |
| group_code | text | Không | — | level hoặc 11 nhóm đã duyệt | Nhóm |
| milestone | integer | Không | — | >0, validator theo group | Mốc cụ thể |
| achieved_at | timestamptz | Không | — | server evidence | Ngày đạt |
| config_id | uuid | Không | — | FK configs | Quy tắc đã áp dụng |
| evidence_ref | jsonb | Không | — | object≤2KB, chỉ IDs/counters/range | Căn cứ tối thiểu |
| validity | text | Không | valid | valid,excluded | Hiệu lực sau sửa sai |
| announced_at | timestamptz | Có | NULL | server claim | Chúc mừng một lần |
| adjustment_id | uuid | Có | NULL | owner FK adjustments | Sửa sai |

UNIQUE(user_id,kind,group_code,milestone). Bậc là trình bày từ group/milestone, Lv100 khác Lv50. Chưa hỗ trợ là khả năng của luồng/config, không tạo achievement giả với tiến độ 0.

### 4.14 gamification.periods

Dùng chung phiên bản bảng live, mốc so hạng, kỳ chốt và cutoff kỷ lục. Lịch game riêng không dùng tổng XP này.

| Trường | Kiểu dữ liệu | Nullable | Default | Ràng buộc | Ý nghĩa |
|---|---|---|---|---|---|
| id | uuid | Không | gen_random_uuid() | PK | Tập kết quả |
| kind | text | Không | — | live,comparison,final,record_cutoff | Mục đích |
| criterion | text | Không | — | xp,time,regularity | Tiêu chí |
| period_kind | text | Không | — | day,week,month,all | Bộ lọc |
| starts_at | timestamptz | Không | — | — | Đầu kỳ bao gồm |
| ends_at | timestamptz | Có | NULL | >starts_at nếu có | Cuối kỳ không bao gồm |
| slot_at | timestamptz | Không | — | — | Khóa mốc cố định |
| data_cutoff | timestamptz | Không | — | — | Giới hạn thời điểm phát sinh |
| receive_until | timestamptz | Có | NULL | cutoff+24h khi chốt | Hạn nhận đối soát |
| state | text | Không | pending | pending,published,correction_pending | Công bố |
| generation | bigint | Không | 0 | >=0 | Phiên bản publish |
| build_generation | bigint | Không | 0 | >=generation | Generation riêng đang xây |
| input_revision | bigint | Không | 0 | >=0 | Đổi khi nguồn ảnh hưởng đúng phạm vi |
| built_input_revision | bigint | Có | NULL | >=0 | Phiên bản đầu vào của candidate |
| build_cutoff | timestamptz | Có | NULL | internal-only | Cutoff cố định của candidate đang xây |
| record_predecessor_id | uuid | Có | NULL | FK periods, chỉ record_cutoff | Cutoff kỷ lục liền trước làm căn cứ |
| record_predecessor_generation | bigint | Có | NULL | >0, NULL cùng predecessor_id | Generation trước đã dùng khi tính holder |
| build_complete | boolean | Không | false | internal-only | Candidate đã tính/ghi xong |
| source_digest | bytea | Có | NULL | length=32 | Dấu tập đầu vào đúng cutoff/eligibility |
| updated_at | timestamptz | Không | clock_timestamp() | — | Cập nhật |
| error_code | text | Có | NULL | length<=100 | Retry vận hành |

UNIQUE(kind,criterion,period_kind,starts_at,slot_at). Live dùng slot cố định bằng starts_at, cập nhật cùng row. Comparison chỉ đầu giờ cho Today hoặc ngày trước cho bộ lọc khác. all dùng starts_at mốc ra mắt. Không NULL trong khóa unique. Không snapshot mỗi 5 phút thành row mới.

### 4.15 gamification.period_entries

Kết quả đủ điều kiện tại snapshot, lưu rank lịch sử; live xếp lại khi opt-in đổi. Không chứa tên/avatar copy.

| Trường | Kiểu dữ liệu | Nullable | Default | Ràng buộc | Ý nghĩa |
|---|---|---|---|---|---|
| id | uuid | Không | gen_random_uuid() | PK | Kết quả người |
| user_id | uuid | Không | — | user FK | Ứng viên |
| period_id | uuid | Không | — | FK periods | Mốc |
| generation | bigint | Không | — | >0 | Bản publish |
| value | bigint | Không | — | >0 | Giá trị xếp hạng chính thức, thời gian theo giây nguyên |
| rank | bigint | Không | — | >=1 | RANK cạnh tranh |
| eligibility_ref | uuid | Không | — | owner FK privacy_history | Quyền tham gia tại cutoff |
| source_version | bigint | Không | — | >=0 | Nguồn user đã xét |

UNIQUE(period_id,generation,user_id). Candidate generation được tính và ghi ngoài đoạn publish. Chỉ entries có generation=periods.generation đã publish được đọc. Dọn candidate lỗi và generation cũ không còn được source/share tham chiếu sau publish, không giữ mọi lần refresh làm lịch sử. Snapshot final giữ rank lịch sử theo quyền tại cutoff.

### 4.16 gamification.record_holders

Giai đoạn giữ kỷ lục, liên kết mốc đã chốt. Không đếm số lần làm tiêu chí mới.

| Trường | Kiểu dữ liệu | Nullable | Default | Ràng buộc | Ý nghĩa |
|---|---|---|---|---|---|
| id | uuid | Không | gen_random_uuid() | PK | Giai đoạn |
| user_id | uuid | Không | — | user FK | Người giữ |
| criterion | text | Không | — | xp,time,regularity | Loại |
| established_cutoff | timestamptz | Không | — | — | Mốc đầu được công nhận |
| ended_cutoff | timestamptz | Có | NULL | >=established_cutoff | Kết thúc |
| record_value | bigint | Không | — | >0 | Giá trị kỷ lục, thời gian theo giây chính thức |
| period_id | uuid | Không | — | FK periods | Cutoff xác nhận gần nhất |
| confirmed_at | timestamptz | Không | clock_timestamp() | — | Thời điểm xác nhận |
| revision | bigint | Không | 1 | >0 | Hiệu chỉnh |

UNIQUE(user_id,criterion,established_cutoff). Partial unique(user_id,criterion) WHERE ended_cutoff IS NULL. Cho nhiều người khác nhau cùng giữ một giá trị. Ngưỡng lịch sử còn hợp lệ tính từ MAX record_value, không lấy người đứng đầu live thay thế.

Làm rõ kỹ thuật T19: hiệu chỉnh không xóa vật lý một giai đoạn đã được share tham chiếu. Đánh dấu excluded, kết thúc khoảng giữ và giữ nguyên ID; nếu khôi phục đúng nguồn/kỳ thì dùng lại ID. Thêm validity theo cùng mẫu achievements để giải quyết FK/provenance thực tế, không thêm bảng hoặc chức năng. Ngưỡng khi dựng lịch sử lấy từ các snapshot đã xác nhận đến đúng predecessor, tránh đọc giá trị holder đã cập nhật ở cutoff tương lai. Thẻ giữ published_snapshot cũ khi bị ẩn; khi chủ sở hữu xác nhận cập nhật thẻ, audit lưu snapshot tối thiểu trước/sau và giữ published_at.

### 4.17 gamification.shares

Giữ ý định công khai, source reference và snapshot nhỏ của số liệu/mốc đã công bố. Snapshot phục vụ thẻ thành tích theo thời điểm, không copy nội dung bài học hoặc toàn bộ feed.

| Trường | Kiểu dữ liệu | Nullable | Default | Ràng buộc | Ý nghĩa |
|---|---|---|---|---|---|
| id | uuid | Không | gen_random_uuid() | PK | Thẻ |
| user_id | uuid | Không | — | user FK | Owner |
| share_kind | text | Không | — | milestone,session,honor | Loại |
| surface | text | Không | — | feed,hall | Phạm vi công khai của đúng mục này |
| achievement_id | uuid | Có | NULL | owner FK achievements | Mốc |
| goal_id | uuid | Có | NULL | FK (user_id,goal_id) → goals(user_id,id) | Revision mục tiêu tuần đã hoàn thành được chia sẻ |
| session_id | uuid | Có | NULL | owner FK study_sessions | Phiên ≥5 phút hợp lệ |
| period_entry_id | uuid | Có | NULL | owner FK period_entries | Vinh danh kỳ |
| record_holder_id | uuid | Có | NULL | owner FK record_holders | Kỷ lục |
| local_day | date | Không | — | — | Quota |
| group_key | text | Không | — | bounded whitelist | Gộp level/huy hiệu/streak |
| published_at | timestamptz | Không | clock_timestamp() | immutable vị trí feed | Thứ tự |
| revoked_at | timestamptz | Có | NULL | — | Thu hồi |
| published_snapshot | jsonb | Không | — | object<=2KB, whitelist typed | Giá trị, đơn vị, mốc/level/kỳ và as_of lúc công khai |
| source_revision | bigint | Không | — | >=0 | Phiên bản nguồn đã dùng |
| display_validity | text | Không | valid | valid,correction_pending,invalid | Hiệu lực thẻ |
| content_revision | bigint | Không | 1 | >0 | Phiên bản sửa thẻ có căn cứ |

CHECK đúng một trong achievement_id, goal_id, session_id, period_entry_id, record_holder_id. goal_id chỉ dùng cho surface=feed, share_kind=milestone. RPC kiểm goal cùng owner, đúng tuần, đã chốt completed và quyền hiện hành; group_key theo tuần giữ nguyên qua revision. Tuần chưa mở huy hiệu vẫn chia sẻ được. Correction làm mất kết quả thì ẩn thẻ, bật lại quyền không tái đăng. UNIQUE(user_id,surface,local_day,group_key). Surface hall chỉ dùng honor với mốc hành trình hoặc kết quả dẫn đầu đủ điều kiện. Surface feed theo quyền activity và ý định chia sẻ riêng, không tự tạo từ Hall. group_key session cố định bảo đảm một thẻ phiên/ngày dù gỡ rồi đăng lại. Milestone dùng key theo nhóm huy hiệu hoặc level. Feed gộp các shares huy hiệu đã được cho phép trong ngày thành một hoạt động, không quét mọi achievement riêng để tự công khai. Giá trị/mốc từ published_snapshot không tự đổi theo nguồn đang tăng. Gộp thêm mốc chỉ qua lần công khai mới đã được cho phép, cập nhật snapshot/source_revision/content_revision và as_of, vẫn giữ published_at cho thứ tự feed. Snapshot phiên học giữ nguyên giá trị lúc chia sẻ. Thu hồi luôn giữ revoked_at, bật lại quyền không xóa dấu này hoặc tự tạo share lịch sử. Mốc nhạy cảm chỉ có share sau xác nhận riêng. Streak và huy hiệu cùng mốc dùng một nhóm trình bày. Chỉ dọn surface feed quá 7 ngày, giữ lựa chọn Hall theo lịch sử còn được phép. Hall journey lấy achievement có lựa chọn công khai riêng, độc lập việc tham gia Leaderboard.

### 4.18 gamification.privacy_history

Lịch sử bốn quyền đủ để tính eligibility tại cutoff, current là row chưa kết thúc. Mẫu game invite không bao phủ các quyền này.

| Trường | Kiểu dữ liệu | Nullable | Default | Ràng buộc | Ý nghĩa |
|---|---|---|---|---|---|
| id | uuid | Không | gen_random_uuid() | PK | Bản đồng ý |
| user_id | uuid | Không | — | user FK | Owner |
| version | bigint | Không | — | >=0 | Phiên bản |
| valid_from | timestamptz | Không | clock_timestamp() | server | Bắt đầu |
| valid_until | timestamptz | Có | NULL | >valid_from | Kết thúc |
| leaderboard | boolean | Không | false | — | Tham gia bảng |
| hall | boolean | Không | false | — | Hiển thị Đại sảnh |
| activity | boolean | Không | false | — | Feed |
| profile | boolean | Không | false | — | Hồ sơ |

UNIQUE(user_id,version), partial unique(user_id) WHERE valid_until IS NULL. RPC dưới account lock đóng row cũ/mở row mới, kiểm không chồng khoảng. Snapshot tham chiếu đúng row tại cutoff. Visibility đọc row current, không dùng bản lịch sử làm quyền xem hiện tại.

### 4.19 gamification.adjustments

Nhật ký điều chỉnh và căn cứ actor/subject trước-sau, tách dữ liệu hỗ trợ chi tiết. Không tái dùng reports game bị xóa khi moderation.

| Trường | Kiểu dữ liệu | Nullable | Default | Ràng buộc | Ý nghĩa |
|---|---|---|---|---|---|
| id | uuid | Không | gen_random_uuid() | PK | Điều chỉnh |
| user_id | uuid | Không | — | user FK | Tài khoản bị tác động |
| actor_id | uuid | Có | NULL | auth.users FK SET NULL | Người thực hiện, NULL nếu đã xóa |
| request_key | uuid | Không | — | UNIQUE(user_id,request_key) | Retry |
| object_kind | text | Không | — | target,receipt,time,day,goal,achievement,period | Đối tượng |
| object_key | text | Không | — | length<=256 | Khóa liên quan |
| reason | text | Không | — | length 1..1000 | Lý do bắt buộc, không password/nội dung bài |
| before_state | jsonb | Không | — | object≤8KB | Metadata tối thiểu |
| after_state | jsonb | Không | — | object≤8KB | Kết quả/căn cứ |
| expected_version | bigint | Không | — | >=0 | Chống preview cũ |
| created_at | timestamptz | Không | clock_timestamp() | immutable | Audit |

Bất biến, người học chỉ nhận projection lý do phù hợp. Sửa tự động do receipt muộn dùng actor NULL và reason mã xác định, key được suy từ nguồn/revision. API không nhận actor NULL để bỏ qua quyền. Nếu actor đã bị xóa, dọn định danh actor trong JSON và reason nếu có.

### 4.20 Hai bảng mở rộng

#### public.toeic_test_attempts

Giữ toàn bộ trường cũ ở migration nguồn, thêm hai trường dưới đây. Các PK/FK/status/submitted_at/submit_key và active_duration_seconds giữ semantics đã duyệt. Một attempt lock bảo vệ version đáp án.

| Trường | Kiểu dữ liệu | Nullable | Default | Ràng buộc | Ý nghĩa |
|---|---|---|---|---|---|
| answers_version | bigint | Không | 0 | >=0, server-only | Phiên bản đáp án commit |
| submitted_answers_version | bigint | Có | NULL | 0..answers_version | Phiên bản đã chấm khi nộp |

CHECK status submitted sau cutover đòi submitted_answers_version=answers_version. Với bản ghi submitted legacy thiếu version, giữ NULL với dấu cohort trước cutover và cấm sửa đáp án. Mỗi save batch thực sự đổi đáp án tăng answers_version một lần và trả trong result của toeic_attempt_mutations. Retry không tăng. Submit cùng attempt lock so expected version, mismatch từ chối, success lưu snapshot/version/receipt atomic. Giữ tất cả trường hiện hữu bằng migration bổ sung, không dựng lại bảng.

#### public.user_streak_freezes

Giữ user_id PK/FK CASCADE, freeze_count, frozen_dates, last_milestone_awarded, created_at, updated_at. Default freeze_count=1 chỉ cho account chưa khởi tạo, không cấp lại row cũ. frozen_dates và last_milestone_awarded thành dữ liệu legacy chỉ đọc sau chuyển.

| Trường | Kiểu dữ liệu | Nullable | Default | Ràng buộc | Ý nghĩa |
|---|---|---|---|---|---|
| freeze_count | integer | Không | 1 | >=0, <=greatest(3,legacy_balance_ceiling) | Số dư có thẩm quyền |
| legacy_balance_ceiling | integer | Không | 3 | >=3, server migration only | Trần ngoại lệ số dư cũ hợp lệ |
| baseline_day | date | Có | NULL | bắt buộc sau khởi tạo chuyển | Ngày cuối baseline |
| baseline_current | integer | Không | 0 | >=0 | Chuỗi đã xác nhận mở đầu |
| baseline_longest | integer | Có | NULL | >=baseline_current nếu biết | Kỷ lục cũ đủ căn cứ |
| qualified_progress | smallint | Không | 0 | 0..6 | Ngày học thực tới Freeze kế |
| last_resolved_day | date | Có | NULL | >=baseline_day khi biết | Ngày đã xét tới |
| state_version | bigint | Không | 0 | >=0 | Chống ghi đè |

Thay CHECK cũ <=3 bằng CHECK ngoại lệ có căn cứ. Trần legacy không phải quyền cấp mới vượt 3. Chỉ migration/admin có căn cứ nâng legacy ceiling. Grant mới chỉ nếu balance<3. Khóa row và ghi freeze_moves/days cùng transaction. baseline_longest chưa biết phải hiển thị dữ liệu lịch sử không đầy đủ, không bịa kỷ lục.

## 5. Constraints và index phục vụ truy vấn

Các CHECK một hàng được thực thi trực tiếp. Invariant liên bảng dùng constraint trigger deferred hoặc RPC có khóa, không mô tả CHECK đọc bảng khác. Các UNIQUE/PK/FK kể trên là bắt buộc trong migration tương lai.

| Truy vấn | Index bổ sung đề xuất |
|---|---|
| Pending đến hạn | receipts(retry_at,received_at,id) WHERE processing_status IN ('pending','error'), dùng COALESCE retry_at/received_at nhất quán trong query |
| Phân bổ theo thứ tự | receipts(user_id,reward_target_id,occurred_at,id), kể cả xử lý lại theo mapping mới lấy aliases/targets liên quan |
| Recall và sửa lỗi | receipts(user_id,target_id,occurred_at DESC) WHERE validity=valid; partial unique claim lỗi/recall ở 6.2. Có index (user_id,repair_consumed_at) WHERE repair_claim_valid để xét 7 ngày |
| Quyền 168h | entitlements(user_id,reward_target_id,first_base_at DESC) WHERE active AND base_xp>0 |
| Khoản XP theo kỳ | ledger(user_id,effective_at,id), ledger(entitlement_id,allocation_revision) đã có tiền tố UNIQUE tương ứng |
| Khoảng theo ngày | time_segments(user_id,start_at,end_at) cho learning/pause có hiệu lực, index session_id phục vụ nguồn. Partial index (received_at,id) WHERE verification_status=pending cho đối soát |
| Tiến bộ | learning_days PK(user_id,local_day), goals partial unique current, tra claim theo prefix (user_id,period_kind,starts_on) của khóa hiện có, achievements UNIQUE user/group/mốc |
| Bảng Top và gần tôi | entries(period_id,generation,rank,user_id), UNIQUE(period_id,generation,user_id). Chỉ generation đã publish, kiểm quyền hiện tại |
| Chốt và retry | periods(state,receive_until) WHERE state<>'published'; chỉ tạo khi query batch dùng, không index JSON payload |
| Thu hồi và audit | privacy_history(user_id,valid_from DESC), shares(published_at DESC,id) WHERE revoked_at IS NULL, adjustments(user_id,created_at DESC) |
| Xóa tài khoản | Mọi FK user_id là PK/prefix index hoặc cần B-tree user_id nếu chưa có tiền tố. Với reference nội bộ cần index các child FK còn thiếu để dọn không scan toàn bảng |

Không tạo cả index user_id riêng nếu đã có index bắt đầu user_id. PK và UNIQUE đã tạo index tương ứng. Chưa partition hoặc GIN toàn bộ JSON. Tải thực sẽ quyết định bổ sung sau EXPLAIN trên bản sao.

Lưu daily, total XP/time, entitlement và kết quả kỳ vì truy vấn thường xuyên hoặc cần cutoff. Level tính trực tiếp từ total_xp/config. Trung bình ngày, so kỳ, tiến độ mục tiêu và bộ đếm huy hiệu đọc daily/receipts/achievements theo phạm vi. Hợp khoảng và hai trục tính từ segments, chỉ lưu tổng daily để tránh hai kho khoảng trùng nhau. Recall chưa hỗ trợ hiển thị khả năng luồng từ config/code, không tạo row huy hiệu chưa đạt.

## 6. Transaction và concurrency

### 6.1 Thứ tự khóa

Giữ advisory gate shared cho transaction nguồn/correction/cấu hình có thể gặp cutover. Gate exclusive toàn hệ thống phục vụ cutover có kiểm soát và đăng ký metadata period lần đầu như mục 6.5. Cập nhật/publish kỳ đã đăng ký dùng khóa row periods ngắn theo phạm vi, không lấy exclusive gate toàn hệ thống. Tính nặng và ghi candidate vào period_entries ngoài gate và ngoài khóa publish. Chỉ transaction publish ngắn giữ shared gate để tương thích cutover.

Thứ tự nguồn là gate shared → account_state theo user_id tăng dần → request key → nguồn domain → Target/quyền → periods bị ảnh hưởng theo ID tăng dần → dẫn xuất liên quan. Publisher lấy gate shared → một row periods, không lấy ngược account/source lock. Stage candidate không lấy gate hoặc account/source lock, dùng build_generation đã cấp và kiểm khi publish. Cutover exclusive lấy trước mọi row lock. Mọi khóa dài/chờ phải có giới hạn và retry cùng định danh, publisher nhường khi period bận thay vì xếp một yêu cầu exclusive toàn hệ thống trước người học.

Giao dịch nguồn lưu kết quả học + receipts có evidence tối thiểu và bump account_state.source_version cùng commit. Giao dịch phân bổ sau đó cập nhật entitlement + Ledger + tổng/mốc phụ thuộc + trạng thái processed trong cùng commit, bump phiên bản nguồn dẫn xuất ảnh hưởng bảng. Không cấp XP trực tiếp từ endpoint nhận total client. Trường hợp công việc dẫn xuất chưa xong giữ pending để cổng publish phát hiện.

### 6.2 Chống trùng và sai thứ tự

- Receipt UNIQUE theo cơ hội nguồn bất kể request key. Cơ hội flashcard lấy ID server cấp trước lượt, không tự tạo ID mới khi retry. Chuyển chế độ có receipt riêng nhưng đi qua UNIQUE quyền Target/ngày. Game dùng session/round/user/đơn vị final; Exam dùng attempt/question, không dùng retry key làm cơ hội mới.
- Under account lock, xử lý nguồn hợp lệ theo (occurred_at,id), bao gồm receipt đã đến còn pending. first_base_at bằng occurred_at của receipt đầu đủ quyền, không bằng created_at Ledger.
- Lượt 15h gõ đã được cấp 2, sau nhận lượt flashcard 09h đủ điều kiện thì entitlement vẫn tổng 2, mốc 09h. Cùng revision, Ledger âm 1 tại receipt 15h và dương 1 tại 09h để đúng phân bổ. Nếu nguồn 15h ban đầu bị đảo toàn bộ rồi cấp lại thì delta vẫn phải cộng đúng 0 toàn transaction.
- Tính lại từ trạng thái trước receipt bị ảnh hưởng của Target đó đến khi quyền/bonus hội tụ hoặc hết nguồn. Các quyền active cũ được chỉnh hoặc retire có revision, Ledger không DELETE/UPDATE. Source correction, mapping và mọi delta ghi adjustment cùng transaction.
- Base 168 giờ giữ từ lần đầu dùng quyền; bù chênh và bonus riêng không dời mốc. SRS due_eligible và due_at_before trong receipt lấy từ progress đã khóa trước rating, không đọc progress hiện tại để suy quá khứ.
- Mức bonus hiện hành và lịch sử bằng chứng đã dùng là hai dữ liệu khác nhau. Khi +1 repair thực sự được trao, receipt lượt sửa giữ repair_error_receipt_id và repair_consumed_at=occurred_at. Nâng thành recall +2 chỉ đổi winner hiện hành và delta Ledger, không xóa claim sửa lỗi. Cooldown 7 ngày đọc các repair claim hợp lệ, không lọc bonus_kind hiện hành hoặc delta ròng sau nâng.
- Partial UNIQUE(user_id,repair_error_receipt_id) WHERE repair_claim_valid ngăn cùng lỗi được dùng lại. Claim valid đòi error FK cùng Target/nhiệm vụ, objective_correct=false ở lỗi, lượt sửa độc lập đúng, không Again/lộ đáp án và đủ 24h từ lỗi khách quan gần nhất chưa dùng. Đã dùng lỗi thì không tạo claim thứ hai dù đổi mode, mapping hoặc request key. Chỉ đánh dấu consumed khi bằng chứng đã thực sự dùng để trao/bù thưởng, không chỉ vì lượt đó có thể đủ điều kiện.
- Khi đạt recall, receipt giữ recall_support_receipt_id và recall_confirmed_at cùng recall_claim_valid. Partial UNIQUE(user_id,target_id) WHERE recall_claim_valid giữ một mốc recall theo Target bằng chứng. Constraint trigger kiểm cả hai lượt đúng, độc lập, đúng lịch theo receipt và cùng Target/nhiệm vụ. Đổi reward anchor giữ Target/mốc/bằng chứng này, không mở lại +2. Quyền/ngày vẫn giới hạn mức cao nhất 2.
- Ghi claim và Ledger/entitlement liên quan trong cùng transaction. Các claim là trạng thái chứng cứ được xác nhận có audit, không thay facts bất biến của lượt học. Chỉ correction có căn cứ làm claim invalid, với adjustments trước/sau; nâng mức hoặc remap tự nó không vô hiệu claim. Nếu cần phục hồi cùng claim đã loại nhầm, khôi phục có kiểm unique/cooldown và không tạo lần dùng lỗi mới.
- Deferred validator kiểm first_base_at khớp receipt đầu đã phân bổ và ngày quyền, bonus_target_id đúng target_id của receipt bằng chứng, receipt/entitlement/Ledger cùng owner và quyền hiệu lực. Khóa logic không thay thế các FK/UNIQUE. Lịch sử Ledger đảo/cấp ghi delta ròng mỗi receipt/component/revision để không xung đột unique.
- Cấu hình B là TRIAL; receipt giữ config_id khi phát sinh, chạy lại dùng cùng cấu hình. Thay config tương lai không tự rewrite lịch sử.

### 6.3 Thời gian, ngày và Freeze

Session sequence/hash chặn checkpoint gửi lại. Nhận checkpoint cập nhật session và hợp/gộp đoạn theo nguồn trong cùng transaction. Delta bị chặn bởi mốc server, trạng thái, idle/audio và monotonic sequence. Khoảng chồng của nguồn khác vẫn giữ. Loại nguồn A chỉ đánh dấu đoạn A và ghi adjustment, tính lại daily overlap từ nguồn B/C còn hiệu lực, tổng tối đa một giây mỗi giây.

Pause toàn tài khoản cập nhật time_paused/time_control_version/time_control_changed_at và mở đoạn account_pause trong time_segments cùng account lock. Resume đóng đúng đoạn pause đang mở và tăng version. Mọi thiết bị phải gửi/xác nhận control version hiện hành; checkpoint từ phiên cũ không tự resume tài khoản. Khi pause, cắt khoảng đang ghi ở mốc server, khi resume chỉ bắt đầu lại sau mốc mới và checkpoint hợp lệ. Khoảng pause lưu đủ lâu cùng nguồn để loại thời gian giao cắt kể cả chứng cứ từ thiết bị khác đồng bộ muộn. Retry pause/resume cùng version trả trạng thái, không mở hai khoảng pause. Xác thực account pause ưu tiên trước các nguồn học.

time_segments nhận đoạn bằng chứng với received_at server bất biến và verification_status=pending, không cộng thời gian. Giữ đủ neo server, chuỗi sequence và chứng cứ ngữ cảnh trong verification để đối soát trong 24 giờ. Pending được chia ở ranh giới ngày và ranh giới hạn nhận, không gộp làm thay thời điểm tiếp nhận của phần cũ. Nhận đúng hạn nhưng xử lý sau hạn vẫn được xét. Đủ căn cứ chuyển confirmed, thiếu căn cứ tới hạn thì rejected hoặc hiệu chỉnh có căn cứ theo quy trình hiện có. Sau xử lý dọn chi tiết checkpoint tạm, chỉ giữ đoạn/provenance tối thiểu, không tạo kho heartbeat dài hạn.

Chỉ gộp đoạn confirmed khi activity_state, last_interaction_at có hiệu lực trên toàn đoạn, feature/focus, control version và căn cứ ưu tiên giống nhau. Nếu tương tác/foreground/audio thay đổi, tách tại mốc thay đổi thay vì áp trạng thái cuối cho cả đoạn trước. Nguồn hòa dùng session_id ổn định rồi khóa đoạn nguồn. Tính lại vùng overlap từ nguồn confirmed còn hiệu lực sau khi trừ account_pause, giữ được đóng góp nguồn khác.

Bằng chứng nhận muộn từ control version cũ không được tự ghi nhận thời gian sau pause/resume mới. Vẫn có thể xét phần trước mốc pause nếu đủ căn cứ và nhận đúng hạn, trừ chính xác các cửa sổ pause đã lưu. Không bỏ toàn bộ khoảng học hợp lệ chỉ vì có đoạn giao cắt pause hoặc client chưa nhận trạng thái mới.

Hợp khoảng dùng milliseconds nguyên, chia nửa đêm HCM. RPC kiểm hai tổng trục bằng active_ms. Đổi sang giây chính thức bằng floor(SUM(active_ms trong kỳ)/1000) sau khi cộng toàn kỳ, không floor từng đoạn hoặc từng ngày rồi cộng. Baseline đã xác minh cũng cộng ở mức milliseconds trước khi floor all-time. period_entries.value và record_value dùng giây nguyên để xếp hạng/đồng hạng/kỷ lục. Ngày học vẫn xét chính xác 300000ms, biểu đồ và nguồn giữ milliseconds.

learning_days là kết luận dùng chung cho streak, Freeze, mục tiêu và huy hiệu. Freeze tạm chi khi đóng ngày và ghi transaction/revision đúng một lần, hoàn khi có bằng chứng học đúng hạn. Opening ledger/Freeze snapshot được đặt ở baseline day, không tự biến baseline đó thành ngày learned. Thứ tự học thật, sự cố, Freeze, missed giữ như BR. Snapshot streak/balance/progress giúp tính lại từ ngày trước bị ảnh hưởng, không quét toàn bộ mọi tài khoản. Ngày nhận đúng hạn xử lý trễ được xét, sau chốt dùng correction truy vết.

### 6.4 Autosave/submit TOEIC

Save và submit lấy account rồi cùng lock attempt. Save mới tăng answers_version khi thực sự đổi dữ liệu và lưu version trong mutation.result. Retry trả result gốc. Submit đã thành công trả submission_result gốc trước so expected version. Submit mới kiểm expected_answers_version bằng answers_version, không khớp thì xung đột, không chấm. Khi khớp lưu submitted_answers_version, submitted_at, result và receipt mỗi câu đã trả lời cùng transaction. Save mới sau đó bị từ chối theo status. Retry sang kỳ khác giữ submitted_at và effective_at của các khoản gốc. Legacy client không có expected version phải được tương thích bằng dấu xác nhận server tương đương hoặc yêu cầu làm mới riêng lúc nộp, không âm thầm chốt phiên bản khác.

### 6.5 Cutoff và publish

periods phân biệt thời điểm hoạt động cutoff và hạn nhận receive_until=cutoff+24h. Live cập nhật cùng slot khoảng 5 phút TRIAL, không tăng số snapshot vô hạn. Comparison chỉ tại mốc so đã duyệt. Kết quả final và record_cutoff dùng cùng cổng pending.

Đăng ký row period/cutoff trước khi build. Chỉ lần đăng ký đầu dùng try-exclusive gate không chờ, nếu đang có transaction nguồn thì nhả/retry sau. Khi đã nhận được gate, chỉ tạo metadata period và commit, không scan nguồn hoặc tính rank. Điều này bảo đảm writer bắt đầu trước lúc period tồn tại đã kết thúc, còn writer sau đăng ký sẽ thấy period khi đánh dấu invalidation. Thao tác invalidation của nguồn phải đọc phạm vi period bằng statement mới ở READ COMMITTED, tránh snapshot cũ không thấy period đã đăng ký. Gate này có giới hạn thời gian rất ngắn, không xếp hàng chặn người học khi đang bận.

Sau đăng ký, cấp build_generation đơn điệu, đồng thời reset build_complete=false, built_input_revision=NULL và xóa kết luận error_code của generation cũ và đặt build_cutoff cố định. Snapshot build đọc input_revision cùng nguồn nhất quán. Tính Top/rank, pending đủ điều kiện và source_digest ngoài khóa publish, ghi candidate entries với generation riêng, UI không đọc candidate. Sau khi ghi xong chỉ đánh dấu complete cho đúng expected build_generation; built_input_revision là revision đã chụp, không lấy revision mới ở cuối build. Build cũ không được đánh dấu complete hoặc publish generation mới. Chỉ một builder hoạt động cho mỗi period, dùng session advisory try-lock riêng cho job trên kết nối chuyên cho lần chạy, nhả khi kết thúc/mất kết nối. Writer học không lấy khóa này.

Writer nguồn/correction đánh dấu periods liên quan bằng input_revision tăng trong cùng transaction với thay đổi nguồn. Với final/record/comparison có cutoff cố định, phạm vi dựa vào criterion, thời điểm phát sinh/effective_at và vùng thời gian/ngày bị tác động, kể cả tính lại quyền các receipt sau đó. Nguồn mới ngoài cutoff không tăng revision kỳ cũ. Với live, tìm period theo toàn khoảng starts_at/ends_at. Dưới row lock đọc lại generation và build_cutoff C. Nếu thay đổi có thể tác động phần trước C, eligibility hoặc chưa phân loại được biên thì tăng input_revision trong cùng commit. Nếu mọi ảnh hưởng chỉ từ C trở đi thì giữ candidate hiện tại. Mỗi nhịp khi cutoff tiến luôn đọc lại toàn kỳ tới C mới dù không có cờ dirty. Không dùng data_cutoff đã publish để bỏ sót nguồn cho nhịp sau. Thay quyền hiển thị sau cutoff không đổi eligibility lịch sử của final, nhưng vẫn áp ngay vào projection hiện tại. Không so account.source_version toàn đời làm điều kiện publish kỳ cũ. source_digest chỉ gồm đầu vào đủ phạm vi, trạng thái pending, phiên bản bằng chứng/nguồn/correction và eligibility tại cutoff.

Trước snapshot final/record sau receive_until, chờ các giao dịch đã nhận đúng hạn commit/rollback. Writer giữ advisory transaction lock shared theo ngày nhận Việt Nam trước khi đóng dấu received_at; nếu đổi ngày lúc xin khóa thì lấy thêm khóa đúng ngày mới. Job kiểm các khóa bucket cũ còn giữ qua pg_locks, nhường lượt nếu còn rồi lấy snapshot mới. Đọc nguồn pending/error, segment, ngày và correction ảnh hưởng đúng cutoff kể cả ứng viên chưa có entry. Ghi kết luận vào error_code của generation: WAIT_SOURCE/WAIT_WINDOW hoặc rỗng khi đủ nguồn. Không nâng candidate dựng trước hạn thành kết quả chốt chỉ vì đồng hồ qua hạn. Live chỉ công bố phần đã xác nhận và ghi as_of.

Publish lấy shared gate và row period ngắn, kiểm expected build_generation của chính job, build_complete, kết luận đủ nguồn của chính generation đối với final/record, input_revision=built_input_revision và cửa sổ nhận đã đóng nếu cần chốt. Đây là dấu nguyên tử rằng không có nguồn ảnh hưởng cutoff chen vào sau snapshot, do mọi writer liên quan đều cập nhật input_revision cùng commit. Không quét nguồn, tính rank, hash toàn kỳ hoặc thay hàng loạt entries trong đoạn khóa này. Chỉ đổi generation đang công bố, data_cutoff=build_cutoff và metadata đã chuẩn bị, cùng metadata giai đoạn record_holders cần công bố. Nếu không khớp thì bỏ candidate và retry ngoài khóa. Giới hạn thời gian transaction publish và lock wait, retry có backoff khi bận.

Thay đổi record_holders được tính trước thành tập cập nhật xác định, không scan/chấm ứng viên dưới khóa publish. Chỉ ghi metadata cần thiết trong commit. Nếu tập đồng hạng lớn làm thời gian commit vượt giới hạn triển khai, lần publish rollback và phải kiểm chứng/tối ưu đường ghi này trước mở công khai, không giữ khóa lâu để hoàn tất. Khả năng này cần đo trên bản sao, không thêm hạ tầng phân tán.

Khóa period và UNIQUE slot và (period,generation,user) chống job trùng. Chạy lại generation đã publish cùng digest trả kết quả hiện có. Revision nguồn sau chốt đặt correction_pending, hiệu chỉnh có log thay phiên bản hiện hành, không tạo giai đoạn giữ kỷ lục giả. Chốt kỷ lục so tất cả ứng viên ở cùng cutoff, đồng hạng giữ cùng giá trị. source_digest là căn cứ đối chiếu đầu vào trong phạm vi, input_revision là cổng chống race nguyên tử lúc publish.

Publish kỷ lục còn lấy advisory lock hẹp theo criterion để hai cutoff không sửa lịch sử holder đồng thời. Thứ tự là shared gate → lock criterion → period tiền nhiệm và hiện tại theo cutoff tăng dần. Không lấy account/source lock. Các cutoff kỷ lục xử lý theo thứ tự ngày, predecessor là cutoff liền trước theo lịch kể cả chưa có job đăng ký; nếu predecessor chưa được tính/chốt thì job hiện tại chờ và lập lại job thiếu. Cutoff đầu tiên dùng baseline đã xác nhận. Build dùng lịch sử holder ở đúng predecessor, không lấy MAX gồm kết quả tương lai. Khi publish kiểm predecessor vẫn published, input_revision=built_input_revision, generation đúng record_predecessor_generation và là cutoff liền trước. Nếu khác thì tính lại ngoài khóa. Hiệu chỉnh cutoff cũ đánh dấu các cutoff phụ thuộc phía sau cần tính lại theo thứ tự, không dùng lịch sử holder cũ để công bố ngay. Lock criterion chỉ bao quanh kiểm tra và commit metadata đã chuẩn bị, không bao quanh tính toán nặng.

Rời bảng đổi privacy_history/current version và xếp lại toàn bộ live entries/rank trước trả. Có thể query trực tiếp nếu snapshot live chưa sẵn sàng, nếu không thì trả đang cập nhật. Final giữ rank theo eligibility_ref lịch sử và gỡ định danh theo quyền current; Hall không tự trao người sau. Tham gia lại cho phép tổng hợp lệ gồm giai đoạn riêng tư so ở cutoff tới, không viết ngược danh hiệu.

Thẻ công khai đọc published_snapshot với as_of/source_revision tại lần công khai, không join giá trị nguồn đang tăng để thay số quá khứ. Khi nguồn sai/correction thay đổi tính hợp lệ, cùng transaction đánh dấu share liên quan correction_pending hoặc invalid trước khi nguồn sửa có thể bị đọc. Projection ẩn thẻ chờ, sau đối soát có thể sửa snapshot có audit/content_revision nếu thẻ vẫn được phép. Giữ timestamp/mốc đã công bố trong before_state tối thiểu của adjustment, không tạo kho nhiều bản thẻ. Revoked_at không tự xóa khi bật quyền trở lại. Lựa chọn tự chia sẻ chỉ áp dụng sự kiện mới sau opt-in; không tái tạo share cũ đã bị thu hồi.

## 7. RLS, RPC và ma trận phân quyền

Tất cả bảng mới nằm trong schema gamification không expose trực tiếp, REVOKE USAGE/DML của anon/authenticated vào bảng. Bật RLS và FORCE RLS để bảo vệ thêm. Hàm public wrapper tối thiểu không chứa helper tùy ý. Helper SECURITY DEFINER ở schema nội bộ có search_path cố định pg_catalog và định danh đầy đủ mọi đối tượng, owner là role NOLOGIN có grant hẹp. Không cho role đó BYPASSRLS tùy tiện; policy nội bộ chỉ đúng bảng/thao tác cần. Client không được gọi helper, tự chọn actor hoặc bật cờ internal.

Với wrapper public cần quyền nâng cao, revoke EXECUTE từ PUBLIC/anon/authenticated trước rồi grant riêng đúng danh sách authenticated; kiểm auth.uid(), owner, schema/payload, epoch và trạng thái tài khoản trong thân hàm. Default privileges cần áp dụng cho từng role tạo hàm, không giả định migration cũ bảo vệ mọi owner.

| Nhóm bảng / thao tác | Chưa xác thực | Auth không phải owner | Owner | Người tham gia cộng đồng | Quản trị thành tích | Tác vụ nội bộ |
|---|---|---|---|---|---|---|
| Receipt/Target/entitlement/Ledger | Cấm | Cấm | Projection riêng qua RPC, không DML | Không thêm quyền | Tra/sửa qua RPC có lý do | Helper theo scope |
| account/settings/goals/privacy | Cấm | Cấm | Đọc/sửa allowlist qua RPC | Không thêm quyền | Chỉ dữ liệu cần xử lý, không tự bật consent | Tính tổng/chuyển đổi có kiểm soát |
| sessions/segments/days/Freeze | Cấm | Cấm | Đọc riêng; gửi intent/checkpoint qua RPC | Không thêm quyền | Điều chỉnh nguồn có preview | Tổng hợp/chốt |
| achievements/shares | Cấm | Cấm raw table | Chọn trang trí, preview/chia sẻ/gỡ qua RPC | Đọc projection đủ consent | Sửa sai có log | Mở mốc từ nguồn |
| periods/entries/record_holders | Cấm | Cấm raw table | Lịch sử riêng theo ownership | RPC cộng đồng kiểm quyền hiện tại | Xem kỳ/correction cần thiết | Publish qua helper |
| configs | Cấm | Cấm ghi | Chỉ phần giải thích XP công khai qua RPC | Cùng projection | Quyền quản trị thành tích không mặc định sửa config | Cấu hình bởi vận hành được chỉ định |
| adjustments | Cấm | Cấm | Lịch sử đã lọc ghi chú nội bộ | Cấm | Theo quyền riêng server | Append lý do xác định |

Đọc cộng đồng chỉ trả tên/avatar/giá trị đã được cho phép, kể cả request trực tiếp theo user ID. Tham gia leaderboard không tự bật hồ sơ, Hall hoặc feed. Cấm truy cập raw historical entries bằng API để vượt quyền thu hồi. Chính sách SELECT owner dùng auth.uid()=user_id khi có grant đọc trực tiếp trong tương lai, UPDATE cần USING và WITH CHECK; MVP ưu tiên RPC projection có allowlist thay grant toàn bảng.

public.user_streak_freezes thu hồi INSERT/UPDATE/DELETE browser và policies ghi owner cũ. user_vocab_progress thu hồi sửa trực tiếp lịch SRS và reset tiến độ dùng service/RPC có kiểm quyền, không reset entitlement. RPC record_toeic_active_duration cũ không được cộng vào tổng chính thức sau epoch chuyển. Rating/submit/game vẫn được gọi bởi authenticated nhưng giữ atomic receipt/cổng epoch. Quyền game_moderator không cấp quyền thành tích, dùng app_metadata grant riêng theo mẫu đã có; thu hồi grant cần kiểm tính mới của session/claim cho thao tác quản trị nhạy cảm.

Đã đối chiếu hướng RLS và quyền EXECUTE với [Supabase RLS](https://supabase.com/docs/guides/database/postgres/row-level-security) và [Database Functions](https://supabase.com/docs/guides/database/functions). Khi triển khai phải kiểm privileges hiệu lực, exposed schema, owner hàm và truy cập API trực tiếp. Không coi tên bảng private hoặc ẩn nút là phân quyền.

## 8. Lưu trữ, FK, xóa và thu hồi

1. Vocab/collection/topic, Practice history và game source có thể xóa theo cơ chế hiện có. Receipt dùng logical source_key + snapshot facts nên không FK cascade theo các bản ghi này. Target/alias/quyền vẫn giữ với tài khoản để chống cấp mới do nhập lại. Đủ điều kiện nhận lại sau hạn/SRS vẫn được nhận XP.
2. FK giữa dữ liệu thành tích cùng user là deferred NO ACTION để bảo toàn liên kết và kiểm transaction. Mỗi bảng cá nhân có FK trực tiếp tới auth.users CASCADE nên xóa toàn tài khoản dọn cả nhóm, không lưu mã theo dõi tài khoản mới. Trước xóa cần xử lý self reference wrong_retry_source_attempt_id RESTRICT và các dependency hiện hữu, không giả định mọi cascade tự thành công.
3. Tài khoản bị xóa mất entries/record_holders/shares tương ứng. Recompute phạm vi kỳ/kỷ lục còn được phép theo BR-DATA-03, ghi correction phạm vi dữ liệu. Người giữ chỉ thu hồi public thì nguồn riêng/historical threshold còn hợp lệ được bảo toàn, không tự trao hạng nhất mới trong Hall.
4. Xóa actor quản trị chỉ SET NULL actor_id, giữ audit đối với thành tích người khác cùng metadata đã loại định danh actor. Không copy tên/email actor vào before/after. Xóa subject dọn adjustments của subject.
5. Account deletion được quản trị xác minh và thực hiện theo kênh hỗ trợ. Storage avatar được xóa bằng luồng Storage riêng trước hoàn tất Auth deletion, kiểm lỗi rồi retry. Dọn cache/thẻ ứng dụng, nhánh contribution riêng của user và dữ liệu nguồn có thể định danh. Giữ nguồn game hợp lệ của người khác theo quyền hiện có, không xóa đại trà items dùng chung.
6. Public response chứa dữ liệu cá nhân dùng no-store, kiểm current privacy/version trước trả cả URL thẻ và API cũ. Hủy quyền gỡ shares liên quan hoặc ngăn projection, không ảnh hưởng lịch sử riêng. Cache nội bộ periods không được bỏ qua cổng quyền.
7. Feed 7 ngày, tra cứu cá nhân 90 ngày là thời hạn hiển thị. Giữ receipt tối thiểu, khoản/quyền, đoạn nguồn, daily, milestones, mục tiêu và metadata điều chỉnh theo thời gian duy trì tài khoản. Không giữ heartbeat, nội dung riêng nguyên văn hoặc log telemetry nâng cao. Hash/fingerprint gắn user vẫn là dữ liệu cá nhân.
8. Backup theo chu kỳ thực tế được xác nhận, ghi nhận yêu cầu xóa/thu hồi qua kênh vận hành có trách nhiệm. Sau restore áp lại các yêu cầu trước khi mở API. Không tạo bảng quản trị backup mới trong phạm vi này.

## 9. Migration, cutover và rollback đề xuất

| Bước | Phụ thuộc và kiểm tra |
|---|---|
| 1. Kiểm kê runtime | So 50 migration với catalog thực, PK/FK/index/grant/owner/version PostgreSQL/cron. Liệt kê drift trước khi viết migration thực thi. Backup đầy đủ và thử restore bản sao. |
| 2. Tạo cấu trúc phụ thuộc | configs → account/targets/aliases/privacy → sessions/receipts → entitlements/Ledger → days/Freeze moves/goals/achievements → periods/entries/holders/shares/adjustments. Các FK vòng tới adjustments thiết lập sau khi đủ bảng. Mọi quyền mặc định deny. |
| 3. Mở rộng tối thiểu | Thêm version attempt, snapshot legacy Freeze và CHECK legacy ceiling. Không rewrite thuật toán SRS hay ID. Nâng RPC save/submit/rating/game để có khóa và receipt atomic, thử fault giữa source và receipt. |
| 4. Khởi tạo | INSERT account đúng một lần với total_xp=0, mốc ra mắt cố định, consent false. Legacy submitted chưa có version giữ NULL theo cohort rõ. Import mục tiêu local một lần có giá trị hợp lệ, không ghi đè thiết lập mới. |
| 5. Baseline | Chụp số dư Freeze/chuỗi đã xác nhận và progress có căn cứ. Nếu số dư thực >3 thì xác minh và nâng ceiling đúng giá trị. Opening moves/baseline snapshots đối chiếu count. Longest/thời gian thiếu căn cứ giữ thiếu dữ liệu, không dựng lịch sử. |
| 6. Chuyển cổng writer | Giữ gate exclusive, chờ transaction cũ kết thúc, đặt epoch/config active và revoke DML/điểm cộng cũ trong cùng bước có kiểm soát. Chỉ một server writer được nhận sau mở. Tab cũ gửi tổng/Freeze bị từ chối; intent học hợp lệ dùng adapter RPC tương thích tạo receipt chuẩn. |
| 7. Pending qua cutover | Giữ request/source key và received/occurred evidence. Lượt trước ra mắt không có XP lịch sử, retry sau ra mắt không đổi kỳ. Nếu không đủ xác thực thời gian thì chưa công nhận, không xóa pending học hợp lệ. |
| 8. Đối chiếu | So số bản ghi và ownership học cũ, toàn bộ trường SRS, attempt/game IDs, Freeze baseline, consent, goal; Ledger=sum quyền=total XP, daily hợp thời gian/axes, retry không cấp trùng. Kiểm client cũ gọi trực tiếp. |
| 9. Rollback | Tắt bề mặt hoặc xử lý Gamification lỗi bằng cấu hình vận hành nhưng giữ source+receipt mới để bắt kịp. Không tự bật writer cũ khi rollback UI. Nếu phải restore phải giữ/đối soát phát sinh sau backup trước mở lại, không DROP cấu trúc mới chứa lượt học. |

Đây là quy trình dành cho giai đoạn triển khai. [Technical Specification đã duyệt](GAMIFICATION_TECHNICAL_SPECIFICATION.md) xác định hợp đồng RPC; [Implementation Plan](GAMIFICATION_IMPLEMENTATION_PLAN.md) phân công việc kiểm kê, diễn tập và cutover.

## 10. Ánh xạ nghiệp vụ và kiến trúc

| Dữ liệu và ranh giới | FR | BR | AC | SD |
|---|---|---|---|---|
| configs, targets, aliases, receipts, entitlements, Ledger | FR-01 | BR-XP-01, BR-XP-02, BR-XP-03, BR-TARGET-01, BR-TARGET-02, BR-RECALL-01 | AC-XP-01, AC-XP-02, AC-XP-03, AC-TARGET-01, AC-TARGET-02, AC-RECALL-01 | SD-03, SD-04, SD-05 |
| attempt versions + receipt nộp | FR-01 | BR-XP-04 | AC-XP-04 | SD-03, SD-04 |
| sessions, segments, daily, Freeze | FR-02 | BR-TIME-01, BR-TIME-02, BR-TIME-03, BR-DAY-01, BR-DAY-02, BR-FREEZE-01 | AC-TIME-01, AC-TIME-02, AC-TIME-03, AC-DAY-01, AC-DAY-02, AC-FREEZE-01 | SD-05 |
| account, goal, achievement | FR-02, FR-04, FR-05 | BR-LEVEL-01, BR-GOAL-01, BR-GOAL-02, BR-BADGE-01, BR-BADGE-02 | AC-LEVEL-01, AC-GOAL-01, AC-GOAL-02, AC-BADGE-01, AC-BADGE-02 | SD-02, SD-06 |
| periods, entries, holders | FR-03 | BR-RANK-01, BR-RANK-02, BR-RANK-03, BR-HALL-01, BR-HALL-02 | AC-RANK-01, AC-RANK-02, AC-RANK-03, AC-HALL-01, AC-HALL-02 | SD-06, SD-07 |
| shares, privacy_history, account settings | FR-04, FR-05 | BR-FEED-01, BR-FEED-02, BR-PRIV-01, BR-NOTICE-01, BR-NOTICE-02 | AC-FEED-01, AC-FEED-02, AC-PRIV-01, AC-NOTICE-01, AC-NOTICE-02 | SD-08 |
| adjustments, migration/cutover/RLS | FR-06 | BR-ADMIN-01, BR-ADMIN-02, BR-DATA-01, BR-DATA-02, BR-DATA-03 | AC-ADMIN-01, AC-ADMIN-02, AC-DATA-01, AC-DATA-02, AC-DATA-03, AC-REL-01, AC-REL-02, AC-REL-03 | SD-01, SD-04, SD-08 |

## 11. Giả định kỹ thuật và điểm review

**Ghi nhận triển khai T15.** Không thêm bảng/trường cho bản xem trước: RPC trả dấu fingerprint từ metadata nguồn và derived hiện hành bên cạnh source_version, apply kiểm lại cả hai dưới khóa account. Lưu fingerprint yêu cầu trong adjustments.after_state.request để replay kiểm payload; không coi source_version đơn lẻ là đủ khi pending job vừa phân bổ. Đây là điều kiện an toàn của contract, không thay mô hình dữ liệu đã duyệt.

- Catalog triển khai có thể khác migration. Chưa kiểm khả năng áp dụng FK deferred, extension/cron và grant thực tế trên môi trường đích.
- Cần đo contention của shared gate/cutover exclusive và row lock period ở publish, thời gian ghi metadata nhiều đồng hạng, các RPC game nhiều người. Tính nặng ngoài khóa publish, giới hạn transaction và retry có backoff.
- Phải thử đồng thời hai thiết bị, sai thứ tự receipt, bonus evidence và đổi anchor. Unique quyền/ngày không thay thế validation bằng chứng và phép tính lại.
- Cần thử PostgreSQL constraints/trigger validator của JSON, selection array và overlap consent trong migration thử nghiệm. Thiết kế không coi các invariant cross-table là CHECK một hàng.
- Bằng chứng thời gian/audio, recall và độ đầy đủ lịch sử vẫn là kiểm chứng kỹ thuật theo System Design. Luồng thiếu căn cứ dùng trạng thái chưa hỗ trợ/đang xác minh đã duyệt.
- Giữ số lượng 20 bảng tái sử dụng, 2 mở rộng và 19 bảng mới. Bổ sung trường vào mô hình đã được đồng ý, chưa chạy migration.

Bản này mô tả thiết kế, chưa thực thi DDL, truy cập database production, chạy kiểm thử constraints hoặc migration. Kiểm liên kết và ID tài liệu chỉ xác nhận khả năng tham chiếu.

Tổng thời gian all-time bằng baseline_active_ms đã xác minh cộng hợp khoảng các ngày sau cutover, không lọc mất baseline vì starts_at của kỳ all đặt ở ngày ra mắt. Không tạo daily lịch sử giả để biểu diễn baseline, biểu đồ chỉ hiện phần có căn cứ theo ngày. Tổng XP all-time chỉ từ ngày ra mắt và không có baseline XP.


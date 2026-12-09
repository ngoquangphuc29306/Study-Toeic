# EasyTOEIC · Gamification System Design

## 1. Trạng thái, baseline và phạm vi

**Hướng kiến trúc tổng thể đã được APPROVE.** Bản này hoàn thiện sáu điểm theo yêu cầu người dùng để review độc lập trước phê duyệt chuyển sang Database Design. Các lựa chọn kỹ thuật vẫn ở mức hệ thống.

Baseline gồm [PRD](GAMIFICATION_PRD.md), [Business Rules](GAMIFICATION_BUSINESS_RULES.md), [Acceptance Criteria](GAMIFICATION_ACCEPTANCE_CRITERIA.md), [Decision Log](GAMIFICATION_DECISION_LOG.md) và [XP Economy B](GAMIFICATION_P03_XP_ECONOMY.md). Quy tắc cuối trong BR được ưu tiên khi đọc lịch sử Decision Log. Bảng B, đường cong Level và tham số TRIAL tiếp tục chờ kiểm chứng. Review độc lập trước đây là review nghiệp vụ, chưa kiểm chứng kiến trúc này.

Learning First, KISS và tái sử dụng chi phối thiết kế. Phạm vi là ứng dụng Next.js và PostgreSQL hiện có. Database Design sau khi duyệt sẽ quyết định bảng, cột, chỉ mục, SQL, chữ ký RPC và chính sách RLS cụ thể. Các tên trách nhiệm dưới đây là khái niệm thiết kế.

## 2. Hiện trạng có căn cứ

Các nhận định dưới đây dựa trên file trong checkout. Chưa kiểm tra schema đang chạy, cron production, cấu hình triển khai hoặc tải thực tế. Tài liệu kiến trúc cũ được dùng để hiểu quy ước, mã nguồn quyết định nhận định hiện trạng.

| Khu vực | Đã đọc và quan sát | Hướng tích hợp |
|---|---|---|
| Frontend/backend | Next.js App Router, React 19, Tailwind, Supabase trong package.json. /app điều phối tab và dữ liệu ở AppPage. Next route handlers bổ trợ từng feature. | Giữ cùng ứng dụng, thêm feature Gamification theo cấu trúc hiện có. [package](../package.json), [AppPage](../app/app/page.tsx), [kiến trúc](TARGET_ARCHITECTURE.md) |
| Phân chia mã | services dùng cho dữ liệu chung, hooks/lib cho điều phối và logic nhỏ, features chứa domain riêng như games, synonym-practice, toeic-tests. Tài liệu TOEIC giai đoạn đầu có mô tả prototype chưa phản ánh toàn bộ code hiện tại. | Tái sử dụng module thực tế đã đọc. [tài liệu TOEIC](TOEIC_TEST_ARCHITECTURE.md), [submission service](../features/toeic-tests/services/toeicSubmissionService.ts) |
| Auth/database | Middleware làm mới session qua getUser và bảo vệ /app. Client browser là singleton, server dùng cookies. Mỗi RPC vẫn phải xác thực caller và quyền nguồn. | Giữ Supabase Auth, client/server helpers và RLS. Middleware bảo vệ trang chưa đủ để bảo vệ mutation. [middleware](../lib/supabase/middleware.ts), [browser](../lib/supabase/client.ts), [server](../lib/supabase/server.ts) |
| Flashcard/SRS | prepareRating trong hook điều phối hàng đợi, service gọi submit_vocabulary_rating. Migration harden có snapshot kết quả, khóa idempotency và kiểm payload. Pending rating giữ theo user. | Mở rộng điểm ghi rating bằng tham chiếu hoạt động, giữ thuật toán SRS. Không dùng rating tự đánh giá làm bằng chứng recall khách quan. [hook](../hooks/useFlashcardSession.ts), [service](../services/progressService.ts), [RPC](../supabase/migrations/20260804000000_harden_rating_idempotency_contract.sql), [pending](../lib/session/storage.ts) |
| Đồng nghĩa | Service xây câu hỏi từ dữ liệu từ vựng. Hook tính kết quả và elapsedSeconds ở browser. Home nhận onComplete rồi setResult/setView. Trong đường hoàn thành đã đọc chưa có ghi kết quả tương ứng lên server. | Thêm điểm nhận hoạt động hợp lệ phía server. elapsedSeconds và isCorrect gửi từ client chỉ là dữ liệu khai báo. [builder](../features/synonym-practice/services/synonymPracticeService.ts), [hook](../features/synonym-practice/hooks/useSynonymPracticeSession.ts), [Home](../features/synonym-practice/components/SynonymPracticeHome.tsx) |
| Game | Service gọi start_game_solo, submit_game_answer, get_game_state. RPC kiểm membership, khóa session, chấm bằng answer_key nguồn, nhận revision; advance chốt vòng và kết quả. Có source_ids trong round. | Gắn hoạt động vào lần chốt đơn vị/vòng hợp lệ, không dựa điểm thi đấu. Giữ sửa đáp án matching theo revision, chỉ ghi đơn vị đã final. [service](../features/games/services/gameSessionService.ts), [RPC](../supabase/migrations/20261207020200_game_sessions.sql) |
| TOEIC | start/save/get/abandon qua RPC. Submit dùng attempt và idempotency key, server khóa attempt, kiểm ownership, lưu submitted_at và submission_result. Client có autosave riêng. | Exam lấy mốc nộp đã lưu. Practice cần lấy câu trả lời được server xác nhận, không suy từ một click hoặc câu bỏ trống. [attempt](../features/toeic-tests/services/toeicAttemptService.ts), [submit](../features/toeic-tests/services/toeicSubmissionService.ts), [autosave](../features/toeic-tests/services/toeicAutosaveController.ts), [SQL](../supabase/migrations/20260805150000_create_toeic_submission_result_review.sql) |
| Thời gian cũ | Navbar ghi từng tick 15 giây, lib/studyTimeTracker lưu theo ngày localStorage. recordToeicActiveDuration gửi delta giới hạn 300 và best-effort. Những số này chưa biểu diễn hợp thời gian liên thiết bị. | Thay nguồn cho thời gian chính thức bằng khoảng đã xác thực toàn tài khoản. [Navbar](../components/Navbar.tsx), [tracker](../lib/studyTimeTracker.ts), [TOEIC duration](../features/toeic-tests/services/toeicAttemptService.ts) |
| Streak/Freeze | Dashboard lấy review và submitted TOEIC với giới hạn 365 ngày, 2.000 reviews, 50 attempts. Service browser đọc, tính và upsert Freeze; lib prune ngày bảo vệ cũ. Migration Freeze có trần 3. | Chuyển một đầu ghi về server, ngừng dùng kết quả truy vấn giới hạn để suy Longest trọn đời. Cần bảo toàn ngoại lệ legacy khi thiết kế DB. [dashboard](../services/dashboardService.ts), [service](../services/streakFreezeService.ts), [logic](../lib/streak/streakFreeze.ts), [migration](../supabase/migrations/20261207142000_user_streak_freezes.sql) |
| Đọc dữ liệu/UI | Request coordinator gộp request đang chạy, generation chặn kết quả cũ. Toast và màn hình kết quả có sẵn. Bảng game riêng gọi get_weekly_leaderboard. | Tái sử dụng điều phối, thông báo và cách hiển thị, giữ điểm game độc lập. [coordinator](../lib/data/requestCoordinator.ts), [generation](../lib/data/requestGeneration.ts), [Toast](../contexts/ToastContext.tsx), [game leaderboard](../features/games/server/leaderboard.ts) |
| Quyền, tác vụ nền, tệp | Game moderation kiểm game_moderator trong app_metadata. Migrations khai báo cron game và xử lý nguồn theo batch. Avatar có thao tác Storage riêng. | Tái dùng mẫu kiểm quyền, batch và xóa ảnh; quyền thành tích cấp riêng. Cron cần xác nhận thực tế. [moderation/jobs](../supabase/migrations/20261207010000_game_content.sql), [expiry](../supabase/migrations/20261207020200_game_sessions.sql), [profile](../services/profileService.ts) |

## 3. Quyết định kiến trúc đề xuất

| ID | Lựa chọn và lý do |
|---|---|
| SD-01 | Giữ một ứng dụng Next.js và Supabase PostgreSQL. Browser gửi ý định/kết quả thao tác, RPC kiểm nguồn và ghi có giao dịch. Route handlers dùng khi cần điều phối server hoặc quyền vận hành. Cách này tận dụng hạ tầng hiện có. |
| SD-02 | Gom mã mới vào một feature Gamification với phần truy cập dữ liệu, điều phối UI và các hàm nghiệp vụ cụ thể. Tích hợp ở service/RPC của từng luồng học. Các trách nhiệm logic không bắt buộc một service riêng cho từng chỉ số. |
| SD-03 | Activity Receipt và căn cứ tối thiểu phải commit cùng giao dịch xác nhận kết quả học. XP Ledger tham chiếu receipt ổn định, xử lý được khi nguồn sửa/xóa, SRS đổi, response mất hoặc retry đổi kỳ. |
| SD-04 | Tách giao dịch lưu kết quả học khỏi công việc tổng hợp có thể retry. Giao dịch nguồn lưu kết quả cùng dấu cần xử lý tối thiểu. Sau commit thử xử lý ngay; tác vụ định kỳ tìm phần còn chờ. Người học thấy đang cập nhật nếu phần này lỗi. Không buộc người học làm lại lượt đã lưu. |
| SD-05 | Khóa tài khoản bảo đảm ghi đồng thời. Phân bổ XP theo thời điểm phát sinh hợp lệ và khóa nguồn ổn định, tính lại Target bị ảnh hưởng khi nguồn đến muộn. Khoảng học giữ provenance theo nguồn trước khi hợp nhất để hiệu chỉnh riêng nguồn sai. |
| SD-06 | Bảng hiện tại xếp lại theo quyền tham gia hiện hành. Kỳ đã chốt giữ rank và tập đủ điều kiện lịch sử, kiểm quyền hiển thị hiện tại. Cả chốt bảng và kỷ lục kiểm pending, cutoff và phiên bản trong cùng ranh giới publish, chạy lại không tạo kết quả trùng. |
| SD-07 | Dùng tác vụ PostgreSQL theo batch để xử lý pending, chốt kỳ và cập nhật bảng. Mô hình cron/batch đã có trong migration game. Không cần broker hoặc worker riêng ở quy mô hiện tại. Nếu môi trường chưa bật cron, cần cấu hình một lịch gọi hàm được bảo vệ trước phát hành; lựa chọn triển khai sẽ xác nhận trong Technical Specification. |
| SD-08 | Kiểm quyền hiện tại ở mọi điểm đọc/chia sẻ. MVP không cache response công khai chứa dữ liệu cá nhân. Server cưỡng chế một đầu ghi thành tích sau cutover, kể cả client cũ. |

## 4. Kiến trúc tổng thể và nguồn có thẩm quyền

```mermaid
flowchart TD
  UI["Flashcard / Đồng nghĩa / Game / TOEIC"] --> SVC["Service và hook hiện có"]
  SVC --> SRC["RPC nguồn: transaction kết quả + receipt bền vững"]
  SRC --> IN["Biên nhận / dấu chờ xử lý"]
  IN --> CORE["Gamification trong PostgreSQL"]
  CLOCK["Tác vụ batch có lịch"] --> CORE
  CORE --> PRIVATE["XP và quyền / khoảng học / kết quả ngày / thành tựu"]
  PRIVATE --> READ["Tổng hợp cá nhân và kỳ"]
  READ --> GATE["Đọc có kiểm ownership và quyền công khai"]
  GATE --> PAGES["Tổng quan / Tiến bộ / Cộng đồng / Hồ sơ"]
  ADMIN["Quản trị có quyền thành tích"] --> CORE
  PREF["Thiết lập và thu hồi công khai"] --> GATE
```

| Dữ liệu khái niệm | Nguồn có thẩm quyền | Thành phần tính/đọc |
|---|---|---|
| Activity, Target và mapping | Kết quả nguồn do server xác nhận, liên kết Target có provenance và bản nội dung dùng khi làm bài | Điểm nhận ở từng domain xác thực, Gamification chuẩn hóa nhiệm vụ và ánh xạ |
| Quyền XP, nền/thưởng/điều chỉnh | Khoản cấp có source và quyền nền gắn lần sử dụng đầu tiên | Giao dịch Gamification phân bổ, thống kê cá nhân đọc tổng có phiên bản |
| Level | Tổng khoản XP hợp lệ theo cấu hình có phiên bản | Tính chi phí theo BR-LEVEL-01, trả progress cùng tổng |
| Thời gian | Khoảng tham gia đã xác thực, hợp nhất toàn tài khoản, phân loại theo ngữ cảnh | Bộ nhận thời gian server, kết quả ngày dẫn xuất |
| Ngày học, streak, Freeze | Ngày đã kết luận và các giao dịch cấp/dùng/hoàn có mốc mở đầu tin cậy | Một đầu ghi day/streak/Freeze server |
| Mục tiêu, huy hiệu | Cấu hình mục tiêu áp dụng đúng kỳ, sự kiện nguồn và ngày đủ điều kiện | Tính tiến độ và mở mốc trong cùng lượt cập nhật phụ thuộc |
| Bảng và Đại sảnh | Kết quả kỳ/mốc so đã lưu, kỷ lục được xác nhận theo cutoff | Batch tính bảng, chốt kỳ và kỷ lục; kiểm quyền khi đọc |
| Feed và thông báo | Tham chiếu sự kiện đạt mốc, lựa chọn chia sẻ/đã hiển thị | Đọc nguồn, gộp theo người/ngày; server nhận quyền nhắc một lần |
| Privacy và quản trị | Lựa chọn của chủ tài khoản, lệnh điều chỉnh có người/lý do/trước–sau | Server bảo vệ quyền và ghi lịch sử |

Dữ liệu nguồn và khoản điều chỉnh là căn cứ. Tổng ngày, total XP và các bảng đọc là dẫn xuất có thể sửa từ phạm vi nguồn liên quan. Snapshot trả lời rating cũ vẫn là snapshot lượt đó, không phải tổng Gamification hiện tại. UI tải tổng mới bằng request có user/generation đúng.

Fallback từ/cụm dùng Target xác nhận đầu tiên liên kết ổn định làm quyền chung theo BR-TARGET-02. Liên kết quyền không di chuyển SRS hay bằng chứng của nghĩa khác. ID nội dung thay đổi không tự tạo Target mới. Lưu tối thiểu dấu nguồn để kiểm trùng và hiệu chỉnh sau xóa nội dung, tránh sao chép toàn bộ nội dung riêng vào lịch sử thành tích.

## 5. Các luồng xử lý

Tên trong sơ đồ là vai trò xử lý đề xuất. “Server” gồm điểm nhận domain và RPC PostgreSQL, không ngụ ý một dịch vụ triển khai riêng.

### 5.1 Hoàn tất hoạt động và nhận XP

```mermaid
sequenceDiagram
  participant UI
  participant N as RPC nguồn
  participant G as Gamification
  UI->>N: Nguồn, thao tác, khóa ổn định
  N->>N: Kiểm auth, ownership, payload, ghi kết quả và dấu pending
  N-->>UI: Biên nhận kết quả học
  UI->>G: Yêu cầu xử lý biên nhận
  G->>G: Đọc nguồn, khóa tài khoản/quyền, tính nền và thưởng
  G->>G: Commit khoản XP, tổng và mốc phụ thuộc
  G-->>UI: XP xác nhận, level, tiến độ hoặc pending
```

Retry dùng cùng khóa. Nếu nguồn đã lưu nhưng response mất, trả kết quả cũ rồi xử lý phần Gamification còn chờ. Khóa trùng kèm payload khác bị từ chối. Một biên nhận không đủ chứng cứ thưởng vẫn có thể được xử lý thành nền hợp lệ hoặc XP=0.

Receipt/dấu xử lý bền vững cùng căn cứ tối thiểu phải được ghi nguyên tử với kết quả học. Nếu ghi receipt thất bại, giao dịch nguồn chưa được xác nhận thành công và retry dùng khóa gốc. Không có khoảng trống chỉ dựa vào callback browser tạo receipt sau commit.

Căn cứ ở mức khái niệm gồm user, nguồn/cơ hội và phiên bản ổn định, Target/nhiệm vụ và mapping đã dùng, thời điểm phát sinh được xác thực, thời điểm server nhận, kết luận hoàn thành/đúng sai/rating sẵn có, dấu đủ hay thiếu chứng cứ từng thưởng và phiên bản cấu hình. SRS giữ thời điểm đến hạn và điều kiện trước cập nhật lịch. Exam giữ mốc nộp và phiên bản đáp án đã chốt. Receipt phải tự đủ căn cứ hoặc tham chiếu snapshot tối thiểu được bảo toàn khi nguồn sửa/xóa. Không suy lịch đến hạn quá khứ từ SRS hiện tại, không sao chép toàn bộ nội dung riêng. Database Design quyết định bảng và ràng buộc.

Đồng nghĩa và nhiệm vụ từ vựng cần endpoint nhận câu trả lời theo phiên/cơ hội do server định danh. Server đối chiếu nội dung người dùng có quyền học và tính đáp án nếu có căn cứ. Client không được gửi số XP hoặc tự xác nhận đã recall. Nội dung cá nhân vốn có thể xem đáp án vẫn chấp nhận rủi ro tự đánh giá đã duyệt. Luồng thiếu căn cứ recall/sửa lỗi được đánh dấu chưa hỗ trợ cho thưởng đó.

### 5.2 Cùng Target qua nhiều phương pháp

```mermaid
flowchart LR
  F["Flashcard B=1"] --> T["Ánh xạ nhiệm vụ → quyền Target"]
  K["Gõ B=2 / game cùng nhiệm vụ"] --> T
  T --> ORDER["Sắp receipt theo thời điểm hợp lệ và khóa nguồn"]
  ORDER --> L["Khóa tài khoản, tính lại quyền Target bị ảnh hưởng"]
  L --> Q{"Quyền hiện tại"}
  Q -->|"Chưa dùng và đủ điều kiện"| BASE["Cấp nền, lưu mốc đầu"]
  Q -->|"Đã dùng cùng quyền"| DELTA["Chỉ bù mức nền còn thiếu"]
  Q -->|"Chưa đủ hạn mở lại"| ZERO["Nền=0, vẫn ghi học"]
```

SRS đến hạn kiểm trên lịch của nguồn trước lượt học. Same-day cap áp dụng xuyên chế độ, các khoản bù giữ mốc 168 giờ. Thưởng độc lập, lấy mức cao nhất/ngày và chỉ bù chênh. Again, gợi ý lộ đáp án và lỗi gần nhất tuân BR-RECALL-01.

Phân bổ theo thời điểm phát sinh đã xác thực, khóa nguồn ổn định phân định hai receipt cùng thời điểm. Thời điểm tiếp nhận quyết định điều kiện đối soát, không thay thứ tự phát sinh. Khóa chỉ kiểm soát đồng thời, không được dùng thứ tự job làm mốc 168 giờ. Khi xử lý một receipt, đọc cả receipt đã chấp nhận đang pending trong cùng phạm vi.

Ví dụ flashcard 09:00 và gõ 15:00 cùng Target đều đủ điều kiện. Dù gõ xử lý trước, khi nhận lượt 09:00 hợp lệ, kết quả cuối phải là 1 XP lúc 09:00 và chênh 1 lúc 15:00, tổng 2, mốc quyền 09:00. Ledger ghi hiệu chỉnh khoản cũ, không cộng thêm 1 vào tổng 2 đã cấp. Tổng/Level và kỳ bị ảnh hưởng dùng kết quả hiệu chỉnh.

Tính lại riêng tài khoản và Target/quyền chung từ receipt sớm nhất bị ảnh hưởng, dùng mốc tin cậy ngay trước nó. Xét tiếp các receipt sau khi quyền nền, khoảng chờ hoặc thưởng liên quan còn thay đổi, dừng khi trạng thái hội tụ với kết quả cũ hoặc hết nguồn hiện có. Điều này áp dụng cả đổi mapping, loại/khôi phục nguồn. Không xây replay tổng quát hoặc tính lại các Target không liên quan.

### 5.3 Nộp TOEIC Exam và retry

```mermaid
sequenceDiagram
  participant UI
  participant A as Autosave hiện có
  participant S as Submit RPC
  participant G as Gamification
  UI->>A: Hoàn tất lưu câu trả lời đang chờ
  A-->>UI: Xác nhận phiên bản đã lưu
  UI->>S: Attempt + submit key + phiên bản đáp án đã xác nhận
  S->>S: Khóa attempt chung autosave, kiểm key và trạng thái
  alt Submit này đã thành công
    S-->>UI: Trả snapshot gốc, giữ submitted_at
  else Chưa submit
    S->>S: Kiểm phiên bản đáp án đã xác nhận
    alt Phiên bản không khớp
      S-->>UI: Xung đột, tải và xác nhận lại trước nộp
    else Phiên bản khớp
      S->>S: Chấm và commit snapshot, submitted_at lần đầu, receipt
      S-->>UI: submission_result đã lưu
    end
  end
  opt Có submit thành công và receipt còn pending
    S->>G: Nguồn submitted cần xử lý nếu còn pending
    G->>G: Tính từng câu đã trả lời còn quyền tại mốc nộp
  end
  UI->>S: Retry cùng key sau mất kết nối
  S-->>UI: Kết quả ban đầu và trạng thái xử lý
```

Autosave và submit phải chung ranh giới xác nhận phiên bản ở server. Migration save_toeic_attempt_answers và submit_toeic_attempt đã cùng khóa hàng attempt, save kiểm in_progress. Service submit đã đọc chưa nhận expected answer version. Thiết kế bổ sung kiểm phiên bản đáp án được xác nhận hoặc dấu xác nhận tương đương dưới cùng khóa attempt. Save cập nhật phiên bản, submit chỉ chốt đúng phiên bản yêu cầu. Nếu save từ thiết bị khác commit trước, submit phiên bản cũ trả xung đột để tải và xác nhận lại. Nếu submit commit trước, save mới bị từ chối vì đã submitted. Retry mutation đã lưu chỉ trả snapshot cũ. Flush/callback frontend hỗ trợ UX, không thay điều kiện server. [Save RPC](../supabase/migrations/20260805130000_create_toeic_attempt_lifecycle.sql)

Khi khớp phiên bản, kết quả chấm, submitted_at lần đầu và receipt commit cùng giao dịch. Retry submit thành công trả kết quả gốc trước khi xét lại phiên bản, không dời kỳ. Exam chưa nộp và câu bỏ trống không phát XP. Practice chỉ xét cơ hội trả lời được server ghi, không phát theo mỗi lần autosave.

Khi khởi tạo hoạt động mới, server giữ đủ liên kết với phiên bản nội dung để đối chiếu đáp án đã làm. Sửa nội dung sau lượt học không được đổi kết quả lịch sử hoặc vô tình mở quyền mới. Cách giữ reference/version tối thiểu sẽ được cụ thể hóa cùng quyền xóa nội dung trong Database Design.

### 5.4 Thời gian nhiều tab/thiết bị

```mermaid
sequenceDiagram
  participant A as Tab A
  participant B as Thiết bị B
  participant T as Nhận thời gian server
  A->>T: Ngữ cảnh học + checkpoint tuần tự
  B->>T: Audio chủ động + checkpoint tuần tự
  T->>T: Kiểm phiên, quyền nội dung, thời gian và trạng thái
  T->>T: Khóa tài khoản, giữ đoạn theo nguồn, hợp khoảng và phân loại
  T-->>A: Tổng đã xác thực và phần chờ
  T-->>B: Cùng tổng toàn tài khoản
```

Giữ checkpoint cuối/sequence của phiên và khoảng đã chấp nhận, không lưu từng heartbeat thành lịch sử riêng. Mốc bắt đầu do server neo, delta bị giới hạn bởi thời gian thực giữa các checkpoint, thứ tự phiên và ngữ cảnh hợp lệ. Seek hoặc tăng tốc audio không làm tăng delta. Kết thúc, pause, lỗi và pause toàn tài khoản cắt khoảng ngay khi xác nhận được. Ngưỡng idle dùng cấu hình TRIAL, không buộc tương tác trong lúc đọc/suy nghĩ.

Giữ provenance tối thiểu của đoạn đã gộp liên tiếp trong từng nguồn/phiên gồm định danh nguồn/phiên, khoảng được chấp nhận, ngữ cảnh và hai trục phân loại, căn cứ xác thực tối thiểu, trạng thái hiệu lực. Hợp khoảng toàn tài khoản là dẫn xuất. Chỉ giữ hợp cuối cùng sẽ làm mất phần đóng góp của nguồn chồng khác. Nếu A ghi 09:00–09:10 và B ghi 09:05–09:15, tổng 15 phút. Loại A vẫn giữ 10 phút của B. Tính lại hợp và phân loại trên vùng thời gian bị ảnh hưởng từ các đoạn nguồn còn hợp lệ. Không lưu từng heartbeat dài hạn.

Ưu tiên foreground hợp lệ, audio nền, tương tác gần nhất rồi thứ tự ổn định. Tiếp nhận khoảng chồng bổ sung có thể đổi phân loại, nhưng tổng vẫn là hợp khoảng. Tự pause ở một hoạt động khác với pause toàn tài khoản. Không suy thời gian từ chênh vị trí audio sau mất kết nối. Phần thiếu căn cứ giữ pending hoặc không công nhận sau đối soát.

Browser chỉ cung cấp tín hiệu phát và ngữ cảnh. Xác thực này giới hạn sai số và chống trùng, không chứng minh người dùng thực sự chú ý. Hỗ trợ audio khi khóa màn hình cần thử từng nhóm trình duyệt. Nếu nền làm ngừng checkpoint và không có bằng chứng liên tục phù hợp, không tự công nhận cả khoảng trống.

### 5.5 Ngày học, Streak và Freeze

```mermaid
flowchart TD
  I["Khoảng học đã hợp nhất"] --> D["Cập nhật ngày và tiến độ 300 giây"]
  D --> NOW["Đủ ngưỡng: phản hồi cá nhân"]
  C["Lịch đóng ngày 00:00 Việt Nam"] --> P["Kết luận tạm, trừ Freeze đúng một lần nếu cần"]
  P --> W["Đối soát 24 giờ theo thời điểm server nhận"]
  W --> FINAL["Học thật → sự cố → Freeze → bỏ lỡ"]
  FINAL --> S["Cập nhật chuỗi, Longest, Learning Days, số dư"]
```

Job chạy dù người dùng không đăng nhập. Freeze tạm được tính vào số dư khả dụng để tránh tiêu lại. Dữ liệu nhận trong hạn nhưng xử lý sau hạn vẫn được xét trước chốt chính thức. Điều chỉnh có căn cứ sau chốt dùng đường quản trị và ghi phiên bản hiệu chỉnh.

Bảo toàn dư legacy >3, ngừng cấp thêm khi còn ≥3. Số ngày bảo vệ cá nhân vẫn tối đa ba liên tiếp, còn sự cố diện rộng đã xác nhận có thể dài hơn. Khi sửa ngày cũ, tính từ trạng thái mở đầu tin cậy qua phần lịch sử bị ảnh hưởng đến hiện tại, cập nhật cả chu kỳ cấp Freeze và số dư. Đây là hàm cụ thể cho ngày/Freeze, không cần framework replay.

### 5.6 Mục tiêu, Level, huy hiệu

```mermaid
flowchart LR
  X["Khoản XP hợp lệ"] --> L["Tổng XP → Level và mốc"]
  A["Activity và Target hợp lệ"] --> N["Từ mới, bộ đếm mục tiêu/huy hiệu"]
  D["Ngày học đã xác nhận"] --> W["Mục tiêu tuần và huy hiệu tuần sau chốt"]
  L --> R["Một kết quả cá nhân có phiên bản"]
  N --> R
  W --> R
  R --> UI["Tổng kết phiên hoặc tổng quan, gộp chúc mừng"]
```

Chỉ tính từ mới khi đủ lịch sử xác minh. Đổi mục tiêu ngày tính lại cả ngày, kế hoạch tuần giữ cấu hình đúng kỳ. Tuần làm quen, hủy cam kết và tắt lặp xử lý riêng. Huy hiệu recall chỉ dùng bằng chứng đúng Target/nhiệm vụ đã xác nhận. Thành tựu đã đạt hợp lệ giữ qua lần quên sau. Thông báo nhiều thiết bị dùng trạng thái đã hiển thị chung theo tài khoản/mốc, không dùng chống toast trùng trong memory làm nguồn.

### 5.7 Bảng xếp hạng và kỷ lục

```mermaid
flowchart TD
  A["Tổng hợp nguồn hợp lệ"] --> B["Batch bảng chung, TRIAL 5 phút"]
  B --> SNAP["Mốc so Today đầu giờ; Week/Month/All ngày trước cùng kỳ"]
  A --> C["Đóng kỳ + cửa sổ 24 giờ chung"]
  C --> READY{"Nguồn ảnh hưởng kết quả đã xử lý?"}
  READY -->|"Chưa"| WAIT["Giữ kỳ chờ"]
  READY -->|"Rồi"| CHECK["Kiểm cutoff và phiên bản nguồn/quyền lịch sử"]
  CHECK --> STABLE{"Còn khớp khi commit?"}
  STABLE -->|"Không"| WAIT
  STABLE -->|"Có"| FINAL["Chốt rank cạnh tranh, mọi đồng hạng"]
  FINAL --> H["Vinh danh tuần/tháng có quyền công khai"]
  STABLE -->|"Có, với mốc kỷ lục ngày"| REC["So toàn bộ ứng viên cùng cutoff cuối ngày"]
  REC --> HIST["Ngưỡng kỷ lục và giai đoạn giữ kỷ lục"]
```

Giữ snapshot mốc so hạng khác với bảng cập nhật mỗi năm phút. Thiếu mốc không tạo biến động giả. RANK theo giá trị gốc, lọc opt-in và thành tích hợp lệ trước xếp. Mọi người rank ≤3 thuộc Top, không giới hạn ba bản ghi trong API.

Quyền tham gia tại mốc lịch sử và quyền hiển thị hiện tại có vai trò khác nhau. Kỳ đã chốt giữ tập đủ điều kiện và rank tại mốc xác nhận, rời bảng thì gỡ định danh theo quyền hiện tại. Không tự xếp lại lịch sử đã chốt hoặc trao danh hiệu Hall cho người đứng sau chỉ vì rời bảng.

Bảng đang chạy phải xếp lại rank/Top/đồng hạng/người gần mình trên tập opt-in hiện hành. Không chỉ lọc một hàng khỏi snapshot cũ rồi giữ nguyên rank. Thay quyền làm đổi phiên bản tập tham gia. Sau thu hồi, lần đọc chỉ trả truy vấn hoặc snapshot đã xếp lại theo phiên bản đó, nếu chưa có thì báo đang cập nhật. Các mốc so hạng quá khứ vẫn giữ đúng ý nghĩa thời điểm đã thống nhất.

Lượt tính và publish một kỳ dùng cùng phiên bản tập nguồn hoặc snapshot đọc nhất quán. Trước commit kết quả kiểm lại phạm vi còn pending và phiên bản hiệu chỉnh liên quan. Nếu có thay đổi, giữ kết quả chờ và tính lại kỳ đó. UI nhận thời điểm dữ liệu cùng trạng thái chốt để tránh trộn các lần tính.

Chốt dùng bộ dữ liệu đúng cutoff với dấu đã xử lý nguồn tới cutoff. Khi biết còn nguồn pending có thể ảnh hưởng người thắng, giữ trạng thái chờ thay vì trao cho người đã xử lý trước. Không cần tìm chứng cứ offline chưa hề đến máy chủ. Kỷ lục toàn thời gian dùng tổng XP từ ra mắt, tổng thời gian đã xác minh và Longest chính thức. Người đang dẫn bảng công khai và ngưỡng kỷ lục lịch sử có thể khác. Rời bảng không chuyển danh hiệu, thay quyền công khai không tạo giai đoạn giữ mới.

Hai nhánh chốt bảng và xác nhận kỷ lục đều phải qua cổng pending/cutoff/phiên bản ở sơ đồ. Cutoff là cuối kỳ hoặc cuối ngày kỷ lục, 24 giờ là cửa sổ nhận đối soát, không cộng hoạt động ngày sau vào mốc xét. Bao gồm receipt nhận đúng hạn xử lý trễ và hiệu chỉnh đang chờ có thể tác động kết quả. Khóa theo loại kết quả/kỳ/cutoff và kiểm lại phiên bản nguồn, tập tham gia lịch sử trong cùng ranh giới commit/publish. Retry cùng đầu vào trả kết quả đã chốt, không tạo vinh danh hoặc giai đoạn giữ trùng. Hiệu chỉnh sau chốt tạo phiên bản có truy vết và vẫn kiểm quyền hiện hành.

### 5.8 Đồng bộ muộn và hiệu chỉnh

```mermaid
sequenceDiagram
  participant S as Nguồn/pending
  participant G as Xử lý server
  participant D as Dẫn xuất
  S->>G: Khóa gốc, thời điểm nhận, căn cứ nguồn
  G->>G: Phân biệt retry, đến đúng hạn xử lý trễ và đến trễ thật
  G->>G: Kiểm phạm vi ngày/Target, ghi nguồn hoặc điều chỉnh
  G->>D: Tính lại khoản/quyền, ngày và phụ thuộc bị ảnh hưởng
  D-->>G: Phiên bản cập nhật và kỳ cần hiệu chỉnh
  G-->>S: Receipt xác nhận hoặc chờ xét
```

Thời điểm phát sinh do nguồn server hoặc bằng chứng được chấp nhận quyết định, không lấy đồng hồ client để ghi ngược tùy ý. Ngoài cửa sổ chỉ xử lý hiệu chỉnh có căn cứ theo quản trị. Khi khoản nền bị loại/khôi phục, xét lại quyền tương lai của Target theo thứ tự sự kiện, có thể ảnh hưởng nhiều ngày. Chỉ khi sửa ngày học mới kéo theo lịch Freeze. Không tái tính mọi tài khoản.

### 5.9 Tham gia và thu hồi công khai

```mermaid
sequenceDiagram
  participant UI
  participant P as Quyền riêng tư server
  participant R as Đọc công khai
  UI->>P: Bật/tắt đúng quyền hoặc gỡ mục đã xem trước
  P->>P: Kiểm chủ tài khoản, commit lựa chọn và phiên bản quyền
  P->>R: Gỡ/xóa tham chiếu và vô hiệu hóa response cũ thuộc website
  R->>R: Kiểm quyền hiện tại trước trả dữ liệu
  P-->>UI: Thành công sau khi thu hồi có hiệu lực
```

Bốn quyền độc lập, mặc định tắt. Mốc feed chọn tự động theo loại và phiên chủ động chia sẻ vẫn tuân preview/quyền nhạy cảm. Một thẻ phiên/ngày, một người trong khối xem nhanh, không tự đăng lại quá khứ. Public API không chứa source text riêng, ghi chú quản trị, đáp án sai. MVP ưu tiên đọc mới ở biên công khai để thu hồi đơn giản. Bảng kỳ lưu kết quả vẫn lọc/gỡ định danh theo chính sách hiện tại. Xóa nguồn bắt buộc được phản ánh vào ngưỡng kỷ lục còn được phép dùng.

MVP không cache response công khai chứa dữ liệu cá nhân ở server/CDN/browser ứng dụng. API, thẻ và liên kết cũ kiểm quyền hiện hành. Thu hồi vô hiệu dữ liệu công khai đang giữ ở client do ứng dụng kiểm soát. Lượt đọc đang chạy phải kiểm phiên bản quyền trước trả để response cũ không ghi đè trạng thái thu hồi. Snapshot nội bộ được phép giữ lịch sử không phải response công khai bỏ qua quyền.

### 5.10 Quản trị điều chỉnh

```mermaid
sequenceDiagram
  participant A as Quản trị
  participant S as Server
  participant G as Gamification
  A->>S: Nguồn liên quan, lý do và yêu cầu xem trước
  S->>S: Kiểm quyền thành tích riêng
  S-->>A: Trước/sau dự kiến và phiên bản nguồn
  A->>S: Xác nhận cùng phiên bản
  S->>G: Khóa phạm vi và kiểm phiên bản hiện tại
  G->>G: Ghi điều chỉnh, nhật ký và phần dẫn xuất trong giao dịch
  G-->>A: Kết quả và các kỳ chờ tính lại
```

Phiên bản đổi giữa preview và commit buộc tải lại. Nhật ký và khoản sửa phải commit cùng nhau. Tính lại bảng/kỳ lớn có thể pending nhưng tổng riêng và receipt điều chỉnh phải nhất quán. Thông tin hiệu chỉnh cho người học dùng nguồn này, chỉ công bố lý do phù hợp.

## 6. Transaction, retry và xử lý lỗi

Giao dịch nguồn xác nhận kết quả học và đánh dấu công việc cần làm. Mô hình tối thiểu có thể là trạng thái xử lý gắn nguồn hoặc biên nhận liên kết duy nhất, Database Design sẽ chọn theo khả năng giữ nguồn sau xóa. Không gửi một thông báo chỉ trong memory sau commit rồi coi đó là bảo đảm giao nhận. Có truy vấn định kỳ phần nguồn chưa xử lý để khôi phục sau ngắt kết nối.

Giao dịch Gamification kiểm nguồn chưa bị loại, khóa tài khoản rồi phân bổ quyền Target theo thứ tự cố định. Các thao tác ở domain đã khóa attempt/game không giữ khóa đó khi đi lấy khóa tài khoản trong giao dịch khác. Giữ giao dịch ngắn, tránh gọi HTTP trong transaction. Job dùng khóa phạm vi/cutoff và đánh dấu hoàn tất sau commit, job chạy đồng thời không chốt hai lần. Timeout/deadlock được retry có giới hạn với cùng định danh nguồn, lỗi payload/quyền trả lỗi rõ.

Pending gồm kết quả chưa gửi, nguồn đã lưu nhưng thành tích chưa xử lý, hoặc thời gian chưa đủ căn cứ. UI phân biệt ba trạng thái này với XP=0 đã xác nhận. Cờ nguồn đã xử lý không được ghi trước khoản XP/tổng thành công. Lỗi đọc thống kê không biến mutation đã thành công thành thất bại. Trả receipt nguồn và để đọc lại tổng, tái dùng request coordinator và generation guard.

Cấu hình XP/Level có phiên bản và ngày có hiệu lực. Lưu phiên bản đã áp dụng với khoản cấp để chạy lại cho kết quả xác định. Việc đổi cấu hình sau thử nghiệm cần quyết định áp dụng theo nghiệp vụ, không âm thầm đổi thành tích đã công nhận. Trial được cấu hình cùng code/schema triển khai ban đầu, không cần rule engine hoặc UI quản mọi ngoại lệ.

Nhắc học dùng một thao tác server kiểm tra mục tiêu/ngày học và nhận lượt nhắc của tài khoản-ngày trong giao dịch. UI chỉ hiện khi đã nhận được lượt và còn ở ngữ cảnh tổng quan phù hợp. Cài đặt và dấu đã nhắc được đọc lại sau đổi tài khoản, refresh hoặc đổi thiết bị. Dấu này phục vụ hạn mức, không tạo Notification Center.

## 7. Hiệu năng và vận hành

- Cá nhân đọc tổng hợp theo tài khoản và ngày trong khoảng chọn, phân trang chi tiết. Total XP và số dư cập nhật theo khoản thay đổi, nguồn khoản giữ để đối chiếu. Tái sử dụng thống kê TOEIC hiện có thay vì tính thêm điểm năng lực.
- Thời gian gửi checkpoint gộp ngắn và lúc đổi trạng thái. Tần suất, giới hạn khoảng và cách xử lý mạng yếu cần thử thiết bị; không hardcode cadence hiện tại của Navbar thành tiêu chuẩn xác thực mới.
- Batch pending và bảng chung theo lịch, công việc chốt ngày/tuần/tháng theo kỳ Việt Nam, dùng UTC để lưu thời điểm. Kỳ dùng ranh giới đầu bao gồm/cuối không bao gồm. Mỗi phạm vi có trạng thái chờ, đã tính, đã chốt hoặc cần sửa.
- Bắt kịp job trễ từ kỳ chưa xử lý, không phụ thuộc lần cron chạy đúng 00:00. Chỉ mở chốt sau kiểm nguồn nhận trong hạn đã xử lý. Có lỗi trên một tài khoản thì ghi nhận và tiếp tục các phạm vi độc lập, không công nhận sai người thắng của kỳ liên quan.
- Dùng mẫu batch có giới hạn từ game, lưu định danh nguồn/cutoff, thời điểm chạy và lỗi cần retry. Tái sử dụng log vận hành hiện có, không thêm dashboard gian lận. Kiểm lag pending, lỗi chốt và truy vấn chậm khi vận hành.
- Mốc so hạng và kỳ chốt cần dữ liệu riêng có giới hạn nghiệp vụ. Không snapshot toàn bảng mỗi request. Thiết kế chỉ mục, query plan và batch size thuộc Database Design, cần thử với số tài khoản/nội dung thực tế trước công khai.

## 8. Bảo mật, quyền riêng tư và lưu trữ

Kiểm auth/ownership trên mọi điểm ghi và đọc riêng. API nhận source reference và dữ liệu thao tác có giới hạn, không nhận total XP/Level/Freeze làm kết quả hợp lệ. Quyền thành tích độc lập với game_moderator, kiểm tại server, dùng mẫu app_metadata/quyền hiện có. Job nội bộ và thao tác quyền cao không gọi được bằng vai trò học viên. Giữ khóa đặc quyền khỏi browser.

Khoản XP và bằng chứng tối thiểu tồn tại độc lập với nội dung có thể bị cascade delete. Không sao chép nguyên bộ từ vào ledger. Dấu Target vẫn là dữ liệu cá nhân gắn tài khoản. Chọn reference và ràng buộc cụ thể sau khi kiểm toàn bộ cascade ở Database Design.

Feed 7 ngày và chi tiết cá nhân 90 ngày là cửa sổ hiển thị. Tổng/thành tựu, khóa chống trùng và metadata điều chỉnh giữ cùng thời gian duy trì nguồn hợp lệ. Không xây kho heartbeat, bộ sưu tập log nhạy cảm hoặc thu thập anti-fraud nâng cao. Nghe nền, thời gian cao hay Hard thường xuyên không tự là gian lận.

Thu hồi công khai kiểm cả API/cache và đường dẫn thẻ. Không thể thu hồi tệp đã được tải/chia sẻ ra bên ngoài. Xóa tài khoản qua hỗ trợ có người phụ trách, xác minh chủ tài khoản, xử lý nguồn/dẫn xuất/Storage và pending. Restore phải áp lại yêu cầu xóa/thu hồi trước mở dịch vụ. Chu kỳ backup thực tế và yêu cầu bảo vệ dữ liệu cần được xác nhận trước phát hành.

## 9. Tích hợp và chuyển đổi

| Điểm hiện tại | Thay đổi trách nhiệm khi triển khai |
|---|---|
| submit_vocabulary_rating, hook pending | Giữ rating/SRS và retry, bổ sung receipt theo mode/nhiệm vụ có căn cứ; ghi SRS thành công vẫn đọc được nếu Gamification pending |
| Đồng nghĩa local result | Giữ UI và builder phù hợp, thêm nguồn server xác nhận theo cơ hội; UI hiển thị provisional trước xác nhận khi cần |
| Game answer/advance | Tái dùng source_ids, answer revision và chấm server; khóa phát thưởng ở đơn vị final thay vì mỗi bản matching sửa |
| TOEIC submit/autosave | Giữ attempt và snapshot, đảm bảo đáp án đã lưu trước nộp, gắn receipt Exam theo submitted_at gốc |
| Navbar studyTimeTracker | Dừng cộng bộ đếm cũ làm số chính thức sau cutover; đọc tổng từ server, không cộng cả số local và server |
| recordToeicActiveDuration | Thay nguồn đóng góp tổng chính thức bằng khoảng hợp nhất. Nếu trường thời gian cũ còn được UI dùng, cấp từ kết quả server với semantics được ghi rõ, tránh tiếp tục delta song song |
| dashboardService và streakFreezeService | Dừng gọi đường tính/upsert Freeze browser sau cutover. Các màn Dashboard/Navbar/Account đọc cùng snapshot server. Cache Freeze lỗi không ghi đè số dư bằng 0 |
| Nhắc ôn cũ | Theo opt-in, quota tài khoản và mục tiêu hiện hành. Dùng Toast/thẻ kết quả hiện có, không tạo luồng nhắc 6 giờ song song |
| Profile/avatar | Giữ ảnh/signed URL, bổ sung lựa chọn trang trí và quyền, không tự đổi lựa chọn khi lên mốc |

Trước cutover sao lưu đầy đủ và thử restore trên bản sao. Giữ ID/SRS/history, pending và mục tiêu hiện có. XP=0/Lv.1 một lần từ mốc ra mắt, không nhập lịch sử thành XP. Tiếp nối các ngày/streak được công nhận trước ngưỡng mới, chỉ đưa thời gian/Longest cũ có căn cứ vào số liệu chính thức. Ngoại lệ Freeze >3 phải có đường bảo toàn trước khi bật đầu ghi mới.

Lần xử lý lại một source trước ngày ra mắt không phát XP lịch sử. Lượt mới/pending qua cutover được phân loại theo nguồn và thời điểm hợp lệ, không theo thời điểm retry. Chuyển đầu ghi Freeze bằng cấu hình cắt có kiểm soát, không để cả hai luồng ghi. Nếu phải rollback sau khi đã nhận học mới, ưu tiên tắt bề mặt Gamification và giữ nguồn học mới để đối soát. Không khôi phục nguyên DB cũ làm mất dữ liệu mới.

Rollback giao diện không tự bật lại writer Freeze browser từ trạng thái cũ. Giữ một đầu ghi có thẩm quyền hoặc tạm dừng phần ghi thành tích đang lỗi cho tới khi đối soát xong, tiếp tục bảo toàn kết quả học/SRS.

Cổng ghi có thẩm quyền được cưỡng chế ở server sau cutover. Thu hồi quyền ghi trực tiếp/RLS của browser vào tổng/Freeze và chặn RPC delta cũ góp vào thời gian chính thức. Điểm tương thích client cũ chỉ chuyển ý định hợp lệ qua đường ghi chuẩn, không nhận tổng thành tích client tự tính. Chỉ thay UI hoặc ngừng gọi service trong client mới chưa đủ. Transaction writer cũ đang chạy phải được hoàn tất trước chuyển hoặc kiểm lại thế hệ writer dưới cùng khóa/ràng buộc ghi trước commit.

Giữ pending hợp lệ và khóa gốc, phân loại theo mốc nguồn trước/sau ra mắt. SRS vẫn lưu qua đường xác nhận tương thích có receipt chuẩn. Pending cũ không bị xóa hoặc mất kết quả vì phiên bản browser. Thời gian cũ thiếu căn cứ ở trạng thái chưa xác minh. Rollback UI giữ nguyên cổng chặn server, không tự bật writer cũ. Đổi lại cơ chế ghi nếu cần là thao tác vận hành riêng có đối soát.

## 10. Ánh xạ yêu cầu và nghiệm thu

Mỗi hàng là trách nhiệm thiết kế cần được kiểm chứng khi triển khai. Các AC chưa được chạy trong giai đoạn này.

| Thiết kế / luồng | FR | BR | AC |
|---|---|---|---|
| 5.1, 5.2 hoạt động/Target/quyền | FR-01, FR-02 | BR-XP-01, BR-XP-02, BR-XP-03, BR-TARGET-01, BR-TARGET-02, BR-RECALL-01 | AC-XP-01, AC-XP-02, AC-XP-03, AC-TARGET-01, AC-TARGET-02, AC-RECALL-01 |
| 5.3 Exam | FR-01 | BR-XP-04 | AC-XP-04 |
| 5.4 thời gian | FR-01, FR-02 | BR-TIME-01, BR-TIME-02, BR-TIME-03 | AC-TIME-01, AC-TIME-02, AC-TIME-03 |
| 5.5 ngày/Freeze | FR-02 | BR-DAY-01, BR-DAY-02, BR-FREEZE-01 | AC-DAY-01, AC-DAY-02, AC-FREEZE-01 |
| 5.6 tiến độ/thành tựu | FR-02, FR-04, FR-05 | BR-LEVEL-01, BR-GOAL-01, BR-GOAL-02, BR-BADGE-01, BR-BADGE-02 | AC-LEVEL-01, AC-GOAL-01, AC-GOAL-02, AC-BADGE-01, AC-BADGE-02, AC-E2E-02 |
| 5.7 cộng đồng | FR-03 | BR-RANK-01, BR-RANK-02, BR-RANK-03, BR-HALL-01, BR-HALL-02 | AC-RANK-01, AC-RANK-02, AC-RANK-03, AC-HALL-01, AC-HALL-02, AC-E2E-03 |
| 5.9 feed/privacy | FR-04 | BR-FEED-01, BR-FEED-02, BR-PRIV-01 | AC-FEED-01, AC-FEED-02, AC-PRIV-01 |
| Thông báo và quota | FR-05 | BR-NOTICE-01, BR-NOTICE-02 | AC-NOTICE-01, AC-NOTICE-02 |
| 5.8, 5.10 và vận hành | FR-06 | BR-ADMIN-01, BR-ADMIN-02, BR-DATA-01, BR-DATA-02, BR-DATA-03 | AC-ADMIN-01, AC-ADMIN-02, AC-DATA-01, AC-DATA-02, AC-DATA-03, AC-REL-01, AC-REL-02, AC-REL-03 |
| UX đọc snapshot | FR-01, FR-02, FR-03 | BR-PRIV-01, BR-NOTICE-01 | AC-E2E-01, AC-E2E-04 |

## 11. Giả định cần kiểm chứng và quyết định chờ duyệt

| Nội dung | Kiểm chứng ở giai đoạn kỹ thuật |
|---|---|
| Schema và cron triển khai | Đối chiếu migration với DB thực, extension/quyền và lịch batch, khả năng retry job |
| Ngữ cảnh nguồn | Kiểm toàn bộ biến thể flashcard, game và practice TOEIC, nơi chốt đáp án, version nội dung và nguồn dấu lộ đáp án có sẵn |
| Lưu kết quả bền vững | Thử lỗi sau source commit, retry mất response, hai thiết bị cùng Target, Game matching revision và autosave/nộp Exam cùng lúc |
| Recall/sửa lỗi | Bằng chứng thực sự có trước lượt, đúng + Again, lỗi nguồn gần nhất và việc không lộ đáp án; luồng thiếu căn cứ dùng trạng thái chưa hỗ trợ đã duyệt |
| Audio/time | Tín hiệu phát nền, khóa màn hình, sleep, tua, mạng yếu, clock lệch; tốc độ checkpoint và hợp khoảng không quá một giây mỗi giây |
| Lịch sử/cutover | Dữ liệu Longest, Freeze và mục tiêu cũ, cascade nguồn, pending qua mốc ra mắt, backup có thể khôi phục |
| Tải và bảo mật | Query plan, account lock nóng, batch chốt kỳ, quyền RPC trực tiếp, cache/avatar/thẻ sau thu hồi |

Người dùng đã duyệt hướng SD-01 đến SD-08. Sáu làm rõ ở bản này chờ review cuối trước phê duyệt chuyển Database Design. PostgreSQL batch/cron giữ ưu tiên, khả năng triển khai thực tế được xác nhận ở giai đoạn kỹ thuật. Nếu cron không khả dụng, bộ gọi lịch cụ thể cần được trình bày trước phát hành.

Bộ nghiệp vụ hiện không có OPEN cản thiết kế. Sau review System Design có thể chuyển sang Database Design để cụ thể hóa nguồn/khóa/index/RLS, sau đó Technical Specification và Implementation Plan. Chưa thực hiện DDL, migration, thử tải, kiểm thử sản phẩm hay chỉnh mã nguồn trong giai đoạn tài liệu này.

Review độc lập cuối đã đối chiếu cả sáu điểm với BR và sơ đồ. Finding về nhánh phiên bản xung đột ở sơ đồ 5.3 đã được sửa và reviewer kiểm tra lại, không còn finding cần xử lý trong phạm vi này. Liên kết file và ID FR/BR/AC đã được kiểm tra tồn tại. Đây là review tài liệu, chưa render Mermaid hoặc kiểm thử hành vi runtime. Bản hoàn thiện sẵn sàng cho người dùng phê duyệt chuyển Database Design.


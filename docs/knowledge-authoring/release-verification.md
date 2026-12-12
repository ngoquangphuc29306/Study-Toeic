# Nghiệm thu Kiến thức TOEIC — 12/12/2026

Nhánh `codex/toeic-knowledge`, base `726b905`. Worktree riêng tại `C:/Users/quang/.codex/worktrees/toeic-knowledge/Study-Toeic`. Không thay nội dung source ở checkout gốc, không push/merge/deploy trong đợt này.

## Phạm vi đã triển khai

- Thư viện 42 bài, tìm không dấu, lọc chủ đề/Part/đọc/yêu thích, URL bộ lọc và quay lại thư viện.
- Reader riêng từng slug, TOC desktop/mobile, Markdown/table, nguồn cuối bài, bài liên quan, light/dark theo token website; menu dùng Navbar và navigation guard sẵn có.
- 237 câu trắc nghiệm chọn/kiểm tra/giải thích/làm lại, không lưu điểm. 20 đề Writing mở có nháp/gợi ý; nháp không tự lưu. Ví dụ text thiếu media có nhãn minh họa.
- API xác thực, kiểm tra origin, giới hạn body 8 KB theo byte và expected-owner precondition trước ghi; DB RLS theo owner, patch từng trường, position CAS.
- Read đánh dấu bằng nút; favorite và resume lưu DB. Resume chờ người tương tác mới ghi, debounce/throttle, giữ version của ý định local khi focus refresh, xử lý explicit conflict và bỏ phản hồi cũ sau đổi account.

## Bằng chứng kiểm thử

Kết quả cuối đã đọc trực tiếp từ các lệnh hoàn tất. Không coi các kiểm thử mô phỏng là bằng chứng đã chạy với Supabase production.

| Check | Kết quả cuối |
|---|---|
| `npm run build` | Exit 0; standalone có `/app/knowledge`, `/app/knowledge/[slug]`, `/api/knowledge/state` |
| Toàn kho, Node 22.23.2, `vitest run --maxWorkers=2` | 221 file đạt, 1 file skip; 1.137 test đạt, 1 skip; 0 lỗi (150,26 giây) |
| Bundle skip mặc định, bật `PHASE_B_BUNDLE_CHECK=1` sau build | 1/1 đạt |
| `vitest run features/toeic-knowledge --maxWorkers=2` | 10 file / 27 test đạt; corpus chạy lại sau cleanup đạt |
| QuickMatch + GameChrome | 4/4 đạt sau regression RED→GREEN |
| ESLint file thêm/sửa, bao gồm QuickMatch test | Exit 0; chỉ cảnh báo `.eslintignore` cũ của repo |
| `tsc --noEmit --incremental false` | Exit 0 |
| `git diff --check` | Không có lỗi whitespace; Git có cảnh báo quy đổi LF→CRLF |

Một lần full suite trước fix QuickMatch có 2 timeout, đã giữ kết quả đó trong diễn giải nguyên nhân bên dưới; không dùng lần PASS cũ để che lần FAIL mới. Lần cuối nêu ở bảng chạy sau fix.

- `knowledge:check`: đủ 42 bài published, 237 câu; JSON/Markdown, references, IDs, anchors, aliases và liên kết bài hợp lệ.
- Corpus integration: các đáp án IPA đã sửa, 9 câu Part 4, 6 câu Part 7, không lộ đáp án trong shared context. Test onboarding dùng template thật thêm bài 43 vào bản sao tạm của 42 bài, đổi tên file vẫn giữ ID/slug; không đưa fixture vào corpus.
- SQL chạy trên PostgreSQL nhúng PGlite: RLS owner A/B/anon, CAS chống expected-version cũ, 8 yêu cầu cạnh tranh chỉ một ACK, bảo toàn favorite/read/position độc lập, rollback transaction. PGlite xếp hàng truy vấn trong một engine; **chưa phải hai kết nối PostgreSQL/Supabase thật**.
- Browser Playwright: mở thật từng reader của 42 bài trong fixture component tách biệt, mobile 390 px không tràn ngang; bài đại diện 320 px, desktop 1440 px, dark; tìm không dấu, chọn/kiểm tra/reset quiz; mở gợi ý Writing. Fixture chỉ nằm trong scratch, không có route bypass auth hoặc mock trong sản phẩm.
- Route Next thật khi signed-out chuyển `/app/knowledge` về login. Đồng bộ production chưa nghiệm thu do migration chưa áp dụng; API local với DB chưa có bảng trả 503 và UI hiển thị chưa đồng bộ.
- Standalone production chạy ở port 3000 không có thư mục nguồn `docs/tai_lieu_toeic` trong artifact: phiên đăng nhập sẵn có vẫn mở thư viện 42 bài và reader Writing 20 khung tự luyện. Quiz Part 4 chọn/kiểm tra/reset đạt trên route thật. Signed-out HTTP: library/reader 307 về login, API 401, không lộ nội dung bài. Quét 115 JS chunks không có câu mẫu kiểm tra từ corpus. Bundle gate `PHASE_B_BUNDLE_CHECK=1` của `/app` đã chạy riêng và đạt.
- Navbar/GameChrome kiểm tra lại điều hướng qua guard. Không đổi CSS global, font, theme, sidebar shell hay layout màn khác; chỉ thêm mục knowledge. So sánh screenshot toàn bộ dashboard/flashcard/game/account chưa thực hiện với phiên đăng nhập thật.

## Kết quả review và quyết định

Một reviewer ngữ cảnh mới đã kiểm tra toàn bộ code/SQL. Các lỗi quan trọng được sửa: bind owner trước ghi, bảo vệ GET snapshot cũ, CAS không tự rebase ý định local, trailing save khi mạng chậm, restore không kéo người đã tương tác, giữ bài khi auth network lỗi, không giả trạng thái trống khi load lỗi, ưu tiên related do tác giả chọn và giới hạn body theo byte. Tests thêm tình huống tái hiện các race chính.

Các quyết định triển khai:

1. User đã cho phép thực hiện, thay cho câu “chưa triển khai” trong plan lịch sử; chi phí nếu hiểu sai là thay đổi code sớm. Làm trong nhánh/worktree riêng để dễ xem và hoàn tác.
2. Giữ snapshot nguồn/references trong Git; references chỉ tham khảo, loại khỏi build/test. Chi phí là dung lượng repo.
3. Chạy test bằng Node 22.23.2 vì Node 24.11 mặc định không đáp ứng jsdom 31. Chi phí là cần chọn đúng runtime khi chạy test trên máy này.
4. Compiler test dùng fixture độc lập trước khi chuyển corpus; sau đó thêm test corpus thật và template 43. Chi phí là fixture đơn lẻ không bảo đảm chất lượng nội dung, đã bổ sung audit và corpus gate.
5. Xác minh DB bằng PGlite cục bộ, không apply thử lên production. Chi phí là còn gate hai connection/device/account thật sau migration.
6. Browser dùng fixture của component thật để kiểm tra nội dung/UI khi không có phiên auth trong trình duyệt tự động; không thêm auth bypass. Chi phí là không thay thế được E2E Supabase thật và so sánh các màn khác bằng phiên đăng nhập.

Sau đó đã xác nhận thêm thư viện/reader/quiz trên standalone bằng phiên đăng nhập sẵn có. Việc này thu hẹp giới hạn kiểm thử render runtime, nhưng không thay thế gate DB đa thiết bị.
7. RLS/CAS có thể tạo một row mặc định khi lần ghi position đầu có expected version khác 0. Giữ hành vi này: không ghi đè position, không làm bài thành đã đọc/yêu thích; chi phí là một row owner rỗng có thể tồn tại.
8. Chốt tracing root đúng project để standalone worktree không dùng lockfile ngoài repo; loại scratch/artifact khỏi typecheck/test. Chi phí là dependency/tài nguyên ngoài project cần được khai báo lại nếu tương lai dùng chúng.

Minor chưa xử lý trong đợt review: chrome có landmark main lồng, TOC sticky offset chưa tính đủ shared header; thông báo anchor bị mất còn dùng prefix của restore thành công; thẻ đọc tiếp hiển thị ID đã tách dấu gạch thay cho tên mục và nút ẩn có thể hiện lại sau khi đi vào bài/quay lại. Các điểm này không chặn nội dung, auth hay lưu trạng thái nhưng cần polish trước khi chốt UI cuối cùng.

## Sửa hai test QuickMatch theo yêu cầu bổ sung

Lần toàn suite có hai timeout 5 giây tại `QuickMatchPage.test.tsx`. Root cause: mock `useRouter()` trả object mới mỗi render, làm đổi callback dependency và lặp join effect. Thêm assertion một lần join đã tái hiện lỗi: 346 và 96 lần gọi. Giữ một router mock ổn định làm hai assertion và toàn nhóm QuickMatch/GameChrome đạt (4/4). Chỉ sửa test; không đổi luồng game production hoặc tăng timeout để che lỗi. Lint file test đạt.

## Gate phát hành còn lại

1. Apply `supabase/migrations/20261212010000_toeic_knowledge_user_state.sql` vào môi trường được chọn trước frontend. Không reset DB.
2. Hai browser/device cùng account và hai account khác nhau: read/favorite sau open/focus, resume và position conflict, sign-out lúc request pending, offline/retry; kiểm chứng cả session thực và Postgres nhiều connection.
3. Nếu rollback frontend: giữ bảng/state; sửa schema bằng migration bù. Nội dung cập nhật qua Git theo README.

Audit chuyên môn và giới hạn xác minh nằm trong [editorial-audit.md](editorial-audit.md).

## Supabase: đã áp dụng và xác minh

Sau khi người dùng yêu cầu đưa migration lên, đã triển khai đúng project website kết nối: `ToeicProject-dev` (`inqaojzmwmmpvlvhrvoq`). CLI 3.6.0 dry-run xác nhận chỉ một file pending; push áp dụng `20261212010000_toeic_knowledge_user_state.sql` thành công. Dry-run sau push trả up-to-date, không còn migration pending.

Schema thực: đúng một migration history record; RLS bật; policy owner có USING/WITH CHECK; RPC SECURITY INVOKER; authenticated có quyền cần thiết; anon không đọc bảng/gọi RPC. Transaction trên DB thật đã kiểm tra favorite, manual read/unread, bảo toàn từng trường, stale position CAS, chặn đọc/update khác owner và chặn anon, sau đó ROLLBACK; xác nhận không còn row thử. Script tái chạy: `supabase/tests/toeic_knowledge_migration_verification.sql`. Security advisors không nêu bảng/hàm knowledge.

Trên local dùng DB Supabase thật, API `/api/knowledge/state` đã trả 200 và thư viện hiện “Đã đồng bộ”. Gate apply migration ở phần trên đã hoàn thành; kiểm tra đồng thời hai kết nối/thiết bị và các minor UI còn là mục nghiệm thu riêng.

## Điều chỉnh thư viện theo phản hồi UI

Mỗi bài là một thẻ riêng có viền, bo góc và khoảng cách 12 px. Cả bốn mục Tất cả / Yêu thích / Chưa đọc / Đã đọc đều chia theo chủ đề, giữ thứ tự category hiện tại, hiện số bài của từng nhóm sau lọc và bỏ nhóm rỗng. Dùng design token sẵn có, không sửa CSS toàn cục. Kiểm tra browser mobile: nhóm Chưa đọc đủ 42 bài trong 8 chủ đề, không tràn ngang; dark card dùng đúng màu surface hiện tại. Test hồi quy knowledge, QuickMatch/GameChrome và Navbar: 13 file, 42 test đạt; lint hai file UI/test đạt.

Build production sau thay đổi UI đạt (bao gồm kiểm tra TypeScript và kiểm tra/generate đủ 42 bài, 237 câu quiz).

# Thiết kế khu Kiến thức TOEIC

Ngày: 2026-12-12. Trạng thái: thiết kế kèm kế hoạch để chủ sản phẩm review; chưa triển khai.

## 1. Các yêu cầu đã được chủ sản phẩm chốt

- Xuất bản đủ 42 bài từ `docs/tai_lieu_toeic/` trong lần phát hành đầu.
- Có mục riêng “Kiến thức TOEIC” trong menu; chỉ người đăng nhập được truy cập.
- Nội dung do chủ sản phẩm tự biên soạn. Cho phép chuẩn hóa, biên tập và sửa chuyên môn sau khi kiểm chứng; báo lại những sửa đổi đáng kể.
- Bài tập trắc nghiệm: chọn đáp án → kiểm tra → xem giải thích → làm lại. Không lưu lịch sử điểm.
- Script và mô tả tranh giữ ở dạng minh họa, ghi rõ chưa có audio/ảnh thi thực tế.
- Người học tự bấm “Đánh dấu đã đọc”; hệ thống tự lưu vị trí đọc tiếp.
- Yêu thích, đã đọc và vị trí đọc đồng bộ giữa thiết bị; cho phép thêm bảng DB.
- Cập nhật bằng Markdown trong repo, không xây màn quản trị upload/soạn bài.
- Chỉ lập thiết kế và kế hoạch trong lượt hiện tại; không sửa code hay áp dụng migration.

## 2. Các quyết định kỹ thuật đề xuất

### Nguồn nội dung và xuất bản

Giữ `docs/tai_lieu_toeic/` làm nguồn chính, một file tương ứng một trang bài học: đủ 42 trang ở lần đầu. Giữ các bài chồng lấn nhưng phân biệt mục tiêu, độ sâu, dùng liên kết bài liên quan; không gộp thành ít hơn 42 trang. Biên tập trực tiếp nguồn chỉ ở giai đoạn triển khai, sau khi lưu baseline bằng Git hoặc bản sao không nằm trong thư mục xuất bản.

Markdown + YAML frontmatter + fenced block JSON `toeic-quiz`. Không dùng MDX thực thi JSX. Generator kiểm tra toàn bộ corpus và tạo JSON server-only; không đưa Markdown, manifest hay đáp án vào `public/`. Thêm/sửa bài theo mẫu không đòi sửa route/component/danh sách thủ công. Bài `draft` không xuất hiện ở thư viện hoặc route công khai của ứng dụng.

Các cách đã cân nhắc: dữ liệu TypeScript thuận tiện khi ít bài nhưng không phù hợp 42 Markdown có sẵn; DB/CMS thuận tiện xuất bản độc lập nhưng tăng vận hành; Markdown trong repo được người dùng chọn vì dễ quản lý và theo dõi thay đổi. Chấp nhận rằng thay đổi nội dung cần deploy.

### Metadata và định danh

- `id`: bất biến, ASCII kebab-case, 3–100 ký tự; khóa để lưu trạng thái, không phụ thuộc đường dẫn.
- `slug`: duy nhất, mặc định giữ tên file hiện tại; `aliases`: các slug cũ, không trùng slug hoặc alias khác.
- `title`, `description`, `category`, `kind`, `exam`, `parts`, `skills`, `level`, `order`, `estimated_minutes`.
- `status: draft | published`; `revision`: số nguyên >= 1; `content_origin: original` cho nội dung chủ sản phẩm.
- `related_lessons`, `prerequisites`: mảng article ID đã tồn tại. Không cho tự tham chiếu/cycle prerequisites.
- `sources`: mảng `{title,url,checked_at}`; `last_verified_at` dùng ngày ISO. Không bịa nguồn; URL là nguồn thực sự đã đối chiếu.
- Categories: `exam-overview`, `roadmap`, `study-method`, `listening`, `reading`, `grammar`, `vocabulary`, `speaking-writing`.
- Kinds: `overview`, `part-guide`, `concept`, `study-method`, `roadmap`, `reference`.
- Exams: `toeic-lr`, `toeic-sw`, `both`; levels: `foundation`, `intermediate`, `advanced`, `all`.
- `parts` chỉ chỉ Part 1–7 của L&R; bài chỉ S&W để `[]`, tránh trộn Part 2 Listening với Writing.

Mục H2/H3 có marker cuối heading `{#section-id}`; ID ASCII ổn định, duy nhất trong bài. Renderer bỏ marker khỏi chữ hiển thị và dùng làm anchor. Đổi tiêu đề mục vẫn giữ ID. Bài cập nhật lớn tăng revision, đánh dấu “Có cập nhật” nếu revision lớn hơn revision lúc đã đọc; không tự xóa trạng thái đã đọc.

### Nội dung và bài tập

Giữ bảng GFM, quote, danh sách, inline code. Chuẩn hóa `$\\rightarrow$`, `$\\neq$` thành Unicode và `<br>`/`&nbsp;` thành định dạng phù hợp. `<details>` cũ chứa đáp án chuyển sang quiz; phần khác chuyển thành Markdown thuần. Không bật raw HTML/JSX; không thêm MathJax/KaTeX cho các ký hiệu đơn giản.

Quiz block gồm `id`, `instruction`, `contextMarkdown?`, `questions[]`. Question: `id`, `promptMarkdown`, `options: {id,text}[]`, `answerId`, `explanationMarkdown`. Một đáp án đúng, 2–4 lựa chọn; ID option ổn định, giữ thứ tự tác giả. Context dùng chung cho nhóm câu, giữ hội thoại và bảng biểu. Không chia các câu chung passage thành quiz độc lập mất ngữ cảnh.

Mỗi câu có nút kiểm tra và làm lại; có thể làm lại cả nhóm. Trước kiểm tra, đáp án và lời giải chưa hiển thị/không nằm trong accessibility tree; đây không phải kỳ thi bảo mật vì bài học có đáp án trong dữ liệu trang. Không ghi lựa chọn, điểm, lịch sử quiz lên DB hoặc localStorage; tải lại/đổi bài reset quiz. Tự luận/nói/viết và bài phân tích câu vẫn là tự luyện, mở gợi ý/bài mẫu bằng nút riêng, không giả vờ tự chấm.

Các phần thiếu media có nhãn “Ví dụ minh họa bằng văn bản — chưa có audio/ảnh thực tế”. Không tạo nút phát giả, không tự sinh giọng đọc, không lấy media từ đề ETS để lấp chỗ trống.

### UI và quyền truy cập

- `/app/knowledge`: tìm theo tiêu đề, mô tả, keyword kỹ năng; lọc nhóm, Part L&R, yêu thích, đã đọc/chưa đọc. Tìm kiếm không dấu, không cần dịch vụ search.
- Thẻ “Đọc tiếp”: bài có vị trí đã lưu gần nhất; mở bài đúng mục. Không lấy thời điểm bấm yêu thích làm lần đọc gần nhất.
- `/app/knowledge/[slug]`: breadcrumb, mô tả/thời gian đọc, mục lục H2/H3, bài tập inline, yêu thích, đánh dấu đã đọc/bỏ đánh dấu, bài liên quan.
- Desktop có mục lục sticky; mobile mục lục thu gọn, bảng cuộn ngang nội bộ, không tràn toàn trang. Dùng design tokens sáng/tối hiện tại.
- “Đã đọc” cho bấm bất kỳ lúc nào, có thể bỏ đánh dấu; không phụ thuộc quiz hoặc cuộn hết bài.
- Menu sidebar và mobile drawer có link riêng; giữ bốn bottom tabs hiện tại. Từ game phải qua `onNavigate` để giữ leave guard. Không thêm tab SPA giả `/app?tab=knowledge`.
- Route/layout xác thực server bằng Supabase; middleware vẫn bảo vệ `/app`. Không dùng gate gamification `personalPreviewAccess` vì kiến thức dành cho mọi tài khoản đăng nhập.
- Đề xuất chỉ thư viện riêng ở bản đầu, chưa gắn panel vào từng câu TOEIC, chưa tự tạo bài luyện đề/game hoặc hệ XP.

### Dữ liệu người học

Một bảng `public.toeic_knowledge_user_state`, khóa `(user_id, article_id)`:

| Cột | Kiểu/ý nghĩa |
|---|---|
| user_id | UUID FK auth.users ON DELETE CASCADE |
| article_id | text, ID ổn định, check độ dài/format |
| is_favorite | boolean NOT NULL DEFAULT false |
| read_at | timestamptz nullable; chỉ thay đổi do thao tác người dùng |
| read_revision | integer nullable; phiên bản đã xác nhận đọc |
| section_id | text nullable; mục đọc gần nhất |
| position_revision | integer nullable; phiên bản bài ở lần lưu vị trí |
| position_version | bigint NOT NULL DEFAULT 0; optimistic concurrency |
| position_saved_at | timestamptz nullable; server time |
| updated_at | timestamptz NOT NULL DEFAULT now() |

Không FK đến catalog vì catalog nằm trong repo. Endpoint chỉ chấp nhận ID đã published; bản ghi orphan do bài bị bỏ xuất bản không hiển thị nhưng được giữ để tránh mất dữ liệu nếu khôi phục.

RLS cho SELECT/INSERT/UPDATE đúng `auth.uid()`; anon không có quyền; không cần DELETE cho UI bản đầu. Không dùng service-role trên client. SQL function patch đúng một nhóm trường: `favorite`, `read`, `position`, upsert nguyên tử và khóa hàng. Vị trí dùng expected `position_version`; mismatch trả conflict và không ghi đè. Favorite/read gửi giá trị explicit, không dùng toggle dựa trên snapshot cũ. Các thao tác khác nhóm không ghi đè nhau.

API `/api/knowledge/state`: GET trả trạng thái của user hiện tại cho catalog published; POST patch một article/action. Server xác thực, kiểm tra ID, revision và anchor từ catalog, bounds/type và origin cho POST; user ID lấy từ auth, không nhận từ body. Không cache response trạng thái giữa user. SQL RPC là authenticated SECURITY INVOKER, RLS vẫn áp dụng; grant tối thiểu. POST position có conflict 409; các request thành công trả state chuẩn từ DB.

### Đọc tiếp và đồng bộ

Observer chọn mục gần đường đọc dưới sticky header; debounce 1.5 giây, tối đa một lần ghi/10 giây khi mục đổi, flush tốt nhất khi rời bài/chuyển tab. Không ghi ngay lúc mount/khôi phục; chỉ bắt đầu sau tương tác đọc/scroll của người dùng. Chỉ ghi khi document visible và dirty. Không hứa flush lúc đóng trình duyệt luôn thành công; mất tối đa phần đọc từ lần lưu thành công gần nhất.

Mở lại bài: dùng URL hash hợp lệ trước, nếu không thì vị trí DB; chỉ khôi phục một lần sau hydration/layout. Anchor không còn tồn tại: mở đầu bài và thông báo nhẹ, không xóa trạng thái khác. Font/layout đổi không làm tự cuộn lại. Khi focus/online trở lại, refresh state nhưng không tự kéo người đang đọc sang vị trí mới từ thiết bị khác.

Hai thiết bị cùng đọc: CAS position bảo vệ snapshot cũ; conflict giữ vị trí local đang đọc, hiển thị có bản lưu mới và lựa chọn rõ “Lưu vị trí hiện tại”/giữ bản từ thiết bị khác. Chỉ thao tác chủ động mới rebase version và lưu; không retry ghi đè vô hạn. Favorite/read nhóm riêng: thao tác explicit được DB xử lý sau cùng có hiệu lực; hook serialize cùng nhóm và không để response cũ ghi đè UI mới.

Lỗi mạng không xóa vị trí/đánh dấu DB. UI thông báo chưa đồng bộ, retry hữu hạn khi kết nối lại nếu còn cùng owner. Không replay request của owner A sau khi đổi sang B. Pending write trong memory; bản đầu không hỗ trợ offline đầy đủ/realtime liên tục.

## 3. Rà soát chuyên môn và bảo toàn nội dung

42 file hiện có, 21 có frontmatter, 21 chưa; chưa có URL nguồn trong corpus được khảo sát. Báo cáo riêng ghi cho từng bài: baseline, thay đổi, căn cứ kiểm chứng, số quiz, trạng thái nguồn/media. Kiểm tra đủ 42/42 trước release. Không xem xác nhận “tự viết” là bằng chứng nội dung luôn chính xác.

Ưu tiên đối chiếu thông tin thời gian/format thi, S&W/CEFR, lệ phí/thủ tục, ước lượng điểm, quy tắc ngữ pháp và những mẹo “luôn/chắc chắn/không cần dịch”. Khi không xác minh được con số/phát biểu, sửa thành giới hạn có căn cứ hoặc bỏ chi tiết đó, ghi trong báo cáo; vẫn giữ bài thay vì loại bài khỏi phạm vi. Ví dụ kiểm tra: lời khuyên về `is being` với tranh không người, loại Yes/No máy móc ở Part 2, mốc thời gian theo số câu, phép đếm liên từ/động từ, quy tắc rút gọn mệnh đề.

Nguồn ưu tiên để đối chiếu: ETS/IIBC/IIG cho kỳ thi tại Việt Nam; British Council/Cambridge cho ngữ pháp. Không sao chép câu hỏi hoặc tài nguyên được bảo hộ vào corpus. Tài liệu của chủ sản phẩm giữ `content_origin: original`, dẫn nguồn kiểm chứng như references.

## 4. Phạm vi không bao gồm

Không CMS, AI chat/chấm bài, audio/ảnh mới, đồng bộ điểm quiz, XP/badge, khóa học ép thứ tự, panel trong workspace đề, kế hoạch ôn tự động, push notification hay SEO public. Không xóa/chỉnh các thay đổi local ngoài nhiệm vụ.

## 5. Tiêu chí chấp nhận

42 bài published và truy cập được sau đăng nhập; nội dung không bị bỏ mất do parser; các bài trùng có mục tiêu rõ; quiz có đủ context/đáp án/giải thích; tự luận vẫn tự luyện; UI sáng/tối/mobile đọc được; chỉ thao tác manual đổi đã đọc; đọc tiếp và favorite/read hoạt động qua hai thiết bị; RLS và auth ngăn cross-user; thêm bài thứ 43 theo template không sửa code; docs hướng dẫn cập nhật, báo cáo biên tập và kiểm chứng hoàn tất.

## 6. Tham khảo thư viện cho người triển khai

- https://github.com/remarkjs/react-markdown — Markdown sang React, không thực thi MDX.
- https://github.com/remarkjs/remark-gfm — bảng/list/strikethrough GFM.
- https://eemeli.org/yaml/ — YAML frontmatter; dùng parse strict, không silently chấp nhận tài liệu lỗi.
- Dự kiến thêm `react-markdown`, `remark-gfm`, `yaml`, `unified`, `remark-parse`; chọn phiên bản tương thích React 19/Node của repo và khóa bằng lockfile tại lúc triển khai. Kiểm tra tài liệu phiên bản trước cài, không tự nâng Next major.

## 7. Mẫu UI/UX đã được chủ sản phẩm chốt

Chủ sản phẩm gửi chín ảnh và xác nhận rất hài lòng. Các ảnh là chuẩn tham chiếu thị giác cho triển khai, không thiết kế lại theo phong cách khác. Xác nhận này không phải yêu cầu bắt đầu sửa code.

Tham chiếu hiện có trên máy (cần lưu bản bền vững trong tài liệu feature khi bắt đầu triển khai):

- `C:/Users/quang/Downloads/r2-desktop-library.png`: chuẩn bố cục thư viện desktop.
- `C:/Users/quang/Downloads/r2-mobile-library.png`: chuẩn thư viện mobile.
- `C:/Users/quang/Downloads/r1-desktop-reader.png`: chuẩn trang đọc desktop.
- `C:/Users/quang/Downloads/r1-mobile-reader.png`: chuẩn trang đọc mobile.
- `C:/Users/quang/Downloads/r2-desktop-reader-quiz.png`: chuẩn trắc nghiệm và phản hồi.
- `C:/Users/quang/Downloads/r1-desktop-dark-quiz.png`: chuẩn dark mode và tự luyện viết.
- `C:/Users/quang/Downloads/r1-desktop-library.png`: tham chiếu bổ sung.
- Hai ảnh clipboard trong tin nhắn xác nhận: trạng thái mở dropdown chủ đề và phần thi, có nhóm L&R, S&W và kiến thức chung.

### Những đặc điểm phải giữ

- Nền sáng ấm, sidebar trung tính, accent hồng trầm; dark mode nền tối ấm, không đổi thành xanh hoặc gradient đậm.
- Thư viện dùng danh sách hàng ngang có divider trong một khung, không đổi thành lưới card nhiều cột. Trên mobile từng bài trình bày gọn trong card tương ứng.
- Khối Đọc tiếp nằm trước thanh tìm kiếm; desktop CTA bên phải, mobile CTA xuống dưới. Search + hai dropdown chủ đề/phần thi; segmented tabs Tất cả/Yêu thích/Chưa đọc/Đã đọc có số lượng, bên cạnh là số kết quả.
- Bộ lọc phần thi giữ nhóm Listening & Reading (Part 1–7), Speaking & Writing riêng và kiến thức chung. Lọc S&W dựa trên exam/skills; không diễn giải Part của S&W thành Part 1–7 L&R. Không chỉ có nhãn S&W nhưng không có hành vi lọc.
- Trang đọc có breadcrumb/back và trạng thái lưu phía trên, metadata và tiêu đề rõ, nút đánh dấu đã đọc/yêu thích, đường phân cách, nội dung dễ đọc và TOC bên phải. Mobile TOC thu gọn nằm trước nội dung.
- Heading đang đọc trong TOC có nền hồng nhạt; bảng, ví dụ, callout và quiz có phân cấp rõ. Quiz đáp án từng hàng, ký hiệu A/B/C/D, kiểm tra/làm lại và giải thích có icon + chữ; giữ context các câu cùng nhóm.
- Bài tự luyện có nút mở/ẩn gợi ý và bài mẫu. Nếu dùng ô viết nháp như ảnh thì chỉ giữ trong memory của bài đang mở, ghi rõ không tự lưu/không tự chấm.
- Thông báo đã đưa về mục đang đọc có thể đóng, không gây auto-scroll lặp lại. Nút × của Đọc tiếp chỉ ẩn card trong phiên hiện tại, không xóa vị trí DB hay trạng thái đã đọc/yêu thích.

### Phân biệt mẫu UI với dữ liệu thực

Giữ mẫu giao diện, nhưng tiêu đề/nội dung bài lấy từ 42 Markdown thực tế; không thay corpus bằng 42 bài demo trong prototype. Số lượng favorite/read, người dùng, mục tiêu, nhãn cập nhật và “Đã đồng bộ” lấy từ dữ liệu thật, không hardcode mẫu. Sidebar dùng component điều hướng chung của app, không tạo bản sao riêng khiến các màn khác lệch hành vi. Phông chữ/kích thước cần đối chiếu mã nguồn prototype nếu có, không khẳng định nhận diện chính xác chỉ từ ảnh.

Không đưa “Mô phỏng trạng thái”, “Khôi phục dữ liệu mẫu”, avatar/tên demo hoặc chỉ báo dev Next.js vào sản phẩm. Các control thử loading/error chỉ ở fixture/test. Mọi khác biệt cần thiết cho accessibility hoặc tích hợp được ghi trong release report; không đổi bố cục đã được chốt nếu chưa có lý do cụ thể.

## 8. Ranh giới tích hợp mã prototype và design token (chủ sản phẩm bổ sung)

Nguồn tham khảo là `references/` trong repo. Chủ sản phẩm yêu cầu chỉ tham khảo chức năng Kiến thức TOEIC, không thay toàn bộ website, và thiết kế phải đồng bộ với phong cách/design token hiện có. Yêu cầu này ưu tiên hơn việc tái hiện nguyên giá trị màu/font của ảnh tại section 7: giữ layout, phân cấp và tương tác đã chốt; dùng theme app làm chuẩn màu và typography, kể cả dark mode.

| Nguồn prototype đã kiểm tra | Cách dùng khi triển khai |
|---|---|
| `references/components/LibraryView.tsx` | Tham khảo bố cục, filter, segmented counts, list và Đọc tiếp; chuyển props và style sang catalog/state thật + token app |
| `references/components/ArticleReaderView.tsx` | Tham khảo reader/TOC/restore notice, không copy state/observer khi chưa đối chiếu concurrency và restore-once trong spec |
| `references/components/ArticleExercises.tsx` | Tham khảo trình bày, lựa chọn/kiểm tra/reset/self-check; nối contract Markdown đã chuẩn hóa |
| `references/components/SyncStatusControl.tsx` | Giữ ngôn ngữ phản hồi trạng thái; dùng ACK/error thật, bỏ tooltip mô phỏng và màu hex |
| `references/components/AppShell.tsx` | Chỉ tham khảo; KHÔNG thay Navbar/sidebar/header/profile/theme toàn app bằng shell prototype |
| `references/components/KnowledgeWorkspace.tsx` | Không đưa wrapper này vào app: có theme riêng, simulated sync, localStorage và catalog demo |
| `references/lib/knowledge-data.ts` | Chỉ dữ liệu demo, không làm nguồn 42 bài hoặc danh tính người dùng thật |
| `references/lib/knowledge-logic.ts`, `knowledge-logic.test.ts` | Tham khảo normalize/search/filter/quiz behavior; chuyển test phù hợp vào feature và dùng contract production, không import trực tiếp từ references |

### Bảng chuyển token

Nguồn chuẩn là `app/globals.css`, component trong `components/ui/`, `components/ThemeToggle.tsx` và `lib/theme/theme.ts`.

| Vai trò | Token/class app cần dùng |
|---|---|
| Nền trang, nền phụ | `bg-canvas`, `bg-canvas-2` |
| Panel/card/input | `bg-surface`, `border-line` |
| Chữ chính/phụ | `text-ink`, `text-ink-2` |
| Chữ mờ | `text-ink-3` chỉ trên nền phù hợp, theo giới hạn contrast đã ghi trong globals |
| CTA | `bg-accent`, `hover:bg-accent-hover`, `text-on-accent` |
| Chữ nhấn, active tab/TOC | `text-accent-text`, `bg-tint`, `bg-tint-2` |
| Thành công, đúng/đồng bộ | `bg-ok-bg`, `text-ok-text` |
| Sai/lỗi | `bg-rose-bg`, `text-rose-fg` |
| Cảnh báo/cập nhật | `bg-no-bg`, `text-no-text` |
| Focus | `focus-visible:ring-accent` và pattern có sẵn |
| Sidebar, shadow, font | Component/token và font kế thừa hiện có; không dựng theme/font system thứ hai |

Không dùng `*-dot` cho chữ phản hồi. Không thay biến `:root`, palette global, font toàn site hoặc cơ chế theme để giống prototype. Không dùng `document.documentElement.classList.add('dark')` hay theme key `easytoeic_theme_v1`; dùng ThemeToggle và `data-theme` hiện tại. CSS bổ sung nếu cần chỉ scoped `.knowledge-*`; không override global `button`, `table`, `h1`...

Không import runtime từ `references/`; không thêm `@source ../references` vào Tailwind. Tại thời điểm kiểm tra, TypeScript include `**/*.ts(x)` và Vitest include tests toàn repo chưa loại `references/`, còn prototype có import alias trỏ tới module không thuộc app thật. Khi triển khai cần thêm phạm vi exclude cho references trong TypeScript/Vitest/ESLint để giữ đây là tài liệu tham khảo; không sửa app/lib toàn cục để thỏa imports của prototype. Giữ file reference nguyên trạng.

Nghiệm thu thêm: không route/component production nào import references; chuyển trang kiến thức sang các màn khác giữ nguyên theme/profile/sidebar; các màn dashboard, flashcard, game, account không thay layout/font/màu do CSS feature rò rỉ. Kiểm tra sáng/tối theo theme thật, không theo localStorage giả của prototype.

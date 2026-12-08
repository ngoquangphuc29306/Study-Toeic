# Báo cáo Game: Xây câu, thanh điều hướng, tốc độ quay về sảnh và avatar

Ngày: **08/12/2026 — giờ Việt Nam**. Nhánh đã tạo: **`hottfix/game-data-navigation`**, từ `main`.

**Phạm vi lần này: điều tra và báo cáo. Chưa sửa code chức năng, chưa cập nhật học liệu, chưa chạy migration, chưa commit/push.** Các thay đổi skill có sẵn được giữ nguyên.

## 1. Kết luận chính

| Vấn đề | Nguyên nhân đã kiểm tra | Hướng sửa đề xuất |
|---|---|---|
| Xây câu báo thiếu dữ liệu | Có 9.019 ứng viên, nhưng 0 mục có đủ `chunks`/`orders`, 0 mục được duyệt và 0 câu trong kho chơi | Chuẩn bị dữ liệu câu chơi, bổ sung cho 30 đề và nối vào hàng đợi đồng bộ hiện có |
| Trang Game con thiếu navbar | Navbar thuộc `app/app/page.tsx`; layout `/app` chỉ chứa bộ nhận lời mời và nội dung con | Dùng layout chung cho cây route Game, giữ nguyên URL các trang con |
| Về sảnh bị chờ | Các link đưa về `/app?tab=games`, dựng lại trang chính và chờ tải dữ liệu từ vựng/SRS trước khi hiện Game | Cho `/app/games` là sảnh thật, dùng lớp giao diện nhẹ, bỏ sự phụ thuộc của Game vào bộ tải toàn ứng dụng |
| Avatar xuất hiện muộn | Phải tải bảng → ký URL → tải ảnh gốc lớn; chưa có cache URL dùng chung qua các màn | Thu nhỏ ảnh, giữ URL còn hạn, dùng lại kết quả ký và tải ảnh |

## 2. Bằng chứng và điều kiện đo

- Đọc trực tiếp database `ToeicProject-dev` bằng truy vấn **chỉ đọc**.
- Rà source, route, layout, bộ tải dữ liệu và dịch vụ ký avatar.
- Dùng phiên người dùng đăng nhập trong trình duyệt kiểm thử, chỉ điều hướng giữa các trang đọc.
- Chrome 152, Windows, viewport **1920×945**, DPR 1; local Next.js **15.5.29 dev**. Không cấu hình giới hạn mạng hoặc CPU.
- Đo các lượt lặp lại sau khi route đã được biên dịch. Đây là số liệu lab local; chưa phải số liệu production hay trải nghiệm tổng hợp của mọi người dùng.
- Local ban đầu biên dịch lại liên tục và đôi lúc trả 500 `Unexpected end of JSON input`. Tạm khởi động server bằng biến môi trường có sẵn `DISABLE_HMR=true` để ổn định phép đo; không sửa file cấu hình. Chưa xác định file nào gây lặp biên dịch.
- Hai bộ test Xây câu hiện có chạy đạt **5/5 test**. Các test xác nhận hành vi mảnh/câu bằng dữ liệu dựng sẵn, không xác nhận database có câu để chơi.

Số liệu chi tiết ở `2026-12-08-game-audit-measurements.json`. Không lưu token, tên người dùng hoặc nội dung từ vựng vào tệp số đo.

## 3. Xây câu: có nguồn nhưng chưa có dữ liệu câu chơi

### 3.1. Số đếm thực tế

| Chỉ số | Kết quả |
|---|---:|
| Mục `sentence` trong kho trung gian | 9.019 |
| Đang chờ duyệt (`pending`) | 9.019 |
| Có cả `chunks` và `orders` | 0 |
| Đã duyệt (`approved`) | 0 |
| Câu Xây câu dùng được trong `game_content.eligible` | 0 |

| Bộ ETS | Số đề | Ứng viên liên kết với bộ | Ít nhất ở một đề | Ít nhất câu ngắn 5–18 từ ở một đề |
|---|---:|---:|---:|---:|
| 2023 | 10 | 2.490 | 204 | 160 |
| 2024 | 10 | 3.005 | 246 | 194 |
| 2026 | 10 | 3.813 | 386 | 298 |

Ứng viên liên kết có thể trùng giữa các bộ; không cộng ba dòng để suy ra tổng duy nhất. Bộ lọc 5–18 từ là kiểm tra hình thức, chưa chứng minh mọi câu đều có cách xếp rõ ràng.

### 3.2. Vì sao không thể chơi

`game_content.link_sentences` trích văn bản và lưu dạng `{text: ...}` với trạng thái chờ duyệt. Chưa có bước tự chia thành mảnh và lưu danh sách thứ tự hợp lệ cho Xây câu.

Bộ tạo ván cần dữ liệu kiểu:

```json
{
  "chunks": ["The manager", "approved", "the revised schedule."],
  "orders": [[0, 1, 2]]
}
```

`game_content.curated` kiểm tra các mảnh phải ghép lại được câu gốc. Chỉ mục đã duyệt mới vào kho chơi. Giao diện lại đang cho bấm Tự luyện với mức 6/12/18/24, nên mức thấp nhất cũng thất bại khi kho có 0 câu.

Các helper trong `etsSentences.ts` chủ yếu xử lý ID mảnh, ghép câu để hiển thị và so với các thứ tự đã cho; chúng chưa phải luồng chuẩn bị học liệu từ ETS. Dấu hoàn tất Phase 11 trong plan hiện chưa phản ánh đủ phần dữ liệu vận hành.

### 3.3. Đề xuất sửa

1. Chọn câu nguồn hoàn chỉnh, vừa độ dài, không lẫn nhãn người nói, chỗ trống đề thi hoặc đoạn văn bị cắt.
2. Chia thành các mảnh giữ cụm có nghĩa; gán ID riêng cho từng mảnh, kể cả mảnh cùng chữ.
3. Kiểm tra ghép lại đúng câu gốc và tồn tại cách xáo chưa giải sẵn. Câu có nhiều cách xếp đúng cần lưu các cách đó hoặc tiếp tục chờ duyệt.
4. Bổ sung trước ít nhất 24 câu hợp lệ cho từng đề trong 30 đề; kiểm tra cả bốn mức 6/12/18/24.
5. Dùng trigger/hàng đợi đồng bộ hiện có khi đề được thêm, sửa hoặc phát hành. Chuẩn bị dữ liệu trước khi cho chơi; không phụ thuộc một danh sách ID viết tay hay bắt đầu đồng hồ lúc còn chờ chuẩn bị.
6. Giữ kiểm tra phiên bản/nguồn còn hoạt động, tránh khôi phục mục bị ẩn và tránh tác động lịch sử làm bài.

## 4. Navbar: cần dùng chung phần khung, vẫn giữ route

### 4.1. Cấu trúc hiện tại

`app/app/layout.tsx` chỉ dựng `InvitationListener` và `children`. Navbar nằm trong phần trả về của trang `/app`. Vì vậy, các trang riêng dưới `/app/games/...` không thừa hưởng navbar đó.

| Màn hình | Route hiện tại | Kết quả kiểm tra |
|---|---|---|
| Sảnh | `/app?tab=games`; `/app/games` chuyển về URL này | Có navbar của trang chính |
| Lịch sử | `/app/games/history` | Không có navbar |
| Bảng tuần | `/app/games/leaderboard` | Không có navbar |
| So tài | `/app/games/match/[kind]?length=...` | Route riêng, không dùng navbar chung |
| Phòng bạn bè | `/app/games/room/[code]` | Route riêng, không dùng navbar chung |
| Tự luyện/đang chơi | `/app/games/play/[id]` | Route riêng, không dùng navbar chung |
| Kết quả và xem lại | Cũng nằm trong `/app/games/play/[id]` | Cùng khung `GameShell` |
| Kiểm duyệt | `/app/games/moderation` | Route riêng, không dùng navbar chung |

Đã kiểm tra trực tiếp DOM của lịch sử và bảng tuần: không có phần tử `nav`. Ở sảnh có navbar gồm vùng điều hướng desktop và mobile.

### 4.2. Đề xuất sửa

- Tạo lớp giao diện chung trong cây `/app/games` chứa Navbar hiện có, vùng nội dung và trạng thái tab Game.
- Các URL history, leaderboard, match, room, play và moderation giữ nguyên. Kết quả vẫn gắn với ID ván hiện có.
- Navbar cần thông tin tài khoản/streak nhẹ, không chờ toàn bộ collection/từ vựng/SRS.
- Dùng chung profile và trạng thái đăng nhập theo người dùng; tránh dựng hai navbar hoặc hai bộ nhận lời mời khi chuyển giữa sảnh nhúng và route riêng.
- Đưa `/app/games` thành trang sảnh thực sự. Hỗ trợ URL cũ `/app?tab=games` để liên kết cũ vẫn dùng được.
- Khi đang chơi, bấm tab khác phải đi qua xác nhận rời ván; rời phòng/so tài phải dọn trạng thái tương ứng. Trang thi thử hiện có vẫn giữ giao diện riêng của nó.

## 5. Tốc độ về sảnh: đang tải lại dữ liệu không phục vụ màn Game

### 5.1. Số đo phiên thật

Từ lúc bấm **Sảnh Game** đến khi tiêu đề sảnh hiện:

| Luồng | Lượt 1 | Lượt 2 | Lượt 3 | Trung vị |
|---|---:|---:|---:|---:|
| Lịch sử → sảnh | 868 ms | 1.431 ms | 875 ms | **875 ms** |
| Bảng tuần → sảnh | 972 ms | 1.865 ms | 857 ms | **972 ms** |

Trong cửa sổ đo của mỗi lượt có **14–15 request REST** và **2–3 request liên quan `/app`**. Các lượt đều có:

- 1 lần đọc collection và 1 lần đọc topic.
- 2 lần đọc `vocabularies`.
- 4 lần đọc `review_logs`.
- 2 lần gọi `list_toeic_attempt_history`.
- Các request tiến độ, profile, streak và presence khác.

Không cộng thời gian request song song thành tổng thời gian chờ. Một phần request thống kê chạy song song, không trực tiếp khóa sảnh; chúng vẫn tiêu thụ mạng và công việc xử lý.

### 5.2. Chuỗi nguyên nhân

```mermaid
flowchart TD
  A[Bấm Sảnh Game] --> B[Đi tới /app?tab=games]
  B --> C[Dựng lại AppPage và khôi phục phiên]
  C --> D[Tải collection, topic, toàn bộ từ vựng]
  D --> E[Tải tiến độ SRS rồi ghép dữ liệu]
  E --> F[Mở khóa giao diện AppPage]
  F --> G[Hiện sảnh Game]
```

Bằng chứng từ source:

- Các link về sảnh ở lịch sử, bảng tuần, phòng và kết quả trỏ tới `/app?tab=games`.
- `AppPage` khởi tạo lại state và bộ điều phối request khi mount. Bộ điều phối chỉ gộp request đang chạy, không giữ snapshot hoàn tất qua route. Cleanup còn gọi `clearAll()`.
- `loadAppCoreData` luôn lấy collection, topic và `getVocabByTopic('all')`.
- `AppPage` trả màn loading trước vị trí dựng Navbar và GameLobby cho tới khi tải core thành công. Lỗi dữ liệu từ vựng cũng có thể chặn màn Game.
- Việc đọc từ vựng phân trang 1.000 mục/lượt. Sau đó tiến độ SRS được đọc theo lô 500 mục, nối tiếp nhau.
- Ví dụ tài khoản có 2.500 từ: riêng nhánh từ vựng cần 3 lượt lấy từ và 5 lượt lấy tiến độ nối tiếp. Đây là ví dụ từ logic, không phải số lượng từ đã đo của người đang đăng nhập.
- Hiệu ứng đọc `tab=games` còn gọi `router.replace('/app')`, tạo thêm một bước điều hướng; đã quan sát các request `/app` tương ứng trong phiên đo.
- Sảnh được nạp bằng dynamic import sau khi phần khung sẵn sàng. Mạng yếu, máy chậm hoặc lần tải đầu có thể làm độ trễ tăng thêm; chưa đo riêng phần đóng góp này.

### 5.3. Đề xuất sửa

Ưu tiên sảnh `/app/games` độc lập với bộ tải dữ liệu của Dashboard. Các route Game dùng layout tồn tại xuyên suốt quá trình chuyển trang. Nhờ vậy, lịch sử → sảnh chỉ cần đổi nội dung, không chờ tải lại toàn bộ từ vựng.

Navbar và sảnh cần hiện ngay sau kiểm tra phiên đăng nhập, với placeholder cho phần thông tin phụ. Prefetch các route Game thường dùng là bước bổ sung sau khi bỏ được điều kiện chờ sai. Cache snapshot dữ liệu học tập nếu cần phải có khóa theo người dùng và cơ chế làm mới đúng khi dữ liệu thay đổi.

Riêng nút rời ván/rời phòng/hủy ghép hiện còn đợi RPC dọn trạng thái trước khi điều hướng. Đây là luồng phụ cần kiểm tra timeout riêng; nó không phải bước mà link lịch sử/bảng tuần đang thực hiện.

## 6. Avatar: ảnh gốc lớn, ký lại khi vào màn mới

### 6.1. Số đo trực tiếp trên bảng tuần

Ảnh mẫu đã đo:

| Thuộc tính | Kết quả |
|---|---|
| File ảnh | JPEG, **1.188.583 byte** — khoảng 1,19 MB |
| Kích thước gốc | **1706×2560** |
| Kích thước hiển thị | **64×64** ở top, **28×28** ở dòng |
| Header ảnh trả về | `Cache-Control: private, no-cache` |

Ba lần mở bảng tuần:

| Công đoạn | Lượt 1 | Lượt 2 | Lượt 3 | Trung vị |
|---|---:|---:|---:|---:|
| RPC bảng tuần | 124 ms | 123 ms | 100 ms | 123 ms |
| Ký URL avatar | 327 ms | 328 ms | 313 ms | 327 ms |
| Tải ảnh | 689 ms | 199 ms | 398 ms | 398 ms |
| Từ lúc dữ liệu về đến khi ảnh hoàn tất | 1.044 ms | 554 ms | 737 ms | **737 ms** |

Kiểm tra thêm chuyển route trong ứng dụng, lịch sử → bảng tuần, không reload toàn trang: cả ba lần đều gọi lại endpoint ký, đều nhận URL khác lần trước. Trung vị từ bấm đến ảnh hoàn tất là **1.077 ms**, khoảng đo **984–1.910 ms**. Đây là luồng khác với bảng tải trang ở trên, không gộp hai tập số đo.

Một avatar xuất hiện ở cả top và dòng bảng dùng chung một lần ký và một lần tải ảnh trong cùng màn. Luồng hiện tại đã ký theo batch và loại đường dẫn trùng trong mỗi lần gọi.

### 6.2. Nguyên nhân trong source

1. `get_weekly_leaderboard` trả `avatarPath`, chưa có URL hiển thị.
2. `useAvatarUrls` đợi dữ liệu rồi gọi `/api/avatars/sign`.
3. Endpoint xác thực người dùng và nhờ Storage ký URL có hạn 1 giờ.
4. Sau khi URL về, `<img>` mới bắt đầu tải ảnh gốc.

`useAvatarUrls` chỉ giữ URL trong state của component. Route đổi và component mount lại thì bắt đầu từ `{}`. Hàm `signAvatarUrls` chưa có cache theo hạn URL hoặc gộp request đang chạy giữa nhiều component. URL ký mới làm trình duyệt thấy một URL ảnh khác.

Upload hiện cho ảnh tới 2 MB và lưu nguyên file, chưa tạo thumbnail. `PlayerAvatarCircle` dùng `<img>` trực tiếp với CSS thu nhỏ; CSS không làm file tải về nhẹ hơn. Header ảnh quan sát được yêu cầu xác thực lại cache, nên không thể dựa vào cache ảnh dài hạn để che chi phí này.

Hook đã ổn định danh sách đường dẫn khi re-render: nếu bộ đường dẫn không đổi, polling lobby không tự ký lại sau mỗi nhịp. Chi phí nổi bật là khi vào màn mới hoặc đổi bộ đường dẫn. Khi lỗi ký hoặc lỗi tải, hook trả chữ cái thay thế và chưa có luồng tự làm mới URL theo hạn hoặc retry có kiểm soát.

### 6.3. Các màn liên quan

| Màn | Cách dùng avatar | Phạm vi đã kiểm tra |
|---|---|---|
| Bảng tuần | `useAvatarUrls` + `PlayerAvatarCircle` | Đo trực tiếp |
| So tài | Cùng hook/component; danh sách ảnh từ roster | Rà code; chưa tham gia ghép người chơi thật |
| Phòng bạn bè | Cùng hook/component; ảnh thành viên | Rà code; chưa tạo/join phòng mới |
| Popup lời mời | Cùng hook/component | Rà code |
| Navbar | Nhánh riêng qua `getCurrentProfile` → `getAvatarDisplayUrl` | Rà code; cần dùng chung chiến lược cache |
| Trong ván/kết quả | GameShell hiện hiển thị tên/điểm, không dùng hook avatar này | Rà code; không coi là avatar chậm |

### 6.4. Đề xuất sửa avatar

- Tạo ảnh avatar hiển thị 128–256 px, WebP/JPEG đã nén, phù hợp DPR; mục tiêu ban đầu khoảng 20–50 KB tùy chất lượng. Kiểm tra sau nén thay vì áp một số cố định cho mọi ảnh.
- Cache URL đã ký theo đường dẫn và phiên bản ảnh, có hạn sớm hơn 1 giờ; gộp request đang chạy và chỉ ký các ảnh còn thiếu/hết hạn.
- Dùng cùng kết quả cho bảng tuần, roster, lời mời và Navbar. Dọn state/cập nhật đúng khi đổi tài khoản hoặc người dùng đổi avatar.
- Đường dẫn upload hiện cố định `<user-id>/avatar.ext` và dùng upsert. Cần cơ chế phiên bản/invalidating khi đổi ảnh để không giữ ảnh cũ sau tối ưu cache. Thay đổi dạng đường dẫn phải cập nhật cả hàm tạo đường dẫn lẫn bộ kiểm tra phía ký URL, đồng thời hỗ trợ ảnh cũ.
- Có retry/làm mới URL có giới hạn khi ảnh lỗi; tiếp tục ký URL trên server theo quyền hiện có.

## 7. Thứ tự triển khai và tiêu chí nghiệm thu đề xuất

| Thứ tự | Phần việc | Điều kiện nghiệm thu |
|---|---|---|
| 1 | Dữ liệu Xây câu | Đủ 30 đề, mỗi đề chơi được 6/12/18/24; câu đúng, mảnh trùng không mất, không lộ đáp án |
| 2 | Layout + sảnh Game | Mọi màn Game có navbar, route/ID giữ nguyên, về sảnh không chờ kho từ vựng |
| 3 | Avatar chung | Dùng thumbnail; quay lại cùng ảnh còn hạn không ký/tải lại không cần thiết; đổi avatar vẫn hiện ảnh mới |
| 4 | Kiểm tra hồi quy | Rời ván/phòng đúng trạng thái; lịch sử, điểm tuần, lời mời và thi thử không bị ảnh hưởng |
| 5 | Đo lại | Lặp điều kiện hiện tại rồi kiểm tra thêm production build, lần tải lạnh, mạng chậm và roster nhiều người |

Mục tiêu tốc độ sau sửa sẽ chốt bằng phép đo tương đương. Chưa có số liệu sau sửa vì lần này chỉ điều tra.

## 8. Điểm source chính

- `supabase/migrations/20261207010000_game_content.sql`: nhập câu thô, định dạng câu đã duyệt và điều kiện vào kho chơi.
- `features/games/content/etsSentences.ts`: helper mảnh và thứ tự; `SentenceRound.tsx`: giao diện ván.
- `app/app/page.tsx`: Navbar, khôi phục tab, bộ tải dữ liệu và màn chờ.
- `app/app/layout.tsx`: phần dùng chung hiện tại chưa có Navbar.
- `services/appDataService.ts`, `services/vocabService.ts`, `services/vocabularyService.ts`, `services/progressService.ts`: chuỗi dữ liệu bị tải lại.
- `features/games/hooks/useAvatarUrls.ts`, `server/avatarUrls.ts`, `server/avatarSigning.ts`: ký và giữ URL ảnh.
- `app/api/avatars/sign/route.ts`, `services/profileService.ts`, `lib/profile/avatarValidation.ts`: ký URL, upload và đường dẫn avatar.

**Chưa đo production, chưa có đối thủ thật/phòng nhiều người trong phép đo avatar, chưa xác định tận gốc vòng biên dịch dev. Chưa chỉnh code hoặc dữ liệu để xử lý các vấn đề trên.** Server local hiện đang chạy với `DISABLE_HMR=true` riêng trong process đo đạc.

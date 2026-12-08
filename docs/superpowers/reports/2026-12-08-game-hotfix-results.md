# Game hotfix — kết quả triển khai và đo lại

**Ngày:** 08/12/2026 · **Nhánh:** `hottfix/game-data-navigation` · **Trạng thái lúc đo: chưa commit, chưa push**

Đã sửa dữ liệu Xây câu, dùng navbar chung cho các trang game, bỏ vòng tải dashboard khi về sảnh và tối ưu avatar. Giữ route hiện có, tone hồng trắng và lịch sử của người học.

## 1. Xây câu đã có dữ liệu chơi được

Trước sửa: 9.019 câu nguồn đang chờ, **0 câu được chuẩn bị để chơi**. Sau sửa: **698 câu riêng biệt** có các mảnh câu và thứ tự được chấp nhận. Một câu có thể thuộc nhiều đề, nên tổng số liên kết theo đề lớn hơn số câu riêng biệt.

| Bộ đề | Số test | Số câu dùng được trong mỗi test |
|---|---:|---:|
| ETS 2023 | 10 | 24–29 |
| ETS 2024 | 10 | 24–26 |
| ETS 2026 | 10 | 24–26 |

Tất cả 30 test dùng được cả **6, 12, 18 và 24 câu**. Hệ thống tiếp tục chọn câu và trộn mảnh câu theo seed mới mỗi phiên; người cùng một ván nhận cùng bộ câu.

Luồng đề mới hoạt động tự động như sau:

1. Đề ETS được xuất bản đi vào hàng đợi đồng bộ hiện có.
2. Khi người chơi chọn đề mới, server chuẩn bị thêm câu nếu chưa đủ, rồi mới tạo ván và bắt đầu tính giờ.
3. Khi nguồn hiện tại đã đủ, yêu cầu mở game trả về ngay; server có thể chuẩn bị thêm cho một đề mới ở phía sau bằng `after()`.
4. Kết quả được lưu lại để các lượt sau dùng chung, không gọi AI cho từng câu trong lúc chơi.

Đây là cơ chế chuẩn bị theo hoạt động chơi. Khi website không có lượt chơi, bước chuẩn bị AI không tự chạy liên tục. Có script `scripts/prepare-game-sentences.ts` để chuẩn bị trước toàn bộ các đề nếu cần.

Dữ liệu AI phải khớp nguyên văn nguồn, đủ các mảnh, có hoán vị hợp lệ và có ít nhất một thứ tự dựng lại câu gốc. Bản ghi đã ẩn, nguồn đã rút hoặc phiên bản đã thay đổi không bị ghi đè. Đã rà một số mẫu, sửa thêm một trường hợp danh sách có hai thứ tự hợp lệ và yêu cầu bộ chuẩn bị giữ nguyên danh sách trong một mảnh. **Chưa rà thủ công toàn bộ 698 câu**; kiểm tra cấu trúc không thay thế việc duyệt ngữ pháp từng câu.

## 2. Navbar và đường đi giữa các trang

`/app/games` trở thành sảnh thực sự, thay cho vòng `/app/games` → `/app?tab=games` → `/app` rồi chờ tải dữ liệu học tập. Đường dẫn cũ `/app?tab=games` vẫn được hỗ trợ và chuyển tới sảnh.

Layout game giữ navbar khi chuyển giữa sảnh, lịch sử, bảng tuần, ghép đối thủ, phòng bạn bè, tự luyện, kết quả và trang quản lý nội dung. Layout luyện đề/thi thử không bị thay đổi. Các nút về sảnh và điểm vào game từ dashboard/tài khoản dùng đường dẫn trực tiếp.

Khi dùng navbar để rời ván/phòng, có xác nhận và xử lý rời trên server. Nếu đang chờ phản hồi ghép phòng, hệ thống chờ phản hồi để rời đúng phòng và ngăn chuyển vào ván trong lúc đang thoát. Nếu phòng vừa bắt đầu, `leave_lobby` chuyển tiếp sang thao tác rời ván; người chơi khác vẫn được giữ lại.

## 3. Avatar: file nhỏ hơn, dùng lại khi quay về

Ảnh đang có được tạo thêm bản WebP **128×128** trong bucket private; không ghi đè ảnh gốc để tối ưu. Mẫu đo thực tế giảm từ **1.188.583 byte xuống 4.830 byte**, khoảng **99,6%**.

URL ký được giữ trong bộ nhớ theo tài khoản, gộp các yêu cầu trùng và làm mới trước khi hết hạn. Cache ánh xạ thumbnail phía server có giới hạn và hạn 5 phút. Lỗi tải ảnh được thử lại một lần rồi dùng chữ cái thay thế.

Ảnh tải lên mới có UUID trong tên file. Người khác nhận được đường dẫn mới từ danh sách người chơi thì tải ảnh mới ngay, thay vì giữ thumbnail cũ tới lúc URL hết hạn. Đường dẫn avatar cũ vẫn đọc được. Navbar dùng chung cơ chế ký và nhận thông báo khi hồ sơ được cập nhật.

Bucket vẫn private. Header thực đo của ảnh ký vẫn là `private, no-cache`; không tuyên bố đã bật CDN public hoặc cache trình duyệt một năm cho các URL này.

## 4. So sánh trước và sau

Đo local bằng phiên đăng nhập thật, Chrome desktop, không giả lập mạng/CPU chậm, các route đã được làm nóng. Mỗi nhóm dùng trung vị của 3 lượt. HMR được tắt riêng trong process đo; trình duyệt được đưa ra trước ở nhóm đo điều hướng được giữ lại.

| Phép đo | Trước | Sau | Thay đổi |
|---|---:|---:|---:|
| Lịch sử → sảnh game | 875 ms | **344 ms** | nhanh hơn ~61% |
| Bảng tuần → sảnh game | 972 ms | **349 ms** | nhanh hơn ~64% |
| Avatar hiện sau khi dữ liệu bảng tuần trả về, tải trang đầy đủ | 737 ms | **570 ms** | nhanh hơn ~23% |
| Lịch sử → bảng tuần, chờ avatar hiện đủ trong cùng phiên SPA | 1.077 ms | **447 ms** | nhanh hơn ~58% |
| File avatar mẫu | 1.188.583 byte | **4.830 byte** | nhẹ hơn ~99,6% |

Trong cửa sổ đo quay về sảnh: trước có **14–15 REST request và 2–3 RSC request**; sau còn **0 REST và 1 RSC**. Đây là số request lúc quay về sảnh, không phải tuyên bố toàn bộ app không tải dữ liệu.

Ba lượt quay lại bảng tuần đều dùng cùng URL ảnh, **không gọi lại API ký avatar**; ảnh dùng cache bộ nhớ hoặc không có yêu cầu tải ảnh mới. Thời gian từng lượt vẫn dao động, nên báo trung vị.

Các lượt đầu có biên dịch route/API dev và nạp cache không được trộn vào số đo warm. Có một nhóm điều hướng ban đầu chưa kiểm soát trạng thái foreground và một nhóm avatar trước khi bổ sung cache metadata; tất cả được giữ trong JSON để đối chiếu. Số đo này **không phải kết quả production hoặc cam kết tốc độ trên mọi mạng**.

## 5. Kiểm thử và review

| Kiểm tra | Kết quả |
|---|---|
| Game, avatar và hồi quy trang app liên quan | **128 test / 40 file pass** |
| TypeScript `tsc --noEmit --incremental false` | **Pass** |
| ESLint các file liên quan | **Không có lỗi code** |
| Build Next.js tối ưu cuối cùng | **Pass** |
| Kiểm tra cấu trúc toàn bộ payload câu đã chuẩn bị | **698 / 698 hợp lệ** |
| SQL với 30 đề thật, 4 độ dài và seed thứ hai | **150 ván tạm / 2.520 lượt câu, rollback toàn bộ** |
| SQL nguồn mới, lease, phiên bản cũ, ẩn và rút nguồn | **Pass, rollback** |
| SQL rời phòng đúng lúc phòng bắt đầu | **Fail trước sửa → pass sau sửa, rollback** |
| Review độc lập | Hai lỗi Important được sửa; review lại không còn Critical/Important |

Trình duyệt dùng dữ liệu thật cho sảnh, lịch sử, bảng tuần và phép đo avatar. UI so tài/phòng/tự luyện/kết quả được kiểm tra bằng phản hồi API giả lập có kiểm soát, gồm cả nút rời qua navbar; không ghép hoặc gửi lời mời tới người học thật. Avatar thật trong fixture so tài/phòng hiện ở 128×128; ảnh 220×220 trong phòng là mã QR.

Bộ test tổng của repo có **798 pass, 6 test fail, 1 suite không khởi tạo được và 1 test skip** ở lần chạy mở rộng. Các lỗi nằm ở `progressService.test.ts`, `appDataService.test.ts` và cấu hình mock môi trường của `Dashboard.loading.test.tsx`. Đã tái hiện cùng các lỗi với Navbar nguyên bản từ HEAD; hai service và các test của chúng không thay đổi. Không sửa các lỗi có sẵn đó trong hotfix game.

SQL của hai migration `20261208004337` và `20261208010206` đã chạy trên project cấu hình **ToeicProject-dev**; cả hai phiên bản đã được ghi vào bảng lịch sử migration bằng CLI. Không cập nhật nội dung đề gốc hay lịch sử làm bài thật. Không chỉnh lịch sử migration cũ ngoài hai phiên bản này.

Server local được bật lại với HMR bình thường tại [sảnh game local](http://localhost:3000/app/games). Không commit hoặc push.

### Kiểm tra thêm server local

Khi bật lại HMR, trace xác định log trong `.playwright-mcp` đang làm client bị biên dịch lại liên tục. Đã thêm `@source not "../.playwright-mcp"` vào Tailwind để thư mục kiểm thử không bị quét như mã UI. Sau sửa, số invalidation giữ nguyên khi ghi thêm file kiểm thử và tải lại trình duyệt; navbar và nền hồng trắng vẫn hiện đúng. HMR được giữ hoạt động. Cú pháp loại trừ theo [tài liệu Tailwind](https://tailwindcss.com/docs/detecting-classes-in-source-files#ignoring-specific-paths).

## Tệp đối chiếu

- `2026-12-08-game-data-navigation-avatar-audit.md`: báo cáo nguyên nhân trước sửa.
- `2026-12-08-game-audit-measurements.json`: số đo trước.
- `2026-12-08-game-hotfix-measurements.json`: số đo sau, warm-up và mẫu chẩn đoán.
- `2026-12-08-game-hotfix-data-counts.json`: số câu theo từng test.
- `2026-12-08-game-hotfix-ui-checks.json`: kết quả kiểm tra các route trên trình duyệt.

**Dọn cache:** thao tác xóa bản sao cache build sinh tự động bị cơ chế phê duyệt tự động chặn với thông báo `blocked by policy`. Bản sao ở `.playwright-mcp/next-before-hotfix-build/` được giữ lại và loại khỏi Git bằng exclude cục bộ. Không ảnh hưởng code hoặc app.

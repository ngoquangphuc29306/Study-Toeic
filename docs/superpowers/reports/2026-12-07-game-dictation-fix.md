# Nghe chép ETS: dữ liệu và cập nhật tự động

Ngày kiểm tra: 07/12/2026. Database: `ToeicProject-dev`, cùng dự án được cấu hình trong `.env.local`. Chưa commit hoặc push.

## Nguyên nhân và thay đổi

Database có 4.014 ứng viên Nghe chép, tất cả ở trạng thái chờ duyệt trước lần sửa này. Audio cấp đoạn chưa có mốc tương ứng từng câu; chỉ có giao diện chơi chưa đủ để tạo ván.

Worker dùng Groq Whisper để lấy thời gian từng từ, đối chiếu chính xác toàn bộ từ của câu với transcript ETS. Chỉ nhận kết quả duy nhất có thời gian hợp lệ, dài tối đa 23 giây; giữ nguyên đáp án ETS. Mục không khớp vẫn chờ duyệt. Đây là căn chỉnh tự động, chưa thay thế việc nghe kiểm tra chất lượng thủ công.

Kết quả nhận dạng được lưu theo đường dẫn audio và ETag. Các câu trong cùng file dùng chung kết quả; audio đổi ETag sẽ không dùng lại cache cũ. Việc duyệt tự động kiểm tra phiên bản và nguồn vẫn hoạt động, không khôi phục mục đã ẩn hoặc sửa câu nguồn/lịch sử làm bài. Các RPC xử lý chỉ cấp cho `service_role`; client không nhận transcript hoặc khóa API.

## Dữ liệu đã bổ sung

| Bộ | Số đề | Số câu theo đề đã căn chỉnh | Ít nhất mỗi đề |
|---|---:|---:|---:|
| ETS 2023 | 10 | 55 | 5 |
| ETS 2024 | 10 | 78 | 6 |
| ETS 2026 | 10 | 118 | 6 |

ETS 2026 Test 1 đã chuẩn bị đủ 20 câu. Số đếm theo đề đã loại transcript trùng trong mỗi đề; không phải số file audio riêng.

## Đề mới được nhận như thế nào

1. Đề ETS phát hành/cập nhật kích hoạt hàng đợi đồng bộ có sẵn. Worker SQL chạy theo lịch hiện có, không cần danh sách năm cố định.
2. Khi mở Nghe chép với nguồn hoặc mức độ dài chưa đủ câu, ứng dụng gọi API server để căn chỉnh các ứng viên mới trước khi bắt đầu đồng hồ.
3. Câu đã lưu dùng ngay cho lượt sau. Các mốc 5/10/15/20 vẫn random qua bộ tạo ván hiện có.
4. Giới hạn API, lỗi audio hoặc transcript không khớp không làm xuất hiện câu sai: hiển thị chờ/thử lại, giữ mục chờ xử lý. Đề không có audio/transcript hợp lệ vẫn có thể thiếu dữ liệu.

Tự động được kích hoạt khi có người mở game; không nhận dạng toàn bộ đề mới ngay lúc nhập. Chỉ dùng nguồn ETS hiện đã có audio trên R2. Thẻ từ vựng cá nhân không có audio câu + transcript nên không được biến thành câu Nghe chép.

## Kiểm tra

- 67 test Game đạt; TypeScript và ESLint đạt (có cảnh báo cấu hình ESLint cũ của repo).
- `supabase/tests/game_dictation_alignment_verification.sql`: kiểm tra lease, quyền RPC, phiên bản cũ, mục ẩn, câu ETS mới qua trigger đồng bộ, lưu theo batch và cache đổi ETag. Transaction rollback.
- `supabase/tests/game_dictation_ets_verification.sql`: tạo ván thật 5 câu trên đủ 30 đề; kho chung tạo được 5/10/15/20 câu; kiểm tra audio/mốc thời gian/gợi ý chữ và không lộ đáp án. Transaction rollback.
- API local có xác thực trả 200 cho Test 1 của cả ba năm. API ký media trả 200, đọc audio với HTTP Range trả 206 cho mỗi năm một tệp.
- Security advisors không có phát hiện liên quan các hàm/bảng mới.
- Tài khoản kiểm thử riêng được dọn sau khi chạy. Không dùng lịch sử của người học để kiểm thử.

## Vận hành

Server cần `SUPABASE_SERVICE_ROLE_KEY`, `GROQ_API_KEY` và cấu hình R2. Hai model nhận dạng là `whisper-large-v3-turbo`, dự phòng `whisper-large-v3` khi đạt giới hạn. `GROQ_MODEL` cho tra từ không thay đổi. Chưa cấu hình các khóa trên môi trường deploy.

Chuẩn bị trước một đề, hoặc tất cả đề đã phát hành:

```powershell
node --env-file=.env.local --experimental-strip-types scripts/prepare-game-dictation.ts
node --env-file=.env.local --experimental-strip-types scripts/prepare-game-dictation.ts ad780150-f675-42b9-8ced-246862b0d0a8 20
```

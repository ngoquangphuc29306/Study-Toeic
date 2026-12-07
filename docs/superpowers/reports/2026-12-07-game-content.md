# Kiểm kê nguồn Game · 07/12/2026

Đã kiểm tra **30 đề ETS đã phát hành, 6.000 câu** trên Supabase của dự án. Mỗi năm 2023, 2024 và 2026 có Test 1–10. Truy vấn đối chứng độc lập xác nhận mỗi đề có 6, 25, 39, 30, 30, 16 và 54 câu lần lượt ở Part 1–7, tất cả 900 câu Part 5 đều có khóa. Hai lần đọc độc lập cho kết quả trùng nhau trên toàn bộ 210 nhóm năm/đề/Part.

| Năm | Đề | Câu | Câu Ngữ pháp đạt |
|---|---:|---:|---:|
| 2023 | 10 | 2000 | 300 |
| 2024 | 10 | 2000 | 300 |
| 2026 | 10 | 2000 | 300 |

## Quyết định cho tám trò

| Trò | Nguồn đo được và điều kiện mở |
|---|---|
| Ngữ pháp | **Đủ dữ liệu** cho mức 10–40 trên kho chung. 900/900 câu Part 5 có đúng một chỗ trống, bốn nhãn A–D phân biệt và khóa đúng trỏ tới một nhãn. Khi giới hạn một đề, có thể chọn 10, 20 hoặc 30 câu. Mức 40 thiếu 10 câu. |
| Trắc nghiệm | 10.380 mục có ít nhất ba nghĩa nhiễu khác nhãn sau khi loại các nghĩa đã biết của chính từ đó. Cần duyệt nghĩa tương đương và từ đa nghĩa trước khi phát hành. |
| Word Blast | 10.380 mục đủ ba từ nhiễu khác nhãn khi loại tất cả từ cùng nghĩa đã biết. Cần duyệt nghĩa tương đương như Trắc nghiệm. |
| Nối từ | 7.411 từ Anh và 9.024 nhãn nghĩa Việt phân biệt. Cần duyệt và ghép thành các bảng có bốn cặp không nhập nhằng. |
| Mưa từ | 10.380 mục có từ và nghĩa. Cần bổ sung biến thể chấp nhận được và gợi ý phân biệt đáp án. |
| Collocation | 4.143 mục nhiều từ có nghĩa là ứng viên. Cần rà nghĩa cả cụm, vị trí khuyết và ba phương án nhiễu. |
| Xây câu | 10.674 chuỗi câu phân biệt từ câu hỏi, văn bản ETS và transcript qua bộ lọc hình thức. Cần duyệt câu trọn ý, mảnh cố định và các trật tự hợp lệ. |
| Nghe chép | **0 clip đã xác minh**. Có 930 tham chiếu audio cấp câu, 690 tham chiếu cấp đoạn, 690 đoạn có cả audio và transcript. Cần nghe đối chiếu từng câu với clip riêng hoặc khoảng đầu/cuối. |

## Chất lượng và phạm vi

- 34.758 lượt mục từ có cấu trúc, 0 lượt thiếu từ hoặc nghĩa, 10.380 mục duy nhất sau chuẩn hóa Unicode NFC, hoa/thường và khoảng trắng theo bộ ba từ Anh, loại từ, nghĩa Việt. Một mục lặp tại nhiều Part/đề được tính một lần trong tổng toàn kho. Nhãn khác chữ vẫn có thể tương đương về nghĩa.
- Toàn bộ 6.000 câu nằm đúng dải số của Part và có ít nhất một mục từ có cấu trúc. Mỗi đề có 30 câu Ngữ pháp đủ điều kiện.
- Kho cộng đồng có **0 mục dùng cho kiểm kê này**. Schema đang triển khai chưa có kho đóng góp kèm đồng ý và duyệt. Kiểm tra schema chỉ đọc metadata. Tất cả số đếm học liệu lấy từ bảng ETS. Thẻ, collection cá nhân và ghi chú nằm ngoài nguồn đã duyệt.
- Audio đếm số bản ghi tham chiếu. Nhiều câu có thể dùng chung một tệp. Kiểm kê chưa nghe từng tệp. Schema hiện hành chỉ có audio/transcript cấp nội dung, chưa có dấu duyệt hoặc căn chỉnh theo câu.

## Tra số liệu và chạy lại

[Tệp CSV kiểm kê theo đề và Part](./2026-12-07-game-content.csv) có một dòng toàn kho, 30 dòng tổng đề và 210 dòng Part. Các cột `fourChoiceCandidates` và `reverseChoiceCandidates` kiểm tra tập phương án trong phạm vi dòng tương ứng. Cột `defects` ghi lý do và số câu nguồn ETS, ví dụ `no_items=32-34` tương ứng câu 32 đến 34 của năm, đề và Part trên dòng. Các ứng viên câu và cụm được đếm riêng trong từng phạm vi. Giới hạn duyệt clip áp dụng cho toàn bộ audio.

Cả hai lượt chạy ngày 07/12/2026 (giờ Việt Nam) dùng cùng hàm `auditGameContent` qua kết nối Supabase chỉ đọc, phân trang tối đa 80 bản ghi với thứ tự ổn định. SHA-256 của kết quả JSON thu gọn ở cả hai lượt là `cc790c016cc068657d0ea6bebb9afdbd57d48144c78ed2d635d6c6f5c88cb73e`. Có thể chạy CLI với `SUPABASE_ACCESS_TOKEN` quyền `database:read` và URL dự án trong `.env.local`.

```powershell
node --env-file=.env.local --experimental-strip-types scripts/audit-game-content.ts
npm test -- features/games scripts/audit-game-content.test.ts
```

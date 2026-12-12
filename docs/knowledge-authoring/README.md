# Cập nhật Kiến thức TOEIC bằng Markdown

Nguồn bài: `docs/tai_lieu_toeic/*.md`. Không sửa `features/toeic-knowledge/generated/catalog.json`: file này tự sinh trước dev/build và không commit. Không cần thêm route, sửa component hoặc nhập nội dung vào DB khi thêm bài. DB chỉ lưu trạng thái cá nhân.

## Thêm bài

1. Copy `article-template.md` vào corpus và đặt tên mới. Đặt `id` duy nhất, giữ nguyên suốt đời bài; `slug` là URL. Bản nháp dùng `status: draft`.
2. Điền tiêu đề, mô tả ngắn, chủ đề, thời lượng đọc, nguồn chính xác và ngày kiểm tra nguồn. Đọc nguồn để xác minh, không chỉ dán một URL. Bài tự biên soạn dùng `content_origin: original`.
3. `exam` là `toeic-lr`, `toeic-sw` hoặc `both`. `parts` chỉ chứa các Part 1–7 của Listening & Reading. Speaking/Writing để `parts: []`, dùng `skills: [speaking, writing]` theo nội dung.
4. Mỗi heading H2/H3 có ID ASCII ổn định: `## Cách dùng {#usage}`. Không đổi anchor khi chỉ sửa tên heading. Không dùng HTML/JSX, ảnh hoặc audio chưa có pipeline media được duyệt.
5. Với trắc nghiệm, dùng fence `toeic-quiz` chứa JSON như template. Script/bảng chung đặt trong `contextMarkdown`; không đặt đáp án ở đây. Mỗi câu cần `answerId` đúng một lựa chọn và giải thích đúng câu đó. Không dựa vào số thứ tự giữa các nhóm để ghép đáp án.
6. Tự luận dùng `toeic-self-check`. Người học có nháp và mở gợi ý/bài mẫu, không chấm điểm tự động, không lưu nháp/điểm quiz.
7. Chạy `npm run knowledge:check`, sau đó `npm run knowledge:build`, rồi `npm run dev -- --port 3000`. Đăng nhập và xem bài, bảng dài, TOC, tất cả đáp án và chế độ mobile/dark.
8. Đổi thành `published`, kiểm tra lại và commit Markdown. Quy trình phát hành hiện có sẽ build catalog. Kiểm thử số lượng 42 là mốc phát hành đầu tiên: khi chính thức thêm bài thứ 43, cập nhật manifest và kỳ vọng test corpus trong cùng commit sau khi review bài mới.

## Quy tắc bảo trì

- Sửa typo, đổi tên file: giữ `id`, `slug` và anchor. Thay nội dung đáng kể: tăng `revision`, cập nhật nguồn/ngày kiểm chứng và audit. Favorite vẫn được giữ; trạng thái đã đọc cũ hiển thị “Có cập nhật”.
- Đổi URL: giữ ID và đưa slug cũ vào `aliases`. Không tái sử dụng alias của bài khác. Hiện alias redirect về URL chuẩn; hash được trình duyệt xử lý theo anchor ổn định.
- `related_lessons` và `prerequisites` dùng ID bài. Tránh prerequisite vòng; không trỏ bài published tới draft. Reader ưu tiên liên kết liên quan do tác giả chọn.
- Nguồn được lưu trong frontmatter để kiểm tra cấu trúc. Phần cuối bài `## Nguồn đối chiếu {#sources}` là nội dung thực sự được hiển thị; cập nhật cả hai khi thêm/sửa nguồn.
- Nếu thiếu media: giữ script/mô tả tranh và ghi rõ “Ví dụ minh họa bằng văn bản — chưa có audio/ảnh thực tế”. Không gọi đó là bài thi nghe mô phỏng hoàn chỉnh.
- Khi rút bài, chuyển draft trước; không xóa trạng thái người học hoặc đổi ID tùy tiện. Anchor bị bỏ sẽ có thông báo khi mở lại; không tự đánh dấu đã đọc khi cuộn hết bài.
- Lệ phí, thủ tục, tuyển sinh và tính năng sản phẩm bên ngoài có thể đổi: dẫn nguồn chính thức và điều kiện áp dụng, không suy ra quy tắc chung từ một gói/đợt thi.

## Kiểm tra trước khi xuất bản

`knowledge:check` chặn metadata thiếu, HTML, URL không an toàn, quiz sai schema/không có đáp án, ID/alias/anchor trùng và liên kết bài lỗi. Đây là kiểm tra kỹ thuật; tác giả vẫn cần đọc ngữ cảnh, tự giải câu hỏi và kiểm chứng nội dung chuyên môn. Đừng đánh dấu kiểm chứng một câu chỉ vì JSON hợp lệ.

Đối chiếu [audit nội dung](editorial-audit.md) và [nghiệm thu](release-verification.md).

export const AI_EXCEL_PROMPT = `Trích xuất toàn bộ từ vựng từ văn bản/ảnh tôi gửi (không bỏ sót) và dùng Python (\`openpyxl\`) xuất file Excel (\`.xlsx\`) tải về theo đúng chuẩn sau:

- **Sheet:** \`VocabTemplate\`
- **9 cột đúng thứ tự:** \`Từ vựng\` | \`IPA-UK\` | \`IPA-US\` | \`Meaning\` (nghĩa Việt) | \`example\` (câu ví dụ công sở TOEIC; nếu từ thuộc mảng AI/IT thì dùng ngữ cảnh kỹ thuật) | \`example_vi\` (dịch Việt) | \`từ đồng nghĩa\` | \`cụm từ\` (collocations) | \`Loại từ\` (\`n\`, \`v\`, \`adj\`, \`adv\`, \`phr\`, \`n/v\`, \`prep\`, \`conj\`).
- **Định dạng:** Font Calibri (Header cỡ 12 đậm, nền \`#EFEFEF\`, cao 28; Dữ liệu cỡ 11, cao 26), kẻ viền mỏng xám toàn bảng. Căn giữa Header, \`IPA-UK\`, \`IPA-US\`, \`Loại từ\`; các cột còn lại căn trái và bật \`wrap_text\`. Chỉnh độ rộng cột vừa đủ hiển thị đẹp, không bị cắt chữ.
- **Dự phòng:** Nếu môi trường không chạy được Python để xuất file, hãy xuất bảng Markdown chuẩn đúng 9 cột trên để tôi copy dán vào Excel.

**Dữ liệu đầu vào:** [Dán danh sách từ hoặc đính kèm ảnh]`;

export interface TourStepDefinition {
  id: 'dashboard' | 'vocab' | 'study' | 'games';
  target: string;
  badge: string;
  title: string;
  description: string;
  tip: string;
}

export const ONBOARDING_TOUR_STEPS: readonly TourStepDefinition[] = [
  {
    id: 'dashboard',
    target: 'nav-dashboard',
    badge: 'Bước 1 / 4 · Tổng quan',
    title: 'Theo dõi tiến độ & giữ chuỗi Streak mỗi ngày',
    description:
      'Màn Tổng Quan gom gọn các từ đến hạn ôn hôm nay, mục tiêu ngày và chuỗi Streak (kèm Freeze tự động giữ chuỗi khi lỡ 1 ngày).',
    tip: 'Mỗi ngày chỉ cần ôn vài thẻ Flashcard hoặc làm 1 bài luyện đề để duy trì chuỗi.',
  },
  {
    id: 'vocab',
    target: 'nav-vocab-manager',
    badge: 'Bước 2 / 4 · Kho từ cá nhân',
    title: 'Nạp từ vựng nhanh bằng bộ mẫu hoặc Excel AI',
    description:
      'Tạo bộ sưu tập riêng hoặc dùng Prompt AI (ChatGPT/Gemini) biến ảnh chụp/ghi chú từ vựng thành file Excel .xlsx chuẩn 9 cột rồi import chỉ trong 10 giây.',
    tip: 'Bạn có thể thử nút "Dùng bộ 15 từ TOEIC mẫu" trên Dashboard để bắt đầu ngay lập tức.',
  },
  {
    id: 'study',
    target: 'nav-flashcard',
    badge: 'Bước 3 / 4 · Học sâu & Luyện đề',
    title: 'Ôn Flashcards SRS & luyện đề ETS bấm giờ',
    description:
      'Flashcards tự động lên lịch ôn lại đúng lúc bạn sắp quên. Khi làm đề ETS ở tab Luyện đề, từ nào chưa biết có thể lưu thẳng vào kho từ để ôn tiếp.',
    tip: 'Kết hợp thêm tab Từ đồng nghĩa để luyện nhanh cụm Paraphrase hay gặp trong Part 7.',
  },
  {
    id: 'games',
    target: 'nav-games',
    badge: 'Bước 4 / 4 · Khu Game phản xạ',
    title: 'Biến việc ôn từ thành 8 trò chơi phản xạ vui nhộn',
    description:
      'Chơi Trắc nghiệm, Nối từ, Word Blast, Mưa từ, Collocation, Ngữ pháp, Xây câu hay Nghe chép — tự luyện hoặc tạo phòng đấu 2–8 bạn bè và đua top tuần!',
    tip: 'Bạn luôn có thể mở lại hướng dẫn và Prompt Excel AI trong menu Avatar ở góc phải trên.',
  },
];

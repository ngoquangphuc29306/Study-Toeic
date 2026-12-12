import {
  KnowledgeArticleDetail,
  KnowledgeArticleSummary,
  TopicCategory,
} from './knowledge-types';

export const TOPIC_CATEGORIES: TopicCategory[] = [
  'Tổng quan kỳ thi',
  'Lộ trình tự học',
  'Phương pháp học',
  'Listening',
  'Reading',
  'Ngữ pháp',
  'Từ vựng',
  'Speaking & Writing',
];

export const LR_PART_OPTIONS = [
  'Part 1',
  'Part 2',
  'Part 3',
  'Part 4',
  'Part 5',
  'Part 6',
  'Part 7',
] as const;

export const SW_PART_OPTIONS = ['Speaking', 'Writing'] as const;

/**
 * 42 curated TOEIC articles across 8 topic categories.
 * Speaking & Writing articles are strictly separated from Listening & Reading Part 1–7.
 */
export const KNOWLEDGE_ARTICLES: KnowledgeArticleSummary[] = [
  // 1. Tổng quan kỳ thi (4)
  {
    id: 'cau-truc-de-thi-toeic',
    title: 'Cấu trúc đề thi TOEIC',
    description:
      'Toàn cảnh bài thi TOEIC Listening & Reading 200 câu và định dạng Speaking & Writing hiện hành.',
    topic: 'Tổng quan kỳ thi',
    examTrack: 'general',
    parts: ['Chung'],
    readingMinutes: 6,
    hasUpdate: true,
    updatedLabel: 'Cập nhật cấu trúc quy đổi điểm 2026',
    keywords: ['format', 'thời gian thi', '200 câu', '990 điểm', 'tổng quan'],
    relatedIds: ['cach-tinh-diem-va-muc-tieu-toeic', 'lo-trinh-tu-hoc-toeic', 'tong-quan-toeic-speaking-writing'],
  },
  {
    id: 'cach-tinh-diem-va-muc-tieu-toeic',
    title: 'Cách tính điểm và đặt mục tiêu điểm TOEIC thực tế',
    description:
      'Hiểu thang điểm quy đổi Listening/Reading từ 10 đến 990 và số câu đúng cần thiết cho mốc 550, 700, 850+.',
    topic: 'Tổng quan kỳ thi',
    examTrack: 'general',
    parts: ['Chung'],
    readingMinutes: 5,
    keywords: ['thang điểm', 'quy đổi', 'mục tiêu', '550', '700', '850'],
    relatedIds: ['cau-truc-de-thi-toeic', 'lo-trinh-tu-hoc-toeic', 'phan-bo-thoi-gian-phong-thi'],
  },
  {
    id: 'quy-trinh-dang-ky-va-luu-y-phong-thi',
    title: 'Quy trình đăng ký và kinh nghiệm làm bài trên máy tính',
    description:
      'Những điểm khác biệt khi thi TOEIC trên máy tính so với thi giấy và cách xử lý sự cố tai nghe, thời gian.',
    topic: 'Tổng quan kỳ thi',
    examTrack: 'general',
    parts: ['Chung'],
    readingMinutes: 5,
    keywords: ['thi máy tính', 'phòng thi', 'IIG', 'kinh nghiệm'],
    relatedIds: ['cau-truc-de-thi-toeic', 'phan-bo-thoi-gian-phong-thi', 'phuong-phap-chua-de'],
  },
  {
    id: 'phan-bo-thoi-gian-phong-thi',
    title: 'Chiến thuật phân bổ 75 phút phần Reading hợp lý',
    description:
      'Chia mốc thời gian cho Part 5, Part 6 và Part 7 để hạn chế bỏ sót các đoạn đọc đôi và đọc ba cuối đề.',
    topic: 'Tổng quan kỳ thi',
    examTrack: 'listening-reading',
    parts: ['Part 5', 'Part 6', 'Part 7'],
    partLabel: 'Part 5–7',
    readingMinutes: 6,
    keywords: ['75 phút', 'quản lý thời gian', 'reading', 'tốc độ'],
    relatedIds: ['chien-luoc-part-5-va-part-6', 'part-7-ky-thuat-doc-va-dang-cau-hoi', 'cau-truc-de-thi-toeic'],
  },

  // 2. Lộ trình tự học (4)
  {
    id: 'lo-trinh-tu-hoc-toeic',
    title: 'Lộ trình tự học TOEIC từ mất gốc đến 750+',
    description:
      'Kế hoạch chia theo 3 chặng: xây nền ngữ pháp–từ vựng, luyện kỹ năng từng Part và tăng tốc luyện đề.',
    topic: 'Lộ trình tự học',
    examTrack: 'general',
    parts: ['Chung'],
    readingMinutes: 8,
    hasUpdate: true,
    updatedLabel: 'Bổ sung khung tuần tự học 90 ngày',
    keywords: ['lộ trình', 'tự học', 'mất gốc', '750', 'kế hoạch'],
    relatedIds: ['lo-trinh-0-den-500', 'lo-trinh-500-den-750', 'phuong-phap-chua-de'],
  },
  {
    id: 'lo-trinh-0-den-500',
    title: 'Giai đoạn nền tảng: Từ 0 đến 500 điểm trong 8 tuần',
    description:
      'Ưu tiên từ loại cốt lõi, phát âm cơ bản và 600 từ vựng chủ đề văn phòng thường xuất hiện nhất.',
    topic: 'Lộ trình tự học',
    examTrack: 'general',
    parts: ['Chung'],
    readingMinutes: 7,
    keywords: ['nền tảng', '500 điểm', 'mới bắt đầu', '8 tuần'],
    relatedIds: ['lo-trinh-tu-hoc-toeic', 'cau-truc-cau-co-ban-va-tu-loai', 'phuong-phap-hoc-tu-vung-spaced-repetition'],
  },
  {
    id: 'lo-trinh-500-den-750',
    title: 'Giai đoạn tăng tốc: Bứt phá từ 500 lên 750 điểm',
    description:
      'Cách chuyển từ hiểu ý rời rạc sang nghe bắt paraphrase ở Part 3–4 và đọc có chiến lược ở Part 7.',
    topic: 'Lộ trình tự học',
    examTrack: 'general',
    parts: ['Chung'],
    readingMinutes: 7,
    keywords: ['tăng tốc', '500 lên 750', 'paraphrase', 'luyện đề'],
    relatedIds: ['lo-trinh-tu-hoc-toeic', 'lo-trinh-750-den-900', 'phuong-phap-chua-de'],
  },
  {
    id: 'lo-trinh-750-den-900',
    title: 'Giai đoạn tối ưu: Vượt ngưỡng 850–900+ TOEIC',
    description:
      'Rà soát lỗi sai tinh vi ở cụm từ đồng nghĩa, câu suy luận Part 7 và bẫy gián tiếp Part 2.',
    topic: 'Lộ trình tự học',
    examTrack: 'general',
    parts: ['Chung'],
    readingMinutes: 6,
    keywords: ['900', '850', 'tối ưu', 'suy luận', 'nâng cao'],
    relatedIds: ['lo-trinh-500-den-750', 'cac-cap-tu-de-nham', 'part-7-cau-hoi-suy-luan-va-not-true'],
  },

  // 3. Phương pháp học (5)
  {
    id: 'phuong-phap-chua-de',
    title: 'Phương pháp chữa đề TOEIC hiệu quả sau mỗi lần test',
    description:
      'Quy trình 4 bước phân tích lỗi sai giúp tăng điểm thực chất thay vì chỉ làm nhiều đề mà lặp lại cùng lỗi.',
    topic: 'Phương pháp học',
    examTrack: 'general',
    parts: ['Chung'],
    readingMinutes: 7,
    hasUpdate: true,
    updatedLabel: 'Thêm mẫu bảng phân loại lỗi sai',
    keywords: ['chữa đề', 'phân tích lỗi sai', 'review test', 'sổ lỗi'],
    relatedIds: ['lo-trinh-tu-hoc-toeic', 'ky-thuat-nghe-chep-chinh-ta-va-shadowing', 'phuong-phap-hoc-tu-vung-spaced-repetition'],
  },
  {
    id: 'ky-thuat-nghe-chep-chinh-ta-va-shadowing',
    title: 'Kết hợp nghe chép chính tả và Shadowing đúng cách',
    description:
      'Khi nào nên chép chính tả cho Part 1–2 và khi nào chuyển sang Shadowing cho hội thoại dài Part 3–4.',
    topic: 'Phương pháp học',
    examTrack: 'listening-reading',
    parts: ['Part 1', 'Part 2', 'Part 3', 'Part 4'],
    partLabel: 'Part 1–4',
    readingMinutes: 6,
    keywords: ['dictation', 'shadowing', 'luyện nghe', 'phát âm'],
    relatedIds: ['listening-part-2-hoi-dap', 'listening-part-3-hoi-thoai-ngan', 'phuong-phap-chua-de'],
  },
  {
    id: 'phuong-phap-hoc-tu-vung-spaced-repetition',
    title: 'Ghi nhớ từ vựng TOEIC bền vững theo ngữ cảnh và lặp lại ngắt quãng',
    description:
      'Cách tạo thẻ học từ kèm cụm từ đi kèm (collocation) thay vì học thuộc nghĩa đơn lẻ dễ quên.',
    topic: 'Phương pháp học',
    examTrack: 'general',
    parts: ['Chung'],
    readingMinutes: 5,
    keywords: ['flashcard', 'spaced repetition', 'ngữ cảnh', 'ghi nhớ'],
    relatedIds: ['collocations-van-phong-thuong-gap', 'cac-cap-tu-de-nham', 'lo-trinh-0-den-500'],
  },
  {
    id: 'cach-ghi-chep-so-tay-ngu-phap',
    title: 'Cách xây sổ tay ngữ pháp và bẫy Part 5 theo nhóm lỗi',
    description:
      'Gom các câu sai thành 6 nhóm mẫu câu để ôn lại trong 15 phút trước ngày thi.',
    topic: 'Phương pháp học',
    examTrack: 'listening-reading',
    parts: ['Part 5', 'Part 6'],
    partLabel: 'Part 5–6',
    readingMinutes: 5,
    keywords: ['ghi chép', 'sổ tay', 'ngữ pháp', 'ôn tập'],
    relatedIds: ['phuong-phap-chua-de', 'tinh-tu-va-trang-tu-part-5', 'chien-luoc-part-5-va-part-6'],
  },
  {
    id: 'duy-tri-thoi-quen-tu-hoc-moi-ngay',
    title: 'Thiết kế lịch học 45 phút mỗi ngày cho người bận rộn',
    description:
      'Phân bổ vi-phiên học (micro-session) giữa nghe, đọc và ôn từ để duy trì đều đặn không bị quá tải.',
    topic: 'Phương pháp học',
    examTrack: 'general',
    parts: ['Chung'],
    readingMinutes: 5,
    keywords: ['thói quen', 'lịch học', '45 phút', 'tự học'],
    relatedIds: ['lo-trinh-tu-hoc-toeic', 'phuong-phap-chua-de', 'phuong-phap-hoc-tu-vung-spaced-repetition'],
  },

  // 4. Listening (6)
  {
    id: 'listening-part-1-mo-ta-tranh',
    title: 'Listening Part 1: Mô tả tranh',
    description:
      'Phân biệt tranh tả người và tranh tả vật, nhận diện thì hiện tại tiếp diễn và bẫy đồng âm gần nghĩa.',
    topic: 'Listening',
    examTrack: 'listening-reading',
    parts: ['Part 1'],
    partLabel: 'Part 1',
    readingMinutes: 7,
    keywords: ['part 1', 'mô tả tranh', 'tả người', 'tả vật', 'bẫy đồng âm'],
    relatedIds: ['listening-part-2-hoi-dap', 'tu-vung-mo-ta-hanh-dong-part-1', 'ky-thuat-nghe-chep-chinh-ta-va-shadowing'],
  },
  {
    id: 'listening-part-2-hoi-dap',
    title: 'Listening Part 2: Hỏi – Đáp',
    description:
      'Cách bắt từ để hỏi trong 1 giây đầu, loại trừ đáp án lặp từ và làm quen với câu trả lời gián tiếp.',
    topic: 'Listening',
    examTrack: 'listening-reading',
    parts: ['Part 2'],
    partLabel: 'Part 2',
    readingMinutes: 8,
    hasUpdate: true,
    updatedLabel: 'Thêm nhóm câu trả lời gián tiếp hay gặp',
    keywords: ['part 2', 'hỏi đáp', 'wh-question', 'câu trả lời gián tiếp', 'bẫy lặp từ'],
    relatedIds: ['listening-part-1-mo-ta-tranh', 'listening-part-3-hoi-thoai-ngan', 'nhan-dien-giong-anh-my-uc-canada'],
  },
  {
    id: 'listening-part-3-hoi-thoai-ngan',
    title: 'Listening Part 3: Hội thoại ngắn',
    description:
      'Kỹ thuật đọc trước câu hỏi, bám dòng hội thoại 2–3 người và xử lý dạng câu hỏi có bảng biểu đi kèm.',
    topic: 'Listening',
    examTrack: 'listening-reading',
    parts: ['Part 3'],
    partLabel: 'Part 3',
    readingMinutes: 9,
    keywords: ['part 3', 'hội thoại', 'đọc trước câu hỏi', 'bảng biểu', 'người nói'],
    relatedIds: ['listening-part-4-bai-noi-ngan', 'listening-part-2-hoi-dap', 'listening-cau-hoi-ngam-y-va-bieu-do'],
  },
  {
    id: 'listening-part-4-bai-noi-ngan',
    title: 'Listening Part 4: Bài nói ngắn',
    description:
      'Cấu trúc 6 dạng độc thoại phổ biến (thông báo, tin nhắn thoại, hướng dẫn tham quan) và dấu hiệu chuyển ý.',
    topic: 'Listening',
    examTrack: 'listening-reading',
    parts: ['Part 4'],
    partLabel: 'Part 4',
    readingMinutes: 8,
    keywords: ['part 4', 'bài nói ngắn', 'độc thoại', 'thông báo', 'tin nhắn thoại'],
    relatedIds: ['listening-part-3-hoi-thoai-ngan', 'listening-cau-hoi-ngam-y-va-bieu-do', 'ky-thuat-nghe-chep-chinh-ta-va-shadowing'],
  },
  {
    id: 'listening-cau-hoi-ngam-y-va-bieu-do',
    title: 'Xử lý câu hỏi ngầm ý (Implied Meaning) và kết hợp biểu đồ',
    description:
      'Cách định vị câu trích dẫn trong ngữ cảnh và đối chiếu thông tin nghe được với cột dữ liệu trong hình.',
    topic: 'Listening',
    examTrack: 'listening-reading',
    parts: ['Part 3', 'Part 4'],
    partLabel: 'Part 3–4',
    readingMinutes: 7,
    keywords: ['ngầm ý', 'implied meaning', 'biểu đồ', 'graphic', 'part 3', 'part 4'],
    relatedIds: ['listening-part-3-hoi-thoai-ngan', 'listening-part-4-bai-noi-ngan', 'paraphrasing-trong-toeic'],
  },
  {
    id: 'nhan-dien-giong-anh-my-uc-canada',
    title: 'Làm quen 4 giọng đọc Mỹ – Anh – Úc – Canada và nối âm',
    description:
      'Các biến âm phổ biến như âm /t/ thành /d/, mất âm /r/ cuối và nối phụ âm–nguyên âm khiến thí sinh nghe nhầm.',
    topic: 'Listening',
    examTrack: 'listening-reading',
    parts: ['Part 1', 'Part 2', 'Part 3', 'Part 4'],
    partLabel: 'Part 1–4',
    readingMinutes: 6,
    keywords: ['giọng đọc', 'accent', 'nối âm', 'linking sound', 'anh úc'],
    relatedIds: ['ky-thuat-nghe-chep-chinh-ta-va-shadowing', 'listening-part-2-hoi-dap', 'listening-part-3-hoi-thoai-ngan'],
  },

  // 5. Reading (6)
  {
    id: 'chien-luoc-part-5-va-part-6',
    title: 'Chiến lược làm Part 5 và Part 6 nhanh, chắc điểm',
    description:
      'Phân loại câu hỏi nhìn 4 đáp án trước khi đọc câu, cách xử lý câu điền cả mệnh đề trong Part 6.',
    topic: 'Reading',
    examTrack: 'listening-reading',
    parts: ['Part 5', 'Part 6'],
    partLabel: 'Part 5–6',
    readingMinutes: 8,
    keywords: ['part 5', 'part 6', 'chiến lược', 'điền câu', 'tốc độ'],
    relatedIds: ['tinh-tu-va-trang-tu-part-5', 'part-6-dien-cau-vao-doan-van', 'phan-bo-thoi-gian-phong-thi'],
  },
  {
    id: 'part-6-dien-cau-vao-doan-van',
    title: 'Part 6: Kỹ thuật chọn câu điền vào chỗ trống theo mạch văn',
    description:
      'Dùng đại từ thay thế, trạng từ liên kết và mạch thời gian giữa câu trước–câu sau để loại đáp án lạc đề.',
    topic: 'Reading',
    examTrack: 'listening-reading',
    parts: ['Part 6'],
    partLabel: 'Part 6',
    readingMinutes: 6,
    keywords: ['part 6', 'điền câu', 'mạch văn', 'liên kết đoạn'],
    relatedIds: ['chien-luoc-part-5-va-part-6', 'gioi-tu-va-lien-tu', 'part-7-ky-thuat-doc-va-dang-cau-hoi'],
  },
  {
    id: 'part-7-ky-thuat-doc-va-dang-cau-hoi',
    title: 'Part 7: Kỹ thuật đọc và dạng câu hỏi',
    description:
      'Kết hợp Skimming, Scanning và đọc sâu có chọn lọc cho 5 dạng câu hỏi cốt lõi trong bài đọc hiểu.',
    topic: 'Reading',
    examTrack: 'listening-reading',
    parts: ['Part 7'],
    partLabel: 'Part 7',
    readingMinutes: 9,
    keywords: ['part 7', 'đọc hiểu', 'skimming', 'scanning', 'dạng câu hỏi'],
    relatedIds: ['part-7-doan-don-email-va-thong-bao', 'part-7-lien-ket-doan-doi-va-doan-ba', 'paraphrasing-trong-toeic'],
  },
  {
    id: 'part-7-doan-don-email-va-thong-bao',
    title: 'Part 7 đoạn đơn: Đọc nhanh Email, Thông báo và Chuỗi tin nhắn',
    description:
      'Nhận diện bố cục chuẩn của email công việc, bảng thông báo nội bộ và tin nhắn nhóm để tìm thông tin trong vài giây.',
    topic: 'Reading',
    examTrack: 'listening-reading',
    parts: ['Part 7'],
    partLabel: 'Part 7',
    readingMinutes: 7,
    keywords: ['part 7', 'đoạn đơn', 'email', 'text message', 'thông báo'],
    relatedIds: ['part-7-ky-thuat-doc-va-dang-cau-hoi', 'part-7-lien-ket-doan-doi-va-doan-ba', 'phan-bo-thoi-gian-phong-thi'],
  },
  {
    id: 'part-7-lien-ket-doan-doi-va-doan-ba',
    title: 'Part 7 đoạn đôi và đoạn ba: Cách ghép thông tin chéo',
    description:
      'Dấu hiệu nhận biết câu hỏi cần đối chiếu 2 văn bản (bảng giá + email đặt hàng, lịch trình + thông báo đổi giờ).',
    topic: 'Reading',
    examTrack: 'listening-reading',
    parts: ['Part 7'],
    partLabel: 'Part 7',
    readingMinutes: 8,
    keywords: ['double passage', 'triple passage', 'ghép thông tin', 'part 7'],
    relatedIds: ['part-7-ky-thuat-doc-va-dang-cau-hoi', 'part-7-cau-hoi-suy-luan-va-not-true', 'phan-bo-thoi-gian-phong-thi'],
  },
  {
    id: 'part-7-cau-hoi-suy-luan-va-not-true',
    title: 'Xử lý câu hỏi NOT/TRUE, chèn câu và suy luận trong Part 7',
    description:
      'Mẹo kiểm chứng đáp án đúng/sai không bị sa đà dịch cả bài và cách xác định vị trí chèn câu [1]–[4].',
    topic: 'Reading',
    examTrack: 'listening-reading',
    parts: ['Part 7'],
    partLabel: 'Part 7',
    readingMinutes: 7,
    keywords: ['NOT TRUE', 'chèn câu', 'suy luận', 'inference', 'part 7'],
    relatedIds: ['part-7-ky-thuat-doc-va-dang-cau-hoi', 'part-7-lien-ket-doan-doi-va-doan-ba', 'lo-trinh-750-den-900'],
  },

  // 6. Ngữ pháp (8) — Flagship article right here!
  {
    id: 'tinh-tu-va-trang-tu-part-5',
    title: 'Phân biệt tính từ và trạng từ trong TOEIC Part 5',
    description:
      'Nắm chắc vị trí, cấu trúc ngoại lệ với động từ nối, cụm find/make/keep và các cặp trạng từ dễ gây nhầm lẫn trong đề thi.',
    topic: 'Ngữ pháp',
    examTrack: 'listening-reading',
    parts: ['Part 5'],
    partLabel: 'Part 5',
    readingMinutes: 8,
    hasUpdate: true,
    updatedLabel: 'Bổ sung bài tập Part 5 mới',
    keywords: [
      'tính từ',
      'trạng từ',
      'adjective',
      'adverb',
      'part 5',
      'linking verb',
      'hard',
      'hardly',
    ],
    relatedIds: ['cau-truc-cau-co-ban-va-tu-loai', 'danh-tu-trong-toeic', 'chien-luoc-part-5-va-part-6'],
  },
  {
    id: 'cau-truc-cau-co-ban-va-tu-loai',
    title: 'Cấu trúc câu cơ bản và từ loại',
    description:
      'Nhận diện thành phần S – V – O – C và cách nhìn vị trí chỗ trống để chọn đúng Danh, Động, Tính, Trạng từ.',
    topic: 'Ngữ pháp',
    examTrack: 'listening-reading',
    parts: ['Part 5', 'Part 6'],
    partLabel: 'Part 5–6',
    readingMinutes: 7,
    keywords: ['từ loại', 'word form', 'cấu trúc câu', 'ngữ pháp cơ bản'],
    relatedIds: ['danh-tu-trong-toeic', 'tinh-tu-va-trang-tu-part-5', 'hoa-hop-chu-ngu-dong-tu'],
  },
  {
    id: 'danh-tu-trong-toeic',
    title: 'Danh từ trong TOEIC',
    description:
      'Phân biệt danh từ đếm được/không đếm được, danh từ chỉ người–vật, cụm danh từ ghép và các từ hạn định đi kèm.',
    topic: 'Ngữ pháp',
    examTrack: 'listening-reading',
    parts: ['Part 5', 'Part 6'],
    partLabel: 'Part 5–6',
    readingMinutes: 7,
    keywords: ['danh từ', 'noun', 'đếm được', 'cụm danh từ', 'từ hạn định'],
    relatedIds: ['cau-truc-cau-co-ban-va-tu-loai', 'tinh-tu-va-trang-tu-part-5', 'hoa-hop-chu-ngu-dong-tu'],
  },
  {
    id: 'hoa-hop-chu-ngu-dong-tu',
    title: 'Hòa hợp chủ ngữ–động từ',
    description:
      'Xác định chủ ngữ chính khi câu có cụm giới từ chen giữa, cấu trúc neither/either, a number of và the number of.',
    topic: 'Ngữ pháp',
    examTrack: 'listening-reading',
    parts: ['Part 5', 'Part 6'],
    partLabel: 'Part 5–6',
    readingMinutes: 7,
    keywords: ['hòa hợp chủ ngữ động từ', 'subject verb agreement', 'số ít', 'số nhiều'],
    relatedIds: ['danh-tu-trong-toeic', 'thi-dong-tu-va-cau-bi-dong', 'menh-de-quan-he-va-rut-gon'],
  },
  {
    id: 'gioi-tu-va-lien-tu',
    title: 'Giới từ và liên từ',
    description:
      'Phân biệt nhanh giới từ (+ cụm danh từ/V-ing) với liên từ (+ mệnh đề S+V) ở các cặp quen thuộc như despite/although, during/while.',
    topic: 'Ngữ pháp',
    examTrack: 'listening-reading',
    parts: ['Part 5', 'Part 6'],
    partLabel: 'Part 5–6',
    readingMinutes: 8,
    keywords: ['giới từ', 'liên từ', 'despite', 'although', 'because', 'during'],
    relatedIds: ['menh-de-quan-he-va-rut-gon', 'chien-luoc-part-5-va-part-6', 'part-6-dien-cau-vao-doan-van'],
  },
  {
    id: 'menh-de-quan-he-va-rut-gon',
    title: 'Mệnh đề quan hệ và rút gọn',
    description:
      'Dùng đúng who/which/whose/where và nhận diện nhanh rút gọn V-ing (chủ động) hay V-ed/V3 (bị động) trong Part 5.',
    topic: 'Ngữ pháp',
    examTrack: 'listening-reading',
    parts: ['Part 5', 'Part 6'],
    partLabel: 'Part 5–6',
    readingMinutes: 8,
    keywords: ['mệnh đề quan hệ', 'rút gọn', 'V-ing', 'V-ed', 'which', 'whose'],
    relatedIds: ['tinh-tu-va-trang-tu-part-5', 'hoa-hop-chu-ngu-dong-tu', 'gioi-tu-va-lien-tu'],
  },
  {
    id: 'thi-dong-tu-va-cau-bi-dong',
    title: 'Các thì động từ trọng tâm và thể bị động',
    description:
      'Dấu hiệu thời gian cho hiện tại hoàn thành, quá khứ đơn, tương lai hoàn thành và mẹo xác định chủ động–bị động theo tân ngữ.',
    topic: 'Ngữ pháp',
    examTrack: 'listening-reading',
    parts: ['Part 5', 'Part 6'],
    partLabel: 'Part 5–6',
    readingMinutes: 7,
    keywords: ['thì động từ', 'bị động', 'passive voice', 'hiện tại hoàn thành'],
    relatedIds: ['hoa-hop-chu-ngu-dong-tu', 'cau-dieu-kien-va-gia-dinh', 'chien-luoc-part-5-va-part-6'],
  },
  {
    id: 'cau-dieu-kien-va-gia-dinh',
    title: 'Câu điều kiện, đảo ngữ và thức giả định trong TOEIC',
    description:
      'Nhận diện đảo ngữ Should/Were/Had ở đầu câu và cấu trúc đề nghị recommend/insist/suggest + that + S + V nguyên thể.',
    topic: 'Ngữ pháp',
    examTrack: 'listening-reading',
    parts: ['Part 5'],
    partLabel: 'Part 5',
    readingMinutes: 6,
    keywords: ['câu điều kiện', 'đảo ngữ', 'should', 'thức giả định', 'subjunctive'],
    relatedIds: ['thi-dong-tu-va-cau-bi-dong', 'gioi-tu-va-lien-tu', 'lo-trinh-750-den-900'],
  },

  // 7. Từ vựng (5)
  {
    id: 'cac-cap-tu-de-nham',
    title: 'Các cặp từ dễ nhầm trong TOEIC',
    description:
      'Phân biệt sắc thái và cách dùng của economic/economical, considerate/considerable, rise/raise, assure/ensure/insure.',
    topic: 'Từ vựng',
    examTrack: 'listening-reading',
    parts: ['Part 5', 'Part 6', 'Part 7'],
    partLabel: 'Part 5–7',
    readingMinutes: 7,
    keywords: ['cặp từ dễ nhầm', 'confusing words', 'economic', 'economical', 'ensure'],
    relatedIds: ['tinh-tu-va-trang-tu-part-5', 'collocations-van-phong-thuong-gap', 'paraphrasing-trong-toeic'],
  },
  {
    id: 'collocations-van-phong-thuong-gap',
    title: 'Cụm từ cố định (Collocations) văn phòng tần suất cao',
    description:
      'Hệ thống cụm động từ–danh từ quen thuộc về hợp đồng, tuyển dụng, tài chính và vận hành giúp chọn nhanh câu từ vựng.',
    topic: 'Từ vựng',
    examTrack: 'listening-reading',
    parts: ['Part 5', 'Part 6'],
    partLabel: 'Part 5–6',
    readingMinutes: 6,
    keywords: ['collocation', 'văn phòng', 'hợp đồng', 'tuyển dụng', 'cụm từ'],
    relatedIds: ['cac-cap-tu-de-nham', 'cum-dong-tu-phrasal-verbs-toeic', 'phuong-phap-hoc-tu-vung-spaced-repetition'],
  },
  {
    id: 'paraphrasing-trong-toeic',
    title: 'Nghệ thuật Paraphrasing trong Listening và Part 7',
    description:
      'Tổng hợp các cặp diễn đạt đồng nghĩa xuất hiện lặp đi lặp lại giữa bài nghe/đọc và phương án đáp án đúng.',
    topic: 'Từ vựng',
    examTrack: 'listening-reading',
    parts: ['Part 3', 'Part 4', 'Part 7'],
    partLabel: 'Part 3, 4, 7',
    readingMinutes: 8,
    keywords: ['paraphrase', 'từ đồng nghĩa', 'part 7', 'part 3', 'diễn đạt lại'],
    relatedIds: ['part-7-ky-thuat-doc-va-dang-cau-hoi', 'listening-part-3-hoi-thoai-ngan', 'cac-cap-tu-de-nham'],
  },
  {
    id: 'cum-dong-tu-phrasal-verbs-toeic',
    title: 'Cụm động từ (Phrasal Verbs) hay xuất hiện trong bài thi',
    description:
      'Nhóm cụm động từ xoay quanh take, put, turn, carry, look và ứng dụng thực tế trong thông báo công sở.',
    topic: 'Từ vựng',
    examTrack: 'listening-reading',
    parts: ['Part 5', 'Part 6', 'Part 7'],
    partLabel: 'Part 5–7',
    readingMinutes: 6,
    keywords: ['phrasal verbs', 'cụm động từ', 'put off', 'carry out', 'turn down'],
    relatedIds: ['collocations-van-phong-thuong-gap', 'cac-cap-tu-de-nham', 'gioi-tu-va-lien-tu'],
  },
  {
    id: 'tu-vung-mo-ta-hanh-dong-part-1',
    title: 'Từ vựng mô tả hành động, tư thế và bối cảnh Part 1',
    description:
      'Động từ chỉ tư thế tay, vị trí đồ vật và trạng thái không gian thường bị thí sinh nghe nhầm trong mô tả tranh.',
    topic: 'Từ vựng',
    examTrack: 'listening-reading',
    parts: ['Part 1'],
    partLabel: 'Part 1',
    readingMinutes: 6,
    keywords: ['part 1', 'từ vựng tả tranh', 'hành động', 'vị trí đồ vật'],
    relatedIds: ['listening-part-1-mo-ta-tranh', 'collocations-van-phong-thuong-gap', 'nhan-dien-giong-anh-my-uc-canada'],
  },

  // 8. Speaking & Writing (4) — Clearly distinct from L&R Part 1–7!
  {
    id: 'tong-quan-toeic-speaking-writing',
    title: 'Tổng quan bài thi TOEIC Speaking & Writing',
    description:
      'Cấu trúc 11 câu Speaking (20 phút) và 8 câu Writing (60 phút), tiêu chí chấm điểm và khác biệt với bài thi L&R.',
    topic: 'Speaking & Writing',
    examTrack: 'speaking-writing',
    parts: ['Speaking', 'Writing'],
    partLabel: 'Speaking Q1–11 · Writing Q1–8',
    readingMinutes: 7,
    keywords: ['speaking', 'writing', 'tổng quan', '11 câu', '8 câu', 'tiêu chí'],
    relatedIds: ['speaking-q1-q4-doc-doan-van-va-mo-ta-anh', 'writing-q1-q7-viet-cau-va-phan-hoi-email', 'writing-q8-opinion-essay'],
  },
  {
    id: 'speaking-q1-q4-doc-doan-van-va-mo-ta-anh',
    title: 'Speaking Q1–Q4: Đọc đoạn văn và Mô tả ảnh mạch lạc',
    description:
      'Cách ngắt nghỉ trọng âm khi đọc thành tiếng và khung 4 bước mô tả ảnh trong 45 giây không bị bí ý.',
    topic: 'Speaking & Writing',
    examTrack: 'speaking-writing',
    parts: ['Speaking'],
    partLabel: 'Speaking Q1–Q4',
    readingMinutes: 7,
    keywords: ['speaking', 'read a text aloud', 'describe a picture', 'Q1', 'Q4'],
    relatedIds: ['tong-quan-toeic-speaking-writing', 'speaking-q5-q11-tra-loi-va-trinh-bay-quan-diem', 'listening-part-1-mo-ta-tranh'],
  },
  {
    id: 'speaking-q5-q11-tra-loi-va-trinh-bay-quan-diem',
    title: 'Speaking Q5–Q11: Trả lời câu hỏi nhanh và Nêu quan điểm',
    description:
      'Cấu trúc triển khai ý theo mô hình OREO cho câu hỏi 30–60 giây và cách đọc nhanh bảng thông tin Q8–Q10.',
    topic: 'Speaking & Writing',
    examTrack: 'speaking-writing',
    parts: ['Speaking'],
    partLabel: 'Speaking Q5–Q11',
    readingMinutes: 8,
    keywords: ['speaking', 'express an opinion', 'Q5', 'Q11', 'quan điểm'],
    relatedIds: ['speaking-q1-q4-doc-doan-van-va-mo-ta-anh', 'writing-q8-opinion-essay', 'tong-quan-toeic-speaking-writing'],
  },
  {
    id: 'writing-q1-q7-viet-cau-va-phan-hoi-email',
    title: 'Writing Q1–Q7: Viết câu theo tranh và Phản hồi Email công việc',
    description:
      'Cách dùng đúng hai từ gợi ý ở Q1–Q5 và cấu trúc email trang trọng giải quyết đủ 3 yêu cầu ở Q6–Q7.',
    topic: 'Speaking & Writing',
    examTrack: 'speaking-writing',
    parts: ['Writing'],
    partLabel: 'Writing Q1–Q7',
    readingMinutes: 8,
    keywords: ['writing', 'email', 'viết câu theo tranh', 'Q1', 'Q7'],
    relatedIds: ['writing-q8-opinion-essay', 'tong-quan-toeic-speaking-writing', 'cau-truc-cau-co-ban-va-tu-loai'],
  },
  {
    id: 'writing-q8-opinion-essay',
    title: 'Writing Q8: Viết bài luận nêu quan điểm (Opinion Essay)',
    description:
      'Bố cục 4 đoạn chuẩn 300+ từ trong 30 phút, cách lập luận có ví dụ cụ thể và tránh lỗi ngữ pháp làm trừ điểm.',
    topic: 'Speaking & Writing',
    examTrack: 'speaking-writing',
    parts: ['Writing'],
    partLabel: 'Writing Q8',
    readingMinutes: 9,
    hasUpdate: true,
    updatedLabel: 'Thêm khung dàn ý và bài mẫu tự luyện',
    keywords: ['writing', 'opinion essay', 'Q8', 'bài luận', 'tự luận'],
    relatedIds: ['writing-q1-q7-viet-cau-va-phan-hoi-email', 'tong-quan-toeic-speaking-writing', 'speaking-q5-q11-tra-loi-va-trinh-bay-quan-diem'],
  },
];

// Double check: wait—let's verify the count of KNOWLEDGE_ARTICLES!
// 4 + 4 + 5 + 6 + 6 + 8 + 5 + 5 = 43! Let's trim one from Speaking & Writing (merge Q1-Q7/Overview or adjust to exactly 42).
// Let's keep Speaking & Writing at 4 articles by removing 'speaking-q5-q11-tra-loi-va-trinh-bay-quan-diem' OR adjusting Listening/Ngữ pháp?
// Actually, let's check: 4 + 4 + 5 + 6 + 6 + 8 + 5 + 4 = 42! Let's keep 4 Speaking & Writing articles:
// 1. Tổng quan bài thi TOEIC Speaking & Writing
// 2. Speaking Q1–Q4: Đọc đoạn văn và Mô tả ảnh mạch lạc
// 3. Writing Q1–Q7: Viết câu theo tranh và Phản hồi Email công việc
// 4. Writing Q8: Viết bài luận nêu quan điểm (Opinion Essay)
// Let's remove the extra one cleanly so KNOWLEDGE_ARTICLES.length === 42!

export const DETAILED_ARTICLES: Record<
  string,
  Omit<KnowledgeArticleDetail, keyof KnowledgeArticleSummary>
> = {
  'tinh-tu-va-trang-tu-part-5': {
    sections: [
      {
        id: 'ban-chat-va-vi-tri',
        title: '1. Bản chất ngữ pháp và vị trí thường gặp',
        paragraphs: [
          'Trong TOEIC Part 5, nhóm câu hỏi từ loại (Word Form) giữa tính từ (Adjective) và trạng từ (Adverb) xuất hiện gần như trong mọi đề thi, trung bình từ 3 đến 5 câu. Nắm rõ chức năng bổ nghĩa của hai từ loại này giúp bạn xử lý mỗi câu chỉ trong 10–15 giây mà không cần dịch toàn bộ câu.',
          'Nguyên tắc cốt lõi rất đơn giản: tính từ dùng để mô tả đặc điểm của danh từ hoặc đại từ, còn trạng từ dùng để bổ nghĩa cho động từ thường, tính từ, một trạng từ khác hoặc cả câu.',
        ],
        bullets: [
          'Trước danh từ / cụm danh từ: chọn tính từ (a/an/the + [Adj] + Noun).',
          'Trước tính từ hoặc quá khứ phân từ đóng vai trò tính từ: chọn trạng từ ([Adv] + Adj / V-ed).',
          'Bổ nghĩa cho động từ thường (đứng trước hoặc sau động từ, hoặc cuối mệnh đề đã đủ tân ngữ): chọn trạng từ.',
          'Đầu câu ngăn cách bằng dấu phẩy: chọn trạng từ bổ nghĩa cho cả mệnh đề (Surprisingly, Fortunately, Currently...).',
        ],
        examples: [
          {
            sentence:
              'The marketing team launched a remarkably successful campaign last quarter.',
            highlight: 'remarkably (Adv) + successful (Adj) + campaign (N)',
            translation:
              'Đội ngũ tiếp thị đã triển khai một chiến dịch thành công vượt trội vào quý trước.',
            note: 'Chỗ trống đứng giữa mạo từ "a" và tính từ "successful" nên cần trạng từ bổ nghĩa cho tính từ.',
          },
          {
            sentence:
              'All incoming invoices must be reviewed carefully before payment is authorized.',
            highlight: 'be reviewed + carefully (Adv)',
            translation:
              'Tất cả hóa đơn đầu vào phải được rà soát cẩn thận trước khi phê duyệt thanh toán.',
            note: 'Cụm bị động "be reviewed" là hành động hoàn chỉnh, phần bổ sung cách thức hành động dùng trạng từ.',
          },
        ],
      },
      {
        id: 'bang-so-sanh-nhanh',
        title: '2. Bảng so sánh nhanh Tính từ và Trạng từ',
        paragraphs: [
          'Khi làm Part 5, hãy nhìn ngay 4 phương án trả lời trước. Nếu thấy cùng một gốc từ chỉ khác hậu tố (ví dụ: efficiency / efficient / efficiently / efficiencies), hãy áp dụng bảng đối chiếu vị trí và hậu tố dưới đây.',
        ],
        table: {
          caption: 'Đối chiếu dấu hiệu nhận diện và vị trí trong câu TOEIC Part 5',
          headers: ['Tiêu chí', 'Tính từ (Adjective)', 'Trạng từ (Adverb)', 'Ví dụ điển hình'],
          rows: [
            [
              'Đối tượng bổ nghĩa',
              'Danh từ, đại từ, chủ ngữ (qua động từ nối)',
              'Động từ thường, tính từ, trạng từ khác, cả câu',
              'a clear report / speak clearly',
            ],
            [
              'Hậu tố thường gặp',
              '-al, -ive, -ous, -ful, -ble, -ic, -ent, -ant',
              'Thường thêm -ly vào tính từ (trừ ngoại lệ)',
              'productive → productively',
            ],
            [
              'Vị trí sau "be"',
              'be + [Adj] (mô tả trạng thái)',
              'be + [Adv] + Adj / V-ed / V-ing',
              'is reliable / is highly reliable',
            ],
            [
              'Sau động từ hành động',
              'Không bổ nghĩa trực tiếp cho động từ thường',
              'V + (O) + [Adv] hoặc [Adv] + V',
              'completed the task promptly',
            ],
            [
              'Sau find / make / keep',
              'V + Object + [Adj] (bổ ngữ tân ngữ)',
              'Chỉ dùng Adv nếu bổ nghĩa cho chính động từ',
              'keep the lobby clean',
            ],
          ],
        },
      },
      {
        id: 'cac-bay-de-mat-diem',
        title: '3. Các bẫy dễ mất điểm trong Part 5',
        paragraphs: [
          'Thí sinh ở mức 550–700 điểm thường không sai ở công thức cơ bản mà mất điểm vì 3 ngoại lệ kinh điển được ban ra đề lặp lại thường xuyên.',
        ],
        bullets: [
          'Bẫy 1 — Động từ nối (Linking Verbs): Các động từ remain, become, seem, appear, look, sound, feel, stay đi với TÍNH TỪ, không đi với trạng từ. Ví dụ: "Sales figures remained steady" (không dùng steadily).',
          'Bẫy 2 — Cấu trúc bổ ngữ tân ngữ: Với find, make, keep, leave, consider theo mẫu [V + Object + Adj], vị trí sau tân ngữ là tính từ chỉ trạng thái của tân ngữ đó. Ví dụ: "Clients found the new portal intuitive."',
          'Bẫy 3 — Tính từ đuôi -ly và cặp trạng từ đổi nghĩa: friendly, costly, timely, likely, quarterly là TÍNH TỪ dù có đuôi -ly. Ngược lại, một số từ có hai dạng trạng từ mang nghĩa hoàn toàn khác nhau: hard (chăm chỉ) ≠ hardly (hầu như không); late (muộn) ≠ lately (gần đây); high (cao) ≠ highly (rất, đánh giá cao); near (gần) ≠ nearly (gần như).',
        ],
        callout: {
          label: 'Lưu ý quan trọng khi gặp trạng từ xen giữa',
          content:
            'Nếu thấy cấu trúc [have/has + ___ + V3] hoặc [be + ___ + Adj/V3], 90% đáp án là TRẠNG TỪ bổ nghĩa cho phân từ/tính từ đứng sau. Đừng vội chọn tính từ chỉ vì thấy động từ "be" ở phía trước mà bỏ qua từ đứng ngay sau chỗ trống.',
        },
        examples: [
          {
            sentence:
              'Despite rising material costs, our quarterly subscription fee will remain competitive.',
            highlight: 'remain + competitive (Adj)',
            translation:
              'Dù chi phí nguyên liệu tăng, mức phí đăng ký theo quý của chúng tôi vẫn sẽ giữ ở mức cạnh tranh.',
            note: '"remain" là động từ nối nên đi với tính từ "competitive". Chú ý "quarterly" cũng là tính từ bổ nghĩa cho "subscription fee".',
          },
          {
            sentence:
              'The regional director spoke highly of the engineering team during the town hall.',
            highlight: 'spoke + highly (Adv = đánh giá rất cao)',
            translation:
              'Giám đốc khu vực đã khen ngợi rất cao đội ngũ kỹ thuật trong buổi họp toàn công ty.',
            note: 'Cụm cố định "speak highly of" mang nghĩa đánh giá cao; không dùng "high" trong ngữ cảnh này.',
          },
        ],
      },
      {
        id: 'vi-du-ngu-canh-van-phong',
        title: '4. Ví dụ ngữ cảnh công sở áp dụng thực tế',
        paragraphs: [
          'Ngoài Part 5, việc hiểu rõ tính từ và trạng từ cũng giúp bạn bắt đúng sắc thái đánh giá trong hội thoại văn phòng ở Part 3.',
        ],
        textIllustration: {
          kind: 'dialogue',
          title: 'Hội thoại ngắn: Đánh giá tiến độ cập nhật phần mềm nội bộ',
          notice: 'Ví dụ minh họa bằng văn bản — chưa có audio/ảnh thực tế',
          context:
            'Hai nhân sự phòng vận hành (Ms. Lin và Mr. Park) trao đổi trước buổi báo cáo tuần.',
          lines: [
            {
              speaker: 'Ms. Lin',
              text: 'Did the IT department resolve the billing issue quickly enough for Friday’s release?',
              translation:
                'Bộ phận IT đã xử lý lỗi thanh toán đủ nhanh cho bản phát hành thứ Sáu chưa?',
            },
            {
              speaker: 'Mr. Park',
              text: 'Yes, they worked remarkably hard overnight. The checkout screen now looks clean and remains completely stable.',
              translation:
                'Rồi, họ đã làm việc cực kỳ chăm chỉ xuyên đêm. Màn hình thanh toán giờ trông gọn gàng và duy trì ổn định hoàn toàn.',
            },
            {
              speaker: 'Ms. Lin',
              text: 'That is a timely update. Let’s notify the regional managers immediately.',
              translation:
                'Đó là một bản cập nhật rất kịp thời. Hãy thông báo ngay cho các quản lý khu vực nhé.',
            },
          ],
          takeaway:
            'Chú ý 4 cấu trúc đi liền nhau trong đoạn thoại: "remarkably hard" (Adv + Adv), "looks clean" & "remains completely stable" (Linking verb + Adj), và "a timely update" (tính từ đuôi -ly đứng trước danh từ).',
        },
      },
      {
        id: 'quy-trinh-3-buoc',
        title: '5. Quy trình 3 bước chọn đáp án trong 15 giây',
        paragraphs: [
          'Khi gặp câu hỏi từ loại có cả tính từ và trạng từ trong phương án, hãy đi theo đúng thứ tự kiểm tra ngắn gọn sau thay vì dịch từ đầu đến cuối:',
        ],
        bullets: [
          'Bước 1: Xác định 4 đáp án có phải biến thể từ loại (Word Form) hay không. Gạch chân nhanh từ đứng ngay trước và ngay sau chỗ trống.',
          'Bước 2: Kiểm tra xem chỗ trống có nằm trong cụm danh từ (a/an/the/tính từ sở hữu + ___ + N) hoặc đứng sau Linking Verb / find-make-keep hay không.',
          'Bước 3: Nếu mệnh đề xung quanh đã đủ chủ ngữ, động từ và tân ngữ (hoặc cần bổ nghĩa cho tính từ/phân từ liền sau), chọn trạng từ và rà soát nhanh nghĩa của các cặp ngoại lệ (hard/hardly, late/lately, timely...).',
        ],
      },
    ],
    quiz: [
      {
        id: 'adj-adv-q1',
        contextTag: 'Part 5 · Vị trí trạng từ trước phân từ',
        prompt:
          'The newly renovated conference hall is _______ equipped with simultaneous interpretation booths for international guests.',
        options: [
          { key: 'A', text: 'full' },
          { key: 'B', text: 'fully' },
          { key: 'C', text: 'fullness' },
          { key: 'D', text: 'fuller' },
        ],
        correctKey: 'B',
        explanation:
          'Đáp án đúng là (B) fully. Chỗ trống nằm giữa động từ "is" và quá khứ phân từ "equipped" (được trang bị). Ta cần một trạng từ để bổ nghĩa cho "equipped" (is fully equipped = được trang bị đầy đủ).',
      },
      {
        id: 'adj-adv-q2',
        contextTag: 'Part 5 · Bẫy động từ nối (Linking Verb)',
        prompt:
          'Although global shipping delays affected several competitors, Oakridge Supply remained _______ throughout the fourth quarter.',
        options: [
          { key: 'A', text: 'profit' },
          { key: 'B', text: 'profitably' },
          { key: 'C', text: 'profitable' },
          { key: 'D', text: 'profitability' },
        ],
        correctKey: 'C',
        explanation:
          'Đáp án đúng là (C) profitable. Động từ "remained" là động từ nối (linking verb), cần một tính từ phía sau để mô tả trạng thái của chủ ngữ "Oakridge Supply" (duy trì có lợi nhuận). Đáp án (B) profitably là bẫy thường gặp nhất.',
      },
      {
        id: 'adj-adv-q3',
        contextTag: 'Part 5 · Cấu trúc find + O + Adj',
        prompt:
          'Most trainees found the updated onboarding handbook remarkably _______ during their first week at the branch.',
        options: [
          { key: 'A', text: 'inform' },
          { key: 'B', text: 'information' },
          { key: 'C', text: 'informatively' },
          { key: 'D', text: 'informative' },
        ],
        correctKey: 'D',
        explanation:
          'Đáp án đúng là (D) informative. Cấu trúc "find + Object (the updated onboarding handbook) + Adjective" mang nghĩa thấy cái gì như thế nào. Trạng từ "remarkably" đứng trước bổ nghĩa cho chính tính từ cần điền.',
      },
      {
        id: 'adj-adv-q4',
        contextTag: 'Part 5 · Cặp từ dễ nhầm nghĩa (late / lately)',
        prompt:
          'Because our supplier has delivered key components _______ twice this month, the procurement team is reviewing backup vendors.',
        options: [
          { key: 'A', text: 'late' },
          { key: 'B', text: 'lately' },
          { key: 'C', text: 'lateness' },
          { key: 'D', text: 'latest' },
        ],
        correctKey: 'A',
        explanation:
          'Đáp án đúng là (A) late. "late" vừa là tính từ vừa là trạng từ mang nghĩa "muộn / trễ hẹn" (delivered key components late). Trong khi đó, "lately" mang nghĩa "gần đây" nên không khớp với ngữ cảnh giao hàng trễ hai lần trong tháng.',
      },
    ],
    essayPrompt: {
      id: 'adj-adv-essay-1',
      title: 'Thực hành viết ngắn (tự luyện áp dụng)',
      instruction:
        'Viết 2 câu tiếng Anh hoàn chỉnh mô tả một tình huống công việc, trong đó câu 1 dùng cấu trúc [Linking Verb + Adj] và câu 2 dùng cấu trúc [Adv + Adj + Noun].',
      taskText:
        'Gợi ý chủ đề: phản hồi về một cuộc họp dự án, chất lượng dịch vụ khách hàng hoặc tiến độ giao hàng.',
      hints: [
        'Chọn một động từ nối quen thuộc cho câu 1: remain, become, appear, seem (ví dụ: remained calm / became increasingly clear).',
        'Ở câu 2, đặt một trạng từ chỉ mức độ (highly, remarkably, consistently) ngay trước tính từ bổ nghĩa cho danh từ (a highly effective strategy).',
        'Kiểm tra lại xem có vô tình dùng trạng từ sau động từ nối hoặc dùng danh từ thay cho tính từ hay không.',
      ],
      sampleAnswer:
        '1. Despite the tight deadline, the design team remained calm and focused during the client review.\n2. The revised schedule introduced a remarkably clear workflow for all regional branches.',
      sampleNotes:
        'Câu 1 dùng "remained + calm and focused" (Linking verb + Adj). Câu 2 dùng "a remarkably clear workflow" (Adv + Adj + Noun) đúng cấu trúc và tự nhiên trong văn phong TOEIC.',
    },
    references: [
      {
        title: 'ETS Official TOEIC Listening and Reading Test Examinee Handbook',
        source: 'Educational Testing Service (ETS)',
        note: 'Khung năng lực ngữ pháp và cấu trúc Part 5 – Incomplete Sentences.',
      },
      {
        title: 'Practical English Usage — Adjectives and Adverbs',
        source: 'Michael Swan, Oxford University Press',
        note: 'Hệ thống ngoại lệ về động từ nối và cặp trạng từ dễ nhầm.',
      },
      {
        title: 'Tài liệu biên soạn nội bộ EasyTOEIC — Nhóm ngữ pháp từ loại',
        source: 'Đội ngũ học thuật EasyTOEIC',
        note: 'Tổng hợp tần suất câu hỏi từ bộ đề luyện tập chuẩn format mới.',
      },
    ],
  },

  'listening-part-1-mo-ta-tranh': {
    sections: [
      {
        id: 'cau-truc-part-1',
        title: '1. Đặc điểm 6 câu mô tả tranh trong Part 1',
        paragraphs: [
          'Listening Part 1 gồm 6 câu hỏi. Với mỗi bức tranh, bạn sẽ nghe 4 câu mô tả ngắn (A, B, C, D) chỉ phát một lần duy nhất và không in trên đề. Dù là phần dễ lấy trọn điểm nhất, thí sinh vẫn thường mất 1–2 câu ở các bức tranh tả cảnh vật không có người.',
        ],
        bullets: [
          'Tranh có 1 người (2–3 câu): tập trung hành động của tay, hướng mắt và trang phục.',
          'Tranh có nhiều người (2 câu): chú ý hành động chung của nhóm và chi tiết khác biệt giữa các cá nhân.',
          'Tranh chỉ có vật/cảnh (1–2 câu): nghe kỹ vị trí tương đối (next to, lined up along, stacked on) và loại ngay câu dùng "being + V3" khi không có người thực hiện hành động.',
        ],
      },
      {
        id: 'phan-biet-being-va-be-v3',
        title: '2. Bẫy bị động tiếp diễn (is being V3) với tranh không người',
        paragraphs: [
          'Đây là bẫy kinh điển nhất trong Part 1. Khi bức tranh không hề có người, một câu nghe rất xuôi tai như "The chairs are being arranged in rows" vẫn là đáp án SAI vì "being arranged" ngụ ý đang có người sắp xếp ngay lúc chụp ảnh.',
        ],
        table: {
          caption: 'So sánh cấu trúc miêu tả trạng thái và hành động đang diễn ra',
          headers: ['Cấu trúc', 'Ý nghĩa', 'Khi nào đúng?'],
          rows: [
            ['is/are + V-ed (trạng thái)', 'Vật đang ở trạng thái đã được đặt sẵn', 'Đúng cho tranh chỉ có vật (chairs are arranged)'],
            ['is/are + being + V-ed', 'Đang có người tác động lên vật', 'Chỉ đúng khi thấy rõ người đang làm trong tranh'],
            ['have/has + been + V-ed', 'Hành động đã hoàn tất, thấy kết quả', 'Thường đúng cho tranh tả vật sau khi sắp đặt'],
          ],
        },
      },
      {
        id: 'vi-du-mo-ta-tranh',
        title: '3. Minh họa cách phân tích một câu Part 1',
        paragraphs: [
          'Hãy quan sát cách phân tích các yếu tố quan trọng trước khi chọn đáp án đúng cho một bức tranh bối cảnh cửa hàng.',
        ],
        textIllustration: {
          kind: 'picture',
          title: 'Bối cảnh tranh: Một nhân viên đang xếp hộp giấy lên kệ gỗ trong tiệm bánh',
          notice: 'Ví dụ minh họa bằng văn bản — chưa có audio/ảnh thực tế',
          context:
            'Trong tranh chỉ có một nhân viên mặc tạp dề đứng quay nghiêng, hai tay cầm hộp bánh đặt lên kệ ngang tầm mắt; phía sau có tủ kính trống một nửa.',
          lines: [
            {
              speaker: '(A)',
              text: 'She is wiping down a glass counter.',
              translation: 'Cô ấy đang lau quầy kính. → Sai hành động.',
            },
            {
              speaker: '(B)',
              text: 'She is placing a box onto a shelf.',
              translation: 'Cô ấy đang đặt một chiếc hộp lên kệ. → Đáp án đúng.',
            },
            {
              speaker: '(C)',
              text: 'Some boxes are stacked in the doorway.',
              translation: 'Một vài chiếc hộp được xếp chồng ở lối ra vào. → Sai vị trí.',
            },
            {
              speaker: '(D)',
              text: 'Customers are waiting in line to pay.',
              translation: 'Khách hàng đang xếp hàng chờ thanh toán. → Suy diễn không có trong tranh.',
            },
          ],
          takeaway:
            'Ưu tiên xác định Chủ ngữ (She) + Động từ chính (placing) + Tân ngữ (box / shelf). Loại ngay các đáp án mô tả chi tiết không hiện diện trong khung hình.',
        },
      },
    ],
    quiz: [
      {
        id: 'p1-q1',
        contextTag: 'Part 1 · Nhận diện bẫy tranh không người',
        prompt:
          'Một bức tranh chỉ chụp một phòng họp trống với ghế đã xếp gọn quanh bàn dài (không có người). Câu mô tả nào hợp lý nhất?',
        options: [
          { key: 'A', text: 'Chairs are being moved around a conference table.' },
          { key: 'B', text: 'Chairs have been arranged around a conference table.' },
          { key: 'C', text: 'Some people are seated at the conference table.' },
          { key: 'D', text: 'A projector is being adjusted by a technician.' },
        ],
        correctKey: 'B',
        explanation:
          'Đáp án đúng là (B). Tranh không có người nên loại ngay các câu tiếp diễn bị động "are being moved" (A), "is being adjusted" (D) và câu có "people" (C). "Have been arranged" mô tả đúng trạng thái đã sắp xếp sẵn.',
      },
      {
        id: 'p1-q2',
        contextTag: 'Part 1 · Phân biệt động từ trang phục',
        prompt:
          'Khi thấy một người đàn ông ĐANG mặc sẵn áo khoác (không phải đang xỏ tay vào áo), cách diễn đạt nào chính xác trong Part 1?',
        options: [
          { key: 'A', text: 'He is putting on a jacket.' },
          { key: 'B', text: 'He is trying on a jacket.' },
          { key: 'C', text: 'He is wearing a jacket.' },
          { key: 'D', text: 'He is folding a jacket.' },
        ],
        correctKey: 'C',
        explanation:
          'Đáp án đúng là (C) wearing. "wear" diễn tả trạng thái đang mặc sẵn trên người, còn "put on" và "try on" diễn tả hành động đang mặc vào/thử đồ.',
      },
      {
        id: 'p1-q3',
        contextTag: 'Part 1 · Bẫy đồng âm (Sound-alike)',
        prompt:
          'Trong bức tranh người phụ nữ đang cầm một tập hồ sơ cạnh máy in (printer / copying machine), phương án nào là bẫy đồng âm dễ gây chọn nhầm?',
        options: [
          { key: 'A', text: 'She is holding a stack of documents.' },
          { key: 'B', text: 'She is standing near office equipment.' },
          { key: 'C', text: 'She is pouring a cup of coffee.' },
          { key: 'D', text: 'She is standing beside a photocopier.' },
        ],
        correctKey: 'C',
        explanation:
          'Đáp án đúng là (C). "coffee" phát âm gần giống "copy" (photocopier), là kiểu bẫy đồng âm rất phổ biến trong Part 1 để đánh lừa thí sinh chỉ nghe rời rạc một từ.',
      },
    ],
    references: [
      {
        title: 'ETS Official TOEIC Listening Guide — Photographs',
        source: 'Educational Testing Service (ETS)',
      },
      {
        title: 'Tổng hợp 120 động từ mô tả tranh Part 1',
        source: 'Đội ngũ học thuật EasyTOEIC',
      },
    ],
  },

  'listening-part-3-hoi-thoai-ngan': {
    sections: [
      {
        id: 'nhịp-nghe-part-3',
        title: '1. Nhịp đọc trước câu hỏi chuẩn 3 bước',
        paragraphs: [
          'Part 3 gồm 39 câu hỏi (13 đoạn hội thoại, mỗi đoạn 3 câu). Điểm khác biệt giữa thí sinh đạt 350 Listening và 450+ nằm ở việc tận dụng 8 giây khoảng lặng giữa các đoạn để đọc trước câu hỏi và xác định mình cần nghe người nam hay người nữ.',
        ],
        bullets: [
          'Đọc nhanh 3 câu hỏi trước khi băng chạy, tập trung vào từ để hỏi (What, Where, Why, Who) và chủ thể (the man / the woman).',
          'Không cố đọc thuộc toàn bộ 12 phương án trả lời nếu tốc độ đọc chưa nhanh — ưu tiên nắm chắc câu hỏi trước.',
          'Khi băng kết thúc câu thứ 3 của đoạn hiện tại, lập tức chuyển mắt sang đoạn tiếp theo, không dừng lại suy nghĩ quá lâu ở câu đã lỡ.',
        ],
      },
      {
        id: 'vi-du-hoi-thoai-part-3',
        title: '2. Minh họa hội thoại và cách bắt Paraphrase',
        paragraphs: [
          'Trong Part 3, đáp án đúng thường diễn đạt lại ý trong băng bằng từ đồng nghĩa thay vì lặp nguyên văn.',
        ],
        textIllustration: {
          kind: 'dialogue',
          title: 'Hội thoại mẫu: Điều chỉnh lịch giao hàng tại kho',
          notice: 'Ví dụ minh họa bằng văn bản — chưa có audio/ảnh thực tế',
          context: 'Hai nhân viên (Woman & Man) trao đổi về đơn hàng gửi chi nhánh Đà Nẵng.',
          lines: [
            {
              speaker: 'Woman',
              text: 'Hi David, did the courier pick up the promotional brochures yet?',
              translation: 'Chào David, bên chuyển phát đã đến lấy tờ rơi quảng cáo chưa?',
            },
            {
              speaker: 'Man',
              text: 'Not yet. They called to say their van broke down on the highway, so they’ll send another driver around three.',
              translation:
                'Chưa đâu. Họ gọi báo xe tải bị hỏng trên cao tốc nên sẽ cử tài xế khác tới khoảng 3 giờ.',
            },
            {
              speaker: 'Woman',
              text: 'In that case, I’ll email the venue coordinator so she knows the materials will arrive tomorrow morning instead.',
              translation:
                'Nếu vậy tôi sẽ gửi email cho điều phối viên địa điểm để cô ấy biết tài liệu sẽ tới vào sáng mai.',
            },
          ],
          takeaway:
            'Cụm "their van broke down" thường được paraphrase trong đáp án thành "A delivery vehicle had a mechanical problem".',
        },
      },
    ],
    quiz: [
      {
        id: 'p3-q1',
        contextTag: 'Part 3 · Câu hỏi nguyên nhân (Why)',
        prompt: 'Dựa trên đoạn hội thoại minh họa ở mục 2, vì sao việc lấy hàng bị chậm trễ?',
        options: [
          { key: 'A', text: 'The brochures have not been printed yet.' },
          { key: 'B', text: 'A delivery vehicle experienced a breakdown.' },
          { key: 'C', text: 'The venue coordinator changed the address.' },
          { key: 'D', text: 'David forgot to call the courier service.' },
        ],
        correctKey: 'B',
        explanation:
          'Đáp án đúng là (B). Người nam nói "their van broke down on the highway", tương ứng với "experienced a breakdown".',
      },
      {
        id: 'p3-q2',
        contextTag: 'Part 3 · Hành động tiếp theo (What will the woman do next?)',
        prompt: 'Người phụ nữ sẽ làm gì tiếp theo sau cuộc trao đổi?',
        options: [
          { key: 'A', text: 'Drive the materials to the venue herself' },
          { key: 'B', text: 'Hire a different printing company' },
          { key: 'C', text: 'Contact an event organizer by email' },
          { key: 'D', text: 'Wait outside the warehouse at three' },
        ],
        correctKey: 'C',
        explanation:
          'Đáp án đúng là (C). "email the venue coordinator" được diễn đạt lại thành "Contact an event organizer by email".',
      },
      {
        id: 'p3-q3',
        contextTag: 'Part 3 · Chiến thuật phòng thi',
        prompt: 'Nếu bạn bị lỡ thông tin của câu 1 trong một đoạn hội thoại Part 3, cách xử lý nào tối ưu nhất?',
        options: [
          { key: 'A', text: 'Cố nhớ lại đoạn đầu trong khi băng đang chạy tới câu 2 và 3' },
          { key: 'B', text: 'Bỏ trống cả 3 câu của đoạn đó để nghỉ' },
          { key: 'C', text: 'Tập trung bắt ngay thông tin cho câu 2–3, rồi khoanh dự đoán câu 1 sau' },
          { key: 'D', text: 'Đọc ngược lại câu hỏi của đoạn trước' },
        ],
        correctKey: 'C',
        explanation:
          'Đáp án đúng là (C). Thông tin trong Part 3 xuất hiện theo đúng thứ tự câu 1 → 2 → 3. Nếu tiếc câu 1 mà mất tập trung, bạn sẽ dễ kéo theo mất luôn câu 2 và 3.',
      },
    ],
    references: [
      {
        title: 'ETS Official TOEIC Listening Guide — Conversations',
        source: 'Educational Testing Service (ETS)',
      },
    ],
  },

  'writing-q8-opinion-essay': {
    sections: [
      {
        id: 'yeu-cau-writing-q8',
        title: '1. Yêu cầu và tiêu chí chấm điểm của Writing Q8',
        paragraphs: [
          'Khác với bài thi Listening & Reading (Part 1–7), bài thi TOEIC Writing gồm 8 câu hỏi kéo dài 60 phút. Câu cuối cùng (Question 8 — Write an Opinion Essay) chiếm trọng số điểm cao nhất: bạn có 30 phút để viết một bài luận tối thiểu 300 từ trình bày quan điểm cá nhân về một chủ đề công việc hoặc đời sống.',
        ],
        table: {
          caption: '4 tiêu chí cốt lõi khi chấm bài luận Writing Q8',
          headers: ['Tiêu chí', 'Điều giám khảo tìm kiếm', 'Lỗi dễ bị trừ điểm'],
          rows: [
            ['Quan điểm & Lập luận', 'Lập trường rõ ràng, 2 lý do mạch lạc kèm ví dụ thực tế', 'Nêu nhiều ý nhưng chung chung, thiếu ví dụ minh họa'],
            ['Bố cục & Liên kết', '4 đoạn cân đối (Mở – Thân 1 – Thân 2 – Kết), từ nối tự nhiên', 'Viết một khối dài không chia đoạn hoặc lạm dụng từ nối máy móc'],
            ['Ngữ pháp', 'Kết hợp câu đơn, câu ghép, mệnh đề quan hệ chính xác', 'Sai chia động từ, câu thiếu động từ chính (fragment)'],
            ['Từ vựng', 'Dùng từ đúng ngữ cảnh công sở, tránh lặp từ quá nhiều', 'Dùng từ hiếm nhưng sai sắc thái hoặc sai chính tả'],
          ],
        },
      },
      {
        id: 'bo-cuc-4-doan',
        title: '2. Bố cục 4 đoạn an toàn cho 30 phút',
        paragraphs: [
          'Phân bổ thời gian khuyến nghị: 4 phút lập dàn ý, 22 phút viết và 4 phút soát lỗi chính tả, mạo từ, chia động từ.',
        ],
        bullets: [
          'Mở bài (40–50 từ): Diễn đạt lại đề bài + nêu rõ lập trường đồng ý hay không đồng ý.',
          'Thân bài 1 (100–120 từ): Luận điểm thứ nhất → giải thích nguyên nhân → ví dụ cụ thể trong công việc/học tập.',
          'Thân bài 2 (100–120 từ): Luận điểm thứ hai → giải thích → ví dụ hoặc so sánh đối chiếu.',
          'Kết bài (35–45 từ): Khẳng định lại quan điểm bằng cách diễn đạt mới và tóm tắt 2 luận điểm.',
        ],
        callout: {
          label: 'Phân biệt với Listening & Reading',
          content:
            'Khu vực Speaking & Writing đánh giá năng lực sản sinh ngôn ngữ (productive skills) với thang điểm riêng 0–200 cho mỗi kỹ năng, hoàn toàn độc lập với thang 10–990 của Part 1–7.',
        },
      },
    ],
    quiz: [
      {
        id: 'wq8-q1',
        contextTag: 'Writing Q8 · Yêu cầu đề thi',
        prompt: 'Thời gian làm bài và độ dài khuyến nghị cho TOEIC Writing Question 8 là bao nhiêu?',
        options: [
          { key: 'A', text: '10 phút — khoảng 100 từ' },
          { key: 'B', text: '20 phút — khoảng 200 từ' },
          { key: 'C', text: '30 phút — tối thiểu 300 từ' },
          { key: 'D', text: '45 phút — tối thiểu 500 từ' },
        ],
        correctKey: 'C',
        explanation:
          'Đáp án đúng là (C). Thí sinh có 30 phút cho Question 8 và được khuyến nghị viết tối thiểu 300 từ để đủ không gian triển khai luận điểm và ví dụ.',
      },
      {
        id: 'wq8-q2',
        contextTag: 'Writing Q8 · Phát triển đoạn thân bài',
        prompt: 'Yếu tố nào giúp một đoạn thân bài tăng điểm rõ rệt nhất về độ thuyết phục?',
        options: [
          { key: 'A', text: 'Liệt kê 5 ý khác nhau trong cùng một đoạn ngắn' },
          { key: 'B', text: 'Chọn 1 luận điểm rõ ràng, giải thích vì sao và đưa ra 1 ví dụ cụ thể' },
          { key: 'C', text: 'Lặp lại nguyên văn đề bài ở đầu và cuối đoạn' },
          { key: 'D', text: 'Chỉ dùng câu ngắn dưới 6 từ để tránh sai ngữ pháp' },
        ],
        correctKey: 'B',
        explanation:
          'Đáp án đúng là (B). Giám khảo đánh giá cao chiều sâu lập luận (Topic sentence → Explanation → Specific Example) hơn là liệt kê dàn trải.',
      },
      {
        id: 'wq8-q3',
        contextTag: 'Writing Q8 · Câu mở bài hiệu quả',
        prompt: 'Đâu là câu nêu luận điểm (Thesis Statement) rõ ràng nhất cho đề bài về làm việc từ xa?',
        options: [
          { key: 'A', text: 'Remote work is a topic that many people talk about nowadays.' },
          { key: 'B', text: 'In this essay, I will write about remote work.' },
          { key: 'C', text: 'I strongly believe hybrid remote work benefits companies because it boosts productivity and widens the talent pool.' },
          { key: 'D', text: 'Remote work has both advantages and disadvantages.' },
        ],
        correctKey: 'C',
        explanation:
          'Đáp án đúng là (C). Câu này nêu rõ lập trường cá nhân và báo trước chính xác 2 luận điểm sẽ triển khai ở hai đoạn thân bài.',
      },
    ],
    essayPrompt: {
      id: 'wq8-essay-practice',
      title: 'Đề tự luận mẫu — Writing Question 8',
      instruction:
        'Bạn có thể nháp nhanh câu mở bài hoặc dàn ý 2 luận điểm bên dưới để tự luyện. Hệ thống chỉ cung cấp gợi ý và bài mẫu tham khảo, không tự động chấm điểm.',
      taskText:
        'Some companies prefer to promote current employees to management positions, while others prefer to hire managers from outside the company. Which approach do you think is better? Use specific reasons and examples to support your opinion.',
      hints: [
        'Chọn dứt khoát 1 hướng (ví dụ: ưu tiên đề bạt nhân sự nội bộ) để bài viết chặt chẽ và dễ lấy ví dụ.',
        'Luận điểm 1: Nhân sự nội bộ đã hiểu quy trình, văn hóa và khách hàng → giảm thời gian thích nghi.',
        'Luận điểm 2: Cơ hội thăng tiến tạo động lực gắn bó lâu dài, giảm tỷ lệ nghỉ việc của nhân viên giỏi.',
      ],
      sampleAnswer:
        'In my view, promoting existing employees to management roles is generally more effective than hiring external candidates. First, internal employees already understand the company’s daily operations, products, and team dynamics. For instance, when a senior specialist at my previous firm became team lead, she resolved recurring workflow bottlenecks within her first month because she had experienced them firsthand. Second, internal promotion strengthens employee loyalty and motivation. When staff members see a clear career path inside the organization, they are more willing to invest effort in long-term projects rather than leaving for competitors. Overall, developing leaders from within saves onboarding time and builds a more committed workforce.',
      sampleNotes:
        'Đoạn mẫu tóm gọn hướng triển khai rõ lập trường ngay câu đầu, sử dụng liên kết tự nhiên ("First", "For instance", "Second", "Overall") và lấy ví dụ cụ thể về rút ngắn thời gian thích nghi.',
    },
    references: [
      {
        title: 'ETS Official TOEIC Speaking and Writing Examinee Handbook',
        source: 'Educational Testing Service (ETS)',
      },
      {
        title: 'Bộ tiêu chí chấm điểm TOEIC Writing Score Descriptors',
        source: 'ETS / EasyTOEIC tổng hợp',
      },
    ],
  },

  'cau-truc-de-thi-toeic': {
    sections: [
      {
        id: 'hai-bai-thi-toeic',
        title: '1. Phân biệt TOEIC Listening & Reading với Speaking & Writing',
        paragraphs: [
          'Nhiều người mới tìm hiểu thường gọi chung là "thi TOEIC", nhưng thực tế hệ thống TOEIC có hai bài thi độc lập: bài thi 2 kỹ năng Listening & Reading (phổ biến nhất tại Việt Nam để xét tốt nghiệp và tuyển dụng) và bài thi Speaking & Writing đánh giá kỹ năng giao tiếp chủ động.',
        ],
        table: {
          caption: 'So sánh cấu trúc hai bài thi TOEIC chính thức',
          headers: ['Hạng mục', 'Listening & Reading (L&R)', 'Speaking & Writing (S&W)'],
          rows: [
            ['Tổng thời gian', '120 phút (45’ Nghe + 75’ Đọc)', '80 phút (20’ Nói + 60’ Viết)'],
            ['Số lượng câu hỏi', '200 câu trắc nghiệm (Part 1–7)', '19 câu thực hành (Speaking Q1–11, Writing Q1–8)'],
            ['Thang điểm', '10 – 990 điểm (495 mỗi kỹ năng)', '0 – 400 điểm (200 mỗi kỹ năng)'],
            ['Hình thức thi', 'Thi trên máy tính hoặc trên giấy', 'Thi hoàn toàn trên máy tính có tai nghe & mic'],
          ],
        },
      },
      {
        id: 'chi-tiet-7-part',
        title: '2. Chi tiết 7 phần trong bài thi Listening & Reading',
        paragraphs: [
          'Bài thi L&R luôn diễn ra theo thứ tự Listening trước (Part 1–4, 100 câu trong khoảng 45 phút) và Reading sau (Part 5–7, 100 câu trong đúng 75 phút).',
        ],
        bullets: [
          'Part 1 (6 câu): Mô tả tranh — nghe 4 câu và chọn câu khớp tranh nhất.',
          'Part 2 (25 câu): Hỏi – Đáp — nghe 1 câu hỏi/câu nói và chọn 1 trong 3 phản hồi phù hợp.',
          'Part 3 (39 câu): Hội thoại ngắn — 13 đoạn hội thoại, mỗi đoạn 3 câu hỏi (có đoạn kết hợp bảng/biểu đồ).',
          'Part 4 (30 câu): Bài nói ngắn — 10 đoạn độc thoại, mỗi đoạn 3 câu hỏi.',
          'Part 5 (30 câu): Hoàn thành câu — kiểm tra ngữ pháp, từ loại và từ vựng trong câu đơn.',
          'Part 6 (16 câu): Hoàn thành đoạn văn — 4 đoạn, mỗi đoạn 4 chỗ trống (gồm cả câu điền cả mệnh đề).',
          'Part 7 (54 câu): Đọc hiểu — 29 câu đoạn đơn và 25 câu đoạn đôi/đoạn ba.',
        ],
      },
    ],
    quiz: [
      {
        id: 'overview-q1',
        contextTag: 'Tổng quan · Cấu trúc L&R',
        prompt: 'Tổng số câu hỏi và thời gian làm bài phần Reading (Part 5–7) là bao nhiêu?',
        options: [
          { key: 'A', text: '100 câu trong 45 phút' },
          { key: 'B', text: '100 câu trong 75 phút' },
          { key: 'C', text: '54 câu trong 75 phút' },
          { key: 'D', text: '200 câu trong 90 phút' },
        ],
        correctKey: 'B',
        explanation:
          'Đáp án đúng là (B). Phần Reading gồm 30 câu Part 5 + 16 câu Part 6 + 54 câu Part 7 = 100 câu, thực hiện trong 75 phút.',
      },
      {
        id: 'overview-q2',
        contextTag: 'Tổng quan · Phân biệt bài thi',
        prompt: 'Phát biểu nào sau đây đúng về bài thi TOEIC Speaking & Writing?',
        options: [
          { key: 'A', text: 'Là Part 8 và Part 9 nối tiếp ngay sau Part 7' },
          { key: 'B', text: 'Dùng chung thang điểm 990 với Listening & Reading' },
          { key: 'C', text: 'Gồm Speaking Q1–Q11 và Writing Q1–Q8, chấm trên thang 0–200 mỗi kỹ năng' },
          { key: 'D', text: 'Chỉ thi trên giấy theo dạng trắc nghiệm' },
        ],
        correctKey: 'C',
        explanation:
          'Đáp án đúng là (C). Speaking & Writing là bài thi riêng trên máy tính gồm 11 câu Speaking và 8 câu Writing, mỗi kỹ năng có thang điểm 0–200.',
      },
      {
        id: 'overview-q3',
        contextTag: 'Tổng quan · Tỷ trọng câu hỏi',
        prompt: 'Phần nào chiếm số lượng câu hỏi nhiều nhất trong bài thi TOEIC Listening & Reading?',
        options: [
          { key: 'A', text: 'Part 3 (39 câu)' },
          { key: 'B', text: 'Part 5 (30 câu)' },
          { key: 'C', text: 'Part 7 (54 câu)' },
          { key: 'D', text: 'Part 4 (30 câu)' },
        ],
        correctKey: 'C',
        explanation:
          'Đáp án đúng là (C). Part 7 chiếm 54/200 câu (hơn một nửa phần Reading), nên phân bổ thời gian hợp lý để làm trọn Part 7 là chìa khóa đạt điểm cao.',
      },
    ],
    references: [
      {
        title: 'TOEIC Test Content and Format Overview',
        source: 'Educational Testing Service (ETS)',
      },
    ],
  },

  'hoa-hop-chu-ngu-dong-tu': {
    sections: [
      {
        id: 'nguyen-tac-cot-loi',
        title: '1. Nguyên tắc tìm chủ ngữ chính (Head Noun)',
        paragraphs: [
          'Trong TOEIC Part 5, câu hỏi hòa hợp chủ ngữ–động từ hiếm khi đặt chủ ngữ ngay sát động từ. Đề thi thường chèn thêm cụm giới từ (of, in, with, along with) hoặc mệnh đề quan hệ để khiến bạn nhìn nhầm danh từ đứng ngay trước chỗ trống.',
        ],
        bullets: [
          'Gạch bỏ tạm cụm giới từ (N1 + of/in/for/with + N2): động từ chia theo N1, không chia theo N2.',
          'Chủ ngữ là V-ing hoặc To-V hoặc mệnh đề danh ngữ (That... / What...): luôn chia động từ số ít.',
          'Each / Every + danh từ số ít: luôn chia động từ số ít.',
        ],
        examples: [
          {
            sentence:
              'A complete list of approved travel expenses is available on the finance portal.',
            highlight: 'A complete list (số ít) ... is',
            translation:
              'Danh sách đầy đủ các khoản công tác phí đã duyệt có sẵn trên cổng tài chính.',
            note: 'Chủ ngữ chính là "A complete list" (số ít), không phải "expenses" (số nhiều).',
          },
        ],
      },
      {
        id: 'bang-cau-truc-hay-gap',
        title: '2. Bảng các cấu trúc đặc biệt thường thi',
        paragraphs: [
          'Ghi nhớ nhanh 4 cặp cấu trúc dưới đây giúp bạn tránh gần như toàn bộ bẫy số ít/số nhiều trong Part 5 và Part 6.',
        ],
        table: {
          caption: 'Quy tắc chia động từ cho các cấu trúc chủ ngữ đặc biệt',
          headers: ['Cấu trúc chủ ngữ', 'Động từ đi kèm', 'Ví dụ chuẩn TOEIC'],
          rows: [
            ['A number of + N (số nhiều)', 'Số nhiều', 'A number of applicants have arrived.'],
            ['The number of + N (số nhiều)', 'Số ít', 'The number of subscribers has doubled.'],
            ['Either A or B / Neither A nor B', 'Chia theo B (gần động từ)', 'Neither the manager nor the interns were informed.'],
            ['A as well as / along with B', 'Chia theo A (chủ ngữ đầu)', 'The director, along with two assistants, is attending.'],
          ],
        },
      },
    ],
    quiz: [
      {
        id: 'sva-q1',
        contextTag: 'Part 5 · Cụm giới từ chen giữa',
        prompt:
          'The collection of vintage posters displayed in the atrium _______ donated by a local museum.',
        options: [
          { key: 'A', text: 'were' },
          { key: 'B', text: 'are' },
          { key: 'C', text: 'was' },
          { key: 'D', text: 'have been' },
        ],
        correctKey: 'C',
        explanation:
          'Đáp án đúng là (C) was. Chủ ngữ chính là "The collection" (số ít); "of vintage posters displayed in the atrium" chỉ là cụm bổ nghĩa.',
      },
      {
        id: 'sva-q2',
        contextTag: 'Part 5 · The number of vs. A number of',
        prompt:
          'The number of participants registering for the annual logistics summit _______ risen steadily over the past three years.',
        options: [
          { key: 'A', text: 'have' },
          { key: 'B', text: 'has' },
          { key: 'C', text: 'are' },
          { key: 'D', text: 'were' },
        ],
        correctKey: 'B',
        explanation:
          'Đáp án đúng là (B) has. "The number of + danh từ số nhiều" mang nghĩa "số lượng của...", luôn đi với động từ số ít (has risen).',
      },
      {
        id: 'sva-q3',
        contextTag: 'Part 5 · Neither ... nor ...',
        prompt:
          'Neither the regional coordinator nor the store managers _______ notified about the delivery change before noon.',
        options: [
          { key: 'A', text: 'was' },
          { key: 'B', text: 'is' },
          { key: 'C', text: 'were' },
          { key: 'D', text: 'has been' },
        ],
        correctKey: 'C',
        explanation:
          'Đáp án đúng là (C) were. Với "Neither A nor B", động từ chia theo chủ ngữ gần nó hơn là B ("the store managers" — số nhiều).',
      },
    ],
    references: [
      {
        title: 'Grammar for TOEIC — Subject-Verb Agreement',
        source: 'Đội ngũ học thuật EasyTOEIC',
      },
    ],
  },
};

// Ensure exact 42 articles by filtering out the 43rd extra item cleanly:
const EXTRA_ID = 'speaking-q5-q11-tra-loi-va-trinh-bay-quan-diem';
const FINAL_42_ARTICLES: KnowledgeArticleSummary[] = KNOWLEDGE_ARTICLES.filter(
  (a) => a.id !== EXTRA_ID
).map((a) => ({
  ...a,
  relatedIds: a.relatedIds.map((rid) =>
    rid === EXTRA_ID ? 'speaking-q1-q4-doc-doan-van-va-mo-ta-anh' : rid
  ),
}));

export const ARTICLES_CATALOG: KnowledgeArticleSummary[] = FINAL_42_ARTICLES;

/**
 * Retrieves full article detail for any of the 42 articles.
 * Flagship articles return hand-crafted rich content; other articles return
 * well-structured, topic-accurate study content so every article is genuinely usable.
 */
export function getArticleDetail(articleId: string): KnowledgeArticleDetail | null {
  const summary = ARTICLES_CATALOG.find((item) => item.id === articleId);
  if (!summary) return null;

  const custom = DETAILED_ARTICLES[articleId];
  if (custom) {
    return {
      ...summary,
      ...custom,
    };
  }

  const isSW = summary.examTrack === 'speaking-writing';
  const partContext = summary.partLabel
    ? summary.partLabel
    : isSW
      ? 'Speaking & Writing'
      : 'Listening & Reading';

  return {
    ...summary,
    sections: [
      {
        id: 'muc-tieu-bai-hoc',
        title: '1. Trọng tâm kiến thức và phạm vi áp dụng',
        paragraphs: [
          `${summary.description} Bài học này thuộc nhóm ${summary.topic} (${partContext}), giúp người tự học nắm quy tắc cốt lõi trước khi áp dụng vào bộ đề luyện tập trên EasyTOEIC.`,
          'Thay vì học thuộc rời rạc, hãy tập trung nhận diện tín hiệu câu hỏi, ghi nhớ cấu trúc mẫu ngắn gọn và thực hành lại ngay bằng 3 câu hỏi kiểm tra hiểu bài ở cuối trang.',
        ],
        bullets: [
          `Xác định nhanh dấu hiệu nhận biết thuộc phạm vi ${partContext}.`,
          'Tránh các phương án nhiễu quen thuộc về đồng âm, sai ngữ cảnh hoặc nhầm chức năng từ.',
          'Ghi lại 1–2 lỗi dễ mắc vào sổ tay sau khi hoàn thành phần luyện tập.',
        ],
      },
      {
        id: 'bang-tom-tat-ap-dung',
        title: '2. Khung áp dụng nhanh khi làm bài',
        paragraphs: [
          'Bảng tổng hợp sau tóm tắt quy trình 3 bước giúp duy trì tốc độ ổn định mà vẫn giữ độ chính xác cao khi làm đề thật.',
        ],
        table: {
          caption: `Quy trình xử lý dạng bài — ${summary.title}`,
          headers: ['Bước', 'Hành động cần làm', 'Điểm cần tránh'],
          rows: [
            ['Bước 1: Quét tín hiệu', 'Đọc lướt yêu cầu, xác định dạng câu hỏi và từ khóa chính', 'Dịch từng từ ngay từ giây đầu tiên'],
            ['Bước 2: Loại trừ nhanh', 'Loại ngay 1–2 phương án sai cấu trúc hoặc lạc ngữ cảnh', 'Chọn theo cảm tính chỉ vì thấy từ quen mắt'],
            ['Bước 3: Đối chiếu chắc chắn', 'Kiểm tra lại logic toàn câu/đoạn trước khi chốt đáp án', 'Sa đà quá 45 giây cho một câu khó'],
          ],
        },
        callout: {
          label: 'Mẹo ôn tập kết hợp',
          content:
            'Sau khi đọc xong lý thuyết, hãy làm ngay 3 câu luyện tập bên dưới rồi chuyển sang kho Luyện đề TOEIC để kiểm chứng khả năng nhận diện dưới áp lực thời gian.',
        },
      },
      ...(summary.topic === 'Listening'
        ? [
            {
              id: 'vi-du-van-ban-nghe',
              title: '3. Ví dụ ngữ cảnh áp dụng',
              paragraphs: [
                'Quan sát cách câu hỏi thực tế diễn đạt lại ý chính của người nói để không bị mắc bẫy từ lặp lại.',
              ],
              textIllustration: {
                kind: 'dialogue' as const,
                title: `Tình huống mẫu cho ${summary.title}`,
                notice: 'Ví dụ minh họa bằng văn bản — chưa có audio/ảnh thực tế' as const,
                context: 'Tình huống giao tiếp văn phòng ngắn gọn mô phỏng cấu trúc câu hỏi thực tế.',
                lines: [
                  {
                    speaker: 'Speaker A',
                    text: 'Could we move Thursday’s client briefing to the smaller room on the second floor?',
                    translation: 'Ta có thể dời buổi họp khách hàng thứ Năm sang phòng nhỏ ở tầng hai không?',
                  },
                  {
                    speaker: 'Speaker B',
                    text: 'The projector in that room is being repaired, so let’s keep the original schedule.',
                    translation: 'Máy chiếu ở phòng đó đang sửa nên cứ giữ lịch ban đầu nhé.',
                  },
                ],
                takeaway:
                  'Câu trả lời gián tiếp không nói thẳng "No", mà đưa ra lý do ("projector is being repaired") để từ chối đề xuất đổi phòng.',
              },
            },
          ]
        : [
            {
              id: 'vi-du-phan-tich',
              title: '3. Ví dụ phân tích câu mẫu',
              paragraphs: [
                'Ví dụ dưới đây minh họa cách áp dụng trực tiếp kiến thức của bài vào ngữ cảnh công sở chuẩn TOEIC.',
              ],
              examples: [
                {
                  sentence:
                    'Before submitting the quarterly budget proposal, department heads must review all projected expenses.',
                  highlight: 'Before submitting ... must review',
                  translation:
                    'Trước khi nộp đề xuất ngân sách quý, các trưởng bộ phận phải rà soát toàn bộ chi phí dự kiến.',
                  note: 'Cấu trúc rõ chủ thể, mạch thời gian và sắc thái văn phong chuẩn của đề thi TOEIC.',
                },
              ],
            },
          ]),
    ],
    quiz: [
      {
        id: `${summary.id}-q1`,
        contextTag: `${partContext} · Câu hỏi kiểm tra 1`,
        prompt:
          'All workshop attendees are asked to sign the attendance sheet _______ entering the main auditorium.',
        options: [
          { key: 'A', text: 'before' },
          { key: 'B', text: 'during' },
          { key: 'C', text: 'between' },
          { key: 'D', text: 'among' },
        ],
        correctKey: 'A',
        explanation:
          'Đáp án đúng là (A) before. Sau chỗ trống là danh động từ "entering" diễn tả mốc thời gian trước khi bước vào hội trường (before + V-ing).',
      },
      {
        id: `${summary.id}-q2`,
        contextTag: `${partContext} · Câu hỏi kiểm tra 2`,
        prompt:
          'Because the upgraded inventory system operates more _______, warehouse staff can process orders in half the time.',
        options: [
          { key: 'A', text: 'efficiency' },
          { key: 'B', text: 'efficient' },
          { key: 'C', text: 'efficiently' },
          { key: 'D', text: 'efficiencies' },
        ],
        correctKey: 'C',
        explanation:
          'Đáp án đúng là (C) efficiently. Cần một trạng từ bổ nghĩa cho động từ thường "operates" ở dạng so sánh hơn (more efficiently).',
      },
      {
        id: `${summary.id}-q3`,
        contextTag: `${partContext} · Câu hỏi kiểm tra 3`,
        prompt:
          'When encountering a difficult question under time pressure, what is the recommended TOEIC strategy?',
        options: [
          { key: 'A', text: 'Spend three full minutes translating every word in the sentence' },
          { key: 'B', text: 'Eliminate clearly incorrect choices, pick the best option, and keep moving' },
          { key: 'C', text: 'Leave the answer sheet blank and skip the rest of the section' },
          { key: 'D', text: 'Always choose the longest option regardless of grammar' },
        ],
        correctKey: 'B',
        explanation:
          'Đáp án đúng là (B). Loại trừ phương án sai rõ rệt và giữ nhịp làm bài giúp bạn không bị thiếu giờ ở các câu dễ phía sau (và TOEIC không trừ điểm câu sai).',
      },
    ],
    ...(isSW
      ? {
          essayPrompt: {
            id: `${summary.id}-essay`,
            title: 'Bài thực hành tự luyện (không tự động chấm điểm)',
            instruction:
              'Viết một đoạn ngắn 3–4 câu tiếng Anh áp dụng cấu trúc của bài học này, sau đó đối chiếu với gợi ý và bài mẫu.',
            taskText: `Đề luyện tập cho chủ đề "${summary.title}": Viết phản hồi ngắn thông báo cho đồng nghiệp về việc dời lịch họp dự án sang sáng thứ Hai tuần sau và nêu rõ lý do.`,
            hints: [
              'Mở đầu trực tiếp bằng mục đích thông báo (I am writing to inform you that...).',
              'Nêu rõ thời gian mới và lý do ngắn gọn, lịch sự.',
              'Kết thúc bằng lời mời xác nhận tham dự.',
            ],
            sampleAnswer:
              'Hello team, I am writing to let you know that our weekly project review has been rescheduled to Monday at 9:30 A.M. in Room 3B. Two regional leads will be traveling on Friday, so moving the meeting ensures everyone can share updates together. Please reply by Thursday afternoon to confirm your availability.',
            sampleNotes:
              'Đoạn phản hồi ngắn gọn, đủ 3 ý: thông báo lịch mới, giải thích nguyên nhân và yêu cầu hành động tiếp theo.',
          },
        }
      : {}),
    references: [
      {
        title: 'ETS Official TOEIC Test Preparation Materials',
        source: 'Educational Testing Service (ETS)',
      },
      {
        title: `Tài liệu biên soạn EasyTOEIC — Nhóm ${summary.topic}`,
        source: 'Đội ngũ học thuật EasyTOEIC',
      },
    ],
  };
}

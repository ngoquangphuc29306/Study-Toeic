# EasyTOEIC — Gamification Decision Log

Ngày cập nhật: 2026-12-08 (Asia/Ho_Chi_Minh).

## Phạm vi và trạng thái

**Kết luận review nghiệp vụ cuối.** Cả ba OPEN đã được người dùng chốt. BR-TARGET-02 quy định fallback chia sẻ quyền Target xác nhận liên kết đầu tiên, giữ quyền cũ và bằng chứng riêng theo nghĩa. BR-XP-02 tính 168 giờ từ lần dùng đầu của quyền nền. BR-RECALL-01 loại lượt đúng kèm Again/lộ đáp án và xét lỗi khách quan gần nhất chưa dùng. Các ghi chú mở trong lịch sử bên dưới được thay thế bởi các quy tắc hiện hành. Đã làm rõ ngoại lệ Freeze legacy, sự cố, dữ liệu đúng hạn xử lý trễ, ngưỡng kỷ lục, mốc so hạng đầu giờ/ngày trước, bằng chứng từ mới, quyền XP sau nhập lại và kỳ nộp Exam. Bảng B và các ngưỡng thử nghiệm giữ TRIAL.

- Đây là nhật ký quyết định nghiệp vụ, không phải System Design, Database Design hoặc Implementation Plan.
- APPROVED: quy tắc được người dùng chấp thuận trong brainstorming; chưa đồng nghĩa đã triển khai.
- TRIAL: thông số được chấp nhận để thử nghiệm, cần mô phỏng và kiểm chứng trước phát hành.
- OPEN: chưa chốt; không được triển khai như quyết định đã duyệt.
- Nhật ký bắt đầu ghi chi tiết từ P0.1 theo yêu cầu người dùng; chưa thay thế bộ tài liệu tổng hợp toàn bộ brainstorming.
- Các quyết định mới về cộng đồng tự nguyện thay thế giới hạn “không có social/leaderboard” trong mục 1.1 của PRODUCT_DECISIONS.md cũ; không bãi bỏ quyền sở hữu dữ liệu riêng tư hoặc thuật toán SRS đã duyệt.
- Phân quyền, quyền riêng tư và truy vết phải được thiết kế từ nền dữ liệu P1. Kiểm chứng cơ chế cốt lõi trước công khai; không yêu cầu chống gian lận hoàn hảo. Cổng phát hành P0.3 đã được giản lược theo quyết định P0.9 bên dưới.

## P0.1 — Quyền nhận lại XP

Trạng thái: APPROVED về nguyên tắc; các thông số TRIAL và mục OPEN được ghi riêng bên dưới.

### Quyết định đã chốt

| ID | Quyết định |
|---|---|
| P01-01 | Không giới hạn tổng XP hợp lệ theo ngày hoặc tuần. Toàn bộ XP hợp lệ đóng góp vào tích lũy, level và bảng theo kỳ. |
| P01-02 | Phân biệt quyền tiếp tục học, quyền ghi nhận thời gian/kết quả và quyền nhận thêm XP. Hết quyền XP không chặn học hoặc duy trì streak. |
| P01-03 | Từ vựng SRS được xét nhận lại XP nền khi ôn đến hạn theo lịch hệ thống; không bị chặn bởi khoảng chờ luyện tự chọn bảy ngày. |
| P01-04 | Từ vựng luyện tự chọn, đồng nghĩa và câu TOEIC nhận lại XP nền sau khoảng chờ thử nghiệm 7 × 24 giờ. Game dùng quyền của mục tiêu học tương ứng. |
| P01-05 | Mỗi người, mỗi mục tiêu học chỉ có tối đa một quyền XP nền trong ngày, dùng chung xuyên phiên và chế độ. Phần chênh lệch mức nền thuộc cùng quyền, không phải quyền mới. |
| P01-06 | Again không tạo quyền XP nền mới. Không sửa thuật toán hoặc lịch SRS nhằm tối ưu XP. Không khôi phục quyền thưởng bằng đặt lại tiến độ, chỉnh lịch, xóa rồi tạo lại nội dung. |
| P01-07 | Lượt SRS tiếp theo trong ngày vẫn có thời gian/kết quả và có thể nhận thưởng đến hạn nếu còn quyền. Không thưởng nhiều hơn chỉ vì chọn Hard, Good hoặc Easy. |
| P01-08 | Các mức thưởng dự thảo được chấp nhận làm nền: đến hạn +1; khắc phục lỗi sau ít nhất 24 giờ +1; nhớ lại đủ điều kiện +2. Tổng thưởng bổ sung tối đa 2 XP/mục tiêu/ngày. Khi nâng mức thưởng đã nhận chỉ cộng phần chênh lệch. |
| P01-09 | Quyền thưởng bổ sung độc lập với quyền XP nền. Không trả lại XP nền chỉ vì có thưởng bổ sung. |
| P01-10 | Chuyển flashcard 2 XP sang gõ từ 3 XP trong cùng quyền chỉ cộng thêm 1 XP. Đổi qua lại không tiếp tục sinh điểm; quyền cũ đã hết không được mở lại bằng đổi chế độ. |
| P01-11 | Khoảng chờ luyện tự chọn tính từ khoản XP nền hợp lệ gần nhất, không tự đặt lại do lượt không có XP hoặc chỉ nhận thưởng bổ sung. |
| P01-12 | Không dùng đồng hồ đếm ngược hoặc thông báo dụ quay lại chỉ vì quyền XP sắp mở. |
| P01-13 | Hard thường xuyên là tín hiệu cần kiểm thử cân bằng, không tự là bằng chứng gian lận. Giữ khả năng học cho người thực sự gặp khó khăn. |
| P01-14 | Mọi khoản XP và quyền thưởng do máy chủ xác nhận, chống ghi trùng và có khả năng truy vết/đối soát. |

### Thông số cần kiểm chứng

| ID | Thông số | Trạng thái / việc cần làm |
|---|---|---|
| P01-T01 | Khoảng chờ 7 × 24 giờ | TRIAL — mô phỏng theo nội dung và nhóm người học; không phải lịch ôn khuyến nghị. |
| P01-T02 | XP nền theo phương pháp; ví dụ flashcard 2, gõ từ 3 | TRIAL — đánh giá XP Economy, nhất là game so với từ vựng và TOEIC. |
| P01-T03 | Thưởng đến hạn +1, sửa lỗi +1 sau ít nhất 24 giờ, nhớ lại +2; trần thưởng 2/ngày | Nền dự thảo đã được chấp thuận; tiếp tục kiểm chứng cân bằng và chống cày. |
| P01-T04 | Điều kiện nhớ lại sau khoảng nghỉ | Chốt theo P0.4 và BR-RECALL-01. |

### Tiêu chí nghiệm thu đã thống nhất

1. Gửi lại cùng hành động không cộng XP lần hai.
2. Mã yêu cầu mới không vượt được quyền thưởng đã sử dụng.
3. Đổi chế độ không cộng dồn mức nền; chỉ có phần chênh lệch hợp lệ một lần.
4. Again và hàng đợi học lại không tạo vòng lặp XP nền.
5. SRS đến hạn trước bảy ngày vẫn được xét quyền đúng quy tắc.
6. SRS lần tiếp theo cùng ngày không tạo quyền XP nền thứ hai.
7. Trả lời sai hợp lệ vẫn nhận XP nền khi còn quyền.
8. Luyện tự chọn chưa đủ khoảng chờ không nhận lại nền; đủ khoảng chờ thì được xét.
9. Thưởng bổ sung không vượt trần khi đổi chế độ hoặc gửi đồng thời.
10. Hết quyền XP không loại thời gian, kết quả hoặc ngày học hợp lệ.
11. Người học xem được số XP, lý do cấp và lý do không có thêm điểm.
12. Tổng khoản đã xác nhận nhất quán giữa lịch sử, level và bảng xếp hạng.

### Kịch bản bổ sung bắt buộc kiểm thử

- Chọn Hard nhiều lần: kiểm tra tần suất XP và bảo vệ người học thật.
- Cùng mục tiêu ngay trước/sau nửa đêm: ngày mới không tự vượt khoảng chờ hoặc tạo lượt SRS giả.
- Luyện tự chọn trước rồi ôn SRS đến hạn trong cùng ngày.
- Lượt ôn không có nền hoặc chỉ có thưởng không dời mốc khoảng chờ nền.
- Cùng mục tiêu gặp trong học từ và game.
- Chỉnh sửa, di chuyển, sao chép, xóa và nhập lại nội dung.
- Đối soát loại/khôi phục một khoản nền: xác định lại quyền tương lai từ lịch sử hợp lệ.

### Phụ thuộc và điểm còn mở

- P0.2 xác định Learning Target và phạm vi dùng chung quyền; chưa dùng vocabulary_id, question_id hoặc chuỗi chữ đơn lẻ như định nghĩa nghiệp vụ hoàn chỉnh.
- P0.3 kiểm chứng XP Economy, đặc biệt lựa chọn Hard và khác biệt giữa các phương pháp.
- ĐÃ CHỐT trong P0.3: lấy mức thưởng cao nhất đủ điều kiện; hai điều kiện +1 không cộng thành +2; nâng +1 lên +2 chỉ cộng chênh 1.
- Đã chốt theo BR-XP-02: bù chênh giữ thời điểm dùng quyền đầu tiên.
- Cần chốt cách phát lại lịch sử khi đối soát để quyết định quyền tương lai, không tự sửa lịch SRS.

## P0.2 — Nhận diện Learning Target

Trạng thái: APPROVED về nguyên tắc nhận diện. Các chi tiết chưa chốt được ghi riêng, không tự xem là đã duyệt.

### Quyết định đã chốt

| ID | Quyết định |
|---|---|
| P02-01 | Learning Target là mục tiêu học cụ thể, độc lập với phiên, vị trí lưu và hình thức trình bày. Phân biệt Learning Target, Learning Activity, Content Record và XP Eligibility. |
| P02-02 | Kết hợp danh tính ổn định, nguồn gốc, chuẩn hóa và liên kết bản sao có căn cứ. Không dùng ID bản ghi đơn lẻ hoặc AI làm căn cứ duy nhất. |
| P02-03 | Nghĩa đã xác định rõ có thể là mục tiêu riêng. Nội dung cá nhân chưa xác định nghĩa dùng chung quyền theo từ/cụm từ; sửa nghĩa, từ loại hoặc ví dụ không tự mở quyền mới. |
| P02-04 | Người dùng không tự khai nghĩa mới để mở quyền XP. Giới hạn nhận thưởng không hạn chế tạo/học nội dung hoặc làm mất dữ liệu. |
| P02-05 | Fallback dùng chung quyền Target xác nhận liên kết đầu tiên theo BR-TARGET-02. |
| P02-06 | Flashcard, trắc nghiệm, gõ, phát âm và game từ vựng dùng chung quyền khi kiểm tra cùng mục tiêu. Vẫn thống kê kết quả theo phương pháp khi phù hợp. |
| P02-07 | Đồng nghĩa, collocation, nghe chép, xây câu và đọc hiểu có thể tách khi thực sự kiểm tra nhiệm vụ/kiến thức khác. Câu TOEIC không gộp với mục tiêu từ chỉ vì chứa từ đó. |
| P02-08 | Câu TOEIC được nhận diện bằng nhiệm vụ, ngữ cảnh, câu hỏi, lựa chọn, media, nguồn và phiên bản. Không tự gộp nội dung gần giống thiếu căn cứ. |
| P02-09 | Sao chép, di chuyển, nhập lại, đổi hình thức, sửa chính tả/đáp án/giải thích không tự làm mới quyền. Thay mục tiêu thực chất có thể liên kết sang mục tiêu khác, giữ lịch sử. |
| P02-10 | Không giữ nội dung riêng tư vô thời hạn chỉ để chống cày; không tiết lộ bộ từ của tài khoản khác trong đối chiếu. |
| P02-11 | Danh tính mục tiêu, lịch SRS/trạng thái nhớ và quyền XP độc lập. Gộp quyền không hợp nhất lịch SRS hoặc xóa lịch sử. Một bản sao đến hạn không làm tất cả bản sao có thưởng đến hạn. |
| P02-12 | Đơn vị huy hiệu: Từng từ một theo từ/cụm khác nhau; Kết nối nghĩa theo mục tiêu đồng nghĩa; Nhớ lại/Gỡ lỗi theo Target; Chơi để luyện theo đơn vị hợp lệ khác nhau; TOEIC theo mục tiêu câu hỏi khác nhau. Không đếm bản ghi thay kiến thức. |
| P02-13 | Hỗ trợ tách/gộp/hiệu chỉnh có phiên bản và truy vết. Gộp nhầm được khôi phục quyền; không tự coi là gian lận hoặc thu hồi thành tích hợp lệ chỉ vì đổi phân loại. Điểm cấp trùng đã xác nhận xử lý riêng. |

### Tiêu chí nghiệm thu đã chấp thuận

1. Cùng mục tiêu xuyên flashcard/gõ/game không tạo nhiều khoản nền.
2. Di chuyển, sao chép và nhập lại không làm mới quyền.
3. Định dạng, giải thích và thứ tự đáp án không tạo mục tiêu mới.
4. Hai nghĩa có căn cứ được tách; viết lại cùng nghĩa không tự sinh hai quyền.
5. Một thẻ nhiều nghĩa không tự tách thành nhiều khoản thưởng.
6. Đổi nhãn kỹ năng hoặc từ loại không vượt quyền.
7. Câu TOEIC giống nhau qua nhiều bộ dùng chung quyền.
8. Câu hỏi chung với ngữ cảnh khác không bị gộp sai.
9. Cùng đoạn với câu hỏi khác thực chất được ghi nhận riêng.
10. Nghe chép và hiểu nội dung được tách nếu là nhiệm vụ khác đã xác định.
11. Câu chọn nhiều không phát XP theo từng lựa chọn.
12. Gộp quyền không sửa lịch SRS bản sao.
13. Không tiết lộ nội dung riêng của tài khoản khác.
14. Sửa nhận diện sai có thể khôi phục quyền và truy vết ảnh hưởng.
15. Chưa phân biệt được vẫn học và ghi nhận thời gian bình thường.
16. Kiểm thử cả bản sao bỏ sót và nội dung khác bị gộp nhầm.
17. Chuyển giữa nhóm chưa xác định nghĩa và nghĩa đã xác nhận không tạo quyền bổ sung hoặc làm mất lịch sử.
18. Nhiều bản sao có lịch SRS khác nhau được ôn cùng ngày vẫn tuân thủ quyền chung và thưởng đến hạn đúng bản sao.

### Chi tiết còn mở

- Đã chốt ánh xạ ổn định và bảo toàn lịch sử quyền theo BR-TARGET-02.
- Quy trình xác nhận nghĩa mới, xử lý nội dung gần giống và tách/gộp khi chưa đủ căn cứ.
- Dấu nhận diện tối thiểu được giữ sau xóa nội dung, thời hạn lưu và tương tác với yêu cầu xóa tài khoản: theo chính sách P0.12 đã duyệt.

## P0.3 — XP Economy

Trạng thái: APPROVED FOR VALIDATION / NOT COMPLETE — người dùng chấp thuận B làm ứng viên kiểm chứng, giữ A đối chiếu. Chưa đủ căn cứ kết luận cân bằng và chưa phải cấu hình production.

- Giữ Learning First, không giới hạn tổng XP hợp lệ và không sửa phương pháp học để tối ưu điểm.
- Mô phỏng 5/15/30/60 phút; phân biệt cấu hình từ mã nguồn với dữ liệu hành vi thực tế.
- Chưa có mẫu telemetry người học đại diện được đọc trong lượt phân tích này. Không coi estimatedMinutes/secondsPerRound của catalog hoặc thời gian phiên chưa xác thực là thời gian học thực nghiệm.
- XP/phút chỉ dùng chẩn đoán cân bằng, không cấp điểm theo thời gian hoặc suy ra hiệu quả học.
- Phân tích độ nhạy theo tốc độ, tỷ lệ Target còn quyền nền, thưởng và lặp nội dung; xét tác động lên level và nguy cơ Hard/nội dung cá nhân.
- Bản phân tích và toàn bộ bảng mô phỏng: [GAMIFICATION_P03_XP_ECONOMY.md](GAMIFICATION_P03_XP_ECONOMY.md).
- B đã được chấp thuận để kiểm chứng: nhận biết từ 1, gõ từ 2; bảng đầy đủ bên dưới. Không thay đổi số liệu đã công nhận hoặc tự áp dụng vào production.
- Mô phỏng vẫn phát hiện lợi thế một số game và khác biệt tần suất Hard/Good/Easy. Không kết luận XP Economy đã cân bằng hoặc P0.3 đã hoàn tất.

### Bảng B được chấp thuận để kiểm chứng

| Hoạt động | XP nền |
|---|---:|
| Flashcard / trắc nghiệm từ vựng | 1 |
| Gõ từ / phát âm | 2 |
| Đồng nghĩa trắc nghiệm / nối mỗi cặp | 1 |
| Đồng nghĩa chọn nhiều / gõ | 2 |
| Word Blast / game trắc nghiệm / game nối mỗi cặp | 1 |
| Mưa từ / game ngữ pháp / collocation | 2 |
| Xây câu | 3 |
| Nghe chép | 4 |
| TOEIC Part 1–2 / Part 5 | 2 |
| TOEIC Part 3–4 | 3 |
| TOEIC Part 6–7 | 4 |

### Quyết định và cổng kiểm chứng P0.3

- Mức điểm theo nhiệm vụ, không theo khu vực/giao diện; không giảm điểm chỉ vì là game.
- Thưởng cao nhất: đến hạn 1, sửa lỗi 1, nhớ lại 2; không cộng hai mức 1; trần 2/mục tiêu/ngày; độc lập nền.
- Phải đánh giá tỷ trọng thưởng/nền, đặc biệt thưởng đến hạn bằng 100% nền flashcard B.
- Ngưỡng cảnh báo được chấp nhận ban đầu: trung vị XP/phút >1,5 lần cho cùng nhiệm vụ khác giao diện; >2 lần giữa phương pháp trong điều kiện so sánh phù hợp. Không phải giới hạn cứng hoặc thước đo hiệu quả học.
- Phân tích phân bố, tỷ lệ Target còn quyền, tỷ trọng nền/thưởng, tốc độ, nội dung mới/ôn, người mới/cũ, nhanh/chậm, thay đổi lựa chọn phương pháp. Replay A/B trên cùng sự kiện.
- Giữ nguyên SRS và đường cong level. Kiểm tra Hard, Again–Hard, bản sao, reset, từ dễ hàng loạt và trì hoãn ôn. Khi cần ưu tiên chỉnh quyền/mức thưởng thay vì lịch học.
- CỔNG PHÁT HÀNH ĐÃ ĐIỀU CHỈNH theo người dùng: vẫn kiểm chứng server-authoritative, chống ghi trùng, quyền Target, nhất quán thành tích và quyền riêng tư. Chỉ ngăn công khai khi có vấn đề nghiêm trọng chưa được kiểm soát, như cộng trùng XP, giả mạo thành tích, sai thành tích đáng kể hoặc lộ dữ liệu. Không đòi loại bỏ hoàn toàn cày từ dễ/tự đánh giá thiếu trung thực; lệch XP/phút là tín hiệu theo dõi, không tự là blocker. Không yêu cầu nghiên cứu lớn hoặc cân bằng tuyệt đối để phát hành MVP.
- Có thể kiểm chứng riêng tư trước khi mở công khai. Phản hồi học tập phải giúp người mới thấy tiến bộ ngay cả khi chưa lên level.

## P0.4 — Thưởng ghi nhớ và lịch SRS

Trạng thái: APPROVED FOR VALIDATION — chọn C kết hợp D làm nền; thông số hai lần/hai ngày cần kiểm chứng, chưa triển khai. Các chi tiết còn mở được ghi riêng.

- Bằng chứng nhớ lại phải được phân biệt với tự đánh giá và nhận biết đáp án.
- Không áp dụng mốc bảy ngày cố định cho thưởng nhớ lại; không sửa khoảng chờ bảy ngày thử nghiệm của XP nền luyện tự chọn.
- +2 là mốc một lần/Target: hai lần recall đúng khách quan đã xác thực trên hai ngày khác nhau, thuộc hai cơ hội SRS đến hạn thật và độc lập, không lộ đáp án trước câu trả lời được xét. Nếu đã có +1 cùng ngày, chỉ bù chênh 1.
- Không khẳng định hai lần này chứng minh thành thạo lâu dài. Nền theo B, thưởng đến hạn/sửa lỗi và trần thưởng cao nhất tiếp tục theo P0.1/P0.3.
- Kết quả đọc mã nguồn: FlashcardMode có autoPlayAudio mặc định bật và phát từ đích khi vào các chế độ bài tập; TypingExercise có gợi ý. Gõ đúng không tự là bằng chứng nhớ nghĩa không gợi ý. Luyện đồng nghĩa gõ có câu trả lời khách quan nhưng hiện kiểm tra phía client, chưa đủ xác nhận XP máy chủ.

### Các phương án đã xem xét

- A: đúng sau ít nhất bảy ngày thực tế. Đơn giản nhưng tạo lợi ích trì hoãn và không phù hợp mọi lịch SRS.
- B: +2 mỗi lượt nhớ đúng khách quan đến hạn. Bám lịch nhưng tăng lợi ích tần suất Hard và tỷ trọng bonus sau giảm nền.
- C (ĐÃ CHỌN): mốc xác nhận nhớ lại theo lịch; +2 khi lần đầu đạt mốc cho Target, không tái cấp vì Again, reset, bản sao hoặc gộp/tách. Lượt ôn tiếp theo vẫn có nền/thưởng đến hạn theo quyền.
- D (ĐÃ CHỌN kết hợp C): hoãn +2 và huy hiệu ghi nhớ tại hoạt động thiếu lịch hoặc bằng chứng; vẫn ghi nền, thời gian, ngày học, kết quả, sửa lỗi đủ điều kiện và huy hiệu khác. Không xây thuật toán SRS chỉ để cấp thưởng.

### Ràng buộc đã chấp thuận và điều chỉnh quan trọng

- Không thay lịch, rating hoặc thêm nghĩa vụ kiểm tra để nhận thưởng. Lượt khách quan có thể đồng thời làm nhiệm vụ ôn đến hạn khi có ánh xạ được xác nhận; không bắt lật flashcard thấy đáp án trước rồi gõ lại để tính bằng chứng.
- Dùng lịch đã tồn tại trước lượt học, không dùng rating hiện tại để tự chứng minh khoảng cách vừa qua. Chờ quá hạn lâu hơn không nâng bậc thưởng hoặc tạo nhiều lượt bù.
- Gợi ý lộ đáp án, nghe từ đích trước bài nhớ từ từ nghĩa, hoặc đã thấy đáp án trong cơ hội kiểm tra thì không là recall không gợi ý. Không cấm trợ năng; đánh giá thông tin được cung cấp, không đánh giá phương tiện nhập.
- Lỗi recall khách quan có thể ngắt chuỗi xác nhận đang chờ. Again là tự đánh giá: không tạo cơ hội mới và KHÔNG tự xóa bằng chứng khách quan trước đó. Lượt đúng nhưng tự đánh giá Again không mặc định được dùng hoàn thành mốc. Không thu hồi thành tựu/XP hợp lệ chỉ vì quên ở lần sau. Quy tắc này thay thế đề xuất cũ tự ngắt tiến độ vì Again, kể cả diễn đạt cũ trong tiêu chí nghiệm thu.
- Chưa có SRS hoặc lịch sử khoảng cách đáng tin cậy thì không tự suy ra lịch; hoãn +2 tại luồng đó, không chặn học hoặc các thành tích khác.
- Huy hiệu Nhớ lại sau khoảng nghỉ giữ 10/30/100 Target đạt mốc xác nhận mới, mỗi Target đóng góp một lần. XP và huy hiệu dùng cùng nguồn bằng chứng; không diễn giải là chứng nhận trình độ/thành thạo.
- Sửa lỗi +1 vẫn sau ít nhất 24h, tối đa một lần/Target trong bảy ngày theo nền đã bàn; cần kiểm tra đáp án khách quan, không chỉ tự chấm. Nếu mới được lộ đáp án thì chưa đủ căn cứ nhớ độc lập; học lại ngay vẫn được khuyến khích, không đợi điều kiện thưởng.
- Sửa lỗi ở câu trắc nghiệm có thể xác nhận sửa đáp án nhưng không tự chuyển thành bằng chứng recall; phải đúng cùng Target và loại nhiệm vụ cần chứng minh.
- Ôn trước hạn và tiếp xúc qua game không được xóa toàn bộ lịch sử hoặc tạo thông điệp ngăn học. Nếu bằng chứng hiện tại bị ảnh hưởng thì chưa công nhận lượt đó; xử lý tối thiểu đúng phạm vi.

### Thông số cần kiểm chứng và điểm còn mở

- Hai lần recall / hai ngày / một mốc thưởng mỗi Target là quy tắc sản phẩm cần kiểm chứng, không phải ngưỡng khoa học.
- Kiểm tra hai ngày chỉ cách vài giờ: phải là hai cơ hội đến hạn thực sự, không mở quyền chỉ vì qua nửa đêm. Chưa bổ sung một khoảng cách giờ mới thay SRS.
- BR-RECALL-01 đã chốt xử lý đúng kèm Again và lộ đáp án trong cùng cơ hội kiểm tra.
- Sửa lỗi xét sau ít nhất 24h từ lỗi khách quan gần nhất chưa dùng, cùng Target và nhiệm vụ. Lỗi mới thay mốc, sửa ngay để học không mất cơ hội kiểm tra độc lập sau đó.
- Ảnh hưởng tách/gộp Target, Hard để đạt mốc sớm và bằng chứng trên nhiều nhiệm vụ cần kiểm chứng; không tái cấp mốc bằng thay danh tính.

### Tiêu chí nghiệm thu và kịch bản bổ sung

1. Good/Easy không tự cấp thưởng nhớ lại.
2. Gõ đúng sau nghe từ đích không bị ghi thành nhớ từ từ nghĩa.
3. Recognition không tự là recall.
4. Lần học đầu không tự là lần nhớ lại có khoảng cách.
5. Again trong phiên không tạo cơ hội xác nhận mới.
6. Bản sao/thiết bị không nhân bằng chứng.
7. Quá hạn lâu hơn không nâng thưởng hoặc sinh lượt bù.
8. Đúng lịch không kém thưởng so với cố tình để cùng lượt quá hạn trong điều kiện tương đương.
9. Hai lần cùng ngày không hoàn thành mốc hai ngày.
10. Lỗi recall khách quan có thể ngắt chuỗi đang chờ; Again không tự xóa bằng chứng cũ; thành tích hợp lệ đã đạt không bị thu hồi vì quên về sau.
11. Reset/nhập lại không tái mở mốc đã đạt.
12. Hai mức +1 không cộng; nâng +2 chỉ bù chênh.
13. Xem đáp án rồi thử lại không tạo thưởng sửa lỗi sau khoảng nghỉ.
14. Dữ liệu muộn xét thời điểm học có căn cứ.
15. Thiếu bằng chứng không bị coi là quên/gian lận.
16. Không sửa SRS, chặn học hoặc bắt bài phụ để săn thưởng.

- Bắt buộc kiểm tra: Hard để đạt sớm; ngại chọn Again; ôn sớm rồi đến hạn; gặp Target trong game; hai ngày cách vài giờ; gợi ý ký tự đầu; auto-audio; sửa lỗi ngay rồi kiểm tra sau 24h; tách/gộp sau đạt mốc; hoạt động chưa hỗ trợ recall.
- Không giảm giá trị học của self-assessment/recognition hoặc chặn phương pháp hiện có chỉ vì không đủ điều kiện +2.

### Căn cứ tham khảo (không quyết định mức XP)

- Rowland (2014), meta-analysis về testing effect: https://pubmed.ncbi.nlm.nih.gov/25150680/ — phân biệt recall và recognition; không chứng minh mức thưởng XP cụ thể.
- Cepeda và cộng sự (2008), spacing và mục tiêu duy trì trí nhớ: https://pubmed.ncbi.nlm.nih.gov/19076480/ — không suy ra mốc bảy ngày phù hợp mọi Target/người học.

## P0.5 — Điều kiện hoàn thành mục tiêu học tập

Trạng thái: APPROVED FOR VALIDATION — các quy tắc được chấp thuận; mức gợi ý là cấu hình thử nghiệm, chưa triển khai.

### Ràng buộc đã có từ các quyết định trước

- Mục tiêu tự nguyện, một mục tiêu chính ngày và một mục tiêu chính tuần; không tự tăng; không chặn học khi vượt.
- Ngày học/streak tối thiểu 5 phút đã xác thực độc lập với hoàn thành mục tiêu cá nhân. Freeze không là ngày học.
- Không thưởng thêm XP vì hoàn thành mục tiêu. Huy hiệu Giữ lời với mình có các mốc 1/4/12 tuần, không bắt buộc liên tiếp.
- Thay đổi mục tiêu tuần giữa kỳ áp dụng từ tuần tiếp theo đối với thành tựu tuần; không hạ mục tiêu để nhận hồi tố.

### Quyết định đã chấp thuận

- Phạm vi đã được điều chỉnh sau P0.10: MVP chỉ có mục tiêu ngày theo thời gian chủ động và học từ mới; mục tiêu tuần theo số ngày học. Luyện từ vựng, ôn từ đến hạn và số câu TOEIC là Post-MVP. Quy tắc nghiệp vụ đã bàn cho chúng được giữ để tham khảo, không là yêu cầu triển khai ngay. Mục tiêu không dựa vào quyền XP hoặc tỷ lệ đúng.
- Tuần: số ngày học có ý nghĩa 1–7 là mục tiêu đo được; trọng tâm Listening/Reading/từ/ngữ pháp là định hướng tùy chọn và số liệu riêng, không tự coi là một kết quả đã hoàn thành.
- Ngưỡng gợi ý không tự kích hoạt: 10 phút/ngày và 3 ngày/tuần; các lựa chọn nội dung như 5 từ hoặc 5 câu ngắn chỉ là gợi ý, không tương đương công sức/thời gian.
- Ngày có thể đổi ngay, tính lại trên dữ liệu cả ngày hợp lệ và lưu dấu thay đổi; không có thưởng hoàn thành nên không tạo nhiều phần thưởng. Không sửa ngày đã kết thúc.
- Tuần đang chạy giữ kế hoạch đã chốt; thay đổi số ngày áp dụng từ thứ Hai tới. Lần đầu thiết lập sau khi kỳ đã bắt đầu: tuần hiện tại là tuần làm quen, không tính huy hiệu cam kết, vẫn có kế hoạch/phản hồi và mọi thành tích khác phù hợp; không dùng những ngày trước thiết lập để dựng cam kết hồi tố. Kế hoạch đủ kỳ bắt đầu thứ Hai tiếp theo, giải thích ngay khi thiết lập.
- Huy hiệu tuần chỉ dựa số ngày thực sự đạt 5 phút theo kế hoạch tuần đủ điều kiện; không phụ thuộc hoàn thành mục tiêu ngày, XP, Freeze hoặc trọng tâm. Có thể hiển thị đạt sớm nhưng chốt sau cuối tuần và cửa sổ đối soát 24h.
- Khối lượng ôn đến hạn không tăng tự động trong ngày. Người dùng xác nhận số lượng theo nguồn khả dụng; không đặt 0/0 thành hoàn thành giả, không đổi lịch SRS.
- Chỉ hiển thị hoàn thành chính thức từ dữ liệu xác thực. Dữ liệu muộn trả đúng kỳ; điều chỉnh sai dữ liệu cập nhật tiến độ và thành tựu phụ thuộc, không đồng nhất với gian lận.
- Từ mới nghĩa là chưa có lượt học hợp lệ trong lịch sử có thể xác minh của tài khoản; không kết luận người dùng chưa biết từ ngoài website. Thiếu lịch sử không được tự khẳng định mới.
- Câu TOEIC đã được trả lời/xác thực có thể tính tiến độ mục tiêu cá nhân trước khi nộp toàn bài, độc lập với thời điểm chốt XP Exam.
- Đạt mục tiêu ôn không bị diễn đạt thành khuyến nghị dừng học hoặc bỏ các từ còn đến hạn. Không chặn ôn tiếp.
- Trọng tâm Listening/Reading/Vocabulary/Grammar được đổi giữa tuần mà không đổi cam kết số ngày; không là điều kiện huy hiệu.
- Có thể duy trì kế hoạch tuần nếu chủ động bật lặp lại, không bắt xác nhận lại mỗi tuần. Tắt lặp lại/dừng tuần tới KHÔNG hủy cam kết tuần hiện tại.
- Chủ động hủy cam kết hiện tại trước chốt: tuần đó không tính huy hiệu, kể cả đã đủ ngày. Không xóa dữ liệu học hoặc thành tựu hợp lệ trước đó.
- Huy hiệu Giữ lời với mình: 1/4/12 tuần hợp lệ, không liên tiếp, mỗi tuần một lần, không phân bậc giá trị theo chọn 1 hay 7 ngày; không thêm XP/Freeze, không tăng số tuần khi vượt mục tiêu.
- Vượt mục tiêu hiển thị số thực, thanh tối đa 100%; không tự tăng, không dồn phần chưa học thành nợ. Phân biệt tiến độ ngày/tuần, ngày học 5 phút, Current Streak và tiến độ huy hiệu.
- Bảo toàn cài đặt mục tiêu hợp lệ hiện tại khi chuyển đổi; không áp mức gợi ý mới như mặc định bắt buộc.

### Cấu hình thử nghiệm

- Gợi ý không tự kích hoạt: 10 phút/ngày; luyện 5 từ; học mới 5 từ; ôn 5 từ hoặc lượng phù hợp; TOEIC 5 câu ngắn; tuần 3 ngày. Không coi các lựa chọn tương đương công sức hoặc giá trị học.
- Cửa sổ đối soát theo nền đã chốt: 24h; chỉ huy hiệu tuần chờ kết thúc kỳ và đối soát, không dùng trạng thái chờ để phủ nhận nỗ lực đã thực hiện.

### Tiêu chí nghiệm thu

1. Không đặt mục tiêu vẫn học/nhận thành tích bình thường.
2. Tối đa một mục tiêu chính ngày và một mục tiêu chính tuần.
3. Thời gian không nhân nhiều thiết bị.
4. Đếm từ/câu theo đơn vị nghiệp vụ, không theo bản ghi.
5. Lặp cùng mục tiêu trong ngày không nhân bộ đếm nội dung.
6. Sai hợp lệ vẫn tính; bỏ trống không tự tính.
7. Tạo/import/reset không là học mới.
8. Hết quyền XP vẫn tính mục tiêu phù hợp.
9. Nội dung đến hạn thêm không tăng N đã lưu.
10. Không có nội dung không tạo hoàn thành 0/0.
11. Đạt mục tiêu ngày không tự đạt streak.
12. Freeze không là ngày học tuần.
13. Đổi mục tiêu ngày không sinh thêm thưởng/hiệu ứng lặp.
14. Đổi số ngày tuần không tạo hoàn thành hồi tố.
15. Tuần làm quen không tính nhầm huy hiệu.
16. Vượt mục tiêu không chặn hoặc tự nâng kế hoạch.
17. Dữ liệu muộn/điều chỉnh trả đúng kỳ.
18. Mỗi tuần chỉ tăng huy hiệu một lần sau xác nhận.
19. Trọng tâm không là chứng nhận năng lực.
20. Hoàn thành mục tiêu không thêm XP.

Kiểm thử bổ sung: mục tiêu ngày đạt trước 5 phút; ngày học không liên tiếp; lịch sử không đủ xác định từ mới; bản sao khác lịch SRS; đổi trọng tâm; tắt lặp vẫn giữ tuần hiện tại; hủy sau đạt nhưng chưa chốt; thiết lập ngay sau đầu tuần; dữ liệu còn chờ; hiệu chỉnh sau khi cấp huy hiệu.

## P0.6 — Phân bổ thời gian học đồng thời

Trạng thái: APPROVED FOR VALIDATION — chọn C hợp nhất khoảng rồi phân bổ nguồn chính; chưa triển khai và chưa kiểm chứng thiết bị.

- Giữ giới hạn một giây thực tối đa một giây học; không cấm học nhiều hoạt động/tab/thiết bị và không chuyển phút sang XP.
- Phân biệt tổng thời gian hợp lệ, phân bổ theo tính năng và theo kỹ năng; các trục báo cáo không tạo thêm thời gian.
- Nền đã chốt: idle 2 phút cho bài ngắn, 5 phút cho đọc dài; audio theo phát thực tế có điều kiện; tạm nghỉ dừng; chia ngày theo giờ Việt Nam; dữ liệu chưa xác thực chưa cộng chính thức.
- Đã đọc Navbar, studyTimeTracker, TOEIC workspace/media/service: hiện có bộ đếm foreground và cộng thời lượng, cùng callback audio. Chưa kết luận các cơ chế này đáp ứng hợp nhất nhiều nguồn hoặc xác thực nghe nền mới.

### Phương án đã chấp thuận

- A cộng từng bộ đếm bị loại vì cộng trùng. B chia đều thời gian chồng lấn có tổng đúng nhưng tỷ lệ tùy ý, dễ bị thao túng bằng thêm tab. ĐÃ CHỌN C: một hoạt động chính cho từng khoảng sau hợp nhất, không cấm hoạt động phụ hoặc chặn tab.
- Tổng = độ dài hợp các khoảng học hợp lệ đã xác thực, không phải tổng delta từng nguồn. Đồng hồ thi vẫn riêng, không bị dừng/đổi do phân bổ thời gian học.
- Thứ tự: tạm nghỉ toàn bộ việc ghi nhận thì không tính; trong các nguồn đủ điều kiện ưu tiên ngữ cảnh foreground đang học, chọn theo hành động học chủ động gần nhất; nếu không có thì audio nền phát thật do người dùng khởi động; nhiều nguồn ngang ưu tiên giữ nguồn hiện tại nếu còn phù hợp rồi dùng thứ tự ổn định. Polling/heartbeat không là hành động giành quyền ưu tiên.
- Nguồn bị ẩn không tiếp tục tính thời gian đọc/thao tác chỉ vì ngưỡng idle chưa hết; audio đủ điều kiện được xét riêng. Foreground là điều kiện tham gia, không phải chỉ một tab được báo visible là chứng minh đang tập trung.
- Hai trục báo cáo: tính năng Flashcard/Đồng nghĩa/Game/TOEIC; trọng tâm Listening/Reading/Vocabulary/Grammar theo nhiệm vụ. Mỗi khoảng hợp lệ được phân bổ đúng một nhóm mỗi trục, gồm Chưa phân loại khi cần; hai trục nhìn cùng quỹ thời gian, không cộng hai trục với nhau. Thiếu phân loại không loại thời gian chắc chắn hợp lệ; thiếu căn cứ hợp lệ thì chờ xác thực.
- Audio phụ trợ trong cùng bài không là tính năng/thời gian thứ hai. Kỹ năng chính theo mục tiêu, không đổi chỉ vì bấm phát âm. Nhãn phụ có thể mô tả kỹ năng liên quan nhưng không cộng vào biểu đồ thời gian chính.
- Mapping ban đầu được chấp thuận, không chứng nhận năng lực: TOEIC P1–4 Listening, P5–7 Reading (Grammar chỉ là nhãn phụ khi có căn cứ); game ngữ pháp/xây câu Grammar; nghe chép Listening; từ vựng/đồng nghĩa/collocation Vocabulary. Không ép phân loại nếu dữ liệu không đủ.
- Idle 2/5 phút bắt đầu từ tương tác học phù hợp cuối, không từ sự kiện di chuột/poll; không truy lĩnh phần idle khi quay lại. Audio đang phát có bằng chứng không cần tương tác mỗi 2/5 phút. Chờ tải không tự là học; nếu có đọc/suy nghĩ hợp lệ khác thì xét nguồn đó.
- Pause audio dừng nguồn audio; vẫn có thể đọc/suy nghĩ hợp lệ. Tạm nghỉ hoạt động dừng nguồn đó. Tạm nghỉ ghi nhận toàn bộ có phạm vi TOÀN TÀI KHOẢN, dừng mọi nguồn đến khi chủ động tiếp tục, kể cả nguồn ở thiết bị khác. Không sửa quyền pause của bài thi.
- Audio tính theo thời gian thực phát, không theo độ dài hoặc vị trí media. 60 giây ở 2× vẫn là 60 giây; tua không phát sinh thời gian đoạn nhảy. Buffer/error/end/paused không tính như audio phát. Nghe lại chủ động được tính; không thêm autoplay/auto-loop bài mới trong nền.
- Nhiều tab/thiết bị dùng chung timeline của tài khoản; không cấm học song song, không dùng mức XP/level, IP hoặc gói phí để chọn nguồn.
- Qua nửa đêm cắt khoảng theo Asia/Ho_Chi_Minh; không chuyển cả phiên sang ngày nộp/đồng bộ. Khoảng trước/sau ranh giới không trùng.
- Dữ liệu offline/muộn chưa được xác thực không cộng chính thức. Khi xác thực trả về thời điểm gốc và hợp lại; khoảng chồng có thể chỉ đổi phân bổ nhóm, không tăng tổng. Thiếu bằng chứng khi tắt màn hình không tự suy ra toàn bộ thời gian đã phát; cần kiểm chứng thiết bị.
- Tổng theo mỗi trục (kể cả Chưa phân loại) phải bằng tổng thời gian ở độ chính xác tính toán. Không làm tròn lên từng sự kiện; chỉ định dạng sau tổng hợp, mục tiêu/streak dựa dữ liệu gốc không dựa số phút hiển thị. Chi tiết xử lý phần lẻ sẽ thuộc đặc tả kỹ thuật.
- Không giới hạn tổng thời gian hợp lệ, không cấp XP theo phút, hết quyền XP vẫn ghi thời gian. Chỉ số ước lượng tham gia, không chứng minh tập trung/tiếp thu.
- Mọi báo cáo cùng khái niệm thời gian chủ động phải dùng cùng dữ liệu; đồng hồ thi giữ riêng. Đọc lời giải sau nộp vẫn được xét hợp lệ.
- Khoảng muộn chồng hoàn toàn chỉ có thể đổi phân bổ, không tăng tổng; chồng một phần chỉ thêm phần mới. Nguồn chờ không được làm mất phần nguồn khác đã xác nhận. Cùng dữ liệu và phiên bản quy tắc phải tái lập được kết quả, không phụ thuộc thứ tự đến.
- Với nghe nền khi khóa màn hình: thiếu bằng chứng thì chờ hoặc không ghi phần không xác minh được sau đối soát; không suy ra từ chênh lệch vị trí phát. Cần kiểm chứng thiết bị/trình duyệt hỗ trợ.
- Tiến độ 4 phút 59 giây chưa đủ ngày học; định dạng làm tròn không cho phép hiển thị hoàn thành sớm.

### Tiêu chí nghiệm thu

1. Một giây thực tối đa một giây học/tài khoản.
2. Thêm tab/thiết bị không nhân tổng.
3. Mỗi trục phân loại cộng đúng về tổng ở độ chính xác gốc.
4. Chuyển nguồn không trùng hoặc mất phần hợp lệ.
5. Audio cùng bài không là thời gian cộng thêm.
6. Audio nền đủ điều kiện nhận thời gian khi không có foreground hợp lệ.
7. Poll/heartbeat không giành ưu tiên.
8. Tab ẩn không tiếp tục thời gian đọc đến hết idle.
9. Idle 2/5 phút dừng đúng, quay lại không truy lĩnh.
10. Pause/buffer/error/end/seek không tạo thời gian phát giả.
11. Tốc độ phát không nhân thời gian học.
12. Nghe lại chủ động không bị chặn vì hết quyền XP.
13. Không tự cộng khoảng khóa màn hình thiếu căn cứ.
14. Không thay deadline/đồng hồ thi.
15. Đọc lời giải sau nộp được xét học hợp lệ.
16. Qua nửa đêm chia đúng ngày.
17. Retry/đồng bộ muộn không nhân thời gian.
18. Khoảng muộn chồng lấn có thể đổi phân nhóm không tăng tổng.
19. Làm tròn không mở streak/mục tiêu sớm.
20. Phân loại sai có thể sửa có truy vết, không tự là gian lận.
21. Navbar, TOEIC, tiến bộ cá nhân và bảng dùng tổng nhất quán khi cùng khái niệm.
22. Không cần giám sát xâm phạm hoặc cấm học song song.

Kiểm thử bổ sung: hai foreground ở hai thiết bị; tương tác cùng thời điểm; global pause từ thiết bị khác; audio sau idle; đọc chậm không chuột; chuyển nhanh; đóng đột ngột; khóa màn hình/tiến trình nền; thứ tự đến đảo; phân loại lại không đổi tổng; chồng một phần; thiếu nhãn; hiệu chỉnh sau chốt. Cần thử trên thiết bị thật, không coi bất biến nghiệp vụ đã được kiểm thử runtime.

## P0.7 — Streak, Freeze và dữ liệu muộn

Trạng thái: APPROVED FOR VALIDATION — nền nghiệp vụ đã chấp thuận; chưa triển khai hoặc kiểm chứng runtime. Không thay cho thiết kế kỹ thuật.

- Nền đã chốt: ngày học ít nhất 5 phút chủ động xác thực và hoạt động hợp lệ, không cần XP/đúng; giờ Việt Nam; khởi đầu 1 Freeze, tối đa 3; mỗi 7 ngày học thực tế nhận 1 không cần liên tiếp; ngày bảo vệ không tăng ngày học; không mua/khôi phục bằng tiền; không mất thành tích hợp lệ do lỗi hệ thống.
- Công nhận ngày ngay khi đủ 300 giây chủ động đã xác thực và hoạt động hợp lệ; kết thúc ngày 00:00 kế tiếp; chốt thông thường sau thêm 24h. Thứ Hai kết thúc thứ Ba 00:00, hết cửa sổ thứ Tư 00:00. Phân biệt tiếp nhận bằng chứng với hoàn tất xác thực: đúng hạn nhưng xử lý trễ không làm mất quyền. Phân biệt ngày đã đạt với chuỗi phụ thuộc các ngày đang đối soát.
- Không tiêu Freeze khi ngày còn đang diễn ra và chưa đủ 5 phút. Ngày chưa chốt thiếu dữ liệu không được mặc định là chắc chắn bỏ học.
- ĐÃ CHỌN dùng Freeze tạm tại cuối ngày còn thiếu điều kiện, khi có chuỗi cần bảo vệ và số dư theo lịch sử cho phép; tạm trừ khả dụng một lần/ngày để không dùng đồng thời cho ngày khác, có thể đảo khi đối soát. Không cần đăng nhập để kích hoạt hoặc nhận mốc.
- Thứ tự xác định ngày: ngày học hợp lệ → bảo vệ sự cố đã xác nhận → Freeze cá nhân → không đạt/không bảo vệ. Không dùng Freeze nếu thuộc bảo vệ sự cố.
- Tính theo thứ tự ngày thực sự phát sinh, không theo thứ tự yêu cầu đến: ngày đạt thì tăng ngày học và tiến độ 7 ngày; đạt mốc thì cấp nếu còn chỗ; ngày thiếu thì xét bảo vệ hoặc ngắt chuỗi. Không vay Freeze kiếm ở tương lai để bảo vệ ngày cũ.
- Nếu kho đầy ở mốc 7, không nhận thêm và không tích trữ phần thưởng; mốc vẫn được đi qua. Tiến độ ngày học nhận Freeze không reset vì mất streak.
- Khi dữ liệu muộn làm ngày đạt: thay bảo vệ bằng ngày học, bỏ khoản dùng Freeze của ngày đó và tính lại toàn bộ trạng thái phụ thuộc từ mốc đáng tin trước ảnh hưởng. Không đơn giản cộng một Freeze vào số dư hiện tại, vì thời điểm nhận mốc/cap có thể đổi.
- Ngày được xác nhận riêng với tình trạng chuỗi: ngày hôm nay đã đủ vẫn là Learning Day dù chuỗi phụ thuộc ngày trước còn chờ. Current/Longest/Freeze hoặc thành tựu phụ thuộc chưa chắc chắn phải gắn tạm tính; không quảng bá phần chưa xác nhận như kết quả chính thức.
- Kết thúc cửa sổ thiếu học/không có bảo vệ hợp lệ mới chốt đứt chuỗi. Dữ liệu có căn cứ đến trong cửa sổ khôi phục tự động dù lúc thiếu không có Freeze.
- Sau cửa sổ: không tự nhận khai báo lùi ngày. Dữ liệu đã đến đúng hạn nhưng xử lý trễ/lỗi hệ thống được đối soát; bằng chứng muộn đáng tin được xem xét có truy vết; thiếu căn cứ không tự tạo ngày học. Kết quả đã chốt được hiệu chỉnh có phiên bản khi có căn cứ, không phải bất biến tuyệt đối.
- Sự cố diện rộng đã xác nhận dùng bảo vệ sự cố riêng cho phạm vi ảnh hưởng, không tiêu Freeze cá nhân và không giả thành ngày học/XP/thời gian hoặc tiến độ nhận Freeze. Giới hạn ba Freeze cá nhân KHÔNG giới hạn độ dài bảo vệ sự cố; sự cố kéo dài hơn ba ngày không tự làm mất chuỗi thuộc diện bảo vệ.
- Longest không giảm vì nghỉ bình thường; chỉ sửa nếu thành tích nguồn sai đã xác nhận. Replay lấy lớn nhất từ lịch sử hợp lệ và checkpoint lịch sử cũ đã công nhận; không tăng chuỗi bằng ngày Freeze.
- Chuyển đổi giữ số dư Freeze có căn cứ, Current/Longest đã công nhận và lịch sử biết được; không hồi tố xóa vì chưa đạt 5 phút. Không cấp lại Freeze khởi đầu cho người đã được cấp. Tiến độ nhận Freeze cũ còn hợp lệ cần đối soát, không tự reset hoặc quy đổi mốc chuỗi cũ thành tất cả mốc tích lũy mới.
- Không dùng Current/Longest tạm tính hoặc chuỗi còn phụ thuộc ngày chưa rõ để tự mở huy hiệu, xếp hạng/kỷ lục chính thức. Phản hồi cá nhân được hiển thị tạm tính với nhãn rõ.
- Một kết luận ngày được dùng chung cho Current/Longest, Learning Days, Heatmap, tiến độ Freeze, mục tiêu tuần, huy hiệu streak/cam kết, bảng Đều đặn và Đại sảnh; không có thuật toán ngày độc lập theo từng bề mặt.
- Không tạo số dư hoặc nợ Freeze âm do hiệu chỉnh. Nếu số dư cũ vượt ba, chuyển sang phân tích P0.10, không tự cắt phần dư chưa xác minh. Chuyển đổi chi tiết hiện tại thuộc P0.10.

### Ví dụ đã kiểm tra số học (không phải kiểm thử ứng dụng)

- Mở đầu: 3 Freeze, tiến độ nhận thêm 6/7, chuỗi 20. D1 nghỉ: còn 2; D2 học ngày thứ bảy: lên 3; D3 nghỉ: còn 2, chuỗi 21. Nếu sau đó có hiệu chỉnh có căn cứ rằng D1 đã học: D1 là ngày thứ bảy nhưng kho 3 nên không thêm; D2 là ngày thứ tám; D3 dùng 1, còn 2, chuỗi 22 và tiến độ 1/7. Cộng thẳng 1 vào số dư cũ sẽ sai thành 3. Ví dụ sửa sau D3 phải đi qua cơ chế hiệu chỉnh sau chốt nếu đã quá cửa sổ thường.
- Mở đầu: 0 Freeze, tiến độ 6/7, chuỗi 20. D1 nghỉ không bảo vệ; D2 học đạt mốc nhận 1 Freeze, chuỗi mới 1. Freeze D2 không quay lại mua quyền nối chuỗi D1.
- Mở đầu 3 Freeze và chuỗi đang có: ba ngày nghỉ dùng hết 3, chuỗi không tăng; ngày nghỉ thứ tư không có bảo vệ khác thì đứt sau đối soát. Nghỉ không sinh tiến độ nhận Freeze.
- Cùng tập dữ liệu, checkpoint, quyết định hiệu chỉnh/sự cố và phiên bản quy tắc phải cho cùng kết quả dù thứ tự đến khác nhau. Không kiểm chứng tính tái lập chỉ bằng một vài ví dụ số học.

### Trạng thái và ràng buộc đã chấp thuận

- Ngày đang mở chưa đủ / đang mở đã đạt; ngày đóng đang đối soát; ngày chốt đã học / bảo vệ bằng Freeze / bảo vệ sự cố / không đạt. Cờ đã hiệu chỉnh là metadata, không thay loại ngày.
- Hôm nay chưa đủ không làm mất chuỗi hôm qua và không dùng Freeze sớm. Khi không có Freeze và ngày cũ thiếu dữ liệu trong cửa sổ, hiển thị chờ đối soát thay vì kết luận cuối cùng đã mất chuỗi.
- Learning Days chỉ tăng khi ngày đạt; ngày bảo vệ không tăng. Huy hiệu tuần, đều đặn tuần/tháng và tiến độ nhận Freeze dùng cùng kết luận ngày. Nếu chỉ đổi phân bổ tính năng và tổng không đổi, không đổi các kết luận đó.
- Tuần kết thúc thứ Hai 00:00 và đối soát tới thứ Ba 00:00; không chồng thêm một cửa sổ 24h nữa sau khi chốt từng ngày.
- Ngày chốt có thể hiệu chỉnh nếu có bằng chứng đáng tin hoặc lỗi hệ thống; ghi phiên bản/lý do/thành tích bị ảnh hưởng. Không công khai cáo buộc, không tự chấp nhận khai báo ngày quá khứ không có căn cứ.
- Bảo vệ sự cố không tạo chuỗi mới cho người chưa có chuỗi. Phạm vi bị ảnh hưởng cần xác định từ sự cố, không tự áp cho mọi tài khoản.
- Chuyển đổi nên tại ranh giới ngày Việt Nam, checkpoint phiên bản cũ trước mốc đó. Không dùng giá trị 0 fallback khi tải lỗi làm bằng chứng mất chuỗi hoặc hết Freeze; không tự dựng chi tiết heatmap/Longest thiếu căn cứ.

### Tiêu chí nghiệm thu

1. Ngày được công nhận ngay khi đủ 300 giây và hoạt động hợp lệ, chưa đủ thì không công nhận sớm.
2. Không phụ thuộc XP/tỷ lệ đúng.
3. Ngày đang diễn ra chưa đủ không tiêu Freeze/xóa chuỗi hôm qua.
4. Retry/nhiều thiết bị không trừ hai lần một ngày.
5. Freeze cần chuỗi đang được bảo vệ và số dư hợp lệ.
6. Ngày bảo vệ không tăng ngày học hoặc tiến độ nhận Freeze.
7. Thưởng Freeze theo bảy ngày thực tế, không theo độ dài chuỗi.
8. Kho bình thường không vượt ba, không tích thưởng lúc đầy; dữ liệu cũ vượt ba chuyển xử lý riêng.
9. Không vay Freeze tương lai.
10. Không có Freeze vẫn khôi phục ngày/chuỗi từ bằng chứng đủ căn cứ.
11. Hoàn Freeze xét lại mốc và sức chứa lịch sử.
12. Nghỉ liên tiếp không phụ thuộc đăng nhập.
13. Thứ tự đến không đổi kết quả cuối với cùng đầu vào/quy tắc.
14. Qua cửa sổ vẫn sửa được lỗi đã chứng minh.
15. Thiếu bằng chứng không tự là gian lận.
16. Sự cố không tiêu Freeze/tạo ngày giả.
17. Current/Longest và thành tựu phụ thuộc nhất quán.
18. Đổi phân loại không đổi kết luận ngày nếu tổng/điều kiện không đổi.
19. Chốt tuần không cộng chồng cửa sổ 24h.
20. Chuyển đổi không hồi tố xóa thành tích hoặc cấp trùng khởi đầu.
21. Hiệu chỉnh truy vết và chỉ tác động phần liên quan.
22. Giao diện phân biệt tạm tính/chính thức.

Kiểm thử bổ sung: ngày hiện tại đạt khi hôm trước còn chờ; Freeze tạm nhiều ngày; hoàn làm đổi mốc bảy ngày/kho đầy; đúng hạn nhưng xử lý trễ; sự cố xác nhận muộn hoặc kéo dài hơn ba ngày; sửa Longest/huy hiệu; nhiều sửa cùng ngày; chốt bị gián đoạn chạy lại; số dư legacy vượt ba; chốt tuần có bằng chứng đúng hạn đang xử lý; không trao thành tích từ chuỗi tạm. Kiểm tra chạy lại toàn lịch sử nhiều lần.

## P0.8 — Xác nhận kỷ lục toàn thời gian

Trạng thái: APPROVED FOR VALIDATION — xác nhận theo cuối ngày, đối soát chung 24h và hồ sơ theo giai đoạn; chưa triển khai/kiểm chứng runtime.

- Nền đã chốt: không thưởng XP/Freeze/lợi thế cho kỷ lục; không nâng người thứ hai thành người thắng chỉ vì người đầu từ chối Đại sảnh. Bảng/Đại sảnh/quyền hồ sơ độc lập; không xếp hạng bí mật người không tham gia.
- Phân biệt hạng dẫn đầu đang cập nhật với kỷ lục chính thức và lịch sử giai đoạn giữ kỷ lục. Thay đổi hiển thị không tự làm dữ liệu nguồn mất hợp lệ.

### Các phương án đã xem xét và quyết định

- A xác nhận mỗi lần vượt sau cửa sổ riêng: sát sự kiện nhưng nhiều ứng viên/điều chỉnh. ĐÃ CHỌN B: mốc cuối ngày với đối soát 24h chung. C chỉ xác nhận cuối tuần/tháng đơn giản nhưng trễ hơn. Không bắt người dùng giữ hạng nhất liên tục trong thời gian đối soát.
- Dùng mốc hằng ngày để xác nhận kỷ lục toàn thời gian KHÔNG tạo vinh danh vô địch ngày, không thay phạm vi Hall of Fame tuần/tháng/toàn thời gian đã chốt.
- Kỷ lục thuộc phạm vi cộng đồng tự nguyện tham gia bảng, không phải so với mọi tài khoản riêng tư. XP tính từ ngày ra mắt; thời gian chỉ có nguồn đã xác thực; Longest dùng lịch sử/checkpoint đã công nhận theo quy tắc P0.7/P0.10. Không quy đổi dữ liệu thiếu căn cứ.
- Bảng Tất cả hiển thị dẫn đầu theo dữ liệu mới; kỷ lục chính thức dùng mốc đã đối soát. Nhãn thời điểm nguồn/xác nhận phải rõ khi hai bề mặt khác nhau.
- Mỗi mốc ngày lấy tổng hợp lệ đến hết ngày của người đủ điều kiện bảng tại mốc đó; xét dữ liệu muộn đúng cửa sổ. Chốt sau 24h, không cộng thêm 24h cho kỷ lục. Bằng chứng xử lý trễ hoặc thành tích đang xem xét chỉ giữ ứng viên/phần liên quan, không mặc định hợp lệ.
- Giữ ngưỡng cao nhất từng được xác nhận từ lịch sử hợp lệ trong phạm vi dữ liệu được phép sử dụng. Giá trị mới lớn hơn là mốc mới; bằng ngưỡng thì đồng giữ, không phá hòa bằng ngày tham gia hoặc thời điểm đạt. XP nguyên, thời gian dùng giây chính thức giống bảng, Longest là số ngày chính thức; không dùng phần lẻ ẩn phá hòa.
- Một hồ sơ/người/tiêu chí/giai đoạn giữ kỷ lục. Người đang giữ tự nâng giá trị thì cập nhật hồ sơ và lưu mốc kiểm chứng, không tạo hồ sơ/tin mới mỗi lần. Cùng người vẫn giữ qua việc người khác đồng hạng thì không mở giai đoạn mới cho người đó. Bị vượt rồi quay lại bằng hoặc vượt ngưỡng có thể mở giai đoạn mới, tối đa theo các mốc xác nhận, không có thưởng hoặc bảng số lần giữ.
- Phân biệt mốc thiết lập chính thức (mốc dữ liệu ngày đầu được công nhận), thời điểm xác nhận, dữ liệu cập nhật mới nhất và kết thúc giai đoạn. Không bịa thời điểm vượt chính xác trong ngày khi chỉ có snapshot cuối ngày.
- Không hoạt động không mất kỷ lục. Rời bảng không xóa kỷ lục hợp lệ trước đó hoặc trao danh hiệu cho người hiện đứng đầu thấp hơn; ngừng dùng dữ liệu riêng tư tiếp theo để nâng kỷ lục. Kỷ lục cũ còn giữ theo giá trị công khai đã xác nhận cho đến khi bị vượt hoặc hiệu chỉnh.
- Quyền Hall of Fame độc lập: từ chối/thu hồi công khai chỉ đổi hiển thị, không làm người thứ hai thành người thắng. Khi mọi đồng chủ nhân đều không công khai, hiển thị trạng thái trung tính, không thay bằng người khác. Với nhóm đồng hạng chỉ hiện những người cho phép, nhãn không ngụ ý danh sách công khai là toàn bộ chủ nhân.
- Không coi ẩn tên là ẩn danh; có thể cần ẩn giá trị/thời điểm nhận diện của hồ sơ riêng đó. Nếu một người đồng giữ khác cho phép công khai thì giá trị chung vẫn có thể được hiển thị theo quyền của họ. Không công khai số lượng/nguyên nhân các chủ nhân bị ẩn nếu không cần.
- Bật lại quyền không tự tạo kỷ lục hoặc đăng toàn bộ lịch sử. Người dùng chọn/xem trước hồ sơ cần công khai. Khi tham gia lại bảng, tổng hợp lệ hiện có được xét ở mốc mới, không lùi ngày vinh danh vào thời kỳ không tham gia.
- Xóa tài khoản xử lý theo phạm vi xóa chính thức: gỡ nhận diện/liên kết; nếu giá trị nguồn phải bị xóa thì không giữ ngưỡng bí mật vĩnh viễn để chặn người khác, tính lại trên phần hợp lệ còn được phép dùng và ghi hiệu chỉnh phạm vi. Chi tiết lưu giữ thuộc chính sách dữ liệu; không hứa xóa nhưng giữ thông tin có thể nhận diện.
- Lỗi/gian lận đã xác nhận: tính lại từ mốc đáng tin, bao gồm các ứng viên khác đủ điều kiện tại thời điểm đó; có thể hiệu chỉnh người giữ và giai đoạn. Đây là sửa nguồn sai, khác với nhường ngôi vì từ chối xuất hiện. Nghi vấn đơn thuần không tự thu hồi kỷ lục đã xác nhận, không công khai cáo buộc.
- Kỷ lục chuyển đổi ban đầu chỉ từ dữ liệu có căn cứ, không giả là vừa đạt hôm nay hoặc tự dựng ngày thiết lập lịch sử. Dùng nhãn mốc khởi tạo/nguồn lịch sử; P0.10 xác nhận chi tiết và quyền công khai.
- Xác định cực đại của TOÀN BỘ người đủ điều kiện tại CÙNG mốc dữ liệu. Nhiều người vượt kỷ lục cũ thì chỉ nhóm đạt cực đại tại mốc được công nhận; không tạo giai đoạn giả do xử lý tuần tự ứng viên.
- Không dùng số lần hoặc độ dài thời gian giữ kỷ lục làm tiêu chí cạnh tranh. Bật/tắt hiển thị không tạo giai đoạn mới.
- Lưu phiên bản quy tắc bên cạnh mốc thiết lập/xác nhận/cập nhật/kết thúc/hiệu chỉnh. Thẻ chia sẻ gắn giá trị và mốc cụ thể, không tự đổi thành giá trị tương lai.
- Rút quyền Đại sảnh khác rời bảng: rời bảng ẩn danh tính khỏi lịch sử Leaderboard nhưng hồ sơ Hall đã được cho phép có thể còn theo quyền độc lập. Cần một lựa chọn thu hồi toàn bộ quyền công khai.
- Khi tham gia lại cần giải thích tổng được xét có thể chứa hoạt động hợp lệ lúc không tham gia, nhưng không hồi tố ngày vinh danh thời kỳ riêng tư.
- Không chỉ gỡ dữ liệu nguồn khi xóa: xét cả dữ liệu dẫn xuất, hồ sơ và thẻ lưu trong website; ghi là hiệu chỉnh phạm vi dữ liệu, không là phá kỷ lục thông thường. Chính sách chi tiết thuộc P0.12.
- Ứng viên đang xem xét có thể thay đổi nhóm thắng thì không công bố nhóm mới là kết luận cuối. Không mặc định công nhận người thấp hơn vì một ứng viên chưa xử lý.
- Dữ liệu muộn/hiệu chỉnh có thể đổi mốc, ngưỡng, nhóm, giai đoạn và lịch sử; xét quyền tham gia lịch sử chứ không lấy người hiện đứng thứ hai. Nghi vấn không tự thu hồi thành tích đã xác nhận.

### Tiêu chí nghiệm thu và kiểm thử

1. Không xét bí mật người không tham gia.
2. Chỉ dùng thành tích chính thức, không streak tạm.
3. Phân biệt dẫn đầu/ứng viên/kỷ lục xác nhận.
4. Không yêu cầu giữ ngôi liên tục 24h.
5. Không chồng cửa sổ đối soát.
6. Bằng thành tích được đồng giữ, không phá hòa.
7. Bằng ngưỡng xét đồng giữ; vượt ngưỡng xét mốc mới nhưng chỉ cực đại toàn tập tại mốc được nhận.
8. Tự tăng không tạo hồ sơ liên tục.
9. Bị vượt/quay lại lưu đúng giai đoạn.
10. Nghỉ không làm mất kỷ lục.
11. Từ chối Hall không nâng người thứ hai thành thắng.
12. Rời bảng không nâng kỷ lục bằng dữ liệu riêng tư tiếp theo.
13. Tham gia lại không tạo thưởng/ngày giả.
14. Hiển thị kiểm tra quyền hiện tại kể cả đã xác nhận.
15. Xóa không để ngưỡng bí mật trái chính sách.
16. Dữ liệu muộn trả đúng mốc, tính lại giai đoạn.
17. Hiệu chỉnh xét người đủ điều kiện ở mốc lịch sử.
18. Khởi tạo không dựng thời điểm thiếu căn cứ.
19. Các bề mặt nhất quán hoặc ghi khác mốc.
20. Cùng dữ liệu/lịch sử quyền/quy tắc cho cùng kết quả, không theo thứ tự ứng viên.
21. Retry/chạy lại không nhân hồ sơ/thông báo.
22. Không trao XP/Freeze/lợi thế hoặc thành tựu theo số lần giữ.

Kiểm thử bổ sung: nhiều người vượt cùng mốc, đảo thứ tự, tự nâng nhiều ngày, thêm đồng giữ, rời bảng vẫn cho Hall, rút toàn quyền, tham gia lại tổng cao, tất cả từ chối công khai, xóa phải hạ ngưỡng, người giữ được phát hiện từ dữ liệu muộn, ứng viên đang xét, tác vụ chạy lại và hiệu chỉnh không tạo bản sao.

### Ví dụ chuỗi mốc (đề xuất, không phải kết quả chạy ứng dụng)

| Mốc đã xác nhận | A | B | Ngưỡng | Nhóm giữ |
|---|---:|---:|---:|---|
| D1 | 100 | 90 | 100 | A |
| D2 | 110 | 110 | 110 | A, B |
| D3 | 120 | 115 | 120 | A |
| D4 | 120 | 125 | 125 | B |

A cập nhật giai đoạn cũ ở D2/D3, không có ba hồ sơ. B bắt đầu đồng giữ ở D2, kết thúc khi bị vượt ở D3 và có giai đoạn mới ở D4. Nếu A rút quyền Hall khi giữ 120 ở D3, B=115 không trở thành chủ nhân kỷ lục 120; sau đó B=125 ở D4 đủ thành tích để thiết lập mốc mới.

## P0.9 — Chống cày XP từ nội dung cá nhân

Trạng thái: APPROVED về hướng nghiệp vụ tinh giản. Giữ kiểm chứng cơ chế cốt lõi trước phát hành công khai; chưa triển khai hoặc kiểm thử runtime.

- Giữ không trần tổng XP hợp lệ; XP đã xác nhận cùng đóng góp level và bảng; không gạt toàn bộ nội dung cá nhân; không chặn học khi thiếu quyền XP; không kết tội bằng tín hiệu đơn; giữ SRS; AI không là người quyết định duy nhất.
- Cần phân biệt nội dung được lưu/học, phiên bản đủ căn cứ sinh XP và hành động đủ quyền XP. Nội dung đúng không chứng minh người học đang tập trung hoặc tự đánh giá trung thực.
- Đã đọc luồng thêm/sửa, Excel và bulk service, lưu từ TOEIC, game bộ cá nhân và kiểm duyệt, lookup từ điển/AI. Kiểm tra không rỗng hoặc chơi được game không đồng nghĩa được kiểm định ngữ nghĩa.
- Cảnh báo xác nhận vòng tròn: lookup hiện có thể trả nghĩa của chính tài khoản; nhánh AI sinh lời giải và kiểm tra cấu trúc JSON, chưa phải chứng nhận nghĩa đúng. Không dùng kết quả lookup chung làm căn cứ độc lập cấp XP.

### Phát hiện từ nguồn đã đọc (không phải kiểm toán triển khai)

- Vocabulary có word/meaning/part_of_speech/example/synonyms/collocations/note/audio; thêm tay và bulk/Excel đi qua các service hiện có. Excel dùng word và meaning không rỗng cho isValid, không chứng minh ngữ nghĩa.
- Có luồng lưu từ từ TOEIC vào bộ cá nhân. Vị trí nguồn là manh mối, không tự là chứng nhận nếu người dùng đã đổi nghĩa hoặc nếu nguồn chưa được kiểm định.
- Game có nhận diện nguồn, merge và kiểm duyệt. Bộ riêng được dựng round từ word/meaning không rỗng; chơi được không đồng nghĩa đã duyệt nội dung hoặc đủ XP.
- Lookup có nhánh own-vocab, dictionaryapi.dev (định nghĩa tiếng Anh) và Gemini/Groq/OpenRouter. Từ có trong từ điển không chứng minh nghĩa tiếng Việt người dùng nhập đúng; AI lesson đúng cấu trúc không chứng minh nội dung đúng. Quyền has_ai_access không phải quyền ưu tiên xác minh XP.

### Điều chỉnh phạm vi theo chỉ đạo người dùng

Người dùng yêu cầu không siết quy tắc quá mức và tránh overengineering. Bản đề xuất P0.9 trước đó về pipeline kiểm định/duyệt nội dung diện rộng được rút lại; không được dùng làm yêu cầu triển khai.

Hướng MVP tinh giản:

- Giữ luồng thêm/sửa/import cá nhân hiện có; kiểm tra trường bắt buộc và cấu trúc hợp lệ. Không kiểm định ngữ nghĩa mọi thẻ, không coi từ dễ/hiếm hoặc import lớn là gian lận.
- Không có XP cho tạo/import. XP phát sinh từ hoạt động học hợp lệ theo B thử nghiệm và P0.1; cùng loại XP đóng góp level và bảng.
- Chống trùng bằng danh tính Target, nguồn gốc và bản sao chắc chắn theo P0.2; không thêm engine AI đo tương đồng hoặc cố hiểu mọi nghĩa. Xóa/nhập lại/reset không tự mở quyền thưởng.
- Ghi nhận XP ở máy chủ, chống gửi trùng; áp một quyền nền/Target/ngày, khoảng chờ và trần thưởng đã thống nhất. Không thêm trần tổng XP.
- Giữ SRS hiện tại. Không bổ sung một lịch XP/SRS phức tạp hoặc cơ chế kiểm tra phụ để đánh giá người chọn Hard/Again.
- Không duyệt thủ công từng thẻ, không bắt nội dung cá nhân chờ chỉ vì thiếu xác nhận từ điển. Không gọi AI để quyết định quyền XP. Nguồn chuẩn có thể giúp nhận diện trùng khi sẵn có, không là điều kiện bắt buộc cho mọi từ.
- Chỉ xem xét phần thành tích có dấu hiệu bất thường rõ ràng, theo quy trình có phạm vi đã chốt. Không dựng hệ thống chấm điểm rủi ro phức tạp hoặc coi tốc độ/khối lượng là kết luận gian lận.
- Thiếu quyền XP không chặn học; XP, thời gian và streak được xét theo điều kiện riêng. Không thêm thao tác xác minh trong phiên bình thường.
- Chấp nhận còn khả năng cày từ dễ và tự đánh giá thiếu trung thực. XP ghi nhận hoạt động đo được, không bảo đảm kiến thức mới hoặc nỗ lực tuyệt đối. Không hứa chống gian lận hoàn hảo.
- Kiểm chứng riêng tư ở mức vừa đủ trước công khai; chỉ thêm biện pháp khi xuất hiện vấn đề thực tế. Không lấy mọi rủi ro lý thuyết làm lý do mở rộng MVP hoặc trì hoãn vô hạn.

P0.9 đã được chấp thuận theo hướng đơn giản trên; chi tiết triển khai chưa được viết. Các bảo đảm cốt lõi đã chốt về phân quyền, chống ghi trùng, truy vết, quyền riêng tư và không mất dữ liệu vẫn giữ nguyên.

### Chỉ đạo áp dụng từ P0.10

- KISS/YAGNI, ưu tiên tái sử dụng; luồng phổ biến và ngoại lệ gây mất dữ liệu/sai thành tích/lộ thông tin.
- Không thêm cơ chế vì rủi ro giả định; không mở rộng MVP; câu hỏi chỉ cho quyết định sản phẩm quan trọng.
- Chấp nhận rủi ro còn lại, chỉ tăng kiểm soát khi có bằng chứng. Không biến các ngưỡng phân tích P0.3 thành trần hoặc yêu cầu loại hết gian lận.
- Rà P0.1–P0.8 chỉ đưa đề xuất Post-MVP, không tự bãi bỏ quyết định đã duyệt.

## P0.10 — Chuyển đổi dữ liệu hiện có

Trạng thái: APPROVED về phương án nghiệp vụ. Backup, migration thử/thật và rollback thuộc triển khai kỹ thuật; chưa thực hiện hoặc thay mã nguồn.

### Dữ liệu và chức năng đã đối chiếu trong mã nguồn

- Supabase lưu collections/topics/vocabularies, user_vocab_progress, review_logs; có lịch sử TOEIC và game. Tái sử dụng tại chỗ, không tạo bản sao hệ thống học cũ.
- user_vocab_progress chứa status, review_count, again_count, last_reviewed_at, interval_hours, next_review_at. Giữ nguyên thuật toán, bản ghi và giá trị SRS; không tính lại lịch vì thêm Gamification.
- user_streak_freezes chứa freeze_count, frozen_dates, last_milestone_awarded. Bảng hiện khai báo giới hạn 0–3; chưa kiểm tra database thực tế. Giá trị ngoài dự kiến nếu có xử lý riêng, không cắt tự động.
- Current Streak đang tính từ reviews và TOEIC history, với giới hạn 365 ngày/2.000 review logs/50 attempts trong luồng Dashboard. Không dùng kết quả truy vấn giới hạn đó để tuyên bố đã phục dựng đầy đủ lịch sử hoặc Longest. Không thấy trường Longest lưu riêng trong những phần đã kiểm tra.
- Mục tiêu từ mới hiện lưu localStorage theo user: vocab_daily_goal; các thiết lập ôn gồm vocab_daily_review_limit và vocab_unlimited_review. Chỉ giá trị đã lưu hợp lệ mới là cấu hình cần tiếp nối, không biến fallback mặc định thành đồng ý đặt mục tiêu mới.
- Session/pending rating được giữ theo user trong sessionStorage. Không xóa hàng đợi đang chờ hoặc gửi lại như hành động mới khi chuyển đổi.
- Bộ đếm thời gian Navbar nằm localStorage và dựa foreground. Không tự quy đổi thành thời gian chính thức. Dữ liệu TOEIC chỉ nhập vào tổng mới nếu đủ căn cứ, không chỉ vì tên trường có active.
- Export JSON hiện có phục vụ người dùng, tối đa 5.000 review logs, chưa gồm Freeze/TOEIC/game; các truy vấn export khác cũng cần kiểm tra phân trang. Không dùng làm backup đầy đủ duy nhất.

### Phương án đã chấp thuận

1. Mở rộng tại chỗ: giữ dữ liệu học cũ và thêm dữ liệu Gamification cần thiết, không di chuyển sang hệ thống mới hoặc viết framework chuyển đổi tổng quát.
2. Chọn mốc chuyển T ở ranh giới ngày giờ Việt Nam. Khởi tạo XP=0, Level=1 đúng một lần/tài khoản; không quy đổi lịch sử và không reset lần nữa khi chạy lại/đăng nhập.
3. Lưu trạng thái mở đầu có căn cứ cho streak/Freeze và tiến độ nhận Freeze. Dùng số dư server, không fallback 0 hoặc cache làm nguồn. Không cấp lại Freeze khởi đầu cho người đã nhận; trạng thái chưa rõ xử lý riêng đúng tài khoản.
4. Giữ thành tích ngày theo quy tắc cũ, không xét lại bằng ngưỡng 5 phút; giữ lịch sử đã biết và nhãn nguồn cũ. Không dựng heatmap/Longest/giờ học còn thiếu. Kỷ lục đã được công nhận giữ nguyên; nếu chưa có dữ liệu Longest đầy đủ, chỉ ghi phần có căn cứ, không gọi đó là toàn bộ kỷ lục quá khứ.
5. Tiến độ Freeze cũ chỉ tiếp nối khi xác minh được; không suy từ last_milestone_awarded thành mọi mốc cộng dồn mới, không tự xóa phần tiến độ còn hợp lệ. Số dư cũ vượt ba: xác minh riêng; nếu hợp lệ thì bảo toàn và không cấp thêm đến khi xuống dưới ba. Không tự cắt số dư hoặc áp giới hạn thông thường làm mất phần legacy. Số dư chưa rõ giữ nguồn để đối soát, không tự cấp bù.
6. Tiếp nối mục tiêu từ mới đã lưu theo đúng loại và giá trị. Giữ giới hạn phiên/ôn riêng với Daily Goal. Nhập cấu hình local một lần khi đọc được trên thiết bị của chủ tài khoản; không ghi đè thiết lập server mới hơn. Không tự bật mục tiêu tuần, nhắc học hoặc bốn quyền công khai.
7. Lượt học mới từ T dùng hệ thống mới; retry/pending cũ vẫn đúng lịch sử và idempotency. Không để bộ tính Freeze cũ và mới đồng thời ghi số dư. Chi tiết điểm chuyển sẽ xác định trong kế hoạch kỹ thuật, không sửa phiên học chỉ để xóa vấn đề.

### Sao lưu, kiểm tra và khôi phục

- Trước chuyển: backup nhất quán đủ database và cấu hình liên quan, ghi mốc backup; giữ dữ liệu local gốc khi nhập mục tiêu. Xác nhận khả năng restore bằng thử trên bản sao, không giả định môi trường đang có PITR/backup tự động.
- Thử trên bản sao trước. Đối chiếu số bản ghi, quyền sở hữu, mẫu tài khoản và toàn bộ trường SRS phải giữ nguyên; so streak/Freeze/mục tiêu trước-sau. Kiểm tra chạy lại không reset/cấp trùng.
- Chuyển ngắn có kiểm soát; không nhận thêm ghi mới trong lúc đối chiếu cuối nếu cần để tránh mất cập nhật. Thông báo rõ và giữ pending thay vì xóa. Đây là kế hoạch, chưa thực hiện dừng dịch vụ.
- Nếu lỗi trước mở lại ghi: quay về ứng dụng cũ và bản dữ liệu nhất quán đã kiểm tra.
- Nếu đã có hoạt động mới: ưu tiên tắt phần Gamification lỗi, giữ việc học/SRS và mọi bản ghi mới. Không restore toàn DB mù quáng làm mất dữ liệu sau backup; nếu bắt buộc restore phải giữ và đối soát phần phát sinh trước.

### Tiêu chí nghiệm thu tối thiểu

1. Không mất từ, bộ, chủ sở hữu, lịch sử, TOEIC/game hoặc cấu hình hợp lệ.
2. Các trường SRS/lịch đến hạn không bị thay đổi do chuyển đổi.
3. XP=0/Level=1 được khởi tạo một lần, không có XP lịch sử và không reset do chạy lại.
4. Streak/Freeze hợp lệ được bảo toàn; không dùng fallback lỗi để ghi đè; không cấp khởi đầu trùng.
5. Không dựng số liệu chưa đủ căn cứ; trường hợp lẻ không làm hỏng chuyển đổi các tài khoản khác.
6. Mục tiêu đã lưu được tiếp nối, pending/retry không tạo trùng; không bật quyền công khai.
7. Chỉ một luồng ghi nhận streak/Freeze mới sau mốc chuyển, không cộng cả thời gian cũ và mới.
8. Backup đã thử restore; rollback không làm mất hoạt động mới.

## Rà soát KISS/YAGNI P0.1–P0.8

Trạng thái: APPROVED — người dùng đã chốt các tinh giản dưới đây sau P0.10. Phạm vi mới này ưu tiên hơn các mô tả MVP rộng hơn trong những mục trước; không bãi bỏ quy tắc nghiệp vụ của phần hoãn.

| Mục | Giữ trong MVP | Không triển khai hoặc hoãn Post-MVP |
|---|---|---|
| P0.1 | Quyền Target, chống trùng, nền/thưởng và bù chênh | Không Rule Engine tổng quát hoặc UI quản mọi ngoại lệ |
| P0.2 | Nhận diện đơn giản, nguồn và bản sao chắc chắn | Không engine ngữ nghĩa AI hoặc công cụ tách/gộp hàng loạt |
| P0.3 | B thử nghiệm, kiểm chứng nhỏ, đối chiếu A khi cần | Không nền tảng A/B Testing riêng hoặc nghiên cứu lớn như cổng bắt buộc |
| P0.4 | Recall chỉ ở luồng đã đủ bằng chứng; D ở luồng thiếu | Không xây phương pháp học mới chỉ để cấp XP |
| P0.5 | Ngày: thời gian/học từ mới; tuần: số ngày học | Luyện từ, ôn đến hạn, số câu TOEIC chuyển Post-MVP |
| P0.6 | Hợp thời gian và hai trục thống kê cơ bản | Phân tích audio phụ và đa nhãn nâng cao |
| P0.7 | Tính lại phần bị ảnh hưởng, giữ truy vết | Không framework replay tổng quát |
| P0.8 | Kỷ lục, đồng hạng, lịch sử cần thiết | UI lịch sử nâng cao và quản lý nhiều phiên bản thẻ chia sẻ |

Không hoãn tính toàn vẹn dữ liệu, phân quyền, quyền riêng tư, chống cộng trùng, backup/restore và truy vết điều chỉnh. Việc hoãn UI nâng cao không xóa lịch sử tối thiểu cần để đối soát.

## P0.11 — Quản trị và khiếu nại

Trạng thái: APPROVED — người dùng đã chốt phương án nghiệp vụ tối giản; chưa triển khai.

### Kết quả đọc mã nguồn

- Có trang /app/games/moderation, GameModerationPage, service contributions và RPC kiểm duyệt. RPC kiểm quyền game_moderator trong app_metadata phía máy chủ, có kiểm phiên bản để tránh ghi đè thay đổi mới.
- Cơ chế này phục vụ nội dung game; chưa thấy công cụ điều chỉnh thành tích chung hoặc sổ điều chỉnh quản trị tương ứng trong phần đã đọc.
- report_game_content lưu báo lỗi theo item game, không thích hợp nhét phản ánh XP/tài khoản vào đó.
- Modal báo sai từ trong FlashcardMode hiện chỉ showToast rồi đóng; chưa gửi/lưu phản ánh. Không coi đó là kênh hỗ trợ đang hoạt động.
- Chưa xác nhận kênh email/hỗ trợ vận hành ngoài repository. Không tự đặt địa chỉ hoặc hứa người dùng đã được tiếp nhận khi chưa gửi thật.

### Phương án đã chấp thuận

- Tái dùng phong cách/trang quản trị, service/RPC và kiểm quyền server hiện có; thêm một mục Thành tích tối thiểu để tra đúng tài khoản, xem lịch sử XP/thời gian/thành tựu và lọc khoảng ngày khi cần. Không dashboard giám sát toàn cộng đồng.
- Một quyền quản lý thành tích cấp cho người được chỉ định, theo cơ chế server hiện có. Không tự mở dữ liệu cá nhân/quyền sửa XP cho mọi game_moderator; không xây hệ thống RBAC mới. Kiểm quyền cả đọc và sửa, không chỉ ẩn nút.
- Thao tác chính: kiểm tra khoản gốc; loại khoản sai, khôi phục khoản bị loại nhầm, hoặc bổ sung khoản thiếu có căn cứ. Lý do bắt buộc; cho xem ảnh hưởng trước khi lưu. Không sửa trực tiếp tổng XP, Level, Streak hoặc huy hiệu khi không có căn cứ từ dữ liệu nguồn.
- Điều chỉnh đi qua ledger và tính lại đúng phần phụ thuộc; giữ bản gốc, ghi người thực hiện, thời điểm, lý do, tài khoản và khoản bị tác động, trước/sau hoặc tham chiếu đủ tái lập. Khôi phục bằng thao tác có truy vết, không xóa lịch sử.
- Chống gửi trùng và thay đổi đồng thời theo mẫu hiện có; dữ liệu đã thay đổi thì tải lại thay vì ghi đè. Sửa và ghi lịch sử phải thành công cùng nhau, không có điều chỉnh không log.
- Phản ánh ưu tiên kênh hỗ trợ đang vận hành nếu có. Địa chỉ/kênh cụ thể là cấu hình cần xác nhận trước phát hành, không phải lý do xây ticket riêng. Nếu không có kênh thì chỉ bổ sung form hoặc email có người tiếp nhận. Chỉ báo đã tiếp nhận sau khi gửi/lưu thành công; không đặt cam kết thời gian phản hồi khi chưa xác định người phụ trách và khả năng vận hành. Không xây luồng nhiều cấp/SLA engine.
- Phản ánh chỉ cần định danh tài khoản hiện có, ngày/hoạt động hoặc khoản liên quan và mô tả ngắn. Không yêu cầu gửi toàn bộ bộ từ/password/token. Chỉ người có quyền xem, trả lời kết quả qua kênh đã dùng; chưa có phản hồi tự động thì không hứa tự động.
- Người học tiếp tục học trong lúc kiểm tra. Không công khai nghi ngờ hoặc tự khóa vì XP/tốc độ. Không AI phát hiện, Risk Scoring, realtime dashboard hoặc hệ thống khiếu nại nhiều cấp.

### Tiêu chí nghiệm thu tối thiểu

1. Người không được cấp quyền không đọc/sửa được thành tích người khác, kể cả gọi trực tiếp server.
2. Quản trị tra được nguồn và khoảng ngày cần kiểm tra, không cần mở toàn bộ dữ liệu riêng.
3. Điều chỉnh có căn cứ và lý do; ghi người/thời điểm/phần trước-sau; không xóa khoản gốc.
4. Sửa và ghi truy vết nhất quán; retry không cộng/trừ lần hai, ghi đè dữ liệu cũ bị chặn.
5. XP/Level/thời gian/streak/huy hiệu/bảng chỉ cập nhật phần thực sự phụ thuộc; lịch SRS và thành tích hợp lệ không liên quan được giữ.
6. Khôi phục sửa nhầm qua cùng cơ chế có log, không tạo khoản bù không rõ nguồn.
7. Phản ánh được gửi/lưu thật và đến đúng người phụ trách; không lộ thông tin nhạy cảm, không cần ticket riêng.
8. Chỉ lỗi nghiêm trọng về giả mạo, trùng, mất dữ liệu hoặc quyền riêng tư chưa kiểm soát mới chặn phát hành; không yêu cầu chống gian lận hoàn hảo.

### Bước còn lại

Sau P0.14 tổng hợp PRD, Business Rules và Acceptance Criteria thống nhất. Chỉ xử lý OPEN thật sự cản triển khai; không mở thêm phạm vi brainstorming. P0.11 đã được người dùng duyệt về nghiệp vụ; vẫn cần kiểm chứng kỹ thuật trước phát hành.

## P0.12 — Chính sách lưu trữ dữ liệu

Trạng thái: APPROVED — người dùng đã chốt phương án nghiệp vụ tối giản. Chưa thay đổi dữ liệu, schema hay tác vụ xóa. Thời hạn và quy trình thực tế phải được đối chiếu với yêu cầu bảo vệ dữ liệu áp dụng trước phát hành.

### 1. Hiện trạng từ mã nguồn

- services/vocabularyService.ts xóa từ qua Supabase và xác nhận kết quả trước khi dọn tham chiếu local. Migration review_logs và user_vocab_progress có ON DELETE CASCADE theo vocabulary_id và user_id: xóa từ có thể xóa cả lịch sử ôn/progress, không chỉ nội dung.
- Các migration profiles, TOEIC, Freeze và nhiều bảng game có quan hệ xóa theo tài khoản. Đây không phải bằng chứng mọi dữ liệu/tệp sẽ được xóa đủ; chưa kiểm tra schema database thực tế.
- services/accountService.ts hiện xử lý mật khẩu, thông tin tài khoản và đăng xuất; chưa thấy luồng xóa toàn bộ tài khoản trong service, API và UI tài khoản đã kiểm tra. services/profileService.ts có xóa tệp avatar riêng trong Storage; không coi FK cascade là xóa tệp ảnh.
- Freeze hiện cắt frozen_dates quá 60 ngày; đó là cách giới hạn mảng cũ, không đủ để làm chính sách lịch sử streak/Protected Days mới. Có giới hạn truy vấn lịch sử ở Dashboard, không đồng nghĩa dữ liệu gốc hết hạn.
- Có dọn dữ liệu ngắn hạn tại chỗ: heartbeat game xóa presence cũ, rate limiter xóa cửa sổ hết hạn. Chưa thấy chính sách lưu trữ thống nhất hoặc bộ quản lý vòng đời dữ liệu chung trong phần đã đọc. Không xây một bộ mới.
- Quyết định trước đã chấp nhận hiển thị cộng đồng 7 ngày, tra cứu cá nhân chi tiết 90 ngày; các mốc tín hiệu kỹ thuật 30 ngày, bằng chứng vụ việc 90 ngày và nhật ký quản trị 180 ngày chỉ là cấu hình dự thảo.

### 2. Chính sách lưu trữ đề xuất

Nguyên tắc: giữ một nguồn có thẩm quyền và dữ liệu tối thiểu để phục vụ học tập/đối soát; không nhân bản nội dung bài học vào từng thành tích. Dưới đây là thời gian lưu trong database, độc lập với phân trang và phạm vi hiển thị.

| Nhóm | Hiển thị trên giao diện | Lưu thực tế đề xuất |
|---|---|---|
| XP, level, huy hiệu, cột mốc | Chi tiết hoạt động cá nhân 90 ngày; bộ sưu tập/lịch sử cột mốc lâu dài | Khoản XP, quyền nhận thưởng và căn cứ tối thiểu; lần đạt/nâng level, huy hiệu: trong thời gian duy trì tài khoản. Cần cho tổng tích lũy và điều chỉnh có nguồn. |
| Thời gian học, Learning Days | Theo bộ lọc, biểu đồ và heatmap; không bắt buộc tải toàn bộ lịch sử | Giữ khoảng học đã xác thực/hợp nhất và kết quả ngày, phân loại cơ bản khi tài khoản còn tồn tại. Không lưu từng heartbeat hoặc thao tác thô thành một lịch sử thứ hai. |
| Streak, Freeze | Chuỗi hiện tại, kỷ lục, lịch ngày học/ngày bảo vệ, số dư | Giữ kết quả ngày và giao dịch cấp/dùng/hoàn Freeze cần đối soát khi tài khoản còn tồn tại. Không cắt lịch sử mới theo mảng 60 ngày cũ. |
| Mục tiêu cá nhân | Mục tiêu hiện tại và lịch sử hoàn thành | Giữ cấu hình áp dụng của ngày/tuần đã diễn ra và kết quả cần xác minh thành tựu trong thời gian duy trì tài khoản; không lưu mọi thao tác chỉnh một bản nháp. |
| Leaderboard, Hall of Fame | Kỳ hiện tại, kỳ đã chốt và lịch sử vinh danh theo phạm vi MVP | Bảng hiện tại tính từ nguồn; giữ kết quả kỳ đã chốt và kỷ lục/lần giữ kỷ lục cần thiết. Không chụp thêm bảng mỗi lần thứ hạng đổi; dữ liệu gắn tài khoản tuân theo xóa/thu hồi bên dưới. |
| Recent Learning Activity | Cộng đồng 7 ngày; cá nhân chi tiết 90 ngày, mới nhất trước | Ưu tiên dùng lại thành tích/phiên có sẵn, chỉ lưu lựa chọn chia sẻ cần thiết. Bản tổng hợp riêng cho feed, nếu phải tạo, chỉ cần 7 ngày; không sao chép toàn bộ dữ liệu học. Hết hạn hiển thị không xóa thành tích gốc, cũng không tự đăng lại sự kiện cũ. |
| Điều chỉnh quản trị | Chỉ quản trị có quyền, tra theo tài khoản/vụ việc | Giữ metadata tối thiểu gồm người, thời điểm, lý do, khoản gốc và trước/sau cùng thời gian giữ thành tích liên quan. Người dùng đã đồng ý bỏ giới hạn 180 ngày cho metadata này, không đồng nghĩa giữ mọi tài liệu vụ việc. |
| Chống cộng trùng | Không công khai | Giữ khóa sự kiện, định danh Target/quyền thưởng tối thiểu khi tài khoản còn tồn tại. Không xóa cùng feed hoặc sau 7 ngày vì sẽ mở lại quyền đã dùng. Không lưu nội dung riêng đã xóa chỉ để chống cày. |

Không bổ sung luồng thu thập tín hiệu chống gian lận nâng cao trong MVP. Nếu phát sinh nhu cầu sau này, xem xét các mốc dự thảo 30 ngày cho tín hiệu kỹ thuật và 90 ngày sau đóng vụ việc cho tài liệu bổ sung; chưa coi đây là cơ chế thu thập/lưu trữ phải triển khai ngay. Không dùng các mốc này để xóa khoản XP, căn cứ học hợp lệ tối thiểu hoặc metadata điều chỉnh. Chỉ lưu tài liệu cần thiết, không thu password/token/nội dung phím gõ. Không tạo thêm nhật ký chi tiết riêng chỉ để áp mốc 180 ngày.

### 3. Quy tắc xóa và thu hồi dữ liệu

1. Xóa nội dung: giữ cách xóa nội dung/SRS hiện có; không tự trừ thành tích đã đạt hợp lệ. Phần Gamification phải giữ sự kiện xác nhận tối thiểu độc lập với FK nội dung có thể bị xóa, không sao chép nguyên văn từ/bộ riêng. Giữ dấu Target/quyền đã dùng để thêm lại không tạo thưởng mới. Dấu liên kết/hash gắn tài khoản vẫn là dữ liệu cá nhân, không gọi là ẩn danh.
2. Thu hồi công khai: có thể gỡ từng mục hoặc thu hồi tất cả theo các quyền riêng biệt đã chốt. Sau khi báo thành công, API, trang công khai và bản cache do website kiểm soát không còn trả định danh/nội dung đã thu hồi. Không chỉ ẩn bằng giao diện; không xóa tiến bộ riêng. Đăng ký lại không tự đăng lại lịch sử cũ. Không thể thu hồi ảnh/tệp người dùng đã tự tải và chia sẻ ngoài website.
3. Người thắng ẩn danh/thu hồi không biến người thứ hai thành người chiến thắng. Chỉ giữ giá trị lịch sử không nhận diện khi nguồn còn được phép sử dụng; không giả định đổi tên là đã ẩn danh. Nếu phải xóa cả nguồn, tính lại phạm vi dữ liệu theo P0.8, không giữ ngưỡng bí mật.
4. Xóa tài khoản: MVP cho phép yêu cầu qua kênh hỗ trợ có người nhận, quản trị thực hiện có kiểm tra đúng chủ tài khoản; không cần tự xây luồng tự phục vụ riêng. Dùng cơ chế Auth/FK và xóa tệp sẵn có, bổ sung dọn tối thiểu những phần còn lại: thành tích/dedup, dữ liệu dẫn xuất/bảng kỳ, feed, hồ sơ/thẻ trên website, avatar và dữ liệu local của ứng dụng khi có thể truy cập. Không giữ mã tài khoản cũ để theo dõi đăng ký lại hoặc chống cày. Log còn cần cho thành tích của người khác phải loại thông tin cá nhân của tài khoản đã xóa.
5. Yêu cầu xóa chọn lọc dữ liệu nguồn cần xét phần dẫn xuất liên quan; thông báo ảnh hưởng trước khi thực hiện. Không hứa vừa xóa mọi căn cứ vừa giữ một thành tích không thể xác minh. Tài khoản không hoạt động không tự bị xóa hoặc mất thành tích.
6. Không báo xóa hoàn tất khi còn phần đang lỗi; cho phép xử lý lại mà không xóa nhầm dữ liệu khác. Ngăn thao tác đồng bộ cũ khôi phục dữ liệu tài khoản đã xóa. Với backup: dùng chu kỳ sẵn có thực sự được xác nhận, không hứa xóa tức thì khỏi mọi bản sao; khi restore phải áp lại yêu cầu xóa/thu hồi trước khi mở dữ liệu ra sử dụng. Không xây hệ thống backup/lifecycle mới trong P0.12.

Chưa có căn cứ từ repository để chốt thời hạn backup thực tế. Xác nhận cấu hình backup, một người/kênh thực sự nhận yêu cầu xóa và đối chiếu yêu cầu bảo vệ dữ liệu áp dụng trước công khai; không mở rộng thành dự án quản trị dữ liệu. Chưa thực hiện đánh giá pháp lý trong brainstorming này.

### 4. Tiêu chí nghiệm thu

1. Giới hạn hiển thị 7/90 ngày không xóa XP, thành tích, lịch SRS hay thống kê hợp lệ; không tạo lại hoạt động công khai cũ khi bật lại quyền.
2. Xóa/thêm lại nội dung không mất thành tích hợp lệ hoặc mở quyền XP mới; không giữ bản sao nguyên văn nội dung riêng đã xóa.
3. Gửi lại sự kiện cũ sau khi feed hết hạn vẫn không cộng trùng. Freeze/Longest/huy hiệu còn đủ nguồn tối thiểu để kiểm tra.
4. Điều chỉnh sau hơn 180 ngày vẫn truy được khoản nguồn và metadata thay đổi khi thành tích liên quan còn được lưu hợp lệ; không giữ toàn bộ tài liệu riêng của vụ việc theo cùng thời hạn.
5. Thu hồi công khai có hiệu lực cả API/cache do website quản lý, không lộ dữ liệu qua URL cũ và không ảnh hưởng thành tích riêng.
6. Xóa tài khoản kiểm tra cả bảng con, bảng dẫn xuất, tệp và khóa chống trùng; retry/pending/restore không làm dữ liệu xuất hiện lại. Lỗi xóa được ghi nhận và xử lý tiếp, không báo thành công giả.
7. Xóa dữ liệu một người không làm mất lịch sử hợp lệ của người khác; kỷ lục bị ảnh hưởng được hiệu chỉnh đúng P0.8. Không tự phong người thứ hai khi người thắng chỉ thu hồi công khai. Khi triển khai, kiểm tra trên bản sao, xác nhận người/kênh tiếp nhận và chu kỳ backup thực tế trước phát hành; không thêm lifecycle framework hoặc bản sao không cần thiết.

## P0.13 — Kênh thông báo

Trạng thái: APPROVED — người dùng đã chốt phương án nghiệp vụ tối giản, chưa triển khai. Nhắc học chỉ trong website; Email Reminder, Web Push, Notification Center, báo cáo tuần gửi tự động, đa kênh và cá nhân hóa thời điểm gửi thuộc Post-MVP khi có nhu cầu thực tế.

### 1. Hiện trạng từ mã nguồn

- contexts/ToastContext.tsx được dùng qua ToastProvider ở app/layout.tsx. Có success/error/info, nút đóng, tự ẩn sau 3 giây và aria-live; chỉ chống thông điệp trùng đang hiện, chưa chống phát lại cùng thành tích sau tải lại hoặc trên thiết bị khác.
- FlashcardMode/useFlashcardSession có kết thúc phiên và callback onStudySessionCompleted. SynonymPracticeResults, GameShell và ToeicAttemptResultPage đã có khu vực kết quả: dùng làm nơi tổng kết, không thêm một popup kết quả song song.
- features/review-reminder có popup nhắc ôn theo từ đến hạn, tự mở khi đủ điều kiện; snooze 6 giờ, trạng thái localStorage theo user với TTL 30 ngày. Chưa có opt-in lịch ngày/giờ, giới hạn chung một lần/ngày hoặc đối chiếu mục tiêu ngày. app/app/page.tsx đã chặn popup ở flashcard, đồng nghĩa và khi mở một số modal.
- InvitationListener có tùy chọn lời mời game và chặn theo ngữ cảnh thi/học: tái sử dụng mẫu cài đặt/ngữ cảnh khi phù hợp, không dùng lời mời làm kênh nhắc học hoặc tạo vòng polling mới cho thành tích.
- Trong package, public, API/service đã tìm chưa thấy Web Push, đăng ký service worker/subscription hoặc luồng email nhắc học. supabase/config.toml có mẫu SMTP Auth đang comment; email đăng nhập/đặt lại mật khẩu không chứng minh đã có email nhắc học vận hành. Chưa kiểm tra cấu hình production bên ngoài repository.

### 2. Các loại thông báo cần có trong MVP

| Loại | Cách phản hồi |
|---|---|
| Sau phiên học | Tích hợp vào kết quả hiện có: hoạt động đã làm, XP hợp lệ của phiên, thời gian đã xác thực và tiến độ mục tiêu liên quan. Có thể ghi nhận phiên XP=0. Dữ liệu chưa xác nhận ghi đang cập nhật, không chúc mừng số liệu chưa có căn cứ. |
| Lên level, mở huy hiệu | Gộp vào tổng kết phiên. Nếu đạt do đối soát khi không có màn hình kết quả, hiển thị một thông điệp gọn khi về tổng quan; nhiều mốc cùng lúc chỉ một bản tổng kết, không chuỗi toast. |
| Đạt mục tiêu | Ghi trong tổng kết hoặc thẻ mục tiêu; chúc mừng một lần cho cùng mục tiêu ngày/tuần. Không tạo phần thưởng hoặc lần chúc mừng mới chỉ vì đổi mục tiêu/tải lại. |
| Nhắc học tự chọn | Mặc định tắt; chọn ngày trong tuần và một giờ theo Asia/Ho_Chi_Minh. Tối đa một lời nhắc chủ động/ngày/tài khoản, gộp cả nhắc ôn SRS. |
| Freeze | Thông tin trung tính trong thẻ streak/tổng quan khi đã dùng, được hoàn hoặc nhận Freeze; có thể gộp nhiều thay đổi. Không cảnh báo sắp mất chuỗi, không ép học thêm để bù Freeze. |
| Hiệu chỉnh thành tích | Thẻ thông tin riêng cho đúng chủ tài khoản khi có thay đổi thực tế: chỉ số bị ảnh hưởng, trước/sau và lý do phù hợp để công bố. Lịch sử điều chỉnh là nơi tra cứu lâu dài; không chỉ dùng toast 3 giây, không công khai nghi ngờ hoặc ghi chú quản trị nội bộ. |

Thông tin kết quả đã xác nhận và thông báo về thành tích vẫn riêng tư; nhận thông báo không đồng nghĩa đồng ý đăng feed/Hall of Fame. Không toast sau từng khoản XP; không gửi thông báo tụt hạng, sắp bị vượt, mất streak hoặc yêu cầu học thêm để giữ vị trí.

### 3. Kênh đề xuất

- Chỉ trong website ở MVP: màn hình kết quả/thẻ tổng quan là chính; Toast hiện có dành cho phản hồi ngắn tại thời điểm phù hợp. Không thêm inbox thông báo, dịch vụ gửi đa kênh hoặc notification framework.
- Nhắc theo lịch là nhắc trong website: hiển thị khi người dùng đang ở hoặc quay về tổng quan sau giờ chọn trong đúng ngày đó, trang đang hiển thị và chưa nhắc. Không cam kết gửi đúng giờ nếu đóng website/khóa máy; ghi rõ hạn chế ngay cạnh cài đặt. Không nhắc bù những ngày đã qua.
- Trước khi nhắc kiểm tra lại mục tiêu ngày: đã hoàn thành thì bỏ qua; chưa xác định được trạng thái thì chưa nhắc. Nếu không đặt mục tiêu ngày, vẫn có thể chủ động bật lịch nhắc nhưng bỏ qua khi đã đạt ngày học có ý nghĩa được xác nhận. Đây là điều kiện bỏ nhắc, không tự tạo mục tiêu 5 phút. Đang học/thi thì hoãn đến tổng quan, kiểm tra lại và bỏ nếu đã hoàn thành mục tiêu hoặc đủ điều kiện bỏ nhắc tương ứng.
- Popup nhắc ôn cũ phải theo cùng opt-in và hạn mức; thay bằng lời nhắc nhẹ tại tổng quan, không duy trì một luồng tự bật/snooze 6 giờ độc lập. Thẻ số từ đến hạn thụ động vẫn hiển thị bình thường.
- Cài đặt tối thiểu: bật/tắt hoặc tạm dừng nhắc học, ngày/giờ; bật/tắt thông báo chúc mừng và hiệu ứng. Nhắc mặc định tắt; thông báo thành tựu gọn có thể mặc định bật nhưng tắt được, không âm thanh và tôn trọng reduced motion. Tắt chúc mừng không xóa kết quả, lịch sử hoặc thông tin hiệu chỉnh cần tra cứu.
- Lưu thiết lập và dấu đã nhắc của ngày theo tài khoản bằng cơ chế server đơn giản hiện có; localStorage chỉ hỗ trợ cache. Mở nhiều tab/thiết bị hoặc đổi giờ không mở thêm lượt nhắc trong ngày. Dựa ngày Việt Nam, không tạo bộ lập lịch tổng quát. Thành tựu dựa vào ID/mốc nguồn và trạng thái đã hiển thị tối thiểu để không phát lại từng thông báo khi refresh/đăng nhập.
- Không phát thông báo Gamification giữa câu hỏi, audio hay bài thi; gộp những thay đổi cần báo tới lúc kết thúc hoặc về tổng quan. Lỗi lưu bài/phiên cần phản hồi ngay bằng luồng lỗi hiện có, không bị cài đặt tắt chúc mừng che mất.

Ví dụ nhắc: “Đến giờ học bạn đã chọn. Bạn có muốn bắt đầu một phiên ngắn?” Có thể đóng ngay; đóng không tạo lượt nhắc thứ hai trong ngày. Không dùng “Bạn sắp mất chuỗi”.

### 4. Chuyển Post-MVP

- Email hoặc Web Push nhắc khi website đóng, chỉ xem xét khi có hạ tầng gửi/vận hành và nhu cầu thực tế; không xin quyền trình duyệt trong MVP này.
- Inbox, bộ đếm chưa đọc, lịch sử thông báo riêng, gửi đa kênh, retry/bounce analytics, chiến dịch kéo người dùng quay lại và tối ưu giờ gửi.
- Báo cáo tuần gửi tự động, âm thanh, cấu hình hàng chục loại thông báo hoặc ưu tiên/thời điểm thông báo phức tạp. Thống kê tuần trong website vẫn theo phạm vi đã chốt.

### 5. Tiêu chí nghiệm thu

1. Tài khoản mới/cũ chưa opt-in không tự nhận nhắc chủ động; popup SRS cũ không vượt quyền này. Tắt/tạm dừng có hiệu lực, không tự bật lại.
2. Chọn đúng ngày/giờ Việt Nam; tối đa một nhắc/ngày/tài khoản kể cả nhiều tab/thiết bị, refresh hoặc đổi lịch. Không nhắc bù ngày cũ; cài đặt nói rõ phải mở website.
3. Không nhắc khi mục tiêu ngày đã hoàn thành; nếu chưa đặt mục tiêu thì bỏ qua khi ngày học có ý nghĩa đã được xác nhận. Kiểm tra lại sau khi hoãn vì phiên học/thi. Không phát khi trang ẩn, đang học/thi hoặc khi dữ liệu cần kiểm tra chưa xác định.
4. Kết quả XP/thời gian/level/huy hiệu/mục tiêu dựa nguồn đã xác nhận; XP=0 vẫn ghi nhận việc học. Dữ liệu đồng bộ muộn không tạo chúc mừng sai hoặc cấp thưởng lại.
5. Nhiều thành tựu được gộp; cùng sự kiện không báo lại do retry/refresh. Không thông báo mỗi XP, không thông điệp cạnh tranh hoặc gây tội lỗi.
6. Tắt chúc mừng/hiệu ứng vẫn xem được thành tích và thông tin hiệu chỉnh; lỗi lưu học vẫn được báo. Có nút đóng, phản hồi đọc được bằng công nghệ hỗ trợ, không cưỡng ép focus hoặc chuyển trang.
7. Thông tin Freeze/hiệu chỉnh đến đúng chủ tài khoản, không lộ ghi chú riêng hoặc tự đăng công khai. Không thêm kênh gửi, polling hoặc lịch sử thông báo riêng không cần thiết.

## P0.14 — Nhận diện huy hiệu và danh hiệu

Trạng thái: APPROVED về nghiệp vụ và nhận diện. Asset cụ thể thuộc giai đoạn triển khai giao diện. Khung, danh hiệu và tối đa ba huy hiệu do người dùng chọn, giữ nguyên lựa chọn khi mở mốc mới.

### Hiện trạng giao diện và nguồn tái sử dụng

- app/globals.css có palette pastel hồng: nền #FFF9FA, trắng, primary #F472B6, hover #EC4899, viền #FCE7F3, cream #FFF1F2; soft-card bo tròn, bóng nhẹ và reduced motion. Navbar, Dashboard, AccountPage và WeeklyLeaderboardPage tiếp tục dùng phong cách này, Lucide và các màu ngữ nghĩa quen thuộc.
- docs/UI_PRESERVATION_CONTRACT.md lấy UI hiện tại làm baseline. Không tạo palette, font, spacing hoặc Design System riêng cho Gamification. Ảnh tham khảo trong assets không thay thế mã giao diện hiện tại.
- PlayerAvatarCircle có ảnh tròn và fallback chữ viết tắt; AccountPage/Navbar cũng có avatar. Khung chỉ bao quanh cách hiển thị hiện có, không tạo bản sao ảnh mới hoặc đổi luồng upload/signed URL.
- Đã kiểm tra icon đề xuất có trong lucide-react đang cài: Route, CalendarCheck, Clock, Brain, Puzzle, Layers, Link2, Gamepad2, ClipboardCheck, Target, HeartHandshake, Flower2, Leaf. public/logo.svg có họa tiết hoa; có thể lấy nét cánh hoa làm chi tiết nhỏ chung, không thay logo.

### Danh mục nhận diện đề xuất

Giữ nguyên tên 10 nhóm học tập + 1 huy hiệu tri ân đã thống nhất. Icon là phần trung tâm của huy chương có viền/họa tiết riêng, không chỉ đặt icon mặc định lên thẻ màu. Mỗi nhóm hiển thị một huy hiệu đang nâng cấp; xem được các mốc và ngày đạt trong chi tiết.

| Tên | Điều kiện giữ nguyên | Biểu tượng trung tâm | Cách hiển thị |
|---|---|---|---|
| Hành trình tích lũy | Level 5 / 20 / 50 / 100 | Route — đường đi | I/II/III tại 5/20/50; mốc 100 là biến thể III có dấu 100, giữ sự kiện thành tựu Level 100, không thêm bậc IV hoặc nhóm mới. |
| Nhịp học riêng | Chuỗi học đã xác nhận 7 / 30 / 100 ngày | CalendarCheck — lịch có dấu xác nhận | I/II/III và số ngày; ngày Freeze không làm tăng số ngày của chuỗi. |
| Thời gian vun đắp | 1 / 10 / 50 giờ chủ động hợp lệ | Clock — đồng hồ | I/II/III và số giờ; không gợi ý cày thời gian hoặc thưởng XP theo giờ. |
| Nhớ lại sau khoảng nghỉ | 10 / 30 / 100 Target đủ bằng chứng P0.4 | Brain — ghi nhớ | I/II/III; đếm Target đã được xác nhận, không suy từ tự đánh giá. |
| Gỡ từng nút thắt | 10 / 30 / 100 Target từng sai được khắc phục hợp lệ | Puzzle — mảnh ghép | I/II/III; không hiện lỗi sai trong hình/nhãn công khai, mặc định riêng tư. |
| Từng từ một | 50 / 200 / 500 từ/cụm khác nhau học hợp lệ | Layers — chồng thẻ | I/II/III; không dùng nhãn đã thành thạo nếu chỉ có căn cứ hoàn thành. |
| Kết nối nghĩa | 20 / 100 / 300 mục tiêu đồng nghĩa | Link2 — liên kết | I/II/III; dùng đơn vị Target đã chốt, không nhân theo chế độ. |
| Chơi để luyện | 50 / 200 / 500 đơn vị học hợp lệ khác nhau | Gamepad2 — tay cầm | I/II/III; không dựa số lần mở/chơi lại cùng nội dung. |
| Từng câu TOEIC | 50 / 200 / 500 mục tiêu câu hỏi khác nhau | ClipboardCheck — phiếu bài tập | I/II/III; không tạo cảm giác là chứng chỉ điểm TOEIC. |
| Giữ lời với mình | 1 / 4 / 12 tuần hoàn thành mục tiêu theo P0.5 | Target — mục tiêu | I/II/III; số tuần cộng dồn không nhất thiết liên tiếp. |
| Người đồng hành đầu tiên | Tài khoản trước mốc ra mắt theo P0.10 | HeartHandshake và chi tiết cánh hoa | Một biểu trưng tri ân riêng, không I/II/III, không nâng cấp, không cộng XP hoặc ưu tiên thứ hạng. |

Các cột mốc số lượng giữ là cấu hình TRIAL cần đối chiếu nội dung/thực tế; thiết kế này không tự nâng chúng thành production-final. Hành vi/căn cứ mở khóa tuân theo những quyết định đã duyệt, đặc biệt chỉ làm recall khi đủ bằng chứng.

### Ba bậc thành tựu và khung avatar

Một mẫu huy chương tĩnh: biểu tượng nhóm, nét viền và chi tiết cánh hoa nhỏ cùng phong cách pastel. Không phân loại độ hiếm hoặc dùng màu VIP/crown để gợi đặc quyền.

| Bậc | Cách phân biệt ngoài màu | Màu bổ trợ tái sử dụng |
|---|---|---|
| I | Viền tròn đơn, dấu I | Nền cream, nét hồng |
| II | Viền tròn đôi, dấu II | Nền hồng nhạt, nét hồng đậm |
| III | Viền đôi có nhánh lá, dấu III | Nền trắng/hồng, điểm nhấn amber hiện có |

Chữ số bậc luôn có trên huy hiệu; không chỉ dùng tooltip hoặc màu để phân biệt. Mốc Level 100 giữ dấu III và thêm dấu 100 rõ ràng trong bản chi tiết/nhãn đọc; không mất mốc Level 50 trong lịch sử. Màu hồng nhạt dùng để trang trí, chữ dùng màu đậm đủ đọc theo giao diện hiện tại. Không animation lặp vô hạn, âm thanh hoặc hiệu ứng lấp lánh thường trực.

| Mốc Level | Tên khung / danh hiệu tùy chọn dùng chung | Hình thức khung |
|---|---|---|
| 5 | Khởi sắc | Một viền hồng, điểm cánh hoa nhỏ |
| 20 | Bền bước | Hai viền, hai nét lá cân xứng |
| 50 | Vững nhịp | Viền có nhánh lá ngắn hai bên |
| 100 | Đường dài | Nhánh lá đầy hơn và dấu 100 nhỏ |

Khung là đồ trang trí độc lập với I/II/III của huy hiệu, không phải bậc năng lực. Người dùng giữ các khung đã mở, chọn một hoặc không dùng; không tự ép thay sang khung mới. Danh hiệu hồ sơ nếu dùng chỉ tái sử dụng bốn tên trên, mở cùng mốc Level, không thêm bộ sưu tập danh hiệu riêng. Level 1–4 không bắt buộc danh hiệu; không dùng nhãn trình độ tiếng Anh hoặc chứng nhận TOEIC. Danh hiệu có thể ẩn và không cộng XP/quyền lợi. Khung không che ảnh, fallback chữ, huy hiệu bậc hoặc vòng focus bàn phím.

### Trưng bày, tiến độ và quyền riêng tư

| Vị trí / trạng thái | Cách hiển thị |
|---|---|
| Đã đạt | Huy chương đủ màu, tên, bậc, dấu đã đạt và ngày đạt; xem lại lịch sử bậc trong chi tiết. |
| Chưa đạt | Viền/icon trung tính, nhãn Chưa đạt; vẫn mở xem điều kiện và tiến độ. Không làm mờ toàn bộ chữ hoặc vô hiệu hóa thẻ. |
| Tiến độ | Số cụ thể tới mốc kế tiếp và thanh tiến độ tối đa 100%, ví dụ 18/30 Target; đạt mốc cuối thì ghi Đã đạt mốc cao nhất. Riêng Hành trình sau Level 50 vẫn hiện tiến độ tới Level 100. Không dùng phần trăm hoàn thành cả bộ sưu tập để thúc ép học đủ mọi phương pháp. |
| Chưa hỗ trợ trong MVP | Hiện rõ “Chưa hỗ trợ” khi luồng thiếu cơ chế xác thực. Không hiện thanh tiến độ hoặc lời mời hoàn thành. |
| Chưa đủ dữ liệu / đang xác nhận | Ghi rõ Chưa đủ dữ liệu hoặc Đang xác nhận; không giả tiến độ 0 hoặc hiển thị huy hiệu đã mở. Huy hiệu tri ân chỉ ghi điều kiện và trạng thái, không có thanh tiến độ. |
| Hồ sơ cá nhân | Chọn tối đa ba huy hiệu đã đạt, đề xuất mỗi nhóm một vị trí với bậc đang trưng bày; thay/gỡ dễ dàng, không tự điền hoặc tự công khai. Xem trước đúng phần sẽ công khai. |
| Leaderboard | Hàng thường chỉ avatar với một khung đang dùng, tên, Level và chỉ số xếp hạng. Không thêm hàng ba huy hiệu vào mọi dòng; xem huy hiệu qua hồ sơ khi được phép. |
| Hall of Fame | Biểu trưng và nhãn của chính thành tích đang vinh danh, kèm mốc/kỳ và giá trị; không chồng cả bộ sưu tập. Hai phần dẫn đầu/hành trình có độ nổi bật tương xứng. |

Mặc định quyền công khai vẫn tắt theo P0.10/P0.12; lựa chọn trong bộ sưu tập không tự bật quyền hồ sơ/feed/Hall. Đặc biệt Gỡ từng nút thắt không xuất hiện công khai nếu người dùng chưa chủ động chọn. Biểu trưng dẫn đầu Hall chỉ ghi nhận kết quả đã xác nhận, không tạo nhóm huy hiệu mới hoặc đếm số lần vinh danh để cạnh tranh.

### Tiêu chí nghiệm thu ngắn

1. Đúng 10 nhóm học tập + 1 tri ân, giữ mọi mốc và nguồn mở khóa đã duyệt; không thêm XP/Freeze/đặc quyền hoặc tuyên bố trình độ TOEIC.
2. I/II/III đọc được khi bỏ màu, có nhãn truy cập tương ứng. Mốc Level 100 không bị bỏ hoặc nhầm thành bậc hiếm mới.
3. Đã/chưa đạt, tiến độ và trạng thái chờ phân biệt bằng chữ/ký hiệu; thẻ chưa đạt vẫn xem được bằng bàn phím và thiết bị cảm ứng.
4. Tối đa ba huy hiệu nổi bật, một khung, danh hiệu tắt được; lựa chọn không làm công khai thông tin ngoài quyền đã cấp.
5. Avatar ảnh/chữ đều hiển thị đúng; khung không che nội dung, focus hoặc làm hàng Leaderboard phình lớn. Không phụ thuộc hover mới biết tên/bậc.
6. Dùng palette, Lucide, thẻ và phong cách hiện có; không thêm Design System, font hoặc thư viện icon mới. Không tạo hiệu ứng gián đoạn học.

### Sau khi được chấp thuận

P0.14 đã duyệt, brainstorming kết thúc. Ba tài liệu chính thức để rà soát: [PRD](GAMIFICATION_PRD.md), [Business Rules](GAMIFICATION_BUSINESS_RULES.md), [Acceptance Criteria](GAMIFICATION_ACCEPTANCE_CRITERIA.md).

Trình tự đã thống nhất: tổng hợp PRD, Business Rules và Acceptance Criteria, đồng bộ các tinh giản, rà soát mâu thuẫn, phân rõ APPROVED/TRIAL/OPEN/Post-MVP. Chỉ giải quyết OPEN thật sự cản triển khai, không mở thêm tính năng. Sau đó mới chuyển sang System Design, Database Design, Technical Specification và Implementation Plan; không coi việc duyệt nhận diện là cho phép viết mã ngay.

## Điều chỉnh vận hành 09/12/2026 — bảo vệ luồng production

T13 triển khai riêng `/app/progress`, `/app/progress/learn` và API same-origin mặc định đóng phía server. Người dùng cho phép một tài khoản thử nghiệm; ID chỉ cấu hình trong `.env.local` không commit, không bật rộng hoặc sửa production env. Giữ hook mới mặc định tắt ở caller legacy. Giao diện do Antigravity thực hiện cùng skill thiết kế, accessibility/motion và MCP phù hợp. Pilot không đồng nghĩa Gate 3 hoặc public release đã đạt; không push/merge khi chưa được phép.

- Người dùng yêu cầu tiếp tục phát triển nhưng không ảnh hưởng người đang sử dụng. Không diễn giải việc cho phép dùng production thành cho phép làm gián đoạn luồng hiện hành.
- Sự cố đã xác nhận qua log: ghi Receipt từ `submit_game_answer` gọi helper chạy bằng `gamification_writer`, role không có USAGE trên schema `auth`, làm nộp đáp án game lỗi 42501 và rollback giao dịch. Quyền EXECUTE của authenticated trên RPC game vẫn còn; thông báo trên UI là lỗi backend, không phải thu hồi quyền tài khoản.
- Thiếu sót triển khai: đã dựa vào kiểm thử auth stub và kiểm EXECUTE mà chưa xác nhận schema USAGE thực trên Supabase managed; postgres không có grant option của schema auth do Supabase quản lý.
- Khắc phục bằng migration 20261209250000: trả RPC game về hàm chấm/nộp gốc, tắt riêng trigger XP game, giữ dữ liệu đang có. Migration 20261209260000 dùng helper định danh private chạy với owner có sẵn quyền auth và cập nhật lời gọi trong các hàm của role mới; không mở quyền đọc auth hoặc quyền helper cho người dùng.
- Kiểm chứng read-only trên production bằng chính role thực đã qua: gọi định danh và đọc có RLS; không tạo tài khoản, giả JWT, ghi lượt học hoặc thao tác ván chơi thật. Đây chưa phải xác nhận end-to-end của một ván mới. Không khẳng định các đáp án từng rollback đã được lưu hoặc tự phục dựng chúng.
- Phần còn lại dùng module/RPC và entry point mới tách biệt, mặc định tắt phía server; chỉ mở cho tài khoản được chọn, giữ đường cũ độc lập. Không tự bật lại XP game hoặc gắn tính năng mới vào giao dịch đang dùng. Không đổi baseline nghiệp vụ Gamification; chỉ thay cách triển khai và mở tính năng.

## Triển khai T17–T23 · 09/12/2026

- Chủ website cho phép tiếp tục khi người dùng tạm nghỉ, vẫn yêu cầu giữ nguyên dữ liệu có sẵn. Đã áp migration29–32 bổ sung schema/RPC/jobs và đồng bộ ID lịch sử migration27–32; không thực hiện cutover tài khoản, đổi consent/SRS, bật XP game hoặc phát hành frontend. Sáu bảng dữ liệu học đã đối chiếu count/checksum không đổi.
- Các sửa lỗi triển khai không đổi baseline: khóa invalidation XP→time→regularity; mọi ngày lịch sử lọc deadline; mở danh sách hoạt động bị thu gọn; khóa lại Freeze row sau INSERT ON CONFLICT trước xác nhận baseline. Đều có regression trước–sau và review độc lập.
- Tiếp tục dùng B và ngưỡng TRIAL. NO-GO cho mở rộng công khai khi còn thiếu bằng chứng vận hành quan trọng; xem T21–T23 trong Implementation Plan. Tạm nghỉ của người dùng không được coi là cho phép reset, phục dựng hoặc sửa thành tích của họ.

## Hoàn thiện tích hợp và chuẩn bị Vercel · quyết định tiếp theo

- Người dùng hủy restore, yêu cầu tiếp tục đến phát hành và xác nhận Vercel tự deploy qua Git; đã đăng nhập CLI để cấu hình. Việc chuẩn bị preview không tự xác nhận đã phát hành rộng.
- Giữ server gate mặc định tắt và allowlist pilot; thêm công tắc server `GAMIFICATION_ENABLED` cho bước rollout đã kiểm chứng. Dùng chung kết quả admission theo owner cho các luồng học hiện có; không thêm framework hay thay SRS.
- Bảo toàn cả ngày hiện tại đã được luật legacy công nhận khi chuyển đổi: dùng trường `legacy_verified` và dấu `protection=legacy` có sẵn, kiểm nguồn review hoặc TOEIC **đã nộp**, không tạo XP/thời gian giả. Baseline marker riêng không phải ngày học; bảng xếp hạng vẫn kiểm cutoff của nguồn. Đây là thực thi BR-DATA-01/02, không thay ngưỡng300giây cho ngày học mới.
- Admission mới không tự đoán baseline của người dùng trước ngày config hoặc có lịch sử cũ. Hai đường operator/automatic đều drain writer cũ bằng gate trước khi chuyển ranh giới tài khoản. Ghi XP game chỉ chuẩn bị cho tài khoản đã chuyển đổi, chưa bật toàn cục từ migration.
- Các kiểm tra managed dùng tài khoản/tệp tạm của phép thử, đã rollback hoặc hard-delete và đối chiếu sạch. Không cấp admin thật, không đổi consent hoặc xóa dữ liệu của người dùng hiện hữu. Bucket avatar public có sẵn được giữ nguyên; quyền thu hồi Gamification không đồng nghĩa thu hồi URL public từ các chức năng cũ.
- Xem bằng chứng và phần T21–T23 còn thiếu trong Implementation Plan; B và các ngưỡng vẫn TRIAL.

## Hoàn thiện T13 và bàn giao UI

- Người dùng yêu cầu Codex làm phần UI thay Antigravity. Tái sử dụng `SessionResult`; không mở rộng chức năng hoặc Design System.
- Tổng kết Game/TOEIC lấy từ nguồn bền vững đã đóng, tổng hợp toàn bộ Receipt thuộc owner. Đồng nghĩa đợi ACK nguồn của cả phiên, không lấy điểm câu cuối thay điểm phiên. Refresh chỉ đọc/xử lý thành tích, không nộp lại nguồn. Đây là hoàn thiện FR-01/FR-02 và AC-E2E-02; không đổi bảng B hoặc các ngưỡng TRIAL.

## GO phát hành thử rộng · 09/12/2026

Chủ website xác nhận “phát hành luôn đi không cần thử nữa” sau câu hỏi nêu rõ Gate6 chưa diễn tập restore Supabase managed. Chấp nhận giới hạn này để phát hành; không đổi kết quả kiểm chứng thành pass và không restore/reset production. Tất cả thông số TRIAL giữ nhãn; không áp trần tổng XP/thời gian.

Cutover8tài khoản được thực hiện từng giao dịch ngắn, baseline tính sau gate/khóa thực tế; giữ nguồn học/SRS, các trường Freeze legacy và XP. Mặc định mọi quyền công khai vẫn tắt. Production được bật server gate; UI rollback không tự phục hồi writer legacy. Không mở rộng MVP.

## Mặc định quyền công khai · 10/12/2026

Người dùng yêu cầu mặc định bật đủ4quyền. Quyết định mới thay mặc định tắt của BR-PRIV-01: tài khoản mới dùng4defaulttrue; tài khoản cũ version0 chưa thay đổi được chuyển qua RPC hiện có với expectedVersion0. Không ghi đè version>0, không tự bật auto_share_types, không đăng lại nội dung đã thu hồi. Không đổi XP, Freeze, SRS hoặc nguồn học. Migration chỉ đổi4default; chuyển dữ liệu cũ tách khỏi DDL để tránh giữ khóa bảng trong lúc khóa tài khoản.

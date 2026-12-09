# P0.3 — XP Economy: mô phỏng nghiệp vụ
Ngày: 2026-12-08 (Asia/Ho_Chi_Minh).
Trạng thái: APPROVED FOR VALIDATION / NOT COMPLETE. B được người dùng chấp thuận làm ứng viên kiểm chứng, A giữ để đối chiếu; chưa phải cấu hình production, benchmark thực nghiệm hay thiết kế kỹ thuật.

## 1. Nguồn và giới hạn
- Đã đọc features/games/config/gameCatalog.ts: 8 game, độ dài, estimatedMinutes, secondsPerRound, nối 4 cặp mỗi lượt.
- Đã đọc hooks luyện đồng nghĩa: elapsedSeconds hiện là khoảng thời gian phiên, chưa đủ làm mẫu thời gian chủ động đã xác thực.
- Đã đọc toeicProgressAnalytics.ts: có hỗ trợ dữ liệu tổng thời gian chủ động, nhưng chưa truy vấn hoặc đọc tập telemetry người học đại diện trong lượt này.
- docs/superpowers/reports/2026-12-07-game-content.csv có báo cáo nội dung 6.000 câu hỏi, 900 mục grammar và các số liệu nội dung khác; đây không phải dữ liệu tốc độ hoặc danh sách Learning Target đã được chốt.
- Không truy cập production, không đọc thông tin xác thực, không sửa mã nguồn.
- Cấu hình catalog là ước lượng/giới hạn trò chơi, không phải tốc độ thực tế. Các giây/đơn vị dưới đây là giả định minh bạch, không phải số đo.
- Tất cả thời lượng trong bảng là phút học chủ động giả định; chưa bao gồm chi phí chuyển bài, chờ hệ thống. Không dùng thời gian làm công thức cấp XP.

## 2. Giả định và bảng A/B
A là bảng XP dự thảo trước P0.3. B là đề xuất thử nghiệm mới để giảm ưu thế lượt nhận biết ngắn, tăng ghi nhận câu hỏi có ngữ cảnh.
| Hoạt động | Giây/đơn vị trung tâm | Nhanh–chậm giả định | A: XP cũ | B: XP đề xuất |
|---|---|---|---|---|
| Flashcard | 18 | 12–30 | 2 | 1 |
| Trắc nghiệm từ vựng | 20 | 12–35 | 2 | 1 |
| Gõ từ | 30 | 18–50 | 3 | 2 |
| Phát âm | 35 | 20–60 | 2 | 2 |
| Đồng nghĩa — trắc nghiệm | 25 | 15–40 | 2 | 1 |
| Đồng nghĩa — nối / cặp | 20 | 12–35 | 2 | 1 |
| Đồng nghĩa — chọn nhiều | 35 | 20–60 | 3 | 2 |
| Đồng nghĩa — gõ | 35 | 20–60 | 3 | 2 |
| Game — ngữ pháp | 15 | 9–25 | 2 | 2 |
| Game — Word Blast | 10 | 6–18 | 2 | 1 |
| Game — trắc nghiệm | 15 | 9–25 | 2 | 1 |
| Game — Mưa từ | 20 | 12–35 | 3 | 2 |
| Game — nối / cặp | 12 | 6–20 | 2 | 1 |
| Game — collocation | 20 | 12–35 | 2 | 2 |
| Game — xây câu | 30 | 18–50 | 3 | 3 |
| Game — nghe chép | 45 | 30–90 | 4 | 4 |
| TOEIC — Part 1/2 | 40 | 25–65 | 2 | 2 |
| TOEIC — Part 3/4 | 60 | 40–90 | 2 | 3 |
| TOEIC — Part 5 | 35 | 20–60 | 2 | 2 |
| TOEIC — Part 6/7 | 75 | 45–120 | 2 | 4 |

Điểm B theo mục tiêu/nhiệm vụ, không theo kênh vào: câu TOEIC giống nhau trong game phải giữ cùng mức của câu nguồn; một mục tiêu nhận biết từ trong game/flashcard có cùng mức 1. Gõ cùng từ nâng lên 2, chỉ cộng chênh 1 nếu cùng quyền. Nhãn Part là cấu hình mặc định thử nghiệm cho câu nguồn, không là điểm năng lực/difficulty cá nhân. Nhiệm vụ thực sự khác phải theo P0.2.
- Nối từ nhận theo cặp hợp lệ khác nhau, không theo thao tác kéo. Chọn nhiều nhận theo một câu, không theo số lựa chọn.
- Với câu lấy từ nguồn TOEIC mà vẫn nguyên nhiệm vụ, không tự đổi điểm vì được mở trong game.
- Audio thuần, đọc giải thích thuần: không tự sinh XP theo phút; thời gian và ngày học hợp lệ vẫn được ghi nhận.
- Điểm game thi đấu độc lập với XP học tập.
- Thưởng +1 đến hạn, +1 sửa lỗi, +2 nhớ lại lấy mức cao nhất theo ngày/Target. P0.4 đã chốt nguyên tắc nhớ lại đúng lịch và hoãn thưởng nơi thiếu bằng chứng, xem BR-RECALL-01.
- Đã chốt cách gộp: lấy mức thưởng cao nhất đủ điều kiện, không cộng hai loại +1 thành +2; khi lên mức +2 chỉ bù chênh.
- Fallback chia sẻ quyền Target liên kết ổn định theo BR-TARGET-02. Đổi ánh xạ giữ lịch sử quyền đã dùng, lịch SRS và bằng chứng của từng nghĩa vẫn riêng.

## 3. Cảnh báo từ cấu hình catalog (không phải telemetry)
Tính giả định hoàn thành toàn bộ đơn vị ở thời lượng estimatedMinutes của lựa chọn ngắn nhất, chưa trừ trùng/cooldown:
| Game | Suy diễn từ catalog: A XP/phút | B XP/phút |
|---|---|---|
| Ngữ pháp | 10 | 10 |
| Nghe chép | 6,67 | 6,67 |
| Word Blast | 10 | 5 |
| Trắc nghiệm | 10 | 5 |
| Mưa từ | 15 | 10 |
| Nối (4 cặp/lượt) | 20 | 10 |
| Collocation | 10 | 10 |
| Xây câu | 9 | 9 |
Ví dụ nối: 5 lượt × 4 cặp / 2 phút = 10 cặp/phút; A = 20 XP/phút, B = 10. Không chứng minh người dùng thực hiện được tốc độ này.

## 4. Mô phỏng 5/15/30/60 phút
Công thức mô hình: N = floor(phút × 60 / giây mỗi đơn vị). U = floor(N × tỷ lệ còn quyền nền). XP nền = U × mức điểm. Thời gian chỉ quyết định số đơn vị trong mô phỏng, không được dùng để cấp điểm trong sản phẩm.
Bảng dưới dùng B, tỷ lệ còn quyền 100%, Target không trùng, chưa có thưởng, không có gọi lại/gián đoạn/thiếu nội dung. Đây là kịch bản nguồn nội dung luôn đủ, không phải dự báo mọi phiên.
| Hoạt động | 5 phút | 15 phút | 30 phút | 60 phút |
|---|---|---|---|---|
| Flashcard | 16 | 50 | 100 | 200 |
| Trắc nghiệm từ vựng | 15 | 45 | 90 | 180 |
| Gõ từ | 20 | 60 | 120 | 240 |
| Phát âm | 16 | 50 | 102 | 204 |
| Đồng nghĩa — trắc nghiệm | 12 | 36 | 72 | 144 |
| Đồng nghĩa — nối / cặp | 15 | 45 | 90 | 180 |
| Đồng nghĩa — chọn nhiều | 16 | 50 | 102 | 204 |
| Đồng nghĩa — gõ | 16 | 50 | 102 | 204 |
| Game — ngữ pháp | 40 | 120 | 240 | 480 |
| Game — Word Blast | 30 | 90 | 180 | 360 |
| Game — trắc nghiệm | 20 | 60 | 120 | 240 |
| Game — Mưa từ | 30 | 90 | 180 | 360 |
| Game — nối / cặp | 25 | 75 | 150 | 300 |
| Game — collocation | 30 | 90 | 180 | 360 |
| Game — xây câu | 30 | 90 | 180 | 360 |
| Game — nghe chép | 24 | 80 | 160 | 320 |
| TOEIC — Part 1/2 | 14 | 44 | 90 | 180 |
| TOEIC — Part 3/4 | 15 | 45 | 90 | 180 |
| TOEIC — Part 5 | 16 | 50 | 102 | 204 |
| TOEIC — Part 6/7 | 16 | 48 | 96 | 192 |

Bảng TOEIC là Practice theo câu đủ điều kiện. Exam đang làm chưa nộp không được tự cộng theo bảng phút. Khi nộp chỉ xét những câu hợp lệ còn quyền.
Ví dụ đề giả định 200 câu có phân bố 6/25/39/30/30/16/54: A = 400 XP, B = 609 XP nếu mọi câu được trả lời hợp lệ, còn quyền, không thưởng. Không có bonus nộp bài hoặc đạt điểm cao. Không coi 609 là mặc định cho mọi lần thi hoặc mọi đề.

## 5. Độ nhạy theo quyền và tốc độ
| Hoạt động | 15 phút: 0% | 25% | 50% | 100% còn quyền | XP/phút nhanh–chậm |
|---|---|---|---|---|---|
| Game — Word Blast | 0 | 22 | 45 | 90 | 3.33–10.00 |
| Game — ngữ pháp | 0 | 30 | 60 | 120 | 4.80–13.33 |
| TOEIC — Part 6/7 | 0 | 12 | 24 | 48 | 2.00–5.33 |
| Flashcard | 0 | 12 | 25 | 50 | 2.00–5.00 |
- Tỷ lệ 0% chỉ làm XP nền bằng 0; vẫn có thể có thưởng độc lập nếu đủ điều kiện.
- U dựa Target/quyền, không phải số câu đúng. Sai hợp lệ vẫn có nền khi còn quyền.
- Với 15 phút flashcard đến hạn, 50 mục tiêu khác nhau, đủ quyền nền và +1: B = 100 XP. Nếu chỉ 25 mục tiêu có quyền nền nhưng cả 50 có quyền thưởng đến hạn: 25 + 50 = 75 XP.
- Cùng 30 mục tiêu, flashcard 1 rồi gõ 2 chỉ có tổng nền 60, không phải 90; không tiếp tục sinh điểm khi đổi qua lại.
- Khoảng chờ 168 giờ tính từ lần dùng quyền nền đầu tiên. Bù chênh, lượt không nền và thưởng riêng không dời mốc.
- Xoay vòng nội dung chỉ duy trì q=100% nếu có đủ Target. Không mặc định cooldown giải quyết ưu thế kho nội dung lớn.
- Với M mục tiêu tự chọn, mỗi mục tiêu tối đa một quyền nền mỗi 7×24h: dài hạn nguồn quyền nền trung bình xấp xỉ M/7 mỗi ngày, nhưng không tạo giới hạn tổng XP cho tài khoản và không áp dụng công thức này cho SRS.

## 6. Hard và nguy cơ đặt lại nhịp
Mô hình một từ mới bắt đầu thứ Hai 08:00, kết thúc trước thứ Hai sau 00:00 (160 giờ từ lúc bắt đầu). B có nền 1, thưởng đến hạn 1, không thưởng khác; tính ngày theo giờ Việt Nam.
| Mô hình một mục tiêu | Lượt được mô hình hóa | Ngày có nền | Ngày có thưởng đến hạn | Tổng XP B |
|---|---|---|---|---|
| hard | 5 | 4 | 4 | 8 |
| good | 3 | 3 | 2 | 5 |
| easy | 2 | 2 | 1 | 3 |
| hard + giả lập đặt lại nhịp 6h qua Again/Hard | 27 | 7 | 7 | 14 |
Hard bình thường: mốc giờ 0,6,18,42,90. Good: 0,24,96. Easy: 0,72. Không thưởng theo nút, nhưng tần suất đến hạn làm tổng khác nhau.
Hàng cuối là mô hình sức ép xấu nhất cho điểm (không phải tái hiện đầy đủ hàng đợi): liên tục dùng Again rồi Hard để quay về khoảng 6h, giả định luôn có lượt đến hạn hợp lệ. Again không tự tạo quyền; vẫn xét nền và thưởng đến hạn hợp lệ. Cần kiểm tra luồng thật và bản sao khi triển khai.
Kết luận: P0.1 giảm vòng lặp tức thời nhưng chưa làm các lịch có tần suất khác nhau sinh cùng XP. Không thể hứa loại bỏ hoàn toàn lợi ích của khai Hard khi giữ lịch và quyền SRS như đã chốt. Không kết luận người chọn Hard là gian lận. Nếu dữ liệu cho thấy lợi dụng đáng kể, thay đổi quyền XP SRS là quyết định sản phẩm cần phê duyệt riêng, không lén thay lịch SRS.

## 7. Level theo hồ sơ giả định
Giữ công thức đã chốt, không đổi đường cong để che mất cân bằng hoạt động.
Tổng tới L5=360, L10=1260, L20=4140.
| Hồ sơ giả định | XP/ngày học | Level sau 30 ngày học | Ngày học tới L5 | Tới L10 | Tới L20 |
|---|---|---|---|---|---|
| 5 phút ôn flashcard đến hạn | 32 | 8 | 12 | 40 | 130 |
| 15 phút từ mới, chậm 35s/mục tiêu | 25 | 7 | 15 | 51 | 166 |
| 15 phút từ mới, nhanh 12s/mục tiêu | 75 | 13 | 5 | 17 | 56 |
| 15 phút ôn: 7 phút gõ + 8 phút flashcard | 94 | 15 | 4 | 14 | 45 |
| 30 phút ôn: 20 phút flashcard + 10 phút gõ | 192 | 25 | 2 | 7 | 22 |
| 30 phút TOEIC: 15 phút P5 + 15 phút P7 | 98 | 16 | 4 | 13 | 43 |
| 60 phút TOEIC: 20 phút P5 + 20 phút P3/4 + 20 phút P7 | 192 | 25 | 2 | 7 | 22 |
| 60 phút game: 20 phút ngữ pháp + 20 phút Blast + 20 phút xây câu | 400 | 46 | 1 | 4 | 11 |
Giả định mỗi ngày học giữ đúng XP như mô hình, luôn đủ nguồn Target/quyền; các phần trong phiên hỗn hợp dùng mục tiêu khác nhau. Phiên ôn giả định đủ backlog đến hạn, không phải một bộ từ có thể ôn lại nhận thưởng mỗi ngày bất chấp lịch. 30 ngày học không phải 30 ngày lịch. Không có thưởng sửa lỗi/nhớ lại trong hồ sơ.
Hồ sơ nhanh/chậm 15 phút chỉ thay tốc độ xử lý từ mới, không đại diện phân loại trình độ được đo. Không nhân điểm vì đúng nhiều, cũng không tự thưởng thêm chỉ vì chậm.
Kịch bản game 60 phút 400 XP so TOEIC 60 phút 192 XP vẫn lệch ~2,08 lần. B không được coi là đã cân bằng.

## 8. Đánh đổi và công bằng
- B thay mức flashcard 2→1, gõ 3→2; người dùng đã duyệt phạm vi thử nghiệm, không áp dụng tự động vào production.
- Nhận biết/nhớ từ mới chậm có thể lên cấp đầu muộn hơn. Ví dụ 5 phút, 30 giây/mục tiêu, nền 1: 10 XP/ngày học, cần 6 ngày học tới L2. Không bù bằng thưởng đăng nhập hoặc sửa đường cong trong phân tích này.
- Người cũ có nhiều lượt đến hạn hơn; ưu tiên này có chủ đích cho ôn nhưng cần đo tỷ trọng thưởng.
- Người mới bắt đầu XP từ 0, nhưng có nội dung mới còn quyền. Không coi hai ưu thế này tự triệt tiêu nhau.
- Người học yếu có lỗi vẫn nhận nền; học lại lặp ngắn không sinh nền mới. Cần kiểm tra cảm nhận và kết quả học thay vì chỉ XP/phút.
- Người nhiều thời gian thường có tổng cao hơn; đây là đánh đổi đã chấp thuận, không áp trần tổng hoặc giảm điểm sau một số phút.
- Nội dung cá nhân quá dễ và nguồn câu đơn giản rất lớn vẫn có thể cày. Nhận diện trùng không đánh giá được toàn bộ giá trị học tập.
- Câu TOEIC theo Part có độ dài khác nhau; mức 2/3/4 là ước lượng sản phẩm cần kiểm tra, không phải chấm độ khó. Không cho tự gắn Part/ngữ cảnh để nâng XP.

## 9. Quy tắc kiểm thử và điều kiện ra mắt
Các bất biến bắt buộc:
1. Cùng quyền không cộng hai nền, kể cả nhiều tab, chế độ, bản sao hoặc qua nhập lại.
2. Nâng mức cùng quyền chỉ bù chênh; không dời mốc do lượt không có nền/thưởng riêng.
3. Again không mở quyền mới. Đúng kèm Again vẫn xét nền và thưởng đến hạn hợp lệ, không xác nhận recall hoặc sửa lỗi.
4. Nền không phụ thuộc đúng/sai/tốc độ, thưởng phụ thuộc kết quả chỉ khi có căn cứ.
5. Không thưởng theo phút, thắng game, nộp đề, lên level hay chia sẻ.
6. Hết quyền XP không ảnh hưởng quyền học, thời gian/streak hợp lệ.
7. Nội dung nguồn giống nhau giữ cùng mức giữa game và TOEIC; không đổi mode để nâng điểm không có căn cứ.
8. Unresolved sense không là quyền cộng thêm bên cạnh confirmed senses.
9. Đối soát cấp/thu hồi làm đúng mốc quyền tương lai; không sửa SRS.
10. Không mở công khai khi còn lỗi bất biến hoặc quyền riêng tư.

Đo trước phát hành: thu phiên có đồng ý, nhiều người và nhiều phiên mỗi nhóm, phân tầng trình độ/hoạt động và q còn quyền; replay A/B trên cùng phiên. Không lấy mỗi kênh một người, không xem ước lượng catalog là baseline.
Ngưỡng chẩn đoán đã được chấp thuận làm ngưỡng cảnh báo ban đầu: cặp hình thức làm cùng nhiệm vụ có trung vị XP/phút chênh >1,5 lần cần kiểm tra luồng/đơn vị; các nhóm phương pháp khác nhau chênh >2 lần trong điều kiện so sánh được cần giải thích hoặc hiệu chỉnh. Đây là trigger xem xét, không phải công thức điểm hoặc kết luận gian lận.
Điều kiện phát hành đã được người dùng giản lược cùng P0.9: kiểm chứng cơ chế cốt lõi trước công khai; chỉ chặn khi có vấn đề nghiêm trọng chưa kiểm soát như cộng trùng, giả mạo, sai thành tích đáng kể hoặc vi phạm quyền riêng tư. Không yêu cầu loại bỏ hoàn toàn cày từ dễ/tự đánh giá thiếu trung thực, nghiên cứu lớn hoặc cân bằng tuyệt đối. Các ngưỡng XP/phút chỉ cảnh báo; tiếp tục đo và điều chỉnh sau phát hành khi có bằng chứng. B vẫn là cấu hình thử nghiệm, chưa được kiểm chứng runtime.

## 10. Kết luận đề xuất
Giữ A làm mốc đối chiếu; B đã được chấp thuận làm ứng viên để giảm lợi ích thao tác nhận biết ngắn và tăng ghi nhận TOEIC có ngữ cảnh. Chưa hoàn tất kiểm chứng hoặc phát hành bảng công khai.
Đã chốt B làm ứng viên kiểm chứng và dùng mức thưởng cao nhất. Các ngưỡng 1,5/2 lần, ảnh hưởng Hard và cân bằng thực nghiệm cần kiểm chứng. Danh mục OPEN hiện hành nằm trong [PRD](GAMIFICATION_PRD.md).


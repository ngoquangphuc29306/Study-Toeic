# EasyTOEIC · Acceptance Criteria

Bộ tình huống nghiệm thu cho MVP, chưa thực thi. Mỗi mã BR dẫn về [Business Rules](GAMIFICATION_BUSINESS_RULES.md). Dùng cấu hình TRIAL ghi trong tài liệu khi chạy ví dụ. Dữ liệu mẫu phải cho biết tài khoản, quyền công khai, kỳ Việt Nam, Target và nguồn xác nhận khi liên quan.

## XP

**AC-XP-01** (BR-XP-01). Người mới làm sai một câu hợp lệ lần đầu vẫn có XP nền. Nộp lại cùng bài không sinh khoản thưởng nộp đề. Phiên hết quyền vẫn xuất hiện trong lịch sử.

**AC-XP-02** (BR-XP-02). Ôn tự chọn rồi đến hạn cùng ngày chỉ nhận một nền. Sang nửa đêm chưa đủ 168 giờ vẫn chưa mở nền tự chọn. SRS đến hạn ngày khác vẫn đủ quyền độc lập. Dùng nền lúc T, bù sau T: ngay trước T+168h chưa đủ hạn tự chọn, tại T+168h đủ nếu thỏa điều kiện khác.

**AC-XP-03** (BR-XP-03). Theo B, flashcard 1 rồi gõ 2 chỉ thêm 1. Quay lại flashcard thêm 0. Hai điều kiện +1 chỉ cho 1; sau đó đủ +2 chỉ thêm 1.

**AC-XP-04** (BR-XP-04). Với B, bài Exam có một câu Part 5 trả lời hợp lệ còn quyền và một câu bỏ trống. Trước nộp chưa phát XP, sau nộp chỉ cộng 2. Gửi lại kết quả giữ nguyên tổng. Nộp hợp lệ trước nửa đêm cuối tuần và retry sang thứ Hai vẫn ghi XP đúng kỳ nộp ban đầu.

## TARGET

**AC-TARGET-01** (BR-TARGET-01). Cùng câu TOEIC ở hai đề hoặc trong game dùng cùng quyền nếu cùng nhiệm vụ. Hai câu hỏi khác trên cùng đoạn có thể nhận riêng. Gộp bản trùng không gộp lịch SRS.

**AC-TARGET-02** (BR-TARGET-02). Sao chép thẻ hoặc sửa mô tả không tăng bộ đếm huy hiệu. Khi ý nghĩa chưa xác định, người dùng vẫn ôn được và không nhìn thấy bộ từ người khác. Liên kết nghĩa A trước B: fallback dùng quyền A, B giữ quyền riêng. Sau đổi ánh xạ không có quyền mới, không chuyển bằng chứng/SRS sang nghĩa khác.

## RECALL

**AC-RECALL-01** (BR-RECALL-01). Lật thẻ xem đáp án rồi gõ đúng không mở +2. Hai lượt độc lập hợp lệ đủ mốc mới tính một Target cho huy hiệu. Luồng thiếu bằng chứng vẫn học và hiện “Chưa hỗ trợ”. Đúng + Again vẫn xét nền/đến hạn, giữ bằng chứng cũ và loại lượt đó khỏi recall/sửa lỗi. Retry ngay sau thấy đáp án không đủ. Hai lỗi cùng nhiệm vụ ở T và T+6h: sửa ngay để học, chỉ lượt độc lập từ T+30h mới đủ xét lỗi gần nhất, tối đa một thưởng sửa lỗi/7 ngày.

## LEVEL

**AC-LEVEL-01** (BR-LEVEL-01). 59 XP còn thiếu 1 để lên Lv.2. Tại 60 XP, hiện Lv.2, 0/80 và tổng 60. Từ Lv.13 trở đi cần 300 mỗi lần. Sang tuần vẫn giữ level và lịch sử.

## TIME

**AC-TIME-01** (BR-TIME-01). Đọc lời giải yên lặng trong ngưỡng vẫn được ghi. Để tab đọc ẩn không tiếp tục tính. Tạm nghỉ toàn tài khoản dừng cả các hoạt động đang chạy.

**AC-TIME-02** (BR-TIME-02). Hai thiết bị nghe/đọc chồng nhau 60 giây chỉ cộng 60. Nghe ở tốc độ 2× trong 30 giây chỉ cộng 30. Không tự cộng phần mất kết nối thiếu chứng cứ.

**AC-TIME-03** (BR-TIME-03). Phiên 23:58–00:04 ghi 120 và 240 giây vào hai ngày. Nghe nền đồng thời làm flashcard không khiến biểu đồ vượt tổng.

## DAY

**AC-DAY-01** (BR-DAY-01). 299 giây chưa đạt, thêm một giây nghe hợp lệ thì đạt. Freeze nối chuỗi 6 ngày với ngày học kế tiếp thành 7, không thành 8.

## FREEZE

**AC-FREEZE-01** (BR-FREEZE-01). Không có chuỗi thì ngày nghỉ không tiêu Freeze. Khi hết bảo vệ, chuỗi hiện tại kết thúc, kỷ lục và thành tích hợp lệ vẫn còn. Số dư legacy 5 vẫn chỉ bảo vệ cá nhân ba ngày liên tiếp. Bốn ngày sự cố được xác nhận không tiêu số dư.

## DAY

**AC-DAY-02** (BR-DAY-02). Một ngày tạm trừ Freeze được xác nhận đã học đúng hạn: tính lại số dư, chuỗi, mục tiêu và huy hiệu phụ thuộc đúng một lần. Không chốt vinh danh từ chuỗi còn tạm. Bằng chứng đến giờ thứ 23 nhưng xử lý giờ thứ 25 vẫn được xét. Hiệu chỉnh sau chốt ghi căn cứ và kết quả trước/sau.

## GOAL

**AC-GOAL-01** (BR-GOAL-01). Đổi mục tiêu trong ngày dùng dữ liệu cả ngày nhưng không lặp chúc mừng. Đạt mục tiêu từ mới trước 5 phút không tự duy trì streak. Không cộng từ như từ mới đã xác nhận nếu thiếu lịch sử.

**AC-GOAL-02** (BR-GOAL-02). Đủ ba ngày dù không liên tiếp, mỗi ngày đủ 300 giây, hoàn thành kế hoạch ba ngày. Một ngày Freeze không thay ngày học. Không cộng huy hiệu tuần khi còn chờ đối soát.

## BADGE

**AC-BADGE-01** (BR-BADGE-01). Level 50 và 100 có nhãn khác nhau dù cùng bậc III. Huy hiệu recall chưa hỗ trợ không có thanh 0/10; khi đã hỗ trợ nhưng thiếu lượt thì hiển thị tiến độ thực.

**AC-BADGE-02** (BR-BADGE-02). Mở Level 20 vẫn giữ khung Level 5 đã chọn. Gỡ một huy hiệu nổi bật không xóa lịch sử đạt. Tắt danh hiệu không ảnh hưởng XP, thứ hạng hoặc nội dung học.

## RANK

**AC-RANK-01** (BR-RANK-01). Cùng tài khoản có thể đứng đầu thời gian nhưng hạng khác theo XP. Đổi bộ lọc hiển thị đúng đơn vị và tên chỉ số; điểm thi đấu game giữ bảng riêng.

**AC-RANK-02** (BR-RANK-02). Điểm 90,90,80,70 cho hạng 1,1,3,4. Bốn người cùng hạng 1 đều được ghi nhận. Người chưa tham gia không có hạng bí mật.

**AC-RANK-03** (BR-RANK-03). Ngoài Top vẫn thấy vị trí. Kỳ đầu thiếu mốc so thì không báo tăng/giảm giả. Cùng kỳ người học có thể tăng XP và tụt hạng. Đồng bộ muộn đủ căn cứ trả đúng kỳ. Refresh giữa giờ giữ mốc đầu giờ cho Hôm nay. Tuần/Tháng/Tất cả dùng ngày trước trong cùng kỳ. Ngày đầu tuần không lấy hạng Chủ nhật cho bảng tuần.

## HALL

**AC-HALL-01** (BR-HALL-01). Đồng hạng nhất A và B, chỉ B đồng ý thì chỉ hiển thị B ở hạng nhất. Nếu cả hai từ chối thì không trao cho hạng sau. Người ngoài bảng có thể công khai mốc hành trình riêng.

**AC-HALL-02** (BR-HALL-02). Xử lý người có điểm thấp trước không sinh kỷ lục giả. Người mới hòa cùng giữ kỷ lục. Rời bảng ngừng cập nhật riêng tư; khi tham gia lại có thể so tổng hợp lệ ở mốc tới, không ghi ngược. Gỡ nguồn bắt buộc thì hiệu chỉnh phạm vi. Người giữ kỷ lục 100 rời bảng, người đang dẫn 90 không kế thừa danh hiệu nếu ngưỡng lịch sử 100 còn hợp lệ.

## FEED

**AC-FEED-01** (BR-FEED-01). Phiên 4 phút vẫn có thể học và nhận XP nhưng chưa chia sẻ tổng kết. Hai phiên 6 phút chỉ đăng một thẻ. Mốc nhạy cảm cần xác nhận riêng.

**AC-FEED-02** (BR-FEED-02). Hai sự kiện cùng người không chiếm hai vị trí xem nhanh. Thu gọn feed vẫn học và xem bảng bình thường.

## NOTICE

**AC-NOTICE-01** (BR-NOTICE-01). Một phiên đạt ba mốc chỉ có một tổng kết. Refresh/retry/mở thiết bị khác không chúc mừng lại. Tắt hiệu ứng vẫn thấy lỗi lưu và lý do hiệu chỉnh.

**AC-NOTICE-02** (FR-05, BR-NOTICE-02). Hai tab và hai thiết bị cùng mở sau giờ chọn chỉ có một nhắc. Đang thi hoặc đóng web không nhắc. Khi về tổng quan kiểm tra lại mục tiêu trước khi hiện.

## PRIV

**AC-PRIV-01** (BR-PRIV-01). Tài khoản mới mặc định bật đủ bốn quyền. Khi áp dụng mặc định mới cho tài khoản cũ, chỉ thay version0 chưa từng thay đổi; version>0 và các lựa chọn tắt phải được giữ. Sau thu hồi, trang, API, cache và liên kết nội bộ không còn cung cấp mục bị gỡ. Bật lại không tự đăng lịch sử cũ hoặc bật các loại tự chia sẻ. Khi rời bảng ẩn định danh trong lịch sử, quyền Đại sảnh độc lập.

## ADMIN

**AC-ADMIN-01** (BR-ADMIN-01). Client tự khai tổng XP không được công nhận. Tài khoản học nhiều tiếp tục học khi kiểm tra. Lỗi gửi phản ánh không hiển thị đã tiếp nhận.

**AC-ADMIN-02** (BR-ADMIN-02). Người chỉ kiểm duyệt game không tra được lịch sử riêng. Gửi điều chỉnh hai lần chỉ có một tác động. Sửa khoản sai cập nhật tổng, level, hạng và quyền nhận tương lai, không sửa lịch SRS.

## DATA

**AC-DATA-01** (BR-DATA-01). Chạy thử và chạy lại không reset, không mất hoạt động đang chờ, không bật lại quyền đã được người học tắt. Việc đổi mặc định công khai chỉ áp dụng theo BR-PRIV-01 và bảo toàn lịch sử phiên bản. So mẫu tài khoản trước/sau, thử khôi phục backup đầy đủ và giữ các lượt học phát sinh sau backup khi rollback.

**AC-DATA-02** (BR-DATA-02). Feed hết hạn không làm mất thành tích hoặc mở lại quyền XP. Điều chỉnh cũ hơn 180 ngày vẫn truy được căn cứ khi thành tích còn lưu.

**AC-DATA-03** (BR-DATA-03). Xóa rồi nhập lại không tự mở quyền XP. Khi đủ điều kiện nhận lại bình thường vẫn được nhận XP. Xóa tài khoản không sót ảnh/định danh trong kỳ cũ, không làm mất thành tích người khác. Pending/restore không làm dữ liệu đã xóa xuất hiện lại.

## Luồng tích hợp và phát hành

| ID | Tham chiếu | Tình huống và kết quả mong đợi |
|---|---|---|
| AC-E2E-01 | FR-01, BR-DAY-01, BR-GOAL-01, BR-PRIV-01 | Tài khoản mới bỏ qua thiết lập, ôn hai phiên hợp lệ 2 và 3 phút. Tổng quan ghi một ngày học, tổng kết hiển thị số liệu đã xác nhận. Cộng đồng không thấy tài khoản. |
| AC-E2E-02 | BR-XP-01, BR-XP-03, BR-LEVEL-01, BR-RANK-01, BR-NOTICE-01 | Với B, người có 59 XP và đủ quyền hoàn tất một thẻ 1 XP. Tổng 60, Lv.2, bảng tuần của người tham gia tăng 1 ở lần cập nhật kế. Retry không thay đổi kết quả. |
| AC-E2E-03 | FR-04, BR-RANK-02, BR-HALL-01, BR-DATA-02, BR-PRIV-01 | Chốt tuần có đồng hạng nhất, sau đó một người gỡ vinh danh. Hết 7 ngày feed, hồ sơ công khai và lịch sử riêng vẫn tuân quyền từng nơi. |
| AC-E2E-04 | FR-02, FR-03, BR-BADGE-02 | Trên mobile và desktop, dùng bàn phím đọc được tên, bậc, trạng thái và điều kiện của huy hiệu. Bảng rỗng/đang tải/lỗi/đang xác nhận không giả điểm 0; khối cá nhân đứng trước Top. |
| AC-REL-01 | FR-06, BR-TARGET-01, BR-RECALL-01 | Đối chiếu các mức B theo bảng cho từng hoạt động, thử trên phiên ngắn/dài, người mới/lâu năm, game/từ/đề. Ghi sai lệch và chỉ ra luồng nào có thể cấp thưởng recall. |
| AC-REL-02 | FR-06, BR-ADMIN-02, BR-DATA-01, BR-DATA-03 | Trên bản sao, đối chiếu dữ liệu cũ, thử restore và xử lý phát sinh mới. Xác nhận kênh hỗ trợ có người nhận, chu kỳ backup và rà soát yêu cầu bảo vệ dữ liệu áp dụng. |
| AC-REL-03 | FR-06, BR-PRIV-01, BR-XP-02 | Trước công khai kiểm chứng quyền, chống giả mạo/cộng trùng, kết quả cốt lõi, bảo toàn dữ liệu và thu hồi công khai. Vấn đề nghiêm trọng chưa kiểm soát chặn phát hành; cảnh báo XP/phút đơn lẻ không chặn. |

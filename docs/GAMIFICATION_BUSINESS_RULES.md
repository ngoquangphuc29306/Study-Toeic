# EasyTOEIC · Business Rules

Bản tổng hợp để rà soát sau brainstorming. Quy tắc mặc định là **APPROVED** về nghiệp vụ. **TRIAL** chỉ cấu hình đã chọn để kiểm chứng. Xem [PRD](GAMIFICATION_PRD.md) cho phạm vi, OPEN và Post-MVP, [nghiệm thu](GAMIFICATION_ACCEPTANCE_CRITERIA.md) cho hành vi quan sát được.

## XP

**BR-XP-01 · Học và cấp XP.** Máy chủ xác nhận hoàn thành một đơn vị học hợp lệ, kể cả trả lời sai. Mọi XP hợp lệ cộng vào tổng trọn đời và đúng kỳ phát sinh, không trần ngày/tuần. Hết quyền vẫn học, lưu kết quả, thời gian và streak. Không thưởng theo phút, thắng game, tạo/import nội dung, nộp đề, chia sẻ hoặc nhận thành tựu.

**BR-XP-02 · Nhận lại nền.** Mỗi Target có tối đa một quyền nền/ngày Việt Nam. Ôn SRS đến hạn theo lịch gốc. Luyện tự chọn, đồng nghĩa và TOEIC dùng khoảng chờ TRIAL 7×24 giờ. Game dùng quyền của nhiệm vụ nguồn. Mốc 168 giờ là thời điểm dùng lần đầu của quyền nền gần nhất. Khoản bù chênh, lượt không XP và thưởng riêng đều giữ mốc. Hiệu chỉnh khoản nguồn chỉ tính lại quyền tương lai liên quan, giữ lịch SRS.

**BR-XP-03 · Nâng mức và thưởng.** Trong cùng quyền, đổi sang nhiệm vụ có mức nền cao hơn chỉ bù phần thiếu. Thưởng độc lập với nền, lấy mức cao nhất mỗi Target/ngày: +1 ôn đến/sau hạn, +1 sửa lỗi khách quan sau ≥24h (tối đa một lần/Target/7 ngày), +2 nhớ lại. Tối đa 2 thưởng, chỉ bù chênh.

**BR-XP-04 · Thời điểm công nhận TOEIC.** Practice xét từng câu trả lời hợp lệ. Exam chỉ xét sau khi nộp, theo từng câu đã trả lời còn quyền. Câu bỏ trống không nhận XP. Không hiển thị đếm ngược quyền XP cho người học. Kỳ ghi nhận theo thời điểm nộp Exam hợp lệ ban đầu, retry không dời kỳ.

## TARGET


**BR-TARGET-01 · Nhận diện.** Phân biệt bản ghi nội dung, nhiệm vụ học một kiến thức/nghĩa, chế độ, quyền XP và tiến độ SRS. Dùng nguồn và bản trùng chắc chắn. Di chuyển, sửa hình thức, đổi ID, xóa rồi nhập lại không tạo quyền. Nghĩa thực sự khác hoặc kỹ năng/nhiệm vụ thực sự khác có thể là Target khác. Quan hệ đồng nghĩa/cặp nối là một đơn vị, không nhân theo lựa chọn.

**BR-TARGET-02 · Nội dung riêng.** Từ riêng chưa rõ nghĩa dùng quyền chung theo từ/cụm, không cộng thêm quyền này bên cạnh nghĩa đã xác nhận. Chỉ kiểm tra cơ bản tính hợp lệ. Không đối chiếu công khai nội dung cá nhân giữa tài khoản. Trong tài khoản, fallback dùng nhóm từ/cụm ổn định. Có liên kết chắc chắn tới nghĩa nào thì dùng Target nghĩa đó. Khi nhiều nghĩa cùng tồn tại, phần chưa rõ nghĩa chia sẻ quyền Target đã xác nhận đầu tiên liên kết với nhóm theo thứ tự xác định, giữ liên kết ổn định. Các nghĩa xác nhận khác giữ quyền riêng. Đổi ánh xạ kế thừa quyền đã dùng và khoảng chờ. Chia sẻ quyền không xác nhận cùng nghĩa, không gộp SRS hay chuyển bằng chứng recall/sửa lỗi giữa nghĩa. Chấp nhận phân bổ chưa hoàn hảo và sửa cấp trùng thực tế theo BR-ADMIN-02. Không cần AI hoặc từ điển bắt buộc.

## RECALL

**BR-RECALL-01 · Xác nhận ghi nhớ.** +2 một lần/Target sau các lần nhớ lại độc lập đúng theo lịch hệ thống đã có trước lượt học. TRIAL hai lần ở hai ngày Việt Nam khác nhau. Không gợi ý lộ đáp án. Trả lời nhận biết/tự chấm chưa đủ. Again không sinh quyền hoặc tự xóa bằng chứng cũ. Sai khách quan có thể ngắt chuỗi đang xét, giữ mốc đã đạt hợp lệ. Quá hạn lâu hơn không tăng thưởng. Đúng kèm Again vẫn ghi học, nền và thưởng đến hạn nếu hợp lệ, loại lượt khỏi cả thưởng recall và sửa lỗi. Gợi ý lộ đáp án hoặc cung cấp đáp án trong cùng cơ hội và retry ngay sau khi xem đều không đủ cho hai thưởng này. Xét sửa lỗi từ lỗi khách quan gần nhất chưa dùng của cùng Target và nhiệm vụ tương ứng. Lỗi mới thay mốc 24h, không tích lũy quyền. Sửa ngay để học vẫn có thể xác nhận bằng lượt độc lập sau 24h. Chỉ dùng bằng chứng sẵn có, thiếu thì bỏ thưởng tương ứng, không thêm bài kiểm tra hoặc theo dõi tiếp xúc đáp án.

## LEVEL

**BR-LEVEL-01 · Tích lũy.** Bắt đầu Lv.1, 0 XP. Chi phí từ level L sang L+1 theo cấu hình TRIAL min(60+20×(L−1),300). Tổng XP không tiêu hao, level không giới hạn, không reset vì thời gian nghỉ hoặc sang kỳ. Level không xác nhận năng lực TOEIC.

## TIME

**BR-TIME-01 · Ghi nhận chủ động.** Tính khi đang học trong ngữ cảnh hợp lệ. TRIAL ngừng sau 2 phút không tương tác cho hoạt động ngắn, 5 phút cho đọc/lời giải dài. Chuyển tab dừng đọc; tạm nghỉ chủ động dừng ngay. Không trần tổng thời gian.

**BR-TIME-02 · Audio và trùng giờ.** Audio bài học do người dùng bắt đầu có thể tính khi ẩn tab/khóa màn hình nếu xác thực được đang phát. Dùng giây thực phát, không cộng tua, pause, lỗi hoặc autoplay bài sau. Cho nghe lại chủ động. Hợp nhất khoảng toàn tài khoản, ưu tiên foreground hợp lệ rồi audio nền, tương tác gần nhất và thứ tự ổn định nếu hòa.

**BR-TIME-03 · Thống kê.** Chia ở nửa đêm Việt Nam. Mỗi khoảng có một loại hoạt động và một trọng tâm học, dùng nhóm chưa rõ nếu thiếu căn cứ. Mỗi trục cộng bằng tổng, không cộng hai trục với nhau. Hiện tổng theo kỳ, trung bình ngày, lịch sử, mục tiêu và thay đổi so với kỳ tương đương.

## DAY

**BR-DAY-01 · Ngày học và streak.** ≥300 giây chủ động đã xác thực trong một ngày, cộng dồn nhiều phiên. Không yêu cầu XP, đúng câu hay hoàn tất phiên. Current là số ngày học của chuỗi hiện tại, Longest là kỷ lục, Learning Days chỉ ngày thực học, Protected Days chỉ ngày được bảo vệ.

## FREEZE

**BR-FREEZE-01 · Số dư.** Khởi đầu 1, tối đa 3 thông thường. Mỗi 7 ngày học thực tế cộng dồn được 1. Đủ mốc khi túi đầy thì bỏ lượt cấp, bắt đầu chu kỳ mới. Tự dùng nếu bỏ ngày và có chuỗi cần bảo vệ, tối đa 3 ngày cá nhân liên tiếp. Không mượn trước, mua lại hoặc tính ngày bảo vệ vào mốc cấp. Giữ số dư legacy hợp lệ vượt 3, chỉ cấp thêm khi xuống dưới 3. Dù dư hơn 3 vẫn chỉ bảo vệ cá nhân tối đa ba ngày liên tiếp. Bảo vệ do sự cố không chịu giới hạn này và không tiêu Freeze.

## DAY

**BR-DAY-02 · Chốt và đối soát.** Đạt ngưỡng có thể phản hồi ngay. Đóng ngày lúc 00:00, dùng một cửa sổ đối soát 24h chung. Ưu tiên học thật → sự cố diện rộng đã xác nhận → Freeze cá nhân → bỏ lỡ. Chi/hoàn tính theo thứ tự ngày từ mốc tin cậy; chỉ tính lại phần bị ảnh hưởng. Sự cố không tạo XP, ngày học hoặc chuỗi mới. Khi đóng ngày, Freeze tạm trừ đúng một lần từ số dư khả dụng. Bằng chứng đến trong cửa sổ vẫn được xét nếu xử lý sau hạn. Sau chốt, hiệu chỉnh có căn cứ được ghi vết và tính lại phần bị ảnh hưởng.

## GOAL

**BR-GOAL-01 · Mục tiêu ngày.** Tự chọn một mục tiêu: phút học chủ động hoặc số từ mới học hợp lệ lần đầu. Không tính import, bản sao hoặc ôn lại thành từ mới. Có thể đổi trong ngày, tính lại từ đầu ngày; không sửa hồi tố ngày cũ. Gợi ý TRIAL 10 phút hoặc 5 từ, không tự bật. Thiếu lịch sử xác minh thì không khẳng định một từ là mới.

**BR-GOAL-02 · Mục tiêu tuần.** Tự chọn 1–7 ngày học có ý nghĩa, gợi ý TRIAL 3. Trọng tâm tùy chọn. Thay đổi áp dụng từ thứ Hai tới; tuần thiết lập giữa kỳ là tuần làm quen. Lặp lại tự nguyện. Tắt lặp giữ tuần hiện tại; hủy tuần trước khi chốt loại tuần đó khỏi huy hiệu. Chốt sau cuối tuần +24h, tối đa một lần/tuần.

## BADGE

**BR-BADGE-01 · Ghi nhận.** Dùng danh mục bên dưới. Mỗi nhóm nâng cấp một huy hiệu, có ngày đạt từng mốc. Chỉ dùng thành tích đã xác nhận, đếm khác nhau theo đơn vị, không tự thu hồi vì đổi cấu hình. Chưa đạt hiển thị số thực/mốc kế, chờ đối soát ghi đang xác nhận. Thiếu cơ chế xác thực ghi “Chưa hỗ trợ”, không hiển thị tiến độ có thể hoàn thành.

**BR-BADGE-02 · Cá nhân hóa.** Chọn tối đa ba huy hiệu đã đạt, một khung hoặc không khung, danh hiệu tùy chọn. Không tự đổi lựa chọn khi mở mốc, không tự công khai. Bậc I viền đơn, II viền đôi, III viền đôi có nhánh lá, có số đọc được ngoài màu sắc.

## RANK

**BR-RANK-01 · Bảng chung.** Mặc định XP–Tuần này. Kỳ hôm nay/tuần/tháng bắt đầu 00:00 ngày/thứ Hai/ngày đầu tháng theo Asia/Ho_Chi_Minh, kết thúc tại đầu kỳ kế tiếp. XP và thời gian theo tổng hợp lệ trong kỳ hoặc trọn đời. Đều đặn: hôm nay theo Current của người đã đạt ngày học hôm nay, tuần/tháng theo Learning Days, tất cả theo Longest.

**BR-RANK-02 · Tham gia và hòa.** Chỉ người opt-in có thành tích hợp lệ trong kỳ. Không ràng buộc tuổi tài khoản/level/gói phí. Xếp giảm dần theo giá trị gốc, thời gian theo giây. Đồng hạng cạnh tranh, không phá hòa. Top 3 gồm mọi người hạng ≤3, bục khi không hòa, nhóm thẻ mở rộng khi hòa.

**BR-RANK-03 · Vị trí và lịch sử.** Cá nhân cập nhật sau xác nhận. Bảng chung cập nhật định kỳ (TRIAL 5 phút), ghi lần cập nhật, không di chuyển hàng giữa lúc đọc. So hạng cùng tiêu chí: Hôm nay với đầu giờ hiện tại, Tuần/Tháng/Tất cả với ngày trước trong cùng kỳ; thiếu mốc thì không hiện biến động, tách so tiến bộ với cùng phần kỳ trước. Hiện hàng cá nhân, người gần hạng, khoảng cách nhóm kế, kỷ lục, mục tiêu, XP còn thiếu lên level. Lưu kết quả đã chốt.

## HALL

**BR-HALL-01 · Vinh danh.** Trang riêng và phần xem nhanh. Hai phần nổi bật ngang nhau. Dẫn đầu tuần/tháng vinh danh mọi hạng nhất có quyền công khai sau chốt; toàn thời gian theo kỷ lục, không vinh danh ngày. Hành trình gồm Nhớ lại, Gỡ lỗi, Giữ lời, Nhịp học và Hành trình tích lũy. Mọi mốc có quyền xuất hiện bình đẳng với sự đồng ý, độc lập tham gia bảng.

**BR-HALL-02 · Kỷ lục.** So toàn bộ ứng viên đủ điều kiện tại cùng mốc cuối ngày +24h cho tổng XP từ ra mắt, thời gian xác thực và Longest. Phân biệt đang dẫn, ứng viên, đang giữ, từng giữ. Giữ một giai đoạn liên tục/người/tiêu chí. Cập nhật kỷ lục của chính mình hoặc bật/tắt công khai không tạo lần giữ mới. Chờ ứng viên còn thiếu dữ liệu có thể đổi kết quả. Người dẫn hiện tại có thể thấp hơn ngưỡng kỷ lục lịch sử còn được phép lưu. Rời bảng không tự chuyển danh hiệu cho người kế.

## FEED

**BR-FEED-01 · Hoạt động gần đây.** Cho chọn chia sẻ level, huy hiệu, mục tiêu tuần, mốc streak; thẻ vinh danh và tổng kết phiên do người dùng chủ động đăng sau xem trước. Phiên ≥5 phút chủ động xác thực, tối đa một thẻ phiên/người/ngày. Gộp nhiều level/huy hiệu, không lặp streak với huy hiệu. Không đăng từng XP, lỗi sai, câu trả lời, mất chuỗi/Freeze.

**BR-FEED-02 · Trưng bày.** Mới nhất trước, không đẩy lại vì người đó tiếp tục học. Khối xem nhanh khoảng năm mục, mỗi người một lần, mở thêm bằng phân trang, có thể ẩn. Không chen vào bài học hoặc thông báo hoạt động của người khác.

## NOTICE

**BR-NOTICE-01 · Phản hồi.** Dùng kết quả phiên, Toast và tổng quan. Gộp level, huy hiệu, mục tiêu sau khi xác nhận. Không báo từng XP, không ngắt bài/thi, không âm thanh hoặc cảnh báo giữ hạng/streak. Tắt chúc mừng được. Freeze thông tin trung tính, hiệu chỉnh riêng tư xem lại được.

**BR-NOTICE-02 · Nhắc học.** Mặc định tắt; chọn ngày/giờ Việt Nam, tạm dừng/tắt được. Khi đang ở tổng quan hiển thị sau giờ chọn cùng ngày, tối đa một lần/ngày/tài khoản kể cả nhắc SRS. Đã đạt mục tiêu ngày thì bỏ; chưa đặt thì bỏ khi đã đạt ngày học có ý nghĩa. Chờ nếu chưa biết kết quả. Không gửi bù.

## PRIV

**BR-PRIV-01 · Quyền riêng tư.** Theo quyết định mới ngày10/12/2026, bốn quyền độc lập mặc định bật: bảng xếp hạng, Đại sảnh, hoạt động cộng đồng, hồ sơ công khai. Áp dụng cho tài khoản mới và tài khoản chưa từng thay đổi cài đặt (version0); giữ lựa chọn đã ghi nhận ở version>0. Dùng tên hiển thị/avatar. Cho xem trước, gỡ từng mục hoặc thu hồi toàn bộ. Không tiết lộ dữ liệu học nhạy cảm. Tắt công khai giữ tiến bộ riêng. Không tự bật loại tự chia sẻ hoặc đăng lại nội dung đã thu hồi.

## ADMIN

**BR-ADMIN-01 · Kiểm soát và hỗ trợ.** Máy chủ xác nhận, chống trùng, kiểm tra dữ liệu cơ bản, quyền Target, truy vết. Chỉ xem xét bất thường rõ hoặc có phản ánh. Kênh hỗ trợ có người nhận, chỉ báo thành công khi đã gửi/lưu. Không tự khóa vì tốc độ, XP hoặc Hard.

**BR-ADMIN-02 · Điều chỉnh.** Mục Thành tích dùng quyền riêng phía máy chủ cho đọc và sửa, không tự cấp cho game_moderator. Tra cứu đúng tài khoản, xem trước ảnh hưởng. Loại sai, phục hồi hoặc bổ sung tại nguồn với lý do và lịch sử người/thời điểm/trước–sau. Chỉ cập nhật phần phụ thuộc.

## DATA

**BR-DATA-01 · Chuyển đổi.** Giữ ID, SRS, TOEIC/game, lịch sử cũ và mục tiêu hợp lệ. XP=0/Lv.1 một lần từ ngày ra mắt, không quy đổi quá khứ. Tiếp nối streak được công nhận, chỉ dùng Longest/thời gian lịch sử có căn cứ. Freeze cũ hợp lệ >3 giữ nguyên, chưa cấp thêm cho đến dưới 3. Một luồng ghi Freeze sau chuyển, giữ thao tác pending.

**BR-DATA-02 · Thời hạn.** Feed cộng đồng hiển thị 7 ngày, chi tiết cá nhân 90 ngày. Giữ khoản XP, khóa chống trùng, khoảng học hợp nhất, ngày học/Freeze, kết quả mục tiêu/kỳ, mốc và metadata điều chỉnh cùng dữ liệu cần thiết khi duy trì tài khoản. Không lưu từng heartbeat. Bỏ trần 180 ngày cho metadata điều chỉnh. Mốc 30/90 ngày cho tín hiệu/bằng chứng chỉ xem xét khi có nhu cầu sau này.

**BR-DATA-03 · Xóa.** Xóa nội dung giữ thành tích hợp lệ và dấu Target tối thiểu, không giữ bản sao nguyên văn nội dung riêng. Xóa tài khoản qua hỗ trợ có người chịu trách nhiệm, xác minh chủ tài khoản; dọn dữ liệu nguồn, dẫn xuất, ảnh, thẻ, khóa chống trùng. Backup theo chu kỳ thực tế, áp lại xóa/thu hồi trước khi mở sau restore.

## Bảng áp dụng cho BR-XP-01 và BR-XP-03

XP nền trên một đơn vị hợp lệ, cấu hình B **TRIAL**. Cùng nhiệm vụ nguồn dùng cùng mức dù xuất hiện trong game. Cặp nối tính một lần cho cả cặp. Âm thanh/lời giải riêng được ghi thời gian hợp lệ.

| XP | Hoạt động |
|---:|---|
| 1 | Flashcard, trắc nghiệm từ; đồng nghĩa trắc nghiệm hoặc nối cặp; Word Blast, game trắc nghiệm, game nối cặp |
| 2 | Gõ từ, phát âm; đồng nghĩa chọn nhiều hoặc gõ; game ngữ pháp, Mưa từ, collocation; TOEIC Parts 1, 2, 5 |
| 3 | Game xây câu; TOEIC Parts 3, 4 |
| 4 | Game nghe chép; TOEIC Parts 6, 7 |

Chi tiết mô phỏng và giả định tốc độ phiên trong [phụ lục XP Economy](GAMIFICATION_P03_XP_ECONOMY.md). Mốc cảnh báo chênh trung vị XP/phút >1,5 lần cùng nhiệm vụ hoặc >2 lần giữa phương pháp chỉ để điều tra trong điều kiện so sánh được.

## Danh mục áp dụng cho BR-BADGE-01 và BR-BADGE-02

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

Level 5/20/50/100 mở khung Khởi sắc/Bền bước/Vững nhịp/Đường dài, cùng tên danh hiệu tùy chọn. Huy chương pastel dùng icon Lucide, nét cánh hoa và component hiện có. Không thêm XP, Freeze, quyền ưu tiên hay tính năng học bị khóa. Các mốc số lượng cần kiểm chứng với kho nội dung. Lựa chọn công khai độc lập với lựa chọn trưng bày.

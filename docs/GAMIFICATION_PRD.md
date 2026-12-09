# EasyTOEIC · Product Requirements Document
     
Bản nghiệp vụ tổng hợp để rà soát. Brainstorming đã kết thúc. Tài liệu này xác định phạm vi sản phẩm; [Business Rules](GAMIFICATION_BUSINESS_RULES.md) quy định cách tính và [Acceptance Criteria](GAMIFICATION_ACCEPTANCE_CRITERIA.md) là căn cứ nghiệm thu. [Decision Log](GAMIFICATION_DECISION_LOG.md) lưu nguồn quyết định và diễn tiến phạm vi.

## Bối cảnh, người dùng và kết quả mong muốn

Người ôn TOEIC có thể dành mười phút ôn từ hoặc cả buổi luyện đề. Bảng chỉ xếp theo lượng bài làm khó ghi nhận người học ít thời gian, sửa được lỗi cũ hoặc quay lại đúng lịch. EasyTOEIC cần giúp họ chọn việc nên học tiếp, thấy nỗ lực được ghi nhận và có lựa chọn học cùng cộng đồng.

**Learning First.** Ghi nhận cả nỗ lực hợp lệ khi trả lời sai và việc ôn đúng phương pháp. Bảo toàn SRS. Mọi hoạt động học thiết yếu dùng được từ đầu. Thành tích và cạnh tranh là tự nguyện; không thêm nghĩa vụ phải học đủ mọi phương pháp mỗi ngày. Tái sử dụng thống kê TOEIC, từ vựng, phiên học, hồ sơ và quản trị hiện có.

## Yêu cầu chức năng và luồng chính

| ID | Người dùng và nhu cầu | Luồng MVP |
|---|---|---|
| FR-01 | Người mới hoặc chỉ có 5–15 phút muốn bắt đầu ngay | Tổng quan → tiếp tục bài, ôn đến hạn hoặc chọn gợi ý vừa sức → học → tổng kết công việc thực hiện, XP, thời gian và mục tiêu. Có thể bỏ qua gợi ý và mọi thiết lập. |
| FR-02 | Người ôn đều, luyện thi chuyên sâu hoặc vừa quay lại muốn biết mình tiến bộ ở đâu | Tiến bộ của tôi → xem ngày/tuần/tháng, heatmap theo trạng thái ngày, streak/Freeze, mục tiêu, level và mốc gần đạt → so với phần kỳ tương đương. Báo cáo tuần trong web gồm ngày học, giờ, XP, từ/câu đã luyện, kết quả mục tiêu, phần cần ôn và gợi ý. Dữ liệu ghi nhớ/TOEIC trình bày riêng với nỗ lực. |
| FR-03 | Người thích cạnh tranh muốn thấy vị trí gần mình | Cộng đồng → bảng tuần XP → đổi tiêu chí/kỳ → xem vị trí cá nhân, Top và kỳ cũ. Bốn quyền công khai mặc định bật theo BR-PRIV-01; người học có thể tắt từng quyền bất cứ lúc nào. Đại sảnh riêng có dẫn đầu, hành trình, lịch sử, lọc nhóm, dấu mốc của tôi và quyền công khai. Giữ riêng bảng điểm thi đấu game. |
| FR-04 | Người muốn chia sẻ có chọn lọc | Bộ sưu tập → xem điều kiện, ngày đạt, chọn khung/danh hiệu/huy hiệu → xem trước. Có thể chia sẻ thẻ phiên, cột mốc, vinh danh hoặc thu hồi từ cài đặt riêng tư. Người ngoài bảng vẫn có toàn bộ tiến bộ cá nhân. |
| FR-05 | Người muốn hỗ trợ giữ thói quen | Tự đặt một mục tiêu ngày và một mục tiêu tuần → tùy chọn lịch nhắc trong web → theo dõi tiến độ và xem tổng kết. Sau gián đoạn gợi ý phiên ngắn; giữ lịch sử, XP, level và huy hiệu. |
| FR-06 | Người học cần sửa thành tích hoặc xóa dữ liệu; quản trị cần căn cứ xử lý | Gửi phản ánh qua kênh có người nhận → quản trị có quyền tra nguồn, xem trước, sửa và ghi lý do → người học xem lại kết quả. Bảo toàn dữ liệu hiện có khi chuyển đổi và khi xử lý sự cố. |

## UI/UX và yêu cầu phi chức năng

Tổng quan ưu tiên tiếp tục học. Trang Cộng đồng đặt bộ lọc, vị trí và tiến bộ cá nhân, Top 3, danh sách, Đại sảnh xem nhanh rồi hoạt động gần đây. Desktop có thể dùng hai cột; mobile ưu tiên nội dung cá nhân và bảng chính. Trong Đại sảnh, hành trình học và thành tích dẫn đầu có độ nổi bật tương xứng. Bộ sưu tập nằm ở hồ sơ, hiệu ứng thành tựu xuất hiện sau phiên.

Tái sử dụng bảng màu pastel/mận, thẻ bo tròn, avatar, Lucide, Toast và màn hình kết quả. Hỗ trợ bàn phím, cảm ứng, tên trạng thái đọc được, giảm chuyển động và trạng thái tải/rỗng/lỗi/chờ xác nhận. Cập nhật bảng theo đợt, ghi thời điểm cập nhật. Giữ ổn định hàng đang đọc. Phân quyền tại máy chủ, chịu được retry/đồng bộ muộn, bảo vệ dữ liệu riêng và duy trì khả năng truy vết/khôi phục.

## Phạm vi và trạng thái

- **APPROVED** gồm FR-01 đến FR-06 và các nguyên tắc trong Business Rules. XP, thời gian, đều đặn là ba tiêu chí độc lập. Thưởng tinh thần và cá nhân hóa, không nhân XP hay mở khóa học liệu thiết yếu. Huy hiệu thiếu cơ chế xác thực có nhãn “Chưa hỗ trợ”.
- **TRIAL** gồm bảng nền B, khoảng chờ 7×24h, tham số thưởng recall, tốc độ lên level, ngưỡng idle, gợi ý mục tiêu, mốc số lượng huy hiệu và nhịp cập nhật bảng. Kiểm chứng bằng mẫu nhỏ và khả năng cung cấp nội dung. 5 phút là điều kiện nghiệp vụ ngày học MVP, không phải công thức trả XP.
- **Post-MVP** gồm mục tiêu ngày luyện từ, ôn đến hạn và số câu TOEIC; đấu giải/phân nhóm hoặc trần XP cạnh tranh; reaction/bình luận, inbox, email/push và báo cáo tuần gửi tự động; phân tích audio/đa nhãn, lịch sử vinh danh nâng cao, quản nhiều phiên bản thẻ. Chỉ xem xét khi có nhu cầu.
- **Ngoài phạm vi xây dựng** gồm rule engine, AI phân tích nghĩa/chống gian lận, Risk Scoring, dashboard giám sát trực tiếp, hệ thống ticket/RBAC mới, A/B platform, replay tổng quát, tiền ảo, cửa hàng, phần thưởng vật chất, quest độc lập, bình chọn, xếp hạng hiệu quả/tiến bộ hoặc số lần vinh danh.

## Chỉ số thành công và rủi ro chấp nhận

Theo dõi số ngày học có ý nghĩa mỗi người/tuần, tỷ lệ quay lại học ngày 7 và 30 theo nhóm bắt đầu, số hoạt động hợp lệ hoàn thành, kết quả nhớ lại sau khoảng nghỉ và kết quả bài TOEIC tương đương. So với giai đoạn trước khi có dữ liệu so sánh được; tách nhóm mới, ít thời gian, ôn thi, từ vựng và game. Chưa chốt chỉ tiêu tăng trưởng bằng số. Kiểm tra chênh lệch XP theo phương pháp, phản ánh về áp lực và mức tham gia của người mới; không lấy thời gian xem feed làm mục tiêu.

Chấp nhận người học nhiều có thể xếp cao hơn, một số người chọn nội dung dễ hoặc tự chấm thiếu chính xác. Thử B trên phiên điển hình 5/15/30/60 phút, cả người yếu và giỏi, điều chỉnh nguồn cấp XP trước đường cong level. Thời lượng chỉ giúp so sánh. Không suy năng lực TOEIC từ thứ hạng.

## OPEN và điều kiện phát hành

| Quyết định đã chốt | Quy tắc áp dụng |
|---|---|
| Fallback chia sẻ quyền Target liên kết ổn định, bảo toàn quyền đã dùng | BR-TARGET-02 |
| Tính 168 giờ từ lần đầu dùng quyền nền, bù chênh giữ nguyên mốc | BR-XP-02 |
| Đúng kèm Again hoặc lộ đáp án không xác nhận recall/sửa lỗi. Sửa lỗi xét lỗi khách quan gần nhất chưa dùng | BR-RECALL-01 |

Đã đóng cả ba OPEN. Không còn quyết định nghiệp vụ mở cản trở System Design. Việc chuyển giai đoạn chờ người dùng phê duyệt sau review độc lập.

Khả năng xác thực recall theo từng luồng, audio nền khi khóa màn hình, độ đầy đủ của dữ liệu lịch sử, dung lượng kho nội dung và cân bằng B là việc kiểm chứng thực tế. Phạm vi recall thiếu bằng chứng đã có cách xử lý. Kênh hỗ trợ, người chịu trách nhiệm, thời hạn backup và đối chiếu quy định bảo vệ dữ liệu là điều kiện vận hành trước công khai.

Áp dụng AC-REL-01 đến AC-REL-03. Chỉ chặn công khai khi còn vấn đề nghiêm trọng chưa kiểm soát như cấp trùng, giả mạo, sai thành tích đáng kể, mất dữ liệu hoặc lộ thông tin. Duyệt bộ tài liệu là mốc chuyển sang System Design. Các phép thử trong bộ nghiệm thu chưa phải kết quả kiểm thử sản phẩm.

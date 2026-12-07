# Đặc tả khu Game EasyTOEIC

**Bản dự thảo để duyệt · 06/12/2026.** [Kế hoạch triển khai](../plans/2026-12-06-game.md)

## 1. Quyết định về học liệu

**Đã thống nhất:** năm trò từ vựng trong So tài bốc ngẫu nhiên từ **một kho hợp nhất** gồm từ của các bộ ETS hiện có và từ do người dùng trên toàn hệ thống tạo. Ngữ pháp dùng câu Part 5 hiện có. Xây câu dùng câu ví dụ hoặc câu hoàn chỉnh trong đề. Nghe chép dùng audio khớp transcript từng câu. Phạm vi gồm tám trò người dùng liệt kê.

**Đề xuất để duyệt:** mọi tài khoản đều có thể cung cấp từ. Do collection hiện thuộc từng tài khoản, khi bật “Đóng góp từ vào Game”, cho người học chọn chia sẻ từ hiện có lẫn từ sẽ thêm, với bản xem trước các trường được dùng. Mặc định thẻ riêng hiện có chưa được xuất bản. Nếu muốn lấy tự động từ mọi tài khoản, đây là quyết định sản phẩm riêng cần chốt trước khi nhập dữ liệu cũ. Với hai cách, dữ liệu đưa vào ván chỉ gồm từ, nghĩa đã duyệt, loại từ, cụm và biến thể cần thiết. Không xuất tên chủ thẻ, tên collection, ghi chú, câu ví dụ cá nhân hay URL do người dùng nhập.

| Chế độ | Nguồn mặc định | Ai quyết định |
|---|---|---|
| Tự luyện | Kho chung. Có thể chọn riêng năm/đề ETS hoặc bộ của mình với trò phù hợp | Người chơi nhìn thấy số từ/câu đủ điều kiện trước khi bắt đầu |
| So tài nhanh | Năm trò từ vựng dùng kho ETS + cộng đồng. Ba trò theo câu dùng ETS | Máy chủ bốc một bộ duy nhất cho cả ván |
| Phòng bạn bè | Giống So tài. Chủ phòng chọn trò và độ dài | Chốt lựa chọn khi bắt đầu, chỉ người đã ở trong phòng được chơi |

### Một từ từ lúc nhập đến lúc vào ván

1. Đọc từ vựng có cấu trúc của các đề ETS đã phát hành và các thẻ cộng đồng đủ điều kiện. Nhập theo lô ở máy chủ. Giữ liên kết nguồn ở bảng nội bộ để lọc theo đề hoặc thu hồi. Nhập lại cùng nguồn phải cho cùng kết quả.
2. Chuẩn hóa Unicode, khoảng trắng và hoa thường. Gộp theo **từ Anh + loại từ + nghĩa Việt chuẩn hóa**. Một từ khác nghĩa giữ thành mục riêng. Các cách dịch gần nghĩa được đánh dấu để kiểm tra, không tự gộp theo độ giống chữ. Ví dụ 80 người lưu cùng nghĩa của *invoice* và ETS có cùng mục thì kho có một mục với nhiều nguồn.
3. Chỉ phát hành mục có nghĩa dùng được. Từ cộng đồng mới hoặc vừa sửa qua trạng thái chờ duyệt. Người kiểm duyệt có thể sửa bản công khai, từ chối, gộp biến thể hoặc ẩn mục bị báo sai. Người đóng góp rút quyền hoặc xóa thẻ sẽ bỏ liên kết đó. Nếu hết nguồn hợp lệ thì ngừng bốc mục này cho ván mới.
4. Lọc theo yêu cầu trò, loại các nghĩa tương đương khỏi đáp án nhiễu, rồi lấy mẫu ngẫu nhiên **không lặp trong ván** trên các mục duy nhất. Xác suất bằng nhau cho mỗi mục đủ điều kiện, không cố định 50/50 giữa hai nguồn. Cả phòng có cùng câu, lựa chọn, thứ tự và giới hạn thời gian. Nếu thiếu, tự luyện cho chọn ván ngắn hoặc nguồn rộng hơn. So tài và phòng bạn bè chỉ bắt đầu khi kho đủ cho mức đã chọn.
5. Lưu phiên bản câu vào ván để việc sửa kho không đổi điểm đã chấm. Với mục bị gỡ vì lộ thông tin cá nhân, ẩn cả nội dung trong phần xem lại, giữ điểm và số thứ tự. Không gọi AI trong lúc chơi.

### Bốc lại nội dung cho mỗi ván mới

Cả tám trò áp dụng cho Tự luyện, So tài và phòng bạn bè. Mỗi lần bắt đầu ván mới, kể cả “Chơi lại” trong cùng phòng với cùng cấu hình, máy chủ bốc lại các mục đủ điều kiện và xáo thứ tự lượt. Việc chọn năm, đề, collection hay độ dài chỉ giới hạn nguồn và số lượt. Trong một ván, mỗi câu hỏi, từ cần trả lời hoặc cặp cần nối chỉ được chọn một lần. Giữa hai ván, một số mục có thể trùng tự nhiên, nhất là khi kho nhỏ bằng số lượt đã chọn.

| Trò | Phần được xáo trong ván mới |
|---|---|
| Ngữ pháp | Bốc câu Part 5, xáo vị trí các phương án và ánh xạ khóa đúng theo phương án gốc. |
| Nghe chép | Bốc câu và xáo thứ tự phát. Mỗi clip luôn đi cùng transcript đã xác minh của chính nó. |
| Word Blast | Bốc từ đích, chọn ba mục tiêu nhiễu hợp lệ rồi xáo vị trí mục tiêu. Phím số ổn định trong lượt. |
| Trắc nghiệm | Bốc từ, chọn nghĩa nhiễu trong kho hợp lệ và xáo vị trí bốn lựa chọn. |
| Mưa từ | Bốc và xáo trình tự các từ cần gõ. Giữ gợi ý và đáp án được chấp nhận của từng từ. |
| Nối từ | Bốc các cặp, chia ngẫu nhiên thành nhóm bốn và xáo độc lập thứ tự hai cột. |
| Collocation | Bốc cụm, chọn phương án nhiễu đã duyệt và xáo vị trí lựa chọn. Giữ chỗ khuyết đã kiểm tra. |
| Xây câu | Bốc câu rồi xáo các mảnh trước khi hiển thị. Dùng một thứ tự ban đầu chưa phải lời giải hợp lệ. |

Trong cùng ván, máy chủ lưu bộ câu cùng bố cục đã bốc. Cả phòng thấy cùng thứ tự. Tải lại, kết nối lại hoặc xem lịch sử đều dùng đúng bản đã lưu.

### Khi nguồn thay đổi sau ngày ra mắt

- **Collection cá nhân.** Từ vừa lưu có thể dùng cho ván tự luyện tiếp theo chọn collection đó nếu đủ dữ liệu cho trò. Với nguồn đã bật đóng góp, hệ thống tự nhận cả thẻ mới và thẻ sửa. Mục mới đi vào hàng chờ duyệt, mục đã khớp hoàn toàn với bản công khai được duyệt thì chỉ thêm liên kết nguồn. Sau khi duyệt, tự phát hành cho các ván mới, người học không phải gửi lại từng từ.
- **Đề ETS.** Khi một đề chuyển sang đã phát hành hoặc bản đã phát hành được cập nhật, hệ thống tự xử lý phần thay đổi, kể cả năm và Test mới. Đề nháp chưa tham gia. Từng trò chỉ nhận phần đủ điều kiện, ví dụ Part 5 có khóa đúng có thể dùng cho Ngữ pháp dù audio của đề đó vẫn đang chờ khớp transcript. Khi ẩn đề, tự gỡ liên kết nguồn.
- **Hiệu lực.** Đồng bộ chạy nền có thử lại khi lỗi. Sau khi đồng bộ và đạt điều kiện duyệt, mục đó có cơ hội được bốc từ lần tạo ván tiếp theo. Ván đã chốt bộ câu giữ nguyên theo quy tắc phiên bản ở trên.

## 2. Luật tám trò

### Chọn độ dài ván cho Tự luyện, So tài và Phòng bạn bè

Cả ba chế độ dùng chung bốn mức, đơn vị và thời lượng ước tính của từng trò. Sáu dòng đầu theo thứ tự và tiêu đề của sáu ảnh. Số phút là thời lượng ước tính hiển thị bên dưới từng lựa chọn. Giới hạn thời gian trả lời từng lượt nằm ở bảng luật chơi bên dưới.

| Trò | Bốn lựa chọn theo thứ tự trên màn hình | Số phút ước tính tương ứng | Căn cứ |
|---|---|---|---|
| Ngữ pháp | 10 / 20 / 30 / 40 câu | 2 / 5 / 7 / 9 | Ảnh 1 |
| Nghe chép | 5 / 10 / 15 / 20 câu | 3 / 5 / 8 / 10 | Ảnh 2 |
| Trắc nghiệm | 10 / 20 / 30 / 40 từ | 2 / 3 / 5 / 6 | Ảnh 3 |
| Mưa từ | 10 / 20 / 30 / 40 từ | 2 / 4 / 6 / 7 | Ảnh 4 |
| Nối từ | 5 / 10 / 15 / 20 lượt | 2 / 4 / 6 / 7 | Ảnh 5, mỗi lượt bốn cặp |
| Xây câu | 6 / 12 / 18 / 24 câu | 2 / 4 / 7 / 9 | Ảnh 6 |
| Word Blast | 10 / 20 / 30 / 40 từ | Chờ xác nhận | Đề xuất, thiếu ảnh bộ chọn |
| Collocation | 10 / 20 / 30 / 40 cụm | Chờ xác nhận | Đề xuất, thiếu ảnh bộ chọn |

Sau khi chọn nguồn, hiện hộp thoại “Tự luyện · [tên trò]” với bốn nút xếp 2 × 2, mức nhỏ nhất được nhấn màu hồng của EasyTOEIC. Bấm một mức để bắt đầu ván đúng độ dài đó. Nút đóng hoặc Escape quay lại sảnh. Nếu nguồn thiếu mục cho một mức, ghi rõ số mục còn thiếu và cho chọn mức khả dụng hoặc đổi nguồn. Riêng với Tự luyện, khi cả bốn mức đều thiếu, có thể chọn riêng ván ngắn theo số mục hiện có.

### Luật chơi và mốc tính điểm

Bộ chuẩn bên dưới là mốc tính điểm. Số lượt thực chơi của cả ba chế độ theo độ dài đã chọn. Thời hạn mỗi lượt là đề xuất để thử trên máy tính và điện thoại.

| Trò | Bộ chuẩn | Thao tác, điều kiện ra câu và nghiệm thu |
|---|---|---|
| Ngữ pháp | 10 câu × 15 giây | Part 5 có chỗ trống, đủ A–D và một khóa đúng. Nhấn 1–4 hoặc chạm. Giải thích hiện sau lượt khi có sẵn. |
| Nghe chép | 5 câu × 25 giây | Mỗi câu có clip riêng hoặc mốc đầu/cuối đã kiểm tra tai nghe với transcript. Ctrl nghe lại, Enter nộp và có nút tương đương. Chấp nhận hoa thường, khoảng trắng, dấu câu ngoài từ, dấu nháy cong và các biến thể đã duyệt. Chấm theo thứ tự từ. |
| Word Blast | 10 mục × 10 giây | Nghĩa Việt → bốn mục tiêu tiếng Anh. Số 1–4 gắn cố định trên mục tiêu, có chế độ giảm chuyển động. Bắn một lần chốt lượt. |
| Trắc nghiệm | 10 mục × 15 giây | Từ Anh → bốn nghĩa khác nhau. Hiển thị loại từ, IPA/loa nếu có nguồn phù hợp. Đáp án có thể hiện cùng ngữ cảnh để phân biệt từ đa nghĩa. |
| Mưa từ | 10 mục × 15 giây | Nghĩa Việt rơi dần. Khớp từ Anh hoặc biến thể đã duyệt thì tự nộp sau khi bàn phím hoàn tất nhập ký tự. Hết giờ tính 0. Mục đa nghĩa cần gợi ý đủ rõ. |
| Nối từ | 5 lượt × 30 giây | Mỗi lượt bốn cặp khác nghĩa. Chọn ô trái rồi ô phải, cho sửa trước khi ghép đủ. Đủ bốn cặp thì nộp. Hết giờ chấm cả các cặp đã nối. |
| Collocation | 10 cụm × 15 giây | Từ cả hai nguồn nhưng phải có cụm hoàn chỉnh, nghĩa, vị trí khuyết và ba lựa chọn nhiễu. Ví dụ “đặt chỗ” → ___ a reservation. Loại mục có hai lựa chọn đúng trong ngữ cảnh. |
| Xây câu | 6 câu × 30 giây | Tách câu ETS thành mảnh, giữ cụm cố định. Chạm để xếp, chạm lại để gỡ, Enter để nộp. Chấm theo một trong các trật tự hợp lệ đã duyệt, kể cả trường hợp hai mảnh giống chữ. |

## 3. Người học đi qua những màn hình nào?

- **Sảnh Game** dùng tông hồng trắng. Tám thẻ có ví dụ nhỏ, Tự luyện và So tài. Thanh bên dưới có tạo phòng và nhập mã. Trên cùng có cài đặt lời mời, lịch sử, bảng tuần và tắt âm hiệu ứng độc lập với audio bài nghe.
- **Tự luyện** chọn nguồn → thấy độ dài → chơi → kết quả. Xem đúng/sai, lời giải hoặc transcript, lưu từ theo luồng đang có và ôn lại câu sai. Ôn lại trong màn kết quả không tạo ván tính điểm mới.
- **So tài** cho người chơi chọn một trong bốn mức trước khi tìm người cùng trò và cùng độ dài, ưu tiên người đã bấm tìm lâu nhất. Nếu chưa đủ hai người, mời nhóm nhỏ đang rảnh. Hiện thời gian chờ thật, nút Hủy và Tự luyện. Đủ hai người thì đếm 10 giây để gom tối đa tám, đủ tám có thể bắt đầu ngay. Tụt xuống một người trước khi bắt đầu thì quay về chờ. Sau 60 giây hỏi tiếp tục hay tự luyện.
- **Phòng bạn bè** mã ngẫu nhiên sáu ký tự dễ đọc, link và QR cùng đích. Đăng nhập xong quay về phòng đã mở. Chủ phòng chọn một trong bốn mức của trò khi tạo phòng. Người được mời thấy trò và độ dài trước khi vào. Hai đến tám người, mọi người xác nhận sẵn sàng. Chủ phòng bấm bắt đầu. Đổi trò/độ dài xóa trạng thái sẵn sàng. Chủ phòng rời sảnh thì chuyển quyền theo thứ tự vào. Đề xuất chỉ dùng ba tin nhắn nhanh cho sảnh ở bản đầu.
- **Khi thi đấu** cùng màn đếm ngược và hạn chót do máy chủ cấp. Chỉ công bố lời giải khi tất cả đã nộp hoặc hết giờ. Mất kết nối, vào lại cùng tài khoản sẽ nhận trạng thái mới nhất và thời gian còn lại. Khi đang chơi, người mới thấy “Phòng đã bắt đầu”. Một người thoát không hủy kết quả của người còn lại.
- **Audio** tải trước câu sắp nghe, cho bấm “Sẵn sàng nghe” để mở âm thanh trên điện thoại. Sẵn sàng và lỗi tải được xử lý theo quy tắc lỗi chung/lỗi từng thiết bị ở phần cuối. Ván toàn lượt lỗi không cộng điểm.

### Lời mời trong ứng dụng

| Cài đặt | Đang lướt trang | Luyện đề | Thi thử |
|---|---|---|---|
| Nhận mọi lúc | Nhận | Nhận | Chặn |
| Không làm phiền khi luyện (đề xuất mặc định) | Nhận | Chặn | Chặn |
| Tắt mọi lời mời | Chặn | Chặn | Chặn |

Kiểm tra ở cả lúc gửi và trước lúc hiện. Thi đang hoạt động trên tab khác có ưu tiên cao nhất. Tôn trọng trạng thái nộp, bỏ dở và hết hạn của bài thi. Không mời người đang chơi. Lời mời gồm tên người mời, trò, độ dài ván, Nhận/Bỏ qua, hết hạn sau 20 giây hoặc ngay khi phòng đóng/đầy. Không hiện dồn lời mời khi vừa nộp bài. Người tắt lời mời vẫn có thể tự nhập mã.

## 4. Chấm điểm, lịch sử và bảng tuần

- Với mỗi lượt, gọi A là tỉ lệ đúng từ 0 đến 1. Câu chọn/gõ/xếp lấy 0 hoặc 1. Nối từ lấy số cặp đúng chia 4. Nghe chép lấy giá trị lớn hơn giữa 0 và 1 trừ số lần thêm, xóa, thay từ tối thiểu chia số từ mẫu, chọn kết quả cao nhất trong các transcript được chấp nhận.
- Điểm lượt = (900 × A + 100 × A × phần thời gian còn lại) / số lượt chuẩn của trò. Chỉ áp dụng thưởng tốc độ khi A = 1, riêng nghe chép khi A ≥ 0,8. Dùng thời điểm máy chủ nhận đáp án, phần thời gian còn lại giới hạn 0–1. Cộng rồi làm tròn một lần cuối ván. Ví dụ Trắc nghiệm đúng 8/10 và mỗi câu đúng còn 50% thời gian của câu thì được 760 điểm. Ván dài gấp đôi có số cơ hội gấp đôi. Lượt hệ thống bỏ không đóng góp điểm.
- Mọi ván **hoàn thành** (tự luyện, ghép nhanh, phòng bạn bè) đều cộng điểm đúng một lần. Hết giờ một câu tính là đã qua lượt. Người chủ động rời ván hoặc mất mạng đến hết ván được ghi bỏ dở, không cộng điểm tuần. Kết quả Game độc lập với lịch sử đề, điểm TOEIC dự đoán và lịch ôn flashcard.
- Lịch sử riêng, mới nhất trước, lọc trò/chế độ, mở lại điểm, đáp án và số đúng. Bảng tuần công khai tên hiển thị, avatar, tổng điểm. Lọc game, hiển thị top 3, các hạng sau và vị trí của mình. Đồng điểm đồng hạng, thứ tự hiển thị phụ ổn định theo mã người chơi. Tuần theo thời điểm hoàn thành ở Asia/Ho_Chi_Minh, từ 00:00 thứ Hai đến trước 00:00 thứ Hai tiếp. Qua tuần vẫn xem được lịch sử.

## 5. Ranh giới kỹ thuật và các lựa chọn cần duyệt

Máy chủ xác thực thành viên, sinh bộ câu, giữ đáp án và chấm điểm. Kênh cập nhật phòng chỉ báo thay đổi cho thành viên, tải lại trang luôn dựng lại được ván từ cơ sở dữ liệu. Giao diện cũ của luyện đề và thi thử không đọc bảng điểm Game. Chỉ tải phần chơi và kết nối phòng trên trang Game. Thành phần nhận lời mời toàn ứng dụng phải nhẹ và ngừng hoạt động khi người dùng tắt mời.

**Hai hướng đã cân nhắc.** Chỉ dùng ETS giúp dễ kiểm soát nguồn nhưng bỏ mất vốn từ cộng đồng. Đọc trực tiếp tất cả thẻ mỗi khi tạo phòng tận dụng ngay dữ liệu nhưng làm thẻ trùng xuất hiện nhiều, khó rút thông tin cá nhân và khó giữ hai người trong cùng điều kiện. Đề xuất một kho hợp nhất có nguồn gốc nội bộ và bộ câu cố định theo ván.

**Mời duyệt ba quyết định:** cơ chế đóng góp thẻ cũ và mới, bốc đều theo mục duy nhất thay vì ấn định tỷ lệ nguồn, và cách tính điểm tuần cho mọi chế độ như mục 4. Số mục đủ dùng trong từng đề và độ phủ audio theo câu cần kiểm kê trước khi cam kết mở đủ trò.

### Quyết định chi tiết sau khi rà soát

- Tự luyện bằng thẻ riêng được dùng cả thẻ chưa đóng góp. Nội dung thẻ và bản xem lại chỉ chủ sở hữu được thấy. Bảng tuần chỉ nhận tổng điểm. Ván ngắn và ván mới chơi lại vẫn được điểm theo số lượt thực chơi chia cho **độ dài chuẩn** ở mục 2. Ví dụ một ván Trắc nghiệm một câu có tối đa 100 điểm. Chơi lặp nhiều ván có thể tích lũy điểm: bảng tuần đo hoạt động học. Luyện lại trực tiếp từ kết quả cộng 0.
- Nối từ gửi từng thay đổi ghép cặp lên máy chủ, trước hạn có thể thay. Khi hết giờ lấy bản cuối máy chủ đã nhận. Word Blast khóa ngay lần chọn đầu. Người vẫn kết nối để hết giờ toàn bộ câu có điểm 0 và vẫn có lịch sử.
- Nghe chép phân biệt lỗi của phòng và lỗi của thiết bị. Câu lỗi do nguồn hoặc tất cả người đang kết nối cùng báo lỗi → thử clip dự phòng một lần, vẫn lỗi thì bỏ lượt chung. Nếu chỉ một số thiết bị chưa sẵn sàng sau 10 giây, bắt đầu cho người đã sẵn sàng, ghi 0 cho người lỡ lượt. Hai lần liên tiếp chuyển họ thành bỏ dở. Báo rõ lý do tại thiết bị. Một người chơi không thể nhấn “chưa sẵn sàng” để hủy lượt của cả phòng. Tự luyện cho phép tải lại trước khi tính giờ.
- Kết quả trung gian có thể bằng điểm. Hạng trong ván cũng đồng hạng khi bằng điểm. Với trên ba người đồng hạng, bục hiển thị ba người theo thứ tự phụ và ghi đúng hạng, những người tiếp theo vẫn thấy cùng hạng trong danh sách.

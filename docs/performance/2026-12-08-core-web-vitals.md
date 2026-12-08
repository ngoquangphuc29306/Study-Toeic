# Báo cáo tối ưu Core Web Vitals — 08/12/2026

**Kết quả kiểm thử local:** 21 lượt mobile trên 7 trang và 7 lượt desktop đều có đủ LCP, INP, CLS trong ngưỡng tốt. Trang chủ còn được kiểm tra riêng bằng Lighthouse với cấu hình mạng chậm hơn: sau đợt sửa cuối, cả 3 lượt LCP đều dưới 2,5 giây.

Đây là kết quả **lab của các trang và tương tác đã đo**, chưa chứng minh toàn bộ người dùng thực tế đạt Core Web Vitals. PageSpeed API trả429 nên chưa lấy được dữ liệu CrUX. Production phải kiểm tra lại sau khi main deploy; dữ liệu người dùng thực tế cần thời gian tích lũy.

## Ngưỡng và cách đo

[web.dev](https://web.dev/articles/vitals) quy định mức tốt: **LCP ≤2.500ms, INP ≤200ms, CLS ≤0,1**. Đánh giá thực tế dùng phân vị75 theo từng nhóm thiết bị; vài lượt thử ở máy local không thay thế được đánh giá đó.

| Điều kiện | Mobile CDP | Desktop CDP |
|---|---|---|
| Chrome |152.0.7977.66 headless |Cùng phiên bản |
| Viewport |390×844, DPR1 |1365×900, DPR1 |
| CPU |Chậm4 lần |Bình thường |
| Mạng |Độ trễ150ms; tải xuống1,6Mbps, lên0,75Mbps |40ms;10/5Mbps |
| Cache |Tắt HTTP cache; giữ phiên đăng nhập |Tương tự |
| App |Production build, server đã khởi động ổn định |Tương tự |

Đối chứng trước sửa được build từ219d690 trong checkout riêng, chạy cổng3001. Bản sửa chạy cổng3000. Hai bản dùng cùng Chrome headless, tài khoản thử và điều kiện mạng/CPU. Bản đối chứng chỉ thêm cấu hình thư mục tracing phục vụ build checkout; không thay đổi logic app. Stylesheet đối chứng196.323 byte, lệch70 byte với196.393 byte ở workspace ban đầu do nội dung ngoài app được Tailwind quét.

Các lượt headed Chrome thiếu paint/LCP hoặc thiếu INP được giữ làm dữ liệu chẩn đoán, **không tính là đạt**. Lượt đo chồng với full test suite cũng không dùng để so sánh. Báo cáo dùng bộ headless có đủ cả ba chỉ số. Các lần tải sau đều là3 lượt/trang; dashboard, từ vựng, danh mục có3 lượt trước sửa, bốn trang còn lại chỉ có1 lượt trước sửa nên không nên suy rộng phần trăm cải thiện của chúng.

## Kết quả mobile

LCP trước/sau là trung vị; ba cột cuối lấy **giá trị cao nhất trong các lượt sau sửa**, không chỉ chọn lượt đẹp nhất.

| Trang | LCP trước | LCP sau, 3 lượt | LCP cao nhất | INP cao nhất | CLS cao nhất |
|---|---:|---:|---:|---:|---:|
| Trang chủ | 2.152s (1 lượt) | 1.328s | 2.480s | 88ms | 0.0000 |
| Tổng quan | 2.928s (3 lượt) | 2.388s | 2.420s | 88ms | 0.0156 |
| Quản lý từ vựng | 2.452s (3 lượt) | 2.400s | 2.408s | 40ms | 0.0295 |
| Danh mục đề ETS | 3.004s (3 lượt) | 2.056s | 2.104s | 80ms | 0.0047 |
| Sảnh Game | 1.616s (1 lượt) | 1.380s | 1.556s | 96ms | 0.0027 |
| Xếp hạng Game | 1.224s (1 lượt) | 1.024s | 1.056s | 64ms | 0.0167 |
| Lịch sử Game | 2.260s (1 lượt) | 2.192s | 2.212s | 56ms | 0.0027 |

Bảng trên là bộ nghiệm thu21 lượt sau sửa phần app. Sau đó trang chủ tiếp tục được giảm chi phí blur/vẽ nội dung dưới màn hình để vượt cấu hình Lighthouse chậm hơn. Các phép đo bổ sung sau build cuối lưu riêng trong thư mục trace.

## Kết quả desktop

Mỗi trang1 lượt, có tương tác thật. Đây là kiểm tra bổ sung, không phải số liệu field.

| Trang | LCP | INP | CLS |
|---|---:|---:|---:|
| Trang chủ | 368ms | 72ms | 0.0000 |
| Tổng quan | 724ms | 56ms | 0.0033 |
| Quản lý từ vựng | 1076ms | 8ms | 0.0106 |
| Danh mục đề ETS | 644ms | 32ms | 0.0932 |
| Sảnh Game | 636ms | 48ms | 0.0020 |
| Xếp hạng Game | 780ms | 24ms | 0.0020 |
| Lịch sử Game | 780ms | 16ms | 0.0020 |

CLS danh mục trên desktop0,0932 còn khá gần ngưỡng0,1; không nên coi là đã có dư địa lớn cho mọi kích thước màn hình.

## Lighthouse trang chủ — hồ sơ riêng, mạng chậm hơn

Lighthouse13.7.0, mobile/devtools,412×823,DPR1,75,CPU4×; cấu hình mặc định request latency562,5ms, tải xuống1474,56Kbps, lên675Kbps. **Không trộn hồ sơ này với bảng CDP trên. TBT không phải INP.**

| Mốc | LCP | CLS | TBT |
|---|---:|---:|---:|
| Đối chứng local ban đầu |2717ms |0 |0ms |
| Sau sửa app, trước tối ưu vẽ trang chủ |2821 /2650ms |0 |0ms |
| Sau tối ưu trang chủ, lượt1 |2423ms |0 |0ms |
| Lượt2 |2414ms |0 |0ms |
| Lượt3 |2377ms |0 |0ms |

Trace production công khai ban đầu có LCP4018ms,CLS0. Số này dùng để phát hiện vấn đề, **không lấy production trước so trực tiếp với local sau thành một tỷ lệ cải thiện**.

## Đã thay đổi gì

- Giới hạn Tailwind vào mã chạy thực tế, tránh sinh CSS từ skill, tài liệu và browser output. CSS giảm từ khoảng196KB xuống168KB; giữ token màu hồng trắng.
- Dashboard hiển thị nội dung thật sau xác thực, số liệu chưa có vẫn là trạng thái đang tải. Thao tác học phụ thuộc kho từ vẫn khóa cho tới khi core sẵn sàng.
- Bỏ việc đọc query động ở server chỉ để chuyển hướng Game; chuyển rule307 sang cấu hình route. `/app` trả cùng shell không chứa dữ liệu riêng để có thể prerender tĩnh; middleware xác thực và khôi phục tab ở client giữ nguyên.
- Bỏ hiệu ứng GSAP ẩn rồi hiện lại nội dung khi số liệu đến; nội dung chính giữ tĩnh và hiện ngay, không thêm lại chuyển động xuất hiện.
- Hộp nhập/sửa từ, SQL, collection, nhắc ôn, tiến độ và công cụ đề chỉ tải mã khi cần. Mã tab được yêu cầu tải song song với auth/dữ liệu.
- Phần giới thiệu danh mục đề dùng chung, xuất hiện trước mã tương tác nặng; giữ chỗ khi tải để footer bớt nhảy. First-load JS `/app` từ khoảng264KB xuống222KB ở các build đối chứng.
- Quản lý từ vựng không tải GSAP cho một hộp danh sách đang đóng; dùng hiệu ứng CSS có sẵn và tải sau các hộp chỉnh sửa/đóng góp.
- Trang chủ dùng glow hồng dạng gradient, giảm filter blur. Chỉ ba section dưới màn hình được hoãn vẽ bằng content-visibility, kèm kích thước dự phòng. Nội dung, link và anchor vẫn giữ nguyên; trình duyệt không hỗ trợ sẽ vẽ bình thường.
- Khôi phục việc loại ID trùng trước khi chia batch tiến trình. Giữ batch500 đã có và cơ chế lỗi toàn bộ khi một batch thất bại.

Modern Web Guidance được dùng để lựa chọn đo bằng trace, giữ nội dung chính hiện sớm, chuyển động bằng CSS và hoãn vẽ đúng vùng ngoài màn hình.

## Chặn hồi quy và kiểm tra

- **Toàn bộ test:820 pass,1 skip,0 fail;821 test.** Test cũ được cập nhật theo batch500 và tải song song; lỗi ID trùng được tái hiện trước khi sửa. Suite dashboard mock đúng mô-đun auth hiện tại.
- Typecheck, lint các file thay đổi và production build được chạy. Review độc lập đã duyệt, không còn lỗi Important.
- Test đổi tài khoản bảo đảm dữ liệu cục bộ/ghi chú/hộp thoại của tài khoản cũ không còn trong cây giao diện tài khoản mới. Test nhập Excel bảo đảm collection hiển thị và section được lưu trùng nhau, kể cả section thuộc collection thứ hai.
- Kiểm tra trình duyệt: mở/đóng collection, nhập Excel, bảng tiến độ và công cụ lịch sử. Không bấm lưu dữ liệu hoặc bắt đầu lượt thi/ván chơi trong đợt đo.
- Kiểm tra bàn phím tới CTA cuối trang, anchor tới lộ trình và khu game. Ba section hoãn vẽ đều nằm dưới viewport ban đầu ở mobile lẫn desktop; hai section không có điều khiển, CTA cuối có1 link và nhận focus được. Ảnh chụp được xem để kiểm tra tone/giao diện.

## Phạm vi và giới hạn

Tài khoản thử có kho từ trống trong lần đo này. Chưa stress-test collection rất lớn, mọi loại ván đang chơi, mọi trạng thái thi thử hoặc mọi trình duyệt/thiết bị. Không dùng dữ liệu đó để khẳng định mọi tương tác của mọi người dùng đều nhanh.

Trace JSON, kết quả JSON, ảnh kiểm thử và harness nằm tại `.playwright-mcp/cwv/` trên máy; không đưa các tệp phiên kiểm thử này lên Git. Chúng gồm bộ `headless-before-local-*`, `final-after-local-*`, `landing-final-lighthouse-*`, `release-tests.json` và `verified-metrics.json`.

Theo chỉ đạo mới nhất: commit code/tài liệu/skill rồi đưa vào main để deploy sau khi các gate hoàn tất. Kiểm tra production sau triển khai được báo riêng; **CrUX/field vẫn đang chờ xác minh**.

### Lượt release sau build và sửa discovery

Kiểm tra bổ sung đã có dashboard2712ms và quản lý từ vựng2828ms; hai lượt hợp lệ này được giữ lại. Trace chỉ ra khoảng chờ giữa first byte và lúc phát hiện CSS/JavaScript tới648–906ms. Vì vậy đã sửa nguyên nhân server query ở `/app` thay vì bỏ các mẫu chậm hoặc đổi điều kiện đo. Các số nghiệm thu cuối sau sửa shell được bổ sung bên dưới.

## Nghiệm thu bản cuối

5 lượt mỗi trang, không bỏ lượt đầu; cùng cấu hình mobile. Tất cả15 lượt đạt cả3 ngưỡng tốt.

| Trang | LCP trung vị | LCP lab p75 | LCP cao nhất | INP cao nhất | CLS cao nhất |
|---|---:|---:|---:|---:|---:|
| dashboard | 2280ms | 2328ms | 2412ms | 120ms | 0.0883 |
| vocabulary | 2368ms | 2416ms | 2428ms | 40ms | 0.0296 |
| catalog | 2204ms | 2216ms | 2460ms | 128ms | 0.0058 |

Full suite:820 pass,1 skip,0 fail; production build/typecheck/lint/review pass. HTTP: anonymous/app307login, legacy games307đúng route, authenticated/app200. `/app` prerender không chứa dữ liệu riêng.

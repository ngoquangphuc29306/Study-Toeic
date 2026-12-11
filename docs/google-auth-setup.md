# Bật đăng nhập Google cho EasyTOEIC

Ứng dụng dùng Google OAuth qua Supabase Auth. Cùng một nút **Tiếp tục với Google** tạo tài khoản ở lần đầu và đăng nhập ở các lần sau. Không cần nhập tên hoặc tạo mật khẩu; Google có thể yêu cầu chọn tài khoản, đăng nhập hoặc đồng ý quyền truy cập.

## 1. Tạo thông tin OAuth trong Google Cloud

1. Mở [Google Auth Platform](https://console.cloud.google.com/auth/overview) trong Google Cloud project của bạn.
2. Thiết lập Branding/Audience: tên ứng dụng EasyTOEIC, email hỗ trợ, trang chủ và các URL chính sách thực tế được Google yêu cầu. Chọn External nếu website dành cho người dùng ngoài tổ chức.
3. Trong Clients, tạo OAuth client với Application type **Web application**.
4. Thêm Authorized JavaScript origins cho môi trường sử dụng, ví dụ `http://localhost:3000` và `https://easy-toeic.vercel.app` (origin, không thêm đường dẫn).
5. Trong Supabase Dashboard → Authentication → Sign In / Providers → Google, sao chép **Callback URL** sang Google → Authorized redirect URIs. Với Supabase hosted mặc định, URL có dạng `https://<project-ref>.supabase.co/auth/v1/callback`. Dùng đúng URL Dashboard cung cấp nếu có custom domain.
6. Lưu Client ID và Client Secret. Nếu ứng dụng Google đang ở chế độ Testing, thêm email người thử trong Test users. Chuyển sang Production khi sẵn sàng cho người dùng ngoài danh sách thử nghiệm và hoàn tất các bước Google yêu cầu.

## 2. Bật provider trong Supabase

Trong đúng Supabase project mà website đang dùng:

1. Authentication → Sign In / Providers → Google → Enable.
2. Điền Google Client ID và Client Secret từ bước trên rồi lưu.
3. Giữ kiểm tra nonce và xác minh email mặc định; không bật tùy chọn bỏ qua để né lỗi cấu hình.

Client Secret chỉ lưu trong Google Cloud/Supabase. **Không thêm vào biến `NEXT_PUBLIC_*`, mã nguồn hay chat.** Website dùng Supabase URL và public API key đã có; không cần thư viện hay biến Google công khai mới.

## 3. Cấu hình URL chuyển hướng của website

Supabase → Authentication → URL Configuration:

- Site URL: `https://easy-toeic.vercel.app` hoặc domain production thực tế.
- Redirect URLs: thêm `https://easy-toeic.vercel.app/auth/callback**` và `http://localhost:3000/auth/callback**` nếu thử local. Đuôi `**` cho phép tham số `?next=...` mà ứng dụng dùng để quay lại bài học. Chỉ thêm đúng origin bạn quản lý; không mở wildcard toàn bộ domain bên thứ ba.
- Nếu có preview deployment, chỉ thêm URL preview tin cậy cần thử.

Hai URL callback có vai trò khác nhau: **Google → Supabase `/auth/v1/callback`**, sau đó **Supabase → website `/auth/callback`**. Đổi chỗ hai URL này sẽ làm đăng nhập thất bại.

Giữ `NEXT_PUBLIC_SITE_URL` và `NEXT_PUBLIC_APP_URL` khớp domain môi trường để luồng email hiện tại vẫn chính xác. Luồng Google dùng origin trang đang mở và browser client SSR để lưu PKCE verifier trong cookie.

## 4. Kiểm tra trước khi phát hành

- Người mới: mở `/signup`, bấm Google, chọn tài khoản → vào `/app` mà không có form nhập tên/mật khẩu. Kiểm tra tên trong hồ sơ.
- Đăng xuất rồi đăng nhập Google lại: cùng user ID, vẫn thấy tiến độ học.
- Người có tài khoản **email đã xác minh**: ghi lại user ID và một mục tiến độ, đăng xuất, dùng Google cùng email. Kiểm tra Supabase gắn Google identity vào cùng user ID và tiến độ vẫn còn. Supabase quản lý liên kết; ứng dụng không tự gộp dữ liệu hoặc tạo tài khoản phụ. Không coi tài khoản chưa xác minh là bảo đảm có cùng hành vi; kiểm tra riêng với cấu hình Auth thực tế.
- Email Google khác là tài khoản khác; tính năng này không gộp hai email.
- Mở một URL `/app?...` khi chưa đăng nhập, kể cả chuyển giữa login/signup trước khi bấm Google: đăng nhập xong vẫn về đúng URL ban đầu.
- Hủy chọn tài khoản hoặc từ chối quyền: về login có thông báo tiếng Việt, có thể thử lại.
- Đăng nhập và đăng ký email/mật khẩu vẫn hoạt động như trước.
- Kiểm tra trên production và local. Google OAuth thật cần trình duyệt và tài khoản người thử; unit test không chứng minh Google Cloud/Supabase đã cấu hình đúng.

## Xử lý lỗi thường gặp

- `Unsupported provider` / provider chưa bật: kiểm tra Google trong đúng Supabase project.
- `redirect_uri_mismatch`: Google Authorized redirect URI phải khớp Callback URL Supabase.
- Chỉ test users đăng nhập được: kiểm tra Audience/Publishing status trong Google Auth Platform.
- Quay về trang chủ thay vì bài học: kiểm tra Redirect URLs của Supabase có cho phép callback kèm `?next=...`.
- Callback thất bại: bắt đầu lại đăng nhập trong cùng trình duyệt; kiểm tra cookie không bị chặn và domain không đổi giữa lúc bắt đầu/kết thúc OAuth.

Tài liệu: [Supabase Google OAuth](https://supabase.com/docs/guides/auth/social-sign-in/auth-google), [Identity linking](https://supabase.com/docs/guides/auth/auth-identity-linking), [Redirect URLs](https://supabase.com/docs/guides/auth/redirect-urls).

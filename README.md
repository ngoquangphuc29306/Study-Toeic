# EasyTOEIC

EasyTOEIC là ứng dụng luyện từ vựng TOEIC cá nhân, sử dụng Supabase làm nguồn dữ liệu server và hỗ trợ học theo phiên với flashcard, SRS, quiz, luyện phát âm và từ đồng nghĩa.

## Tính năng hiện có

- Đăng ký, đăng nhập và bảo vệ ứng dụng bằng Supabase Auth.
- Dashboard với tiến độ, streak, review hôm nay, tuần hoạt động và từ khó.
- Quản lý collection, section/topic và vocabulary.
- Flashcard với các chế độ Flashcard, Trắc nghiệm, Gõ từ và Phát âm.
- Đánh giá SRS bằng Again, Hard, Good, Easy và Mastered.
- Queue học theo phiên, requeue cho Again và khôi phục phiên trong tab.
- Luyện từ đồng nghĩa với multiple choice, matching, typing và select-all.
- Import/export dữ liệu vocabulary.
- Retry có kiểm soát cho session/auth và refresh dữ liệu aggregate.

## Tech stack

- Next.js 15 App Router
- React 19
- TypeScript strict
- Tailwind CSS v4
- Supabase PostgreSQL, Auth và RLS
- Vitest
- npm và `package-lock.json`
- Vercel deployment

## Route hiện tại

- `/` — public landing page.
- `/login` — đăng nhập.
- `/signup` — đăng ký.
- `/auth/*` — auth callback.
- `/app` — ứng dụng được bảo vệ; Dashboard, Flashcard, Synonym Practice và Vocabulary Manager dùng tab state trong cùng route.

Các tab nội bộ không tạo URL riêng.

## Chạy local

Yêu cầu Node.js và npm.

```bash
npm install
```

Copy `.env.example` thành `.env.local` và điền các biến Supabase. Không commit `.env.local` và không đưa secret thật vào tài liệu.

```bash
npm run dev
```

### Biến môi trường

Các biến bắt buộc:

- `NEXT_PUBLIC_SUPABASE_URL`
- `NEXT_PUBLIC_SUPABASE_ANON_KEY`

Các biến URL ứng dụng/auth là tùy chọn và được mô tả trong [.env.example](.env.example).

## Quality commands

```bash
npm test
npm run test:watch
npm run lint
npx tsc --noEmit
npm run build
npx supabase db lint
```

Test runner hiện tại là Vitest, chạy các unit/service tests trong repository. Project chưa có E2E browser harness, mobile automated tests hoặc multi-tab integration tests.

## Supabase local

Chỉ chạy các lệnh dưới đây với Supabase local/dev đã được xác định rõ:

```bash
npx supabase start
npx supabase db reset
npx supabase db lint
```

**Không chạy `npx supabase db reset` trên production.** Lệnh reset có thể xóa và tạo lại dữ liệu local/dev.

## Deployment order

Khi migration thay đổi database contract, thứ tự triển khai là:

```text
database migration
→ production client deploy
→ smoke test
```

Repository không giả định một CI/CD workflow cụ thể nếu workflow đó chưa được cấu hình trong source.

## Game sessions và pg_cron

Ván chơi bị bỏ dở (đóng tab, mất mạng) chỉ được chốt điểm và chuyển trạng thái khi `game_content.expire_sessions(100)` được gọi định kỳ. Migration đăng ký lịch này qua `pg_cron` (`cron.schedule('game-session-expiry', '5 seconds', ...)`) nếu extension đã cài tại thời điểm apply migration; nếu chưa, migration chỉ `raise notice` và không tự lên lịch. **Trước khi mở khu Game cho người dùng**, xác nhận `pg_cron` đã cài và job `game-session-expiry` tồn tại (`select * from cron.job where jobname='game-session-expiry'`), hoặc tự lên lịch gọi `select game_content.expire_sessions(100)` mỗi 5–10 giây bằng scheduler ngoài (ví dụ Supabase Edge Function cron). Thiếu bước này, ván bỏ dở sẽ treo vô hạn và không vào được lịch sử hay bảng xếp hạng tuần.

## SRS authority

SRS scheduling và review log được thực hiện atomically bởi Supabase RPC `submit_vocabulary_rating`. Client gửi vocabulary, rating và idempotency key; client không tự tính lại interval hoặc `next_review_at`. `success` và `already_processed` đều là mutation success, còn aggregate refresh là best-effort và không được rollback rating.

Chi tiết implementation hiện tại nằm trong [docs/SRS_TARGET_SPEC.md](docs/SRS_TARGET_SPEC.md).

## Media đề thi trên Cloudflare R2

App có thể đọc audio và ảnh từ bucket R2 riêng tư. Supabase vẫn lưu đề, đáp án và lịch sử. Mỗi lần phát, API xác nhận đề đã xuất bản và có tham chiếu đến file rồi mới ký URL đọc có thời hạn.

1. Tạo bucket **R2 Standard**. Điền bốn biến `TOEIC_R2_*` trong `.env.local` theo `.env.example`. Khóa dùng để upload cần quyền ghi bucket. Máy chủ chạy ứng dụng chỉ cần khóa đọc bucket và cấu hình Supabase server hiện có.
2. Với bộ ETS đã crawl, đặt `TOEIC_EXTERNAL_MEDIA_HOSTS=qfhmnlvgweznzcsoijyr.supabase.co,data.toeicmentors.com`. Danh sách này dùng để nhận diện tham chiếu cũ kể cả khi file được phát từ R2.
3. Chạy `npm run toeic:r2 -- "<data-ets>" "<media-ets>"` để kiểm kê. Thêm `--upload` để tải các file hiện có. Lệnh báo riêng đường dẫn còn thiếu, giữ nguyên object đã có cùng key và có thể chạy lại sau khi bổ sung file.
4. Khi đã xác minh các file cần dùng có trong bucket, đặt `TOEIC_MEDIA_STORAGE=r2` cho server và khởi động lại. Đề nhập mới qua `toeic:import` sẽ dùng object key. Đề cũ có URL được chuyển sang key khi đọc. Kiểm tra phát âm thanh, tải ảnh và chuyển đoạn trước khi bật ở production.

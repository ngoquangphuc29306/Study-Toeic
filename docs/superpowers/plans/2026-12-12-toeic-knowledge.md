# Kiến thức TOEIC — Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development (recommended) or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** Xuất bản đủ 42 bài Markdown thành thư viện TOEIC riêng, có quiz tại chỗ và đồng bộ đã đọc/yêu thích/vị trí đọc giữa thiết bị.

**Architecture:** Markdown trong repo là nguồn chính; build kiểm tra và sinh dữ liệu chỉ dùng trên server, route đã xác thực chỉ gửi bài cần đọc. Một bảng Supabase giữ state theo user/article ID; API và RPC patch độc lập từng nhóm trường, riêng vị trí có optimistic concurrency. Quiz chỉ có state trong memory.

**Tech Stack:** Next.js 15 App Router, React 19, TypeScript, Tailwind 4/Radix có sẵn, Supabase/PostgreSQL/RLS, Vitest/jsdom. Đề xuất thêm react-markdown, remark-gfm, yaml, unified, remark-parse; chưa cài trong giai đoạn lập plan.

**Spec:** [2026-12-12-toeic-knowledge-design.md](../specs/2026-12-12-toeic-knowledge-design.md).

## Global Constraints

- Xuất bản đủ 42 bài từ `docs/tai_lieu_toeic/` trong lần phát hành đầu.
- Có mục riêng “Kiến thức TOEIC” trong menu; chỉ người đăng nhập được truy cập.
- Người học tự bấm “Đánh dấu đã đọc”; hệ thống tự lưu vị trí đọc tiếp.
- Không lưu lịch sử điểm; lựa chọn/điểm quiz không ghi DB hoặc localStorage.
- Cập nhật bằng Markdown trong repo; không CMS/admin upload; không API trả phí mới.
- Script/mô tả tranh là ví dụ văn bản, không giả lập có audio/ảnh thực tế.
- Giữ ID bài/section ổn định, không lấy tên file làm khóa dữ liệu user.
- Chưa sửa code, cài dependency, apply migration, commit hay push khi mới lập plan.
- Không đưa thay đổi UI/skills/cache đang có vào commit của feature.
- Mẫu thị giác được chủ sản phẩm chốt: section 7 của spec. Thư viện theo r2, reader/mobile/dark theo r1 và quiz theo r2; không thiết kế lại hoặc đưa bảng mô phỏng vào sản phẩm.
- `references/` chỉ tham khảo UI chức năng; dùng design token/theme/component app thật, không thay toàn website bằng prototype. Section 8 spec ưu tiên hơn giá trị màu/font cụ thể trong ảnh. Không import runtime trực tiếp từ references.
- Spec phân biệt yêu cầu chủ sản phẩm với các quyết định kỹ thuật đề xuất; dùng spec làm nguồn hành vi khi thực thi.

## Review Focus

1. Đổi tài khoản trong khi autosave đang chạy: response/pending write A không được xuất hiện hoặc replay dưới B — Task 5/8.
2. Hai thiết bị đọc cùng bài: vị trí cũ không ghi đè bản mới âm thầm; favorite/read không bị autosave làm mất — Task 4/8.
3. Đổi tên file/heading/cập nhật bài: ID giữ nguyên, alias hoạt động; anchor mất phải fallback an toàn — Task 1/2/8.
4. HTML/định dạng bài tập lẫn trong Markdown: không mất bảng/script, không thực thi HTML/JSX, đáp án không lộ trong UI trước kiểm tra — Task 1/3/6.
5. Đăng xuất/truy cập trực tiếp/build standalone: không lộ bài qua public assets/API hoặc lỗi thiếu file nội dung — Task 2/5/7/10.

---

## A. Grounding và phạm vi

### Đã xác minh trong repo

- Nguồn hiện có: 42 file Markdown (~674 KB), nằm trực tiếp trong `docs/tai_lieu_toeic/`; 21 có frontmatter, 21 chưa.
- Các nhóm có bài tập chứa `<details>/<summary>`, đáp án inline, answer key cuối bài; có bảng, inline HTML, ký hiệu LaTeX đơn giản; chưa có media đi kèm.
- `components/Navbar.tsx`: shared sidebar/mobile drawer, `onNavigate`, active tab; bốn bottom tabs giữ nguyên.
- `features/games/components/GameChrome.tsx`: `onNavigate` đi qua xác nhận rời game; không bypass guard bằng router trực tiếp.
- `app/app/layout.tsx`: InvitationListener và LearningRolloutProvider, không có shared Navbar cho mọi route.
- `features/gamification/components/ProgressChrome.tsx` là ví dụ chrome; `app/app/progress/layout.tsx` có gate gamification nên KHÔNG dùng lại làm auth cho kiến thức.
- `lib/supabase/server.ts`, `lib/supabase/client.ts`, `lib/supabase/middleware.ts`: auth server/client hiện có.
- `supabase/migrations/20261206012000_toeic_saved_vocabulary.sql`: mẫu bảng owner-scoped và RLS; `supabase/tests/` có SQL verification.
- `vitest.config.mts`: test TS/TSX, jsdom opt-in, alias @, loại worktree `.claude/**`.
- `next.config.ts`: `output: standalone`; generator phải làm nội dung có mặt trong artifact, không phụ thuộc fs đọc docs ở runtime.
- `package.json`: chưa có dependency render Markdown chuyên dụng; build chưa chạy content validation; build bỏ qua ESLint nên lint phải chạy riêng.

### Chỉ là phương án tương lai, không thêm trong feature này

Panel kiến thức gắn từng câu/Part trong workspace; quiz lưu điểm; lộ trình cá nhân hóa; admin CMS; audio/ảnh mới; XP; realtime subscriptions.

## B. Cấu trúc file dự kiến

Tất cả đường dẫn “thêm” bên dưới là đề xuất mới; các file “sửa” đã tồn tại.

| Vị trí | Trách nhiệm |
|---|---|
| `docs/tai_lieu_toeic/*.md` (sửa) | Đủ 42 bài nguồn, metadata, section ID, quiz block, references |
| `docs/knowledge-authoring/README.md`, `article-template.md` (thêm) | Hướng dẫn tác giả và template, đặt ngoài thư mục corpus |
| `docs/knowledge-authoring/initial-42-manifest.json` (thêm) | Baseline 42 bài: source path + immutable ID + slug, không hạn chế bài 43 |
| `docs/knowledge-authoring/editorial-audit.md` (thêm) | 42 dòng kiểm duyệt và các thay đổi đáng kể, nguồn, media, quiz |
| `features/toeic-knowledge/types.ts` (thêm) | Contract metadata, section, quiz, state, mutation |
| `features/toeic-knowledge/content/{parseArticle,validateCatalog,searchCatalog}.ts` (thêm) | Parse/validate bài, catalog và search; có unit test lân cận |
| `features/toeic-knowledge/content/sectionAnchors.ts` (thêm) | Một quy tắc heading ID cho compiler/renderer, test lân cận |
| `scripts/{build-toeic-knowledge,check-toeic-knowledge}.ts` (thêm) | CLI sinh và kiểm tra corpus, không tự sửa nguồn |
| `features/toeic-knowledge/generated/catalog.json` (sinh tự động, không commit) | Index metadata + nội dung bài, chỉ import qua server module |
| `features/toeic-knowledge/server/{catalog,requireKnowledgeUser}.ts` (thêm) | server-only catalog và auth, có test |
| `features/toeic-knowledge/server/stateHandlers.ts` (thêm) | API handler injectable dependencies để test auth/state |
| `app/api/knowledge/state/route.ts` (thêm) | GET/POST, mỏng, không auth bằng user ID từ body |
| `features/toeic-knowledge/services/knowledgeStateService.ts` (thêm) | Client API typed, abort/error/conflict handling |
| `features/toeic-knowledge/hooks/{useKnowledgeState,useReadingPosition}.ts` (thêm) | Owner-safe state và autosave/restore, test jsdom |
| `features/toeic-knowledge/components/{KnowledgeChrome,KnowledgeLibrary,KnowledgeReader,KnowledgeMarkdown,KnowledgeQuiz}.tsx` (thêm) | Chrome, danh mục, bài đọc, Markdown và quiz; test lân cận |
| `features/toeic-knowledge/components/KnowledgeSelfCheck.tsx` (thêm) | Tự luận có nút xem gợi ý/bài mẫu, không tự chấm |
| `app/app/knowledge/{layout,page,loading,error}.tsx` (thêm) | Authenticated library và boundaries |
| `app/app/knowledge/[slug]/{page,not-found}.tsx` (thêm) | Trang bài; alias redirect; slug lạ/draft là 404 |
| `supabase/migrations/20261212010000_toeic_knowledge_user_state.sql` (thêm) | Bảng, RLS, index, RPC patch |
| `supabase/tests/toeic_knowledge_state_verification.sql` (thêm) | Owner/anon/cross-user/CAS/field preservation |
| `components/Navbar.tsx` (sửa) | Link standalone và active state knowledge |
| `package.json`, `package-lock.json`, `.gitignore` (sửa) | Dependencies, CLI hooks, ignore generated data |
| `tsconfig.json`, `vitest.config.mts`, `eslint.config.mjs` (sửa giới hạn) | Loại `references/**` khỏi app typecheck/test/lint; giữ file prototype làm tham khảo, không chuyển alias demo vào app |

Không chỉnh schema TOEIC questions/attempts, importer đề hoặc gamification để chứa bài học.

## C. Contract dùng chung

```ts
type KnowledgeAction =
  | { action: 'favorite'; articleId: string; value: boolean }
  | { action: 'read'; articleId: string; value: boolean; revision: number }
  | { action: 'position'; articleId: string; sectionId: string;
      revision: number; expectedPositionVersion: number };

type KnowledgeUserState = {
  articleId: string; isFavorite: boolean;
  readAt: string | null; readRevision: number | null;
  sectionId: string | null; positionRevision: number | null;
  positionVersion: number; positionSavedAt: string | null; updatedAt: string;
};
```

`KnowledgeArticleMeta`, `KnowledgeArticle`, `KnowledgeSection`, `KnowledgeQuizBlock`, `KnowledgeQuestion` có đúng trường trong spec. Compiled article gồm `{meta, blocks, toc}`; block là `{type:'markdown', markdown:string}`, `{type:'quiz', quiz:KnowledgeQuizBlock}` hoặc `{type:'self-check', id:string, promptMarkdown:string, solutionMarkdown:string}` đã validate. Không parse câu hỏi ở client bằng regex đoán cấu trúc từ lời văn.

API: `GET /api/knowledge/state` → `{ownerId, states: KnowledgeUserState[]}`; `POST` body `KnowledgeAction` → `{ownerId, state}`. 401 chưa auth; 400 sai contract/anchor/revision; 404 article không published; 409 position conflict `{ownerId,state}`; 503 lỗi DB có thể thử lại. GET/POST `Cache-Control: private, no-store`; write same-origin.

## D. Các task triển khai

### Task 1: Contract nội dung, parser và quy tắc heading

**Files:** thêm `types.ts`, `content/parseArticle.ts`, `content/sectionAnchors.ts`, `content/validateCatalog.ts` và các `*.test.ts` lân cận; sửa package dependencies/lockfile.

**Interfaces:** `parseKnowledgeArticle(source:string, sourcePath:string): KnowledgeArticle`; `validateKnowledgeCatalog(articles:KnowledgeArticle[]): void` (throw aggregate errors có file/line); `parseSectionHeading(text:string): {title:string,id:string}`. Quiz cấu trúc như spec.

- [ ] Viết test RED: `rejectsDuplicateArticleIds` (hai bài cùng id phải fail), `rejectsInvalidQuizAnswer` (answerId không thuộc option phải fail), `preservesSharedDialogueAndTable` (context/tables giữ nguyên), `retainsAnchorWhenHeadingTitleChanges` (cùng marker cho cùng anchor), `rejectsRawHtmlAndJsx` (script/iframe/details chưa chuyển đổi fail), `rejectsInvalidMetadataAndPrerequisiteCycles`.
- [ ] Chạy `npx vitest run features/toeic-knowledge/content`; xác nhận fail do chưa có parser/contract, không fail do thiếu môi trường unrelated.
- [ ] Thêm các dependency trong spec, kiểm tra tương thích React/Node; sử dụng YAML strict, giới hạn alias expansion và reject duplicate keys/custom tags. Markdown parse bằng AST unified/remark-parse/GFM; dùng chung heading rule với renderer. Không MDX/eval/raw HTML.
- [ ] Khoanh `references/**` khỏi TypeScript/Vitest/ESLint theo cấu hình hiện có; không quét CSS prototype bằng Tailwind và không import references trong app. Giữ fixtures production trong feature riêng, không chạy prototype tests như test app thật; ghi baseline trước/sau cấu hình để không che lỗi feature.
- [ ] Bổ sung test `acceptsVietnameseTitleAndUnicodeText`, `rejectsDuplicateOptionAndQuestionIds`, `rejectsBrokenAliasesAndLessonReferences`, `rejectsUnsafeUrls`. Chặn javascript/data/file URL, ảnh local phải có trong asset directory hợp lệ.
- [ ] Chạy lại test, expected PASS; commit `feat(knowledge): define validated markdown and quiz contracts`.

### Task 2: Content build pipeline và artifact standalone

**Files:** thêm scripts, `server/catalog.ts`, test catalog loader; sửa package scripts và `.gitignore`. Dữ liệu generated không commit.

**Interfaces:** `buildKnowledgeCatalog(rootDir:string): Promise<KnowledgeArticle[]>`; server exports `listPublishedKnowledgeArticles():KnowledgeArticleMeta[]`, `getKnowledgeArticle(slug:string): KnowledgeArticle|null`, `getKnowledgeArticleById(id:string):KnowledgeArticle|null`, `resolveKnowledgeSlug(slug:string):string|null`.

- [ ] Test RED bằng temporary corpus fixture: `includesOnlyPublished`, `adds43rdArticleWithoutCodeChange`, `failsBuildOnMalformedQuiz`, `resolvesOldSlugWithoutChangingArticleId`, `doesNotPublishTemplateOrDraft`.
- [ ] Chạy `npx vitest run features/toeic-knowledge/server/catalog.test.ts`; expected FAIL trước triển khai.
- [ ] Implement scanner chỉ dưới corpus root; reject symlink/traversal/outside-root; validate toàn bộ rồi atomically ghi generated JSON. `check` không ghi/sửa nguồn, `build` tạo artifact.
- [ ] Đề xuất scripts: `knowledge:check` → `node --experimental-strip-types scripts/check-toeic-knowledge.ts`; `knowledge:build` → `node --experimental-strip-types scripts/build-toeic-knowledge.ts`; `predev`/`prebuild` chạy check rồi build. CLI dùng relative imports có đuôi `.ts`, không phụ thuộc alias @ của Next. Đảm bảo tsc/test không fail khi generated chưa có: loader có fixture injection cho unit test; chạy generator trước typecheck/build ở clean checkout.
- [ ] Server module `import 'server-only'` và static import generated JSON để Next trace standalone; client components không import compiler/catalog toàn corpus. Không public JSON route/asset chứa bài/đáp án.
- [ ] Chạy fixture tests, tạo clean build kiểm tra sau Task 3; commit `feat(knowledge): generate server-side article catalog from markdown`.

### Task 3: Kiểm chứng, biên tập và chuyển đủ 42 bài

**Files:** sửa toàn bộ corpus theo nhóm; thêm manifest baseline, editorial audit, authoring guide/template. Không commit bản sao corpus trùng lặp vào app.

**Interfaces:** 42 `KnowledgeArticle` hợp lệ được Task 2 đọc; manifest mapping `sourcePath → id → slug`; audit có `articleId, changes, sources, checkedAt, quizCount, mediaNotes, reviewStatus`.

- [ ] Lưu baseline nguồn bằng commit riêng chỉ chứa 42 file nguyên bản khi bắt đầu thực thi; xác nhận không stage thay đổi khác. Tạo manifest 42 immutable IDs; danh sách file ban đầu là Appendix A.
- [ ] RED content gate `publishesAllInitial42Ids` (42/42 xuất hiện đúng một lần), `requiresVerifiedReferencesOnPublishedArticles`, `retainsIllustrationNoticeWithoutMedia`; dùng fixture để chứng minh lỗi bị bắt trước chuyển đổi.
- [ ] Rà soát theo nhóm: (a) grammar nền, (b) grammar chuyên sâu/bài chồng lấn, (c) Listening, (d) Reading/vocabulary, (e) tổng quan/lộ trình/S&W. Đọc toàn văn từng bài; check mọi đáp án và giải thích, số lượng câu, context; không chỉ parse metadata.
- [ ] Đối chiếu nguồn chính thức ETS/IIBC/IIG và British Council/Cambridge khi phù hợp; ghi URL/ngày kiểm chứng cho từng bài. Giá/lệ phí và quy trình thi không xác minh được thì bỏ con số chắc chắn hoặc dẫn nơi tra cứu chính thức; giữ bài và ghi lý do sửa. Không xuất bản thông tin chưa xác minh như thông tin chính thức.
- [ ] Bổ sung metadata/section IDs cho 42 bài. Các cặp chồng lấn (mệnh đề quan hệ, giới từ/liên từ, so sánh/đặc biệt) giữ riêng, chỉnh mô tả/tựa khi cần để phân biệt bài tổng quan và bài chuyên sâu; liên kết chéo.
- [ ] Chuyển trắc nghiệm có đáp án xác định sang fenced JSON `toeic-quiz`. Chuẩn hóa các answer key inline/ở cuối/details; giữ hội thoại/passage/bảng biểu trong context. Tự luận, gợi ý viết/nói, phân tích câu dùng `toeic-self-check` với `{id,promptMarkdown,solutionMarkdown}` và UI mở gợi ý, không chấm.
- [ ] Không tạo quiz cho đoạn không có câu hỏi; không bịa đáp án để đủ số. Thống kê trước/sau từng bài, giải thích rõ mọi câu bỏ/sửa; không để đáp án cũ còn hiển thị ngay cạnh quiz mới.
- [ ] Chuyển HTML/LaTeX đơn giản thành Markdown/Unicode; cảnh báo media ở mỗi nhóm cần thiết. Thêm nguồn thực sự kiểm chứng, không nhập nguyên bài của nguồn khác.
- [ ] Chạy `npm run knowledge:check`, `npm run knowledge:build`, content tests; expected 42 published, 0 duplicate/missing ID, 0 quiz invalid. Audit đủ 42 dòng đã review. Commit theo nhóm nội dung để review được.

### Task 4: DB owner-scoped, RLS và patch nguyên tử

**Files:** migration và SQL verification như bảng file. Tên migration là đề xuất; kiểm tra collision/timestamp mới nhất trước thực thi.

**Interfaces:** bảng đúng spec; RPC `patch_toeic_knowledge_state(p_article_id text,p_action text,p_value boolean DEFAULT NULL,p_revision integer DEFAULT NULL,p_section_id text DEFAULT NULL,p_expected_position_version bigint DEFAULT NULL) RETURNS jsonb` → `{status:'ok'|'conflict',state}`; auth error qua SQL exception. `user_id` luôn `auth.uid()`.

- [ ] Viết SQL assertions RED: anon không select/patch; A không thấy/sửa/chèn owner B; favorite/read/position được cập nhật độc lập; manual unread không mất favorite/anchor; invalid enum/bounds bị reject.
- [ ] Chạy trên Supabase test/local độc lập, không DB production; xác nhận fail trước migration.
- [ ] Tạo bảng theo spec, PK và index `(user_id, position_saved_at DESC)`; read_at/read_revision nullable đồng bộ; position version tăng chỉ khi position được lưu. Timestamp lấy server time.
- [ ] RPC SECURITY INVOKER, search_path cố định; RLS đúng owner; grant SELECT/INSERT/UPDATE authenticated, không anon/PUBLIC execution. Atomic insert-if-absent + row lock, patch chỉ trường của action. Nếu expected version sai trả conflict, không đổi anchor/version/favorite/read. Bản ghi đầu position expected=0.
- [ ] Test concurrency hai connection: hai position từ version 0 chỉ một thành công, một conflict; favorite cùng lúc position đều được giữ; rollback migration thử trong DB local và baseline dữ liệu còn nguyên.
- [ ] Chạy toàn bộ SQL verification liên quan, expected PASS; commit `feat(knowledge): persist private reading state with conflict protection`. Ghi điều kiện migration phải có trước frontend phát hành.

### Task 5: API xác thực và client state service

**Files:** thêm `server/requireKnowledgeUser.ts`, `server/stateHandlers.ts`, API route, `services/knowledgeStateService.ts`, test lân cận.

**Interfaces:** `requireKnowledgeUser():Promise<{id:string}>`; handlers nhận injectable auth/catalog/DB dependencies; client `loadKnowledgeState(signal?:AbortSignal):Promise<{ownerId:string;states:KnowledgeUserState[]}>`, `patchKnowledgeState(action:KnowledgeAction,signal?:AbortSignal):Promise<{ownerId:string;state:KnowledgeUserState}>`; conflict typed error chứa current state.

- [ ] RED handler tests: `rejectsUnauthenticated`, `ignoresNoClientOwnerId` (body có userId phải 400), `rejectsUnknownDraftArticleAndAnchor`, `returnsPositionConflict409`, `neverCachesUserState`, `preservesDbStateOnFailure`.
- [ ] Chạy `npx vitest run features/toeic-knowledge/server features/toeic-knowledge/services`; expected fail rồi triển khai GET/POST contract tại section C, giới hạn body 8 KB; POST origin phải khớp request origin, mutation không qua GET.
- [ ] GET dùng RLS session client và chỉ trả article published, không N+1; response owner ID phải tương ứng người gọi. POST validate metadata revision/anchor trên server rồi gọi RPC; không dùng service role bypass owner policy.
- [ ] Service có AbortSignal, parse shape nghiêm, phân biệt 401/409/503; không lưu state vào shared module singleton cross-user. Auth expiry không tự retry dưới tài khoản khác.
- [ ] Run tests PASS; commit `feat(knowledge): expose authenticated article state API`.

### Task 6: Renderer bài học và quiz không lưu điểm

**Files:** thêm `KnowledgeMarkdown.tsx`, `KnowledgeQuiz.tsx`, `KnowledgeSelfCheck.tsx`, tests jsdom lân cận.

**Interfaces:** `KnowledgeMarkdown({markdown:string})`; `KnowledgeQuiz({block:KnowledgeQuizBlock})`; `KnowledgeSelfCheck({id,promptMarkdown,solutionMarkdown})`. Renderer dùng cùng sectionAnchors với compiler.

- [ ] RED UI tests: `requiresSelectionBeforeCheck`, `hidesAnswerUntilChecked`, `locksCheckedQuestionUntilReset`, `resetsQuestionAndGroup`, `keepsSharedContextForAllQuestions`, `neverPersistsAnswers`, `supportsThreeOptionsForPart2`, `selfCheckDoesNotPretendToGradeWriting`.
- [ ] Implement Markdown component mappings cho headings, tables, code, links, blockquote; không raw HTML. Table wrapper overflow-x-auto; link external an toàn; anchor offset dưới header; không render một H1 thứ hai từ body.
- [ ] Quiz chọn bằng radio accessible, button disabled khi chưa chọn, phản hồi bằng chữ và icon chứ không chỉ màu. Sau kiểm tra hiện đáp án/giải thích, khóa đáp án đến khi “Làm lại”; không tự chuyển câu/focus bất ngờ. Reset cùng nhóm không ảnh hưởng đã đọc/yêu thích.
- [ ] Đối chiếu `r2-desktop-reader-quiz.png` và `r1-desktop-dark-quiz.png`: option từng hàng, nhãn A/B/C/D, lời giải đóng khung và self-check mở/ẩn gợi ý/bài mẫu. Nếu có textarea nháp thì ghi rõ không lưu, không thêm persistence ngoài phạm vi.
- [ ] Tham khảo `references/components/ArticleExercises.tsx` và `SyncStatusControl.tsx`, chuyển màu sang token theo section 8 spec; đồng bộ thật thay simulated sync. Không chép wrapper/theme/storage prototype.
- [ ] Test keyboard/screen-reader semantics, đáp án hidden không còn trong accessibility tree trước submit, long text/mobile, dark/light, context Markdown không lồng quiz vô hạn.
- [ ] Run `npx vitest run features/toeic-knowledge/components/KnowledgeQuiz.test.tsx features/toeic-knowledge/components/KnowledgeMarkdown.test.tsx features/toeic-knowledge/components/KnowledgeSelfCheck.test.tsx`; expected PASS. Commit `feat(knowledge): render lessons and inline practice quizzes`.

### Task 7: Routes, thư viện, bài đọc và menu

**Files:** thêm knowledge routes/layout/boundaries, `KnowledgeChrome.tsx`, `KnowledgeLibrary.tsx`, `KnowledgeReader.tsx`, `content/searchCatalog.ts` và tests; sửa `components/Navbar.tsx`/tests liên quan.

**Interfaces:** Chrome nhận `userId,children`; Library nhận `articles:KnowledgeArticleMeta[]`; Reader nhận `article:KnowledgeArticle,userId:string`. State lấy Task 8; khi test Task 7 dùng injectable stub. `filterKnowledgeArticles(articles,query,filters):KnowledgeArticleMeta[]`.

- [ ] RED tests: `guestCannotReadDirectLesson`, `draftAndUnknownSlug404`, `oldSlugRedirects`, `searchMatchesVietnameseWithoutDiacritics`, `filtersCombineCategoryPartFavoriteRead`, `all42AreReachable`, `knowledgeLinkUsesGameLeaveGuard`, `knowledgeLinkExistsInMobileDrawer`.
- [ ] Server layout verify user; page verify published before render; no public full-content endpoint. Alias redirect chỉ sang slug nội bộ đã validate. Auth fetch/session changes không dùng gamification gate.
- [ ] Navbar thêm item standalone dùng goPath/onNavigate, `activeTab` cho phép `'knowledge'` nhưng không thêm vào NavbarTab SPA routing union; do đó không phải sửa hàng loạt setActiveTab callbacks. Giữ bốn bottom tabs. Test menu từ dashboard/account/progress/game; direct link trong game luôn qua leave guard.
- [ ] Library có search, category, nhóm phần thi L&R/S&W/kiến thức chung, favorite/read; Part 1–7 chỉ dùng cho L&R, S&W phân biệt qua exam/skills. Default `order` rồi title natural, không xếp phụ thuộc state load; pagination không cần cho 42 bài, không tải toàn văn để search. Các filter lưu URL query để refresh/back giữ lựa chọn. Test các nhóm S&W không bị map nhầm vào Part 1–7.
- [ ] Bám mẫu đã chốt: danh sách chia hàng desktop, card gọn trên mobile; Đọc tiếp, search/dropdowns và segmented counts theo ảnh r2; reader/TOC/metadata/nút tác vụ theo r1. Bảo quản bản tham chiếu ảnh bền vững khi triển khai; đối chiếu tỷ lệ typography từ prototype nhưng kế thừa font và design token app thật. Không thêm mock controls/dev badge vào app.
- [ ] Mã prototype đã có trong `references/components/LibraryView.tsx`, `ArticleReaderView.tsx`, `ArticleExercises.tsx`; giữ bố cục/tương tác, nhưng font kế thừa app và style đổi sang semantic token. Không sử dụng `AppShell`/`KnowledgeWorkspace` để thay Navbar/root layout. Không sửa palette/theme toàn cục, không tạo theme provider hoặc theme storage key thứ hai.
- [ ] Reader desktop: nội dung đọc dễ theo dõi + TOC sticky; mobile TOC thu gọn. Có nút yêu thích/đã đọc riêng, bài liên quan, nhãn cập nhật, nguồn. Render đủ 42 trang, ghi rõ ví dụ thiếu media; không CTA vào luyện S&W chưa có.
- [ ] Loading/error/empty states phân biệt không có kết quả với DB lỗi, draft và tài khoản hết phiên. Bài vẫn đọc được nếu state API lỗi, nhưng không báo đồng bộ thành công giả.
- [ ] Run route/library/menu tests PASS, commit `feat(knowledge): add authenticated library and navigation`.

### Task 8: Đồng bộ đã đọc, yêu thích và đọc tiếp

**Files:** thêm hooks và tests; kết nối Reader/Library. Có thể thêm `services/readingPositionController.ts` thuần để test timer/request ordering tách khỏi hook.

**Interfaces:** `useKnowledgeState(ownerId:string)` trả `{states,loading,error,setFavorite(articleId,value),setRead(articleId,value,revision),savePosition(action),refresh()}`. `useReadingPosition({ownerId,articleId,articleRevision,toc,state,savePosition})` quản lý observer/restore/dirty/pending/conflict.

- [ ] RED tests: manual read on/off là đường duy nhất đổi readAt; scroll 100% và đúng mọi quiz không đánh dấu read. Favorite failure giữ thông báo retry và state authoritative, không “thành công” giả.
- [ ] RED timer tests: mục đổi debounce 1.5s, throttle tối đa 1 request/10s, không ghi mục không đổi/hidden tab; mount/restore không ghi đè position đã lưu; flush khi đổi route/tab nếu dirty; cleanup bỏ listener/timer đúng owner.
- [ ] RED restore tests: ưu tiên hash hợp lệ > DB section, restore một lần sau layout; anchor mất về đầu và thông báo; đổi font/resize/focus không tự kéo người đang đọc; rename bài không mất state theo ID.
- [ ] RED concurrency/identity tests: slow response A sau switch B bị bỏ; request aborted không replay; position409 không retry overwrite tự động; favorite/read không bị response position cũ ghi đè; user phải chủ động chọn “Lưu vị trí hiện tại” mới ghi bản local sau conflict.
- [ ] Implement IntersectionObserver xác định mục theo header offset, passive event/timer, fallback browser không hỗ trợ observer; refetch on focus/online nhưng không auto-scroll. Serialize mutations cùng action/article; merge field-specific responses theo generation hiện tại. Không dùng beforeunload network completion như đảm bảo duy nhất.
- [ ] Hiển thị “Đang lưu”, “Đã đồng bộ”, “Chưa đồng bộ — thử lại” rõ; chỉ hiện saved khi server ACK. Có thể bỏ đánh dấu đã đọc. Revision bài mới hiển thị updated, giữ favorite/read cũ; bấm read lại ghi readRevision mới.
- [ ] Run hook/controller tests PASS; chạy lại API/component tests; commit `feat(knowledge): sync favorites read flags and reading position`.

### Task 9: Quy trình tác giả và bảo trì nội dung

**Files:** hoàn thiện `docs/knowledge-authoring/README.md`, `article-template.md`, audit; thêm link trong `docs/README.md` (đã có).

- [ ] Viết hướng dẫn đầy đủ: copy template ngoài corpus, đặt ID/slug mới, heading IDs, category/Part S&W khác L&R, references, quiz JSON/shared context, preview local, `knowledge:check`, chuyển draft→published, build và deploy.
- [ ] Quy tắc sửa: typo không đổi ID; đổi tên file không đổi ID/slug; đổi slug thêm alias; thay nội dung lớn tăng revision; không đổi section ID chỉ vì đổi chữ heading; xóa bài để draft trước và không xóa state DB tùy tiện.
- [ ] Chạy bài test onboarding tác giả: thêm bài thứ 43 tạm bằng template → check/build/render vào fixture → sửa title/move file giữ ID → state cũ vẫn map đúng. Xóa fixture khỏi corpus trước release; bản đầu vẫn đúng 42 published.
- [ ] Chốt audit 42/42, ghi các chỉnh sửa chuyên môn đáng kể với before/after và nguồn; không claim “đã kiểm chứng” nếu mới đọc qua. Commit `docs(knowledge): document authoring and editorial changes`.

### Task 10: Nghiệm thu tích hợp và chuẩn bị phát hành

**Files:** thêm `docs/knowledge-authoring/release-verification.md`; chỉ sửa lỗi trong phạm vi feature nếu phát hiện. Không deploy/merge khi chưa có yêu cầu tương ứng.

- [ ] `npm run knowledge:check && npm run knowledge:build` (trong PowerShell có thể chạy từng lệnh); expected đủ 42 published/0 lỗi. Soát audit và mọi link related/prerequisite/alias.
- [ ] `npx vitest run features/toeic-knowledge --maxWorkers=2`; expected 0 failures. Tests API dùng auth/DB injected mock, không phụ thuộc secret môi trường thật.
- [ ] Chạy SQL verification trên local/test DB đã migrate; expected owner A/B/anon, CAS, field preservation PASS. Không reset hoặc apply thử lên production.
- [ ] Chạy tests Navbar/navigation/GameChrome đã có và thêm regression link knowledge; `npm test -- --maxWorkers=2` toàn kho, thu exit code và log. Nếu có lỗi cũ thì tái hiện trên baseline riêng, báo rõ, không gọi toàn suite PASS.
- [ ] `npx eslint` các file app/component/features/scripts đã thêm/sửa; `npm run knowledge:build` rồi `npx tsc --noEmit --incremental false`; expected 0 code errors. Cảnh báo repo có sẵn ghi riêng.
- [ ] Tạm dừng local dev trước `npm run build` vì dùng chung `.next`; không build song song dev cùng checkout. Expected build exit 0, route knowledge có trong output.
- [ ] Smoke standalone từ artifact riêng với static/public assets đúng cách; corpus không còn ở runtime fixture vẫn đọc bài được; signed-out không nhận content; network bundle không chứa corpus 42 bài hoặc state user khác.
- [ ] Browser desktop 1440px, mobile 390px và 320px, light/dark, keyboard: menu, search/filter/back, TOC/table overflow, select/check/reset, tự luận, bài liên quan. Kiểm tra đại diện mỗi format và duyệt tự động route cho toàn bộ 42 bài.
- [ ] Chụp và đối chiếu thị giác với chín ảnh đã chốt ở section 7 spec: thư viện desktop/mobile, reader desktop/mobile, quiz và self-check dark mode, dropdown chủ đề/phần thi. Nêu mọi khác biệt cần thiết; không chấp nhận tự chuyển list thành grid hoặc tạo sidebar copy khác app. Kiểm tra × Đọc tiếp chỉ ẩn UI phiên hiện tại, không xóa tiến độ; counts và trạng thái sync là dữ liệu thật.
- [ ] Regression phạm vi: không runtime import references, không raw hex từ prototype trong feature, không thêm CSS global/font/theme mới; dark mode sử dụng `data-theme` và ThemeToggle sẵn có. Đối chiếu dashboard/flashcard/game/account trước–sau để chứng minh không đổi giao diện toàn site; khác biệt màu so với ảnh được chấp nhận khi đó là token chuẩn hiện có.
- [ ] Hai browser/device cùng account: favorite/read đồng bộ sau open/focus; vị trí restore đúng; conflict position không overwrite âm thầm. Hai account khác nhau không nhìn state nhau. Logout/login lúc pending, network offline/retry đều đúng spec.
- [ ] Release checklist: migration trước frontend; rollback frontend không xóa bảng/state; content changes qua Git; sửa lỗi schema theo migration bù không destructive reset. Lưu command/output/commit/test DB/browser evidence trong report.
- [ ] Sau được phép phát hành: chỉ stage feature files, build artifact không commit; lập commit/PR theo workflow được người dùng chọn. Việc apply DB production, push/merge/deploy là bước riêng cần authorization ở lúc thực thi.

## E. Thứ tự, công sức và các mốc review

| Mốc | Tasks | Điều kiện đi tiếp | Ước tính |
|---|---|---|---|
| Contract + pipeline | 1–2 | Fixture parse/build, format chốt rõ | 1.5–2.5 ngày dev |
| Chuẩn hóa nội dung | 3 | 42/42 bài + audit + quiz hợp lệ | 4–7 ngày biên tập/kiểm chứng |
| Persistence + API | 4–5 | RLS, CAS, API contract qua test | 2–3 ngày dev |
| Trải nghiệm và sync | 6–8 | Library/reader/quiz/state hoạt động trọn vẹn | 3–5 ngày dev |
| Tác giả + nghiệm thu | 9–10 | Bài 43 không sửa code, build và hai thiết bị qua kiểm tra | 1.5–2.5 ngày |

Ước tính một người thực hiện tuần tự: khoảng 12–20 ngày làm việc, tùy mức phải sửa 42 bài. Đây là full scope đã chọn, không còn MVP 3–6 bài của trao đổi trước. Có thể review 2–3 bài chuyển đổi đầu để chỉnh template trước khi làm tiếp 39–40 bài; đây là kiểm tra nội bộ, không giảm số bài phát hành.

Không yêu cầu nhiều agent chạy song song. Nếu người dùng chọn tự thực hiện trong phiên, dùng executing-plans; nếu chọn ủy quyền theo task, dùng subagent-driven-development theo yêu cầu đó. Plan hiện tại chưa cho phép triển khai.

## F. Tự kiểm tra plan trước bàn giao

- [x] Đủ 42 bài và quy trình thêm bài mới không code change: Tasks 2/3/9/10.
- [x] Auth và menu riêng, không phụ thuộc gate gamification, không bypass leave guard: Tasks 5/7.
- [x] Quiz tạm thời, self-check tự luận và minh họa thiếu media: Tasks 3/6.
- [x] Read manual + favorite + resume đa thiết bị, concurrency và đổi owner: Tasks 4/5/8.
- [x] Markdown/ID/slug/anchor contracts cùng tên xuyên tasks; compiler server-only và standalone: Tasks 1/2/7/10.
- [x] Có bước RED/GREEN cho behavior quan trọng và SQL verification thật cho RLS/CAS; có giới hạn claims về test cũ.
- [x] Chưa viết code/cài dependency/chỉnh corpus/apply migration; tài liệu này là đề xuất để review.

## Appendix A. Danh sách 42 file nguồn phải có trang published

Danh sách dưới sẽ được điền từ inventory thư mục tại lúc lập plan; task 3 phải gán ID ổn định cho từng file và giữ đủ trang, không coi các bài gần tên là bản thay thế để tự xóa.

1. `bi-dong-dieu-kien-gia-dinh-cau-khien.md`
2. `cach-tinh-diem-va-le-phi-thi-toeic.md`
3. `cau-dieu-kien-gia-dinh-dao-ngu-va-cau-truc-dac-biet.md`
4. `cau-so-sanh-toeic-part-5.md`
5. `cau-so-sanh-va-cau-truc-nang-cao.md`
6. `cau-truc-cau-co-ban-va-tu-loai.md`
7. `cau-truc-chuc-nang-va-trang-tu-part-5.md`
8. `cau-truc-de-thi-toeic.md`
9. `chien-luoc-tong-quan-va-quan-ly-thoi-gian-reading.md`
10. `cum-dong-tu-va-cap-tu-de-nham-part-5.md`
11. `dai-tu-va-tinh-tu-so-huu.md`
12. `dang-thuc-dong-tu-va-hoa-hop-chu-vi.md`
13. `danh-tu-trong-toeic.md`
14. `gioi-tu-toeic-part-5.md`
15. `gioi-tu-va-lien-tu.md`
16. `he-thong-thi-dong-tu-toeic.md`
17. `hoc-toeic-theo-doi-tuong-va-lech-diem.md`
18. `ky-nang-viet-email-va-giao-tiep-cong-so.md`
19. `lien-tu-va-phan-biet-gioi-tu-toeic.md`
20. `lo-trinh-30-ngay-va-cap-toc-1-thang.md`
21. `lo-trinh-theo-moc-diem-450-den-990.md`
22. `lo-trinh-toeic-3-thang-va-6-thang.md`
23. `mao-tu-va-luong-tu-toeic-part-5.md`
24. `menh-de-quan-he-va-rut-gon-toeic.md`
25. `menh-de-quan-he-va-rut-gon.md`
26. `nen-tang-phat-am-ipa-va-giong-doc.md`
27. `part-1-mo-ta-tranh.md`
28. `part-2-hoi-dap.md`
29. `part-3-hoi-thoai-ngan.md`
30. `part-4-bai-noi-ngan.md`
31. `part-5-va-part-6-chien-luoc-va-cau-chen-cau.md`
32. `part-7-ky-thuat-doc-va-dang-cau-hoi.md`
33. `part-7-xu-ly-theo-loai-van-ban.md`
34. `phan-biet-cap-tu-de-nham-nhom-danh-tinh-trang.md`
35. `phan-biet-cap-tu-de-nham-nhom-dong-tu.md`
36. `phuong-phap-ghi-nho-va-quan-ly-viec-hoc.md`
37. `phuong-phap-hoc-tu-vung-va-tu-vung-nen.md`
38. `phuong-phap-luyen-nghe-toeic-toan-dien.md`
39. `review-sach-va-cach-chua-de-toeic.md`
40. `tinh-tu-va-trang-tu.md`
41. `toeic-writing-cau-phuc-va-loi-ngu-phap.md`
42. `tong-quan-lo-trinh-speaking-writing.md`

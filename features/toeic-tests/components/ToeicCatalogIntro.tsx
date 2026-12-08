import { ClipboardCheck } from 'lucide-react';

// Shared static content can paint before the catalog's interactive code/data.
export function ToeicCatalogIntro() {
  return (
    <section className="relative overflow-hidden rounded-3xl border border-pink-200 bg-white p-5 shadow-[0_10px_28px_rgba(236,72,153,0.11)] sm:p-7">
      <div className="absolute -right-14 -top-14 h-40 w-40 rounded-full bg-pink-100/70 blur-2xl" aria-hidden="true" />
      <div className="relative flex flex-col gap-5 sm:flex-row sm:items-center sm:justify-between">
        <div className="max-w-2xl space-y-3">
          <span className="inline-flex items-center gap-2 rounded-full border border-pink-200 bg-pink-50 px-3 py-1 text-xs font-bold text-pink-700"><ClipboardCheck className="h-3.5 w-3.5" aria-hidden="true" />Đề thi TOEIC mô phỏng sát đề thi thật</span>
          <div><h1 className="text-2xl font-extrabold tracking-tight text-slate-900 sm:text-4xl">Luyện đề thi <span className="text-pink-600">TOEIC</span> thực tế</h1><p className="mt-3 max-w-xl text-sm leading-6 text-slate-600">Làm bài theo attempt được lưu trên server, tiếp tục ở mọi thiết bị và xem lại lời giải đúng lúc được cấp quyền.</p></div>
        </div>
        <div className="flex h-20 w-20 shrink-0 items-center justify-center rounded-2xl bg-gradient-to-br from-pink-500 to-rose-600 p-0.5 shadow-md shadow-pink-200"><div className="flex h-full w-full items-center justify-center rounded-[14px] bg-white"><ClipboardCheck className="h-9 w-9 text-pink-600" aria-hidden="true" /></div></div>
      </div>
    </section>
  );
}

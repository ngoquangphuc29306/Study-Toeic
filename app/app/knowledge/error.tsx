'use client';
export default function ErrorPage({reset}:{reset:()=>void}){return <div role="alert" className="p-8 text-ink"><h2 className="text-xl font-bold">Chưa thể tải thư viện</h2><p className="mt-2 text-ink-2">Vui lòng thử lại. Trạng thái đã lưu của bạn vẫn được giữ.</p><button onClick={reset} className="mt-4 rounded-lg bg-accent px-4 py-2 text-on-accent">Thử lại</button></div>;}

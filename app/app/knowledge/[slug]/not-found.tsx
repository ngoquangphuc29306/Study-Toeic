import Link from 'next/link';
export default function NotFound(){return <div className="p-8 text-ink"><h1 className="text-xl font-bold">Không tìm thấy bài học</h1><p className="mt-2 text-ink-2">Bài chưa được xuất bản hoặc đường dẫn đã thay đổi.</p><Link href="/app/knowledge" className="mt-4 inline-block text-accent-text underline">Quay lại thư viện</Link></div>;}

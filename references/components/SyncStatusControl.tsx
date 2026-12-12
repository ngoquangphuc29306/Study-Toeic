'use client';

import { CheckCircle2, CloudOff, Loader2, RefreshCw } from 'lucide-react';
import { SyncStatus } from '@/lib/knowledge-types';

interface SyncStatusControlProps {
  status: SyncStatus;
  onRetry: () => void;
}

export default function SyncStatusControl({
  status,
  onRetry,
}: SyncStatusControlProps) {
  if (status === 'saving') {
    return (
      <div
        role="status"
        aria-live="polite"
        className="inline-flex items-center gap-1.5 text-xs font-medium text-[#6B625B] dark:text-[#A89F98] whitespace-nowrap shrink-0"
      >
        <Loader2 className="h-3.5 w-3.5 animate-spin text-[#C84B6E] dark:text-[#E87A9A]" aria-hidden="true" />
        <span>Đang lưu...</span>
      </div>
    );
  }

  if (status === 'error') {
    return (
      <button
        type="button"
        onClick={onRetry}
        className="inline-flex items-center gap-1.5 rounded-lg border border-[#F3C5C5] bg-[#FEF2F2] px-2.5 py-1.5 text-xs font-medium text-[#B91C1C] transition-colors hover:bg-[#FDE4E4] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#C84B6E] dark:border-[#5C2626] dark:bg-[#2B1616] dark:text-[#FCA5A5] dark:hover:bg-[#3A1D1D] whitespace-nowrap shrink-0"
      >
        <CloudOff className="h-3.5 w-3.5 shrink-0" aria-hidden="true" />
        <span>Chưa đồng bộ — thử lại</span>
        <RefreshCw className="h-3 w-3 shrink-0" aria-hidden="true" />
      </button>
    );
  }

  return (
    <div
      role="status"
      aria-live="polite"
      title="Trạng thái đồng bộ mô phỏng — thao tác được lưu cục bộ trên trình duyệt"
      className="inline-flex items-center gap-1.5 text-xs text-[#5C544E] dark:text-[#A89F98] whitespace-nowrap shrink-0"
    >
      <CheckCircle2 className="h-3.5 w-3.5 text-[#15803D] dark:text-[#4ADE80]" aria-hidden="true" />
      <span>Đã đồng bộ</span>
    </div>
  );
}

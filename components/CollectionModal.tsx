'use client';

import React, { useState, useEffect } from 'react';
import { X, FolderPlus } from 'lucide-react';
import { Collection, Topic } from '../lib/types';

type CreateMode = 'collection' | 'section';

interface CollectionModalProps {
  isOpen: boolean;
  onClose: () => void;
  mode: CreateMode;
  collections: Collection[];
  defaultCollectionId?: string;
  onAddCollection: (col: Omit<Collection, 'id'>) => Promise<Collection>;
  onAddTopic: (topic: Omit<Topic, 'id'>) => Promise<Topic>;
}

const DEFAULT_COLLECTION_ICON = 'FolderKanban';
const DEFAULT_TOPIC_ICON = 'BookOpen';

export const CollectionModal: React.FC<CollectionModalProps> = ({
  isOpen,
  onClose,
  mode,
  collections,
  defaultCollectionId,
  onAddCollection,
  onAddTopic,
}) => {
  // Collection form state
  const [colTitle, setColTitle] = useState('');
  const [colDesc, setColDesc] = useState('');

  // Section form state
  const [secTitle, setSecTitle] = useState('');
  const [secDesc, setSecDesc] = useState('');
  const [secCategory, setSecCategory] = useState('Business');

  const [isSubmitting, setIsSubmitting] = useState(false);
  const [error, setError] = useState<string | null>(null);

  // Derive effective collection ID from props
  const effectiveColId = defaultCollectionId || collections[0]?.id || '';

  // Reset form when modal opens
  useEffect(() => {
    if (isOpen) {
      // Form will be reset in next useEffect based on mode
    }
  }, [isOpen, mode, defaultCollectionId]);

  // ESC key handler
  useEffect(() => {
    const handleEsc = (e: KeyboardEvent) => {
      if (e.key === 'Escape') {
        onClose();
      }
    };
    window.addEventListener('keydown', handleEsc);
    return () => window.removeEventListener('keydown', handleEsc);
  }, [onClose]);

  if (!isOpen) return null;

  const handleCollectionSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!colTitle.trim()) {
      setError('Vui lòng nhập tên bộ sưu tập');
      return;
    }

    setIsSubmitting(true);
    setError(null);
    try {
      await onAddCollection({
        title: colTitle.trim(),
        description: colDesc.trim() || 'Bộ sưu tập từ vựng tùy chỉnh',
        icon: DEFAULT_COLLECTION_ICON,
      });
      setColTitle('');
      setColDesc('');
      onClose();
    } catch (err) {
      console.error(err);
      setError('Đã có lỗi xảy ra khi tạo bộ sưu tập');
    } finally {
      setIsSubmitting(false);
    }
  };

  const handleSectionSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!secTitle.trim()) {
      setError('Vui lòng nhập tên Section / Bài học');
      return;
    }
    if (!effectiveColId) {
      setError('Vui lòng chọn hoặc tạo ít nhất 1 Bộ Sưu Tập trước');
      return;
    }

    setIsSubmitting(true);
    setError(null);
    try {
      await onAddTopic({
        collection_id: effectiveColId,
        title: secTitle.trim(),
        description: secDesc.trim() || 'Section bài học từ vựng mới',
        category: secCategory,
        icon: DEFAULT_TOPIC_ICON,
      });
      setSecTitle('');
      setSecDesc('');
      onClose();
    } catch (err) {
      console.error(err);
      setError('Đã có lỗi xảy ra khi tạo Section bài học');
    } finally {
      setIsSubmitting(false);
    }
  };

  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center p-3 sm:p-4 bg-black/40 backdrop-blur-xs animate-fadeIn"
      onClick={onClose}
    >
      <div
        className="relative w-full max-w-lg max-h-[90dvh] overflow-y-auto bg-surface rounded-[20px] sm:rounded-[32px] border border-line shadow-2xl p-4 sm:p-6 lg:p-8 space-y-4 sm:space-y-6"
        onClick={(e) => e.stopPropagation()}
        role="dialog"
        aria-modal="true"
        aria-labelledby="collection-modal-title"
      >
        {/* Header */}
        <div className="flex items-center justify-between pb-3 border-b border-line">
          <div className="flex items-center gap-3">
            <div className="w-10 h-10 rounded-2xl bg-tint border border-line flex items-center justify-center text-accent-text">
              <FolderPlus className="w-5 h-5" />
            </div>
            <div>
              <h3 id="collection-modal-title" className="text-lg sm:text-xl font-extrabold text-ink">
                {mode === 'collection' ? 'Tạo Bộ Sưu Tập' : 'Tạo Section Bài Học'}
              </h3>
              <p className="text-xs text-ink-2">
                {mode === 'collection'
                  ? 'Tạo bộ sưu tập từ vựng mới'
                  : 'Tạo section bài học mới'}
              </p>
            </div>
          </div>

          <button
            onClick={onClose}
            aria-label="Đóng"
            className="p-2 sm:p-2.5 rounded-full bg-tint hover:bg-tint-2 text-ink-2 hover:text-accent-text transition-colors cursor-pointer"
          >
            <X className="w-5 h-5" />
          </button>
        </div>

        {error && (
          <div className="p-3 bg-rose-bg border border-rose-fg/30 text-rose-fg rounded-xl text-xs font-bold" role="alert">
            {error}
          </div>
        )}

        {/* Form: Collection */}
        {mode === 'collection' && (
          <form onSubmit={handleCollectionSubmit} className="space-y-4 text-xs font-bold">
            <div>
              <label htmlFor="collection-title" className="block text-ink-2 mb-1">
                Tên Bộ Sưu Tập <span className="text-accent-text">*</span>
              </label>
              <input
                id="collection-title"
                type="text"
                required
                placeholder="Ví dụ: TOEIC 800+ Master, Tiếng Anh Giao Tiếp..."
                value={colTitle}
                onChange={(e) => setColTitle(e.target.value)}
                className="w-full p-2.5 sm:p-3 bg-canvas border border-line rounded-2xl text-base sm:text-sm text-ink focus:outline-none focus:ring-2 focus:ring-accent"
              />
            </div>

            <div>
              <label htmlFor="collection-desc" className="block text-ink-2 mb-1">Mô tả bộ sưu tập</label>
              <textarea
                id="collection-desc"
                rows={2}
                placeholder="Mô tả mục tiêu học tập hoặc chủ đề chính..."
                value={colDesc}
                onChange={(e) => setColDesc(e.target.value)}
                className="w-full p-2.5 sm:p-3 bg-canvas border border-line rounded-2xl text-base sm:text-sm text-ink focus:outline-none focus:ring-2 focus:ring-accent resize-none"
              />
            </div>

            <div className="pt-2 flex flex-col-reverse sm:flex-row sm:justify-end gap-2">
              <button
                type="button"
                onClick={onClose}
                className="px-5 py-2.5 sm:py-3 rounded-2xl bg-tint text-ink-2 hover:bg-tint-2 transition-all cursor-pointer text-xs sm:text-sm font-bold"
              >
                Hủy
              </button>
              <button
                type="submit"
                disabled={isSubmitting}
                className="px-6 py-2.5 sm:py-3 rounded-2xl bg-accent hover:bg-accent-hover text-on-accent font-bold transition-all shadow-xs cursor-pointer disabled:opacity-50 disabled:cursor-not-allowed text-xs sm:text-sm"
              >
                {isSubmitting ? 'Đang Tạo...' : 'Tạo Bộ Sưu Tập'}
              </button>
            </div>
          </form>
        )}

        {/* Form: Section */}
        {mode === 'section' && (
          <form onSubmit={handleSectionSubmit} className="space-y-4 text-xs font-bold">
            <div>
              <label htmlFor="section-collection" className="block text-ink-2 mb-1">
                Bộ Sưu Tập Chứa Section <span className="text-accent-text">*</span>
              </label>
              <select
                id="section-collection"
                value={effectiveColId}
                disabled
                className="w-full p-2.5 sm:p-3 bg-canvas border border-line rounded-2xl text-base sm:text-sm text-ink focus:outline-none focus:ring-2 focus:ring-accent opacity-75"
              >
                {collections.map((c) => (
                  <option key={c.id} value={c.id}>
                    📂 {c.title}
                  </option>
                ))}
              </select>
            </div>

            <div>
              <label htmlFor="section-title" className="block text-ink-2 mb-1">
                Tên Section / Bài học <span className="text-accent-text">*</span>
              </label>
              <input
                id="section-title"
                type="text"
                required
                placeholder="Ví dụ: Section 1: Hợp Đồng & Đàm Phán..."
                value={secTitle}
                onChange={(e) => setSecTitle(e.target.value)}
                className="w-full p-2.5 sm:p-3 bg-canvas border border-line rounded-2xl text-base sm:text-sm text-ink focus:outline-none focus:ring-2 focus:ring-accent"
              />
            </div>

            <div>
              <label htmlFor="section-category" className="block text-ink-2 mb-1">Phân Loại (Category)</label>
              <input
                id="section-category"
                type="text"
                placeholder="Business, Travel, Finance..."
                value={secCategory}
                onChange={(e) => setSecCategory(e.target.value)}
                className="w-full p-2.5 sm:p-3 bg-canvas border border-line rounded-2xl text-base sm:text-sm text-ink focus:outline-none focus:ring-2 focus:ring-accent"
              />
            </div>

            <div>
              <label htmlFor="section-desc" className="block text-ink-2 mb-1">Mô tả ngắn bài học</label>
              <textarea
                id="section-desc"
                rows={2}
                placeholder="Tóm tắt từ vựng cốt lõi hoặc dạng câu hỏi TOEIC áp dụng..."
                value={secDesc}
                onChange={(e) => setSecDesc(e.target.value)}
                className="w-full p-2.5 sm:p-3 bg-canvas border border-line rounded-2xl text-base sm:text-sm text-ink focus:outline-none focus:ring-2 focus:ring-accent resize-none"
              />
            </div>

            <div className="pt-2 flex flex-col-reverse sm:flex-row sm:justify-end gap-2">
              <button
                type="button"
                onClick={onClose}
                className="px-5 py-2.5 sm:py-3 rounded-2xl bg-tint text-ink-2 hover:bg-tint-2 transition-all cursor-pointer text-xs sm:text-sm font-bold"
              >
                Hủy
              </button>
              <button
                type="submit"
                disabled={isSubmitting}
                className="px-6 py-2.5 sm:py-3 rounded-2xl bg-accent hover:bg-accent-hover text-on-accent font-bold transition-all shadow-xs cursor-pointer disabled:opacity-50 disabled:cursor-not-allowed text-xs sm:text-sm"
              >
                {isSubmitting ? 'Đang Tạo...' : 'Tạo Section'}
              </button>
            </div>
          </form>
        )}
      </div>
    </div>
  );
};

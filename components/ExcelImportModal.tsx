'use client';

import React, { useState, useEffect } from 'react';
import { X, Upload, FileSpreadsheet, Download, CheckCircle, AlertCircle, Trash2, ArrowRight, Sparkles } from 'lucide-react';
import { Collection, Topic, Vocabulary } from '../lib/types';
import type { ParsedVocabRow } from '../lib/excelUtils';

interface ExcelImportModalProps {
  isOpen: boolean;
  onClose: () => void;
  collections: Collection[];
  topics: Topic[];
  defaultTopicId?: string;
  onBulkAddVocabularies: (vocabs: Omit<Vocabulary, 'id'>[]) => Promise<void>;
  onAddTopic: (newTopic: Omit<Topic, 'id'>) => Promise<Topic>;
  onOpenAiExcelGuide?: () => void;
}

export const ExcelImportModal: React.FC<ExcelImportModalProps> = ({
  isOpen,
  onClose,
  collections,
  topics,
  defaultTopicId,
  onBulkAddVocabularies,
  onAddTopic,
  onOpenAiExcelGuide,
}) => {
  const [selectedColId, setSelectedColId] = useState<string>(() =>
    topics.find(topic => topic.id === (defaultTopicId || topics[0]?.id))?.collection_id || collections[0]?.id || '');
  const [selectedTopicId, setSelectedTopicId] = useState<string>(defaultTopicId || topics[0]?.id || '');
  const [prevDefaultTopicId, setPrevDefaultTopicId] = useState<string | undefined>(defaultTopicId);

  // Sync prop to state safely during render if changed
  if (defaultTopicId !== prevDefaultTopicId) {
    setPrevDefaultTopicId(defaultTopicId);
    if (defaultTopicId) {
      setSelectedTopicId(defaultTopicId);
      const parentTopic = topics.find((t) => t.id === defaultTopicId);
      if (parentTopic && parentTopic.collection_id) {
        setSelectedColId(parentTopic.collection_id);
      }
    }
  }

  // Quick inline new section creation state
  const [isCreatingNewTopic, setIsCreatingNewTopic] = useState<boolean>(false);
  const [newTopicTitle, setNewTopicTitle] = useState<string>('');

  const [file, setFile] = useState<File | null>(null);
  const [parsedRows, setParsedRows] = useState<ParsedVocabRow[]>([]);
  const [isParsing, setIsParsing] = useState<boolean>(false);
  const [isSubmitting, setIsSubmitting] = useState<boolean>(false);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);

  // ESC key handler
  useEffect(() => {
    if (!isOpen) return;

    const handleEsc = (e: KeyboardEvent) => {
      if (e.key === 'Escape') {
        onClose();
      }
    };
    window.addEventListener('keydown', handleEsc);
    return () => window.removeEventListener('keydown', handleEsc);
  }, [isOpen, onClose]);

  if (!isOpen) return null;

  // Filter topics for selected collection
  const availableTopics = topics.filter((t) => !selectedColId || t.collection_id === selectedColId);

  const handleFileChange = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const uploadedFile = e.target.files?.[0];
    if (!uploadedFile) return;

    setFile(uploadedFile);
    setErrorMsg(null);
    setIsParsing(true);

    try {
      const { parseExcelFile } = await import('../lib/excelUtils');
      const rows = await parseExcelFile(uploadedFile);
      if (rows.length === 0) {
        setErrorMsg('File Excel/CSV không chứa dữ liệu từ vựng hợp lệ.');
      }
      setParsedRows(rows);
    } catch (err: unknown) {
      console.error(err);
      setErrorMsg('Không thể đọc file. Vui lòng đảm bảo file là định dạng Excel (.xlsx, .xls) hoặc CSV hợp lệ.');
    } finally {
      setIsParsing(false);
    }
  };

  const handleDownloadTemplate = async () => {
    setErrorMsg(null);
    try {
      const { downloadExcelTemplate } = await import('../lib/excelUtils');
      downloadExcelTemplate();
    } catch (err: unknown) {
      console.error(err);
      setErrorMsg('Không thể tải file mẫu. Vui lòng thử lại.');
    }
  };

  const handleRemoveRow = (index: number) => {
    setParsedRows((prev) => prev.filter((_, i) => i !== index));
  };

  const handleImportSubmit = async () => {
    let targetSectionId = selectedTopicId;

    if (isCreatingNewTopic) {
      if (!newTopicTitle.trim()) {
        setErrorMsg('Vui lòng nhập tên Section / Bài học mới.');
        return;
      }
      try {
        const createdTopic = await onAddTopic({
          collection_id: selectedColId || collections[0]?.id,
          title: newTopicTitle.trim(),
          description: 'Bài học tạo tự động từ Import Excel',
          icon: 'BookOpen',
          category: 'Imported',
        });
        targetSectionId = createdTopic.id;
      } catch (err) {
        console.error(err);
        setErrorMsg('Lỗi khi tạo Section mới.');
        return;
      }
    }

    if (!targetSectionId) {
      setErrorMsg('Vui lòng chọn Section / Bài học đích để lưu từ vựng.');
      return;
    }

    const validRows = parsedRows.filter((r) => r.isValid);
    if (validRows.length === 0) {
      setErrorMsg('Không có dòng từ vựng hợp lệ nào để import.');
      return;
    }

    setIsSubmitting(true);
    try {
      const payload: Omit<Vocabulary, 'id'>[] = validRows.map((r) => ({
        topic_id: targetSectionId,
        word: r.word,
        phonetic_uk: r.phonetic_uk,
        phonetic_us: r.phonetic_us,
        part_of_speech: r.part_of_speech || 'noun',
        meaning: r.meaning,
        example: r.example,
        example_translation: r.example_translation,
        synonyms: r.synonyms,
        collocations: r.collocations,
        note: r.note,
      }));

      await onBulkAddVocabularies(payload);

      // Reset & Close
      setFile(null);
      setParsedRows([]);
      setErrorMsg(null);
      onClose();
    } catch (err) {
      console.error(err);
      setErrorMsg('Xảy ra lỗi trong quá trình import từ vựng.');
    } finally {
      setIsSubmitting(false);
    }
  };

  const validCount = parsedRows.filter((r) => r.isValid).length;

  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center p-3 sm:p-4 bg-black/40 backdrop-blur-xs animate-fadeIn"
      onClick={onClose}
    >
      <div
        className="relative w-full max-w-4xl max-h-[90dvh] bg-surface rounded-[20px] sm:rounded-[32px] border border-line shadow-2xl overflow-hidden flex flex-col p-4 sm:p-6 lg:p-8 space-y-4 sm:space-y-5"
        onClick={(e) => e.stopPropagation()}
        role="dialog"
        aria-modal="true"
        aria-labelledby="excel-import-modal-title"
      >
        {/* Header */}
        <div className="flex items-center justify-between pb-3 border-b border-line">
          <div className="flex items-center gap-3">
            <div className="w-10 h-10 rounded-2xl bg-tint border border-line flex items-center justify-center text-accent-text">
              <FileSpreadsheet className="w-5 h-5" />
            </div>
            <div>
              <h3 id="excel-import-modal-title" className="text-lg sm:text-xl font-extrabold text-ink">
                Import Từ Vựng Bằng File Excel
              </h3>
              <p className="text-xs text-ink-2">
                Tải file .xlsx, .xls hoặc .csv có đầy đủ các cột chi tiết từ vựng
              </p>
            </div>
          </div>

          <div className="flex items-center gap-2">
            <button
              onClick={handleDownloadTemplate}
              className="flex items-center gap-1.5 px-3 sm:px-3.5 py-2 rounded-2xl bg-tint hover:bg-tint-2 text-accent-text border border-line text-xs font-bold transition-all cursor-pointer"
            >
              <Download className="w-4 h-4" />
              <span className="hidden sm:inline">Tải File Mẫu (.xlsx)</span>
              <span className="sm:hidden">Mẫu</span>
            </button>

            <button
              onClick={onClose}
              aria-label="Đóng"
              className="p-2 sm:p-2.5 rounded-full bg-tint hover:bg-tint-2 text-ink-2 hover:text-accent-text transition-colors cursor-pointer"
            >
              <X className="w-5 h-5" />
            </button>
          </div>
        </div>

        {/* AI Excel Prompt Shortcut Banner */}
        {onOpenAiExcelGuide && (
          <div className="flex flex-wrap items-center justify-between gap-2.5 rounded-2xl border border-line bg-canvas-2 px-4 py-2.5 text-xs">
            <div className="flex items-center gap-2 text-ink">
              <Sparkles className="w-4 h-4 text-accent-text shrink-0" />
              <span className="font-semibold">
                Chưa có file Excel? Dán ảnh hoặc list từ vào <strong>ChatGPT / Gemini</strong> để tạo tự động đúng 9 cột.
              </span>
            </div>
            <button
              type="button"
              onClick={() => {
                onClose();
                onOpenAiExcelGuide();
              }}
              className="inline-flex items-center gap-1 font-extrabold text-accent-text hover:underline cursor-pointer shrink-0"
            >
              <span>Lấy Prompt AI ngay</span>
              <ArrowRight className="w-3.5 h-3.5" />
            </button>
          </div>
        )}

        {/* Section 1: Target Destination Picker */}
        <div className="grid grid-cols-1 sm:grid-cols-2 gap-4 bg-canvas p-4 rounded-2xl border border-line text-xs">
          <div>
            <label htmlFor="excel-collection-select" className="block font-bold text-ink-2 mb-1">
              1. Chọn Collection (Bộ sưu tập) <span className="text-accent-text">*</span>
            </label>
            <select
              id="excel-collection-select"
              value={selectedColId}
              onChange={(e) => {
                const colId = e.target.value;
                setSelectedColId(colId);
                const firstMatchingTopic = topics.find((t) => t.collection_id === colId);
                if (firstMatchingTopic) setSelectedTopicId(firstMatchingTopic.id);
              }}
              className="w-full p-2.5 sm:p-3 bg-surface border border-line rounded-xl text-base sm:text-sm font-bold text-ink focus:outline-none focus:ring-2 focus:ring-accent"
            >
              {collections.map((c) => (
                <option key={c.id} value={c.id}>
                  📂 {c.title}
                </option>
              ))}
            </select>
          </div>

          <div>
            <div className="flex items-center justify-between mb-1">
              <label htmlFor="excel-topic-select" className="font-bold text-ink-2">
                2. Chọn Section (Bài học đích) <span className="text-accent-text">*</span>
              </label>
              <button
                type="button"
                onClick={() => setIsCreatingNewTopic(!isCreatingNewTopic)}
                className="text-[11px] font-bold text-accent-text hover:underline cursor-pointer"
              >
                {isCreatingNewTopic ? 'Chấm dứt tạo Section mới' : '+ Tạo Section Mới'}
              </button>
            </div>

            {isCreatingNewTopic ? (
              <input
                id="excel-new-topic-input"
                type="text"
                placeholder="Nhập tên Section mới (ví dụ: Section 4: Chăm Sóc Khách Hàng)..."
                value={newTopicTitle}
                onChange={(e) => setNewTopicTitle(e.target.value)}
                className="w-full p-2.5 sm:p-3 bg-surface border border-line rounded-xl text-base sm:text-sm font-bold text-accent-text focus:outline-none focus:ring-2 focus:ring-accent"
              />
            ) : (
              <select
                id="excel-topic-select"
                value={selectedTopicId}
                onChange={(e) => setSelectedTopicId(e.target.value)}
                className="w-full p-2.5 sm:p-3 bg-surface border border-line rounded-xl text-base sm:text-sm font-bold text-ink focus:outline-none focus:ring-2 focus:ring-accent"
              >
                {availableTopics.length > 0 ? (
                  availableTopics.map((t) => (
                    <option key={t.id} value={t.id}>
                      📖 {t.title}
                    </option>
                  ))
                ) : (
                  <option value="">(Chưa có Section nào trong Collection này)</option>
                )}
              </select>
            )}
          </div>
        </div>

        {/* Section 2: Upload Zone */}
        {!file && (
          <div className="border-2 border-dashed border-line rounded-3xl p-8 text-center space-y-3 bg-canvas/50 hover:bg-tint/30 transition-all cursor-pointer relative">
            <input
              type="file"
              accept=".xlsx, .xls, .csv"
              onChange={handleFileChange}
              className="absolute inset-0 w-full h-full opacity-0 cursor-pointer"
            />
            <div className="w-14 h-14 mx-auto rounded-full bg-tint text-accent-text flex items-center justify-center">
              <Upload className="w-6 h-6" />
            </div>
            <div>
              <p className="text-sm font-bold text-ink">
                Kéo thả file Excel vào đây hoặc click để chọn file
              </p>
              <p className="text-xs text-ink-3 mt-1">
                Hỗ trợ định dạng Excel (.xlsx, .xls) hoặc CSV. Tự động nhận diện các cột:
                <br />
                <span className="font-semibold text-accent-text">
                  Từ vựng, IPA-UK, IPK-US, Meaning, example, example_vi, từ đồng nghĩa, cụm từ
                </span>
              </p>
            </div>
          </div>
        )}

        {/* Section 3: Preview Table */}
        {parsedRows.length > 0 && (
          <div className="flex-1 overflow-hidden flex flex-col space-y-3">
            <div className="flex items-center justify-between text-xs font-bold text-ink-2">
              <div className="flex items-center gap-2">
                <span className="px-2.5 py-1 rounded-full bg-tint text-accent-text">
                  {validCount} / {parsedRows.length} dòng hợp lệ
                </span>
                <span className="text-ink-3 font-normal">File: {file?.name}</span>
              </div>

              <label className="text-accent-text hover:underline cursor-pointer">
                Đổi File Khác
                <input
                  type="file"
                  accept=".xlsx, .xls, .csv"
                  onChange={handleFileChange}
                  className="hidden"
                />
              </label>
            </div>

            <div className="flex-1 overflow-y-auto border border-line rounded-2xl bg-surface max-h-[300px]">
              <table className="w-full text-left border-collapse text-xs">
                <thead className="sticky top-0 bg-tint text-accent-text font-bold text-[11px] uppercase tracking-wider">
                  <tr>
                    <th className="py-2.5 px-3">STT</th>
                    <th className="py-2.5 px-3">Từ Vựng</th>
                    <th className="py-2.5 px-3">IPA (UK/US)</th>
                    <th className="py-2.5 px-3">Meaning</th>
                    <th className="py-2.5 px-3">Ví Dụ & Dịch</th>
                    <th className="py-2.5 px-3">Từ Đồng Nghĩa</th>
                    <th className="py-2.5 px-3">Cụm Từ</th>
                    <th className="py-2.5 px-3 text-center">Xóa</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-line">
                  {parsedRows.map((row, idx) => (
                    <tr
                      key={idx}
                      className={row.isValid ? 'hover:bg-canvas' : 'bg-rose-bg/60'}
                    >
                      <td className="py-2 px-3 text-ink-3 font-mono text-[11px]">
                        {idx + 1}
                      </td>

                      <td className="py-2 px-3 font-bold text-ink">
                        <div className="flex items-center gap-1">
                          {row.isValid ? (
                            <CheckCircle className="w-3.5 h-3.5 text-ok-text flex-shrink-0" />
                          ) : (
                            <AlertCircle className="w-3.5 h-3.5 text-rose-fg flex-shrink-0" />
                          )}
                          <span className="text-accent-text font-extrabold">{row.word || '—'}</span>
                        </div>
                        <span className="text-[10px] text-ink-3 uppercase font-bold">
                          {row.part_of_speech}
                        </span>
                      </td>

                      <td className="py-2 px-3 text-ink-2 font-mono text-[11px]">
                        <div>UK: {row.phonetic_uk || '—'}</div>
                        <div>US: {row.phonetic_us || '—'}</div>
                      </td>

                      <td className="py-2 px-3 font-bold text-ink-2 max-w-[160px]">
                        {row.meaning || <span className="text-rose-fg">Chưa có nghĩa</span>}
                      </td>

                      <td className="py-2 px-3 text-ink-2 max-w-[200px] text-[11px]">
                        {row.example && <p className="italic">&ldquo;{row.example}&rdquo;</p>}
                        {row.example_translation && (
                          <p className="text-ink-3">👉 {row.example_translation}</p>
                        )}
                      </td>

                      <td className="py-2 px-3 text-ink-2 max-w-[120px] text-[11px]">
                        {row.synonyms ? (
                          <span className="bg-tint text-accent-text px-2 py-0.5 rounded font-semibold">
                            {row.synonyms}
                          </span>
                        ) : (
                          '—'
                        )}
                      </td>

                      <td className="py-2 px-3 text-ink-2 max-w-[140px] text-[11px]">
                        {row.collocations ? (
                          <span className="bg-tint text-ink-2 px-2 py-0.5 rounded italic">
                            {row.collocations}
                          </span>
                        ) : (
                          '—'
                        )}
                      </td>

                      <td className="py-2 px-3 text-center">
                        <button
                          onClick={() => handleRemoveRow(idx)}
                          aria-label={`Xóa từ ${row.word || 'dòng ' + (idx + 1)}`}
                          className="p-2 hover:bg-rose-bg rounded text-rose-fg cursor-pointer"
                        >
                          <Trash2 className="w-4 h-4" />
                        </button>
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          </div>
        )}

        {/* Error Feedback */}
        {errorMsg && (
          <div className="p-3 rounded-2xl bg-rose-bg border border-rose-fg/30 text-rose-fg text-xs font-semibold flex items-center gap-2" role="alert">
            <AlertCircle className="w-4 h-4 text-rose-fg flex-shrink-0" />
            <span>{errorMsg}</span>
          </div>
        )}

        {/* Footer Actions */}
        <div className="flex flex-col-reverse sm:flex-row items-stretch sm:items-center justify-end gap-2 sm:gap-3 pt-3 border-t border-line">
          <button
            onClick={onClose}
            className="px-5 py-2.5 sm:py-3 rounded-2xl bg-tint hover:bg-tint-2 text-ink-2 font-bold text-xs sm:text-sm transition-all cursor-pointer"
          >
            Hủy Bỏ
          </button>

          <button
            onClick={handleImportSubmit}
            disabled={isSubmitting || isParsing || parsedRows.length === 0 || validCount === 0}
            className="flex items-center justify-center gap-2 px-6 py-2.5 sm:py-3 rounded-2xl bg-accent hover:bg-accent-hover text-on-accent font-bold text-xs sm:text-sm shadow-xs transition-all cursor-pointer disabled:opacity-50 disabled:cursor-not-allowed"
          >
            <span>{isSubmitting ? 'Đang Import...' : `Xác Nhận Import (${validCount} Từ)`}</span>
            <ArrowRight className="w-4 h-4" />
          </button>
        </div>
      </div>
    </div>
  );
};

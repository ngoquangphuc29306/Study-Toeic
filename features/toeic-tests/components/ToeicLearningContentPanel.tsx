"use client";

import { useState, type ReactNode } from "react";
import {
  BookOpen,
  Check,
  FileText,
  Languages,
  LoaderCircle,
  Plus,
  Save,
  Sparkles,
  Volume2,
} from "lucide-react";
import type {
  ToeicLearningVocabularyContent,
  ToeicLearningVocabularyItem,
} from "../learningContracts";
import { normalizeToeicVocabularyWord } from "../services/toeicVocabularyAdapter";

export interface ToeicLearningContentValues {
  explanationEn: string | null;
  explanationVi: string | null;
  aiExplanation: string | null;
  transcript: string | null;
  translation: string | null;
  vocabulary: ToeicLearningVocabularyContent | null;
}

type CardTone = "sky" | "violet" | "rose" | "emerald" | "amber";

const TONE_STYLES: Record<
  CardTone,
  {
    wrapper: string;
    title: string;
    icon: string;
    switchOn: string;
    divider: string;
  }
> = {
  sky: {
    wrapper: "border-sky-200/80 bg-sky-50/45",
    title: "text-sky-800",
    icon: "text-sky-600",
    switchOn: "bg-sky-500",
    divider: "border-sky-200/60",
  },
  violet: {
    wrapper: "border-violet-200/80 bg-violet-50/45",
    title: "text-violet-800",
    icon: "text-violet-600",
    switchOn: "bg-violet-500",
    divider: "border-violet-200/60",
  },
  rose: {
    wrapper: "border-[#FBCFE8] bg-[#FFF9FB]",
    title: "text-[#9D174D]",
    icon: "text-[#EC4899]",
    switchOn: "bg-[#EC4899]",
    divider: "border-[#FCE7F3]",
  },
  emerald: {
    wrapper: "border-emerald-200/80 bg-emerald-50/45",
    title: "text-emerald-800",
    icon: "text-emerald-600",
    switchOn: "bg-emerald-500",
    divider: "border-emerald-200/60",
  },
  amber: {
    wrapper: "border-amber-200/80 bg-amber-50/45",
    title: "text-amber-900",
    icon: "text-amber-600",
    switchOn: "bg-amber-500",
    divider: "border-amber-200/60",
  },
};

function speakWord(word: string) {
  if (typeof window === "undefined" || !("speechSynthesis" in window)) return;
  try {
    window.speechSynthesis.cancel();
    const utterance = new SpeechSynthesisUtterance(word);
    utterance.lang = "en-US";
    utterance.rate = 0.95;
    window.speechSynthesis.speak(utterance);
  } catch {
    // Ignore speech synthesis errors on restricted environments
  }
}

function LearningSection({
  label,
  tone,
  icon,
  headerAction,
  children,
  defaultOpen = true,
}: {
  label: string;
  tone: CardTone;
  icon: ReactNode;
  headerAction?: ReactNode;
  children: ReactNode;
  defaultOpen?: boolean;
}) {
  const [open, setOpen] = useState(defaultOpen);
  const styles = TONE_STYLES[tone];
  return (
    <div className={`overflow-hidden rounded-2xl border ${styles.wrapper}`}>
      <div className="flex flex-wrap items-center justify-between gap-2 px-3.5 py-2.5">
        <button
          type="button"
          onClick={() => setOpen((value) => !value)}
          aria-expanded={open}
          className={`flex min-h-8 items-center gap-2 text-left text-xs font-extrabold sm:text-sm focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#F472B6] rounded-lg ${styles.title}`}
        >
          <span className={styles.icon} aria-hidden="true">
            {icon}
          </span>
          <span>{label}</span>
          <span
            aria-hidden="true"
            className={`relative ml-1 inline-flex h-4 w-7 shrink-0 items-center rounded-full px-0.5 transition-colors duration-200 ${
              open ? styles.switchOn : "bg-slate-300"
            }`}
          >
            <span
              className={`size-3 rounded-full bg-white shadow-2xs transition-transform duration-150 ${
                open ? "translate-x-3" : "translate-x-0"
              }`}
            />
          </span>
        </button>
        {headerAction && <div className="flex items-center gap-2">{headerAction}</div>}
      </div>
      {open && (
        <div className={`border-t ${styles.divider} bg-white/75 px-3.5 py-3 text-sm leading-6 text-[#493B42]`}>
          {children}
        </div>
      )}
    </div>
  );
}

function CompactText({
  value,
  muted = false,
}: {
  value: string;
  muted?: boolean;
}) {
  const lines = value
    .split(/\r?\n/)
    .map((line) => line.trim())
    .filter(Boolean);
  return (
    <div className={`space-y-2 ${muted ? "text-[#6D5561]" : ""}`}>
      {lines.map((line, index) => (
        <p
          key={`${index}-${line.slice(0, 24)}`}
          className="whitespace-pre-wrap"
        >
          {line}
        </p>
      ))}
    </div>
  );
}

export function ToeicLearningContentPanel({
  explanationEn,
  explanationVi,
  aiExplanation,
  transcript,
  translation,
  vocabulary,
  onSaveVocabulary,
  onSaveAllVocabulary,
  savedWords,
  savingAllVocabulary = false,
}: ToeicLearningContentValues & {
  onSaveVocabulary?: (item: ToeicLearningVocabularyItem) => void;
  onSaveAllVocabulary?: (items: ReadonlyArray<ToeicLearningVocabularyItem>) => void;
  savedWords?: ReadonlySet<string>;
  savingAllVocabulary?: boolean;
}) {
  const hasVocabulary = Boolean(
    vocabulary && (vocabulary.items.length > 0 || vocabulary.raw),
  );
  if (
    !explanationEn &&
    !explanationVi &&
    !aiExplanation &&
    !transcript &&
    !translation &&
    !hasVocabulary
  )
    return null;

  const vocabItems = vocabulary?.items ?? [];
  const unsavedVocabItems = vocabItems.filter(
    (item) =>
      Boolean(item.meaningVi?.trim()) &&
      !savedWords?.has(normalizeToeicVocabularyWord(item.word)),
  );

  return (
    <section
      className="mt-3 space-y-2.5"
      aria-label="Nội dung học thêm"
    >
      {(explanationVi || explanationEn) && (
        <LearningSection
          label="Giải thích chi tiết"
          tone="sky"
          icon={<Sparkles className="h-4 w-4" />}
        >
          {explanationVi && <CompactText value={explanationVi} />}
          {explanationEn && (
            <div className={explanationVi ? "mt-2.5 border-t border-sky-100 pt-2.5" : ""}>
              <CompactText value={explanationEn} muted />
            </div>
          )}
        </LearningSection>
      )}
      {aiExplanation && (
        <LearningSection
          label="Giải thích bổ sung từ AI"
          tone="violet"
          icon={<Sparkles className="h-4 w-4" />}
        >
          <CompactText value={aiExplanation} />
        </LearningSection>
      )}
      {transcript && (
        <LearningSection
          label="Transcript"
          tone="rose"
          icon={<FileText className="h-4 w-4" />}
        >
          <CompactText value={transcript} />
        </LearningSection>
      )}
      {translation && (
        <LearningSection
          label="Bản dịch"
          tone="emerald"
          icon={<Languages className="h-4 w-4" />}
        >
          <CompactText value={translation} />
        </LearningSection>
      )}
      {hasVocabulary && vocabulary && (
        <LearningSection
          label={`Từ vựng nên học${vocabItems.length > 0 ? ` (${vocabItems.length})` : ""}`}
          tone="amber"
          icon={<BookOpen className="h-4 w-4" />}
          headerAction={
            onSaveAllVocabulary && vocabItems.length > 0 ? (
              <button
                type="button"
                disabled={savingAllVocabulary || unsavedVocabItems.length === 0}
                onClick={() => onSaveAllVocabulary(unsavedVocabItems)}
                className="toeic-pressable inline-flex min-h-8 items-center gap-1.5 rounded-xl bg-[#EC4899] px-3 text-xs font-bold text-white shadow-2xs transition-colors hover:bg-[#DB2777] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#F472B6] disabled:cursor-not-allowed disabled:bg-emerald-600 disabled:opacity-90"
              >
                {savingAllVocabulary ? (
                  <>
                    <LoaderCircle className="h-3.5 w-3.5 animate-spin" aria-hidden="true" />
                    <span>Đang lưu…</span>
                  </>
                ) : unsavedVocabItems.length === 0 ? (
                  <>
                    <Check className="h-3.5 w-3.5" aria-hidden="true" />
                    <span>Đã lưu tất cả</span>
                  </>
                ) : (
                  <>
                    <Plus className="h-3.5 w-3.5" aria-hidden="true" />
                    <span>Lưu tất cả ({unsavedVocabItems.length})</span>
                  </>
                )}
              </button>
            ) : undefined
          }
        >
          <ul className="space-y-2" aria-label="Danh sách từ vựng">
            {vocabItems.map((item) => {
              const isSaved = Boolean(
                savedWords?.has(normalizeToeicVocabularyWord(item.word)),
              );
              return (
                <li
                  key={`${item.word}-${item.partOfSpeech ?? ""}`}
                  className={`flex flex-wrap items-center justify-between gap-3 rounded-xl border p-3 transition-colors ${
                    isSaved
                      ? "border-emerald-200 bg-emerald-50/45"
                      : "border-amber-100 bg-white"
                  }`}
                >
                  <div className="min-w-0 flex-1">
                    <div className="flex flex-wrap items-center gap-1.5">
                      <p className="font-extrabold text-[#493B42]">{item.word}</p>
                      {item.partOfSpeech && (
                        <span className="rounded-md bg-[#FFF1F2] px-1.5 py-0.5 text-[11px] font-bold italic text-[#9D174D]">
                          {item.partOfSpeech}
                        </span>
                      )}
                      <button
                        type="button"
                        onClick={() => speakWord(item.word)}
                        aria-label={`Nghe phát âm ${item.word}`}
                        className="inline-flex h-6 w-6 items-center justify-center rounded-full text-[#EC4899] transition-colors hover:bg-[#FFF1F2] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#F472B6]"
                      >
                        <Volume2 className="h-3.5 w-3.5" aria-hidden="true" />
                      </button>
                    </div>
                    {item.meaningVi && (
                      <p className="mt-0.5 text-xs font-medium text-[#6D5561] sm:text-sm">
                        {item.meaningVi}
                      </p>
                    )}
                  </div>
                  {onSaveVocabulary && (
                    <button
                      type="button"
                      onClick={() => onSaveVocabulary(item)}
                      className={`toeic-pressable inline-flex min-h-9 shrink-0 items-center gap-1.5 rounded-xl border px-3 text-xs font-bold transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#F472B6] ${
                        isSaved
                          ? "border-emerald-200 bg-emerald-50 text-emerald-700"
                          : "border-[#FBCFE8] bg-[#FFF9FB] text-[#9D174D] hover:bg-[#FFF1F2]"
                      }`}
                    >
                      {isSaved ? (
                        <>
                          <Check className="h-3.5 w-3.5" aria-hidden="true" /> Đã lưu
                        </>
                      ) : (
                        <>
                          <Save className="h-3.5 w-3.5" aria-hidden="true" /> Lưu từ
                        </>
                      )}
                    </button>
                  )}
                </li>
              );
            })}
          </ul>
          {vocabItems.length === 0 && vocabulary.raw && (
            <CompactText value={vocabulary.raw} />
          )}
        </LearningSection>
      )}
    </section>
  );
}

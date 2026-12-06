import type { ToeicTestTakingPassage } from "../readContracts";
import type { ToeicTextAnnotation } from "../toolContracts";
import { normalizeToeicPassageText } from "../passageText";
import { ToeicAnnotatedText } from "./ToeicAnnotatedText";
import { ToeicReadingDocument } from "./ToeicReadingDocument";

export interface ToeicPassageQuestionJumpItem {
  questionId: string;
  questionNumber: number;
  selectedAnswer: string | null;
  isCurrent: boolean;
}

export function ToeicPassageRenderer({
  passage,
  annotations = [],
  questionJumpItems,
  onSelectQuestion,
}: {
  passage: ToeicTestTakingPassage;
  annotations?: ReadonlyArray<ToeicTextAnnotation>;
  questionJumpItems?: ReadonlyArray<ToeicPassageQuestionJumpItem>;
  onSelectQuestion?: (questionId: string, questionNumber: number) => void;
}) {
  if (passage.part >= 6) {
    const docs = passage.content.documents;
    const isMultiDoc = docs.length > 1;
    return (
      <section aria-labelledby={`passage-${passage.id}`} className="space-y-3">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <div className="flex flex-wrap items-center gap-2">
            <span className="rounded-full bg-[#FCE7F3] px-2.5 py-0.5 text-[11px] font-extrabold text-[#9D174D]">
              Part {passage.part}
            </span>
            <h2
              id={`passage-${passage.id}`}
              className="text-sm font-extrabold text-[#493B42] sm:text-base"
            >
              {passage.title || "Đoạn đọc"}
            </h2>
          </div>
          {isMultiDoc && (
            <div className="flex flex-wrap items-center gap-1.5" aria-label="Chuyển nhanh giữa các đoạn đọc">
              {docs.map((_, index) => (
                <button
                  key={index}
                  type="button"
                  onClick={() => {
                    document
                      .getElementById(`passage-${passage.id}-doc-${index}`)
                      ?.scrollIntoView({ behavior: "smooth", block: "start" });
                  }}
                  className="toeic-pressable rounded-lg border border-[#FBCFE8] bg-[#FFF9FB] px-2.5 py-1 text-xs font-bold text-[#9D174D] transition-colors hover:bg-[#FFF1F2] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#F472B6]"
                >
                  Đoạn {index + 1}
                </button>
              ))}
            </div>
          )}
        </div>

        {passage.part === 6 && questionJumpItems && questionJumpItems.length > 0 && onSelectQuestion && (
          <div
            className="flex flex-wrap items-center gap-1.5 rounded-xl border border-[#FCE7F3] bg-[#FFF9FB] px-3 py-2"
            aria-label="Chỗ trống trong đoạn Part 6"
          >
            <span className="mr-1 text-[11px] font-bold text-[#7A5969]">Chỗ trống:</span>
            {questionJumpItems.map((item) => (
              <button
                key={item.questionId}
                type="button"
                onClick={() => onSelectQuestion(item.questionId, item.questionNumber)}
                className={`toeic-pressable inline-flex items-center gap-1 rounded-lg border px-2.5 py-1 text-xs font-extrabold tabular-nums transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#F472B6] ${
                  item.isCurrent
                    ? "border-[#EC4899] bg-[#EC4899] text-white shadow-2xs"
                    : item.selectedAnswer
                      ? "border-emerald-200 bg-emerald-50 text-emerald-700 hover:bg-emerald-100/70"
                      : "border-[#FBCFE8] bg-white text-[#9D174D] hover:bg-[#FFF1F2]"
                }`}
              >
                <span>[{item.questionNumber}]</span>
                {item.selectedAnswer && (
                  <span className={item.isCurrent ? "text-pink-100" : "text-emerald-600"}>
                    ({item.selectedAnswer})
                  </span>
                )}
              </button>
            ))}
          </div>
        )}

        <div className="space-y-3.5">
          {docs.map((doc, index) => (
            <article
              key={index}
              id={`passage-${passage.id}-doc-${index}`}
              className="overflow-hidden rounded-2xl border border-[#FCE7F3] bg-white shadow-[0_3px_12px_rgba(236,72,153,0.05)]"
            >
              {(isMultiDoc || (doc.title && doc.title.trim() !== passage.title?.trim())) && (
                <div className="flex items-center gap-2 border-b border-[#FCE7F3] bg-[#FFF9FB] px-4 py-2.5 sm:px-5">
                  {isMultiDoc && (
                    <span className="rounded-md bg-[#FCE7F3] px-2 py-0.5 text-[11px] font-extrabold text-[#9D174D]">
                      Đoạn {index + 1}/{docs.length}
                    </span>
                  )}
                  {doc.title && doc.title.trim() !== passage.title?.trim() && (
                    <h3 className="text-sm font-extrabold text-[#493B42]">{doc.title}</h3>
                  )}
                </div>
              )}
              <div
                lang="en"
                data-toeic-text-target="passage"
                data-toeic-text-target-id={passage.id}
                data-toeic-document-index={index}
                className="mx-auto max-w-[78ch] break-words px-4 py-4 text-[15px] leading-[1.7] text-[#3F2E37] sm:px-5"
              >
                <ToeicReadingDocument
                  body={doc.body}
                  annotations={annotations.filter(
                    (a) => a.passageId === passage.id && a.documentIndex === index,
                  )}
                />
              </div>
            </article>
          ))}
        </div>
      </section>
    );
  }
  return (
    <section
      className="rounded-2xl border border-[#FCE7F3] bg-[#FFF9FB] p-4 sm:p-5"
      aria-labelledby={`passage-${passage.id}`}
    >
      <div className="mb-3 flex items-center justify-between gap-3">
        <div>
          <p className="text-[11px] font-bold uppercase tracking-[0.18em] text-[#EC4899]">
            Đoạn đọc
          </p>
          <h2
            id={`passage-${passage.id}`}
            className="mt-1 text-base font-extrabold text-[#493B42]"
          >
            {passage.title || passage.passageType || "Nội dung bài nghe/đọc"}
          </h2>
        </div>
      </div>
      <div className="space-y-2 text-[15px] leading-6 text-[#5E5057]">
        {passage.content.documents.map((document, index) => (
          <div key={`${passage.id}-${index}`}>
            {document.title &&
              document.title.trim() !== passage.title?.trim() && (
                <h3 className="mb-1 font-bold text-[#493B42]">
                  {document.title}
                </h3>
              )}
            <div
              className="whitespace-pre-line break-words"
              data-toeic-text-target="passage"
              data-toeic-text-target-id={passage.id}
              data-toeic-document-index={index}
            >
              <ToeicAnnotatedText
                text={normalizeToeicPassageText(document.body)}
                annotations={annotations.filter(
                  (annotation) =>
                    annotation.passageId === passage.id &&
                    annotation.documentIndex === index,
                )}
              />
            </div>
          </div>
        ))}
      </div>
    </section>
  );
}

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
            <span className="rounded-full bg-tint px-2.5 py-0.5 text-[11px] font-extrabold text-accent-text">
              Part {passage.part}
            </span>
            <h2
              id={`passage-${passage.id}`}
              className="text-sm font-extrabold text-ink sm:text-base"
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
                  className="toeic-pressable rounded-lg border border-line bg-canvas-2 px-2.5 py-1 text-xs font-bold text-accent-text transition-colors hover:bg-tint focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-accent"
                >
                  Đoạn {index + 1}
                </button>
              ))}
            </div>
          )}
        </div>

        {passage.part === 6 && questionJumpItems && questionJumpItems.length > 0 && onSelectQuestion && (
          <div
            className="flex flex-wrap items-center gap-1.5 rounded-xl border border-line bg-canvas-2 px-3 py-2"
            aria-label="Chỗ trống trong đoạn Part 6"
          >
            <span className="mr-1 text-[11px] font-bold text-ink-2">Chỗ trống:</span>
            {questionJumpItems.map((item) => (
              <button
                key={item.questionId}
                type="button"
                onClick={() => onSelectQuestion(item.questionId, item.questionNumber)}
                className={`toeic-pressable inline-flex items-center gap-1 rounded-lg border px-2.5 py-1 text-xs font-extrabold tabular-nums transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-accent ${
                  item.isCurrent
                    ? "border-accent bg-accent text-on-accent shadow-2xs"
                    : item.selectedAnswer
                      ? "border-ok-text/30 bg-ok-bg text-ok-text hover:bg-ok-bg/70"
                      : "border-line bg-surface text-accent-text hover:bg-tint"
                }`}
              >
                <span>[{item.questionNumber}]</span>
                {item.selectedAnswer && (
                  <span className={item.isCurrent ? "text-accent-text" : "text-ok-text"}>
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
              className="overflow-hidden rounded-2xl border border-line bg-surface shadow-[0_3px_12px_rgba(236,72,153,0.05)]"
            >
              {(isMultiDoc || (doc.title && doc.title.trim() !== passage.title?.trim())) && (
                <div className="flex items-center gap-2 border-b border-line bg-canvas-2 px-4 py-2.5 sm:px-5">
                  {isMultiDoc && (
                    <span className="rounded-md bg-tint px-2 py-0.5 text-[11px] font-extrabold text-accent-text">
                      Đoạn {index + 1}/{docs.length}
                    </span>
                  )}
                  {doc.title && doc.title.trim() !== passage.title?.trim() && (
                    <h3 className="text-sm font-extrabold text-ink">{doc.title}</h3>
                  )}
                </div>
              )}
              <div
                lang="en"
                data-toeic-text-target="passage"
                data-toeic-text-target-id={passage.id}
                data-toeic-document-index={index}
                className="mx-auto max-w-[78ch] break-words px-4 py-4 text-[15px] leading-[1.7] text-ink sm:px-5"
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
      className="rounded-2xl border border-line bg-canvas-2 p-4 sm:p-5"
      aria-labelledby={`passage-${passage.id}`}
    >
      <div className="mb-3 flex items-center justify-between gap-3">
        <div>
          <p className="text-[11px] font-bold uppercase tracking-[0.18em] text-accent-text">
            Đoạn đọc
          </p>
          <h2
            id={`passage-${passage.id}`}
            className="mt-1 text-base font-extrabold text-ink"
          >
            {passage.title || passage.passageType || "Nội dung bài nghe/đọc"}
          </h2>
        </div>
      </div>
      <div className="space-y-2 text-[15px] leading-6 text-ink-2">
        {passage.content.documents.map((document, index) => (
          <div key={`${passage.id}-${index}`}>
            {document.title &&
              document.title.trim() !== passage.title?.trim() && (
                <h3 className="mb-1 font-bold text-ink">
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

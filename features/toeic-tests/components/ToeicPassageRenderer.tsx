import type { ToeicTestTakingPassage } from "../readContracts";
import type { ToeicTextAnnotation } from "../toolContracts";
import { normalizeToeicPassageText } from "../passageText";
import { ToeicAnnotatedText } from "./ToeicAnnotatedText";

import { ToeicReadingDocument } from "./ToeicReadingDocument";

export function ToeicPassageRenderer({
  passage,
  annotations = [],
}: {
  passage: ToeicTestTakingPassage;
  annotations?: ReadonlyArray<ToeicTextAnnotation>;
}) {
  if (passage.part >= 6) return (
    <section aria-labelledby={`passage-${passage.id}`}>
      <h2 id={`passage-${passage.id}`} className="mb-4 text-base font-bold text-[#493B42]">{passage.title || "Đoạn đọc"}</h2>
      <div className="divide-y divide-pink-200 rounded-xl border border-pink-100 bg-white px-4 sm:px-5">
        {passage.content.documents.map((doc, index) => <article key={index} className="py-4">
          {doc.title && doc.title.trim() !== passage.title?.trim() && <h3 className="mb-3 font-bold">{doc.title}</h3>}
          <div lang="en" data-toeic-text-target="passage" data-toeic-text-target-id={passage.id} data-toeic-document-index={index}
            className="mx-auto max-w-[78ch] break-words text-[15px] leading-[1.65] text-[#493B42]">
            <ToeicReadingDocument body={doc.body} annotations={annotations.filter(a => a.passageId === passage.id && a.documentIndex === index)} />
          </div>
        </article>)}
      </div>
    </section>
  );
  return (
    <section
      className="rounded-2xl border border-[#FCE7F3] bg-[#FFF8FA] p-4 sm:p-5"
      aria-labelledby={`passage-${passage.id}`}
    >
      <div className="mb-3 flex items-center justify-between gap-3">
        <div>
          <p className="text-[11px] font-bold uppercase tracking-[0.18em] text-[#F472B6]">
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

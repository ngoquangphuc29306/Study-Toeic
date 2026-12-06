import type { ToeicTextAnnotation } from "../toolContracts";
import { splitAnnotatedText } from "../services/toeicAnnotationAnchoring";
import { AnnotatedSegments } from "./ToeicAnnotatedText";
import { decodePassageEntities } from "../passageText";

const emailField = /^(To|From|Date|Sent|Subject|Re|Cc|Bcc):(\s*)/i;
const speaker = /^.{1,70}[[（(]\s*\d{1,2}:\d{2}\s*(?:[AP]\.?M\.?)?\s*[\])）]:?$/i;

function readingLines(source: string) {
  const html = /<(?:div|p|br|table|h[1-6]|strong|em|b|span)\b[^>]*>/i.test(source);
  const body = html ? source
    .replace(/\s*\r?\n\s*/g, " ")
    .replace(/<hr\b[^>]*>/gi, "\n\f\n")
    .replace(/<h[1-6]\b[^>]*>/gi, "\n\u0001")
    .replace(/<(?:strong|b|em)\b[^>]*>([^<>]+)<\/(?:strong|b|em)>\s*(?=<br\b|<\/p>|<\/div>|$)/gi, "\u0001$1")
    .replace(/<br\b[^>]*>/gi, "\n")
    .replace(/<\/(?:td|th)>\s*<(?:td|th)\b[^>]*>/gi, "\t")
    .replace(/<\/(?:p|div|h[1-6]|ul|ol|table)>/gi, "\n\n")
    .replace(/<\/(?:li|tr|blockquote)>/gi, "\n")
    .replace(/<li\b[^>]*>/gi, "• ")
    .replace(/<\/?[a-z][\w-]*(?:\s[^<>]*)?\s*\/?>/gi, "")
    : source;
  let paragraph = true;
  let divider = false;
  return body.replace(/\r\n?/g, "\n").split("\n").flatMap(raw => {
    if (raw.includes("\f")) { divider = true; return []; }
    const text = decodePassageEntities(raw).trim();
    if (!text) { paragraph = true; return []; }
    const heading = text.startsWith("\u0001");
    const line = { text: text.replaceAll("\u0001", ""), heading, paragraph, divider };
    paragraph = !html;
    divider = false;
    return [line];
  });
}

export function ToeicReadingDocument({ body, annotations }: { body: string; annotations: readonly ToeicTextAnnotation[] }) {
  const lines = readingLines(body);
  const { segments } = splitAnnotatedText(lines.map(line => line.text).join("\n"), annotations);
  let offset = 0;
  function renderSlice(text: string) {
    const start = offset;
    offset += text.length;
    let cursor = 0;
    const slice = segments.flatMap(segment => {
      const from = Math.max(start - cursor, 0);
      const to = Math.min(offset - cursor, segment.text.length);
      cursor += segment.text.length;
      return from < to ? [{ ...segment, text: segment.text.slice(from, to) }] : [];
    });
    return <AnnotatedSegments segments={slice} />;
  }
  return lines.map((line, index) => {
    const field = line.text.match(emailField);
    const cells = field ? [field[0], line.text.slice(field[0].length)] : line.text.split("\t");
    const hasColumns = cells.length > 1;
    const previousField = index > 0 && emailField.test(lines[index - 1].text);
    const startsDocument = line.divider || (index > 0 && field && !previousField);
    const isSpeaker = speaker.test(line.text);
    const newline = index > 0 ? renderSlice("\n") : null;
    return <div key={index} className={startsDocument ? "mt-5 border-t border-pink-200 pt-5" :
      index > 0 && (isSpeaker || (!field && line.paragraph && !hasColumns)) ? "mt-3" : ""}>
      {newline}
      {hasColumns ? <div className="grid border border-pink-100" style={{ gridTemplateColumns: field ? "5rem minmax(0,1fr)" : `repeat(${cells.length},minmax(0,1fr))` }}>
        {cells.map((cell, i) => <span key={i} className={`min-w-0 px-3 py-1.5 [overflow-wrap:anywhere] ${field && !i ? "bg-pink-50 font-semibold" : ""}`}>
          {!field && i > 0 && renderSlice("\t")}{renderSlice(cell)}
        </span>)}
      </div> : <p className={line.heading || isSpeaker ? "font-bold text-[#493B42]" : undefined}>{renderSlice(line.text)}</p>}
    </div>;
  });
}

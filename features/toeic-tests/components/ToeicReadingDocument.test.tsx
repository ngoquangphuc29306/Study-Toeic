// @vitest-environment jsdom
import { renderToStaticMarkup } from "react-dom/server";
import { expect, it } from "vitest";
import { ToeicReadingDocument } from "./ToeicReadingDocument";
import type { ToeicTextAnnotation } from "../toolContracts";

it("keeps an annotation spanning formatted email rows at the same visible text offsets", () => {
  const body = "<p><strong>To:</strong> May &lt;may@example.org&gt;<br>Subject: We&rsquo;re ready</p><p>Dear May,</p>";
  const text = "To: May <may@example.org>\nSubject: We’re ready\nDear May,";
  const quote = "<may@example.org>\nSubject: We’re";
  const startOffset = text.indexOf(quote);
  const note: ToeicTextAnnotation = {
    id: "note", testId: "test", passageId: "passage", documentIndex: 0, questionId: null,
    quote, startOffset, endOffset: startOffset + quote.length, style: "highlight", annotationType: "highlight",
    color: "#FDE68A", strokeWidth: 2, geometry: null, textContent: null, comment: null, createdAt: "", updatedAt: "",
  };
  const container = document.createElement("div");
  container.innerHTML = renderToStaticMarkup(<ToeicReadingDocument body={body} annotations={[note]} />);
  expect(container.textContent).toBe(text);
  expect([...container.querySelectorAll("mark")].map(mark => mark.textContent).join("")).toBe(quote);
});

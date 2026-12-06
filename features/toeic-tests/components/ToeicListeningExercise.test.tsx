// @vitest-environment jsdom
import { act } from "react";
import { createRoot, type Root } from "react-dom/client";
import { afterEach, beforeEach, expect, it, vi } from "vitest";
import { ToeicListeningExercise } from "./ToeicListeningExercise";

let container: HTMLDivElement;
let root: Root;
const rows = [{ label: "A", text: "We’ll have ten guests. Please take their names down today." }];
beforeEach(() => {
  vi.stubGlobal("IS_REACT_ACT_ENVIRONMENT", true);
  container = document.createElement("div");
  document.body.appendChild(container);
  root = createRoot(container);
});
afterEach(() => {
  act(() => root.unmount());
  container.remove();
  vi.unstubAllGlobals();
});
function click(text: string) {
  const button = [...container.querySelectorAll("button")].find(element => element.textContent === text);
  expect(button).toBeDefined();
  act(() => button!.click());
}
function key(element: Element, value: string, type = "keydown") {
  act(() => { element.dispatchEvent(new KeyboardEvent(type, { key: value, bubbles: true, cancelable: true })); });
}

it("sets the blank density, hints one character, and advances on a completed contraction", () => {
  act(() => root.render(<ToeicListeningExercise mode="blanks" rows={rows} />));
  expect(container.querySelectorAll("input")).toHaveLength(3);
  click("50%");
  expect(container.querySelectorAll("input")).toHaveLength(5);
  click("100%");
  const inputs = container.querySelectorAll("input");
  expect(inputs).toHaveLength(10);
  click("Gợi ý");
  expect(inputs[0].value).toBe("W");
  for (let i = 0; i < 4; i++) key(inputs[0], "Tab");
  expect(inputs[0].value).toBe("We’ll");
  expect(document.activeElement).toBe(inputs[1]);
  expect(container.querySelector('[role="status"]')?.textContent).toContain("1/10");
  click("Mở tất cả");
  expect(container.querySelector('[role="status"]')?.textContent).toContain("10/10");
});

it("reveals words in order with Tab and bulk controls, and clears them for new rows", () => {
  act(() => root.render(<ToeicListeningExercise mode="flip" rows={rows} />));
  expect(container.querySelector('[role="status"]')?.textContent).toContain("0/3");
  click("50%");
  expect(container.querySelector('[role="status"]')?.textContent).toContain("0/5");
  click("100%");
  click("Lật từ tiếp theo");
  click("Lật 3 từ");
  key(container.querySelector('[aria-label="Lật từ 5"]')!, "Tab");
  expect(container.querySelector('[role="status"]')?.textContent).toContain("5/10");
  click("Lật tất cả");
  expect(container.querySelector('[role="status"]')?.textContent).toContain("10/10");
  act(() => root.render(<ToeicListeningExercise mode="flip" rows={[{text: "Another sentence."}]} />));
  expect(container.querySelector('[role="status"]')?.textContent).toContain("0/1");
});

it.each(["blanks", "flip"] as const)("spreads the hidden words within every answer in %s mode", mode => {
  const choices = ["A", "B", "C", "D"].map(label => ({label, text: "one two three four five six seven eight nine ten"}));
  act(() => root.render(<ToeicListeningExercise mode={mode} rows={choices} />));
  for (const [percent, count] of [[30, 3], [50, 5], [100, 10]]) {
    click(`${percent}%`);
    const answerRows = [...container.querySelectorAll('[lang="en"]')];
    expect(answerRows).toHaveLength(4);
    for (const row of answerRows) {
      expect(row.querySelectorAll('input, button[aria-pressed]')).toHaveLength(count);
    }
  }
});

it("replays only the focused sentence on standalone Shift and ignores chorded Shift", () => {
  const synth = { speak: vi.fn(), cancel: vi.fn(), pause: vi.fn(), resume: vi.fn() };
  vi.stubGlobal("speechSynthesis", synth);
  vi.stubGlobal("SpeechSynthesisUtterance", class { constructor(public text: string) {} });
  act(() => root.render(<ToeicListeningExercise mode="flip" rows={rows} />));
  click("100%");
  const word = container.querySelector<HTMLElement>('[aria-label="Lật từ 5"]')!;
  act(() => word.focus());
  key(word, "Shift");
  key(word, "P");
  key(word, "Shift", "keyup");
  expect(synth.speak).not.toHaveBeenCalled();
  key(word, "Shift");
  key(word, "Shift", "keyup");
  expect(synth.speak.mock.calls[0][0].text).toBe("Please take their names down today.");
  key(word, "Control");
  key(word, "Control", "keyup");
  expect(synth.pause).toHaveBeenCalledOnce();
  act(() => container.querySelector<HTMLButtonElement>('[aria-label="Nghe lại câu 1"]')?.click());
  expect(synth.speak.mock.calls.at(-1)?.[0].text.trim()).toBe("We’ll have ten guests.");
});

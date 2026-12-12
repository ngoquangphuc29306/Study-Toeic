'use client';

import { useState } from 'react';
import {
  CheckCircle2,
  Eye,
  EyeOff,
  Lightbulb,
  RotateCcw,
  XCircle,
} from 'lucide-react';
import {
  canCheckQuizAttempt,
  checkQuizAttempt,
  createInitialAttempt,
  evaluateQuizAttempt,
  resetQuizAttempt,
  selectQuizOption,
} from '@/lib/knowledge-logic';
import {
  EssayPrompt,
  QuestionAttemptState,
  QuizQuestion,
} from '@/lib/knowledge-types';

interface ArticleExercisesProps {
  questions: QuizQuestion[];
  essayPrompt?: EssayPrompt;
}

export default function ArticleExercises({
  questions,
  essayPrompt,
}: ArticleExercisesProps) {
  const [attempts, setAttempts] = useState<Record<string, QuestionAttemptState>>(
    () =>
      Object.fromEntries(questions.map((q) => [q.id, createInitialAttempt()]))
  );
  const [showHints, setShowHints] = useState(false);
  const [showSample, setShowSample] = useState(false);
  const [draftText, setDraftText] = useState('');

  const handleSelect = (questionId: string, key: 'A' | 'B' | 'C' | 'D') => {
    setAttempts((prev) => ({
      ...prev,
      [questionId]: selectQuizOption(
        prev[questionId] ?? createInitialAttempt(),
        key
      ),
    }));
  };

  const handleCheck = (questionId: string) => {
    setAttempts((prev) => ({
      ...prev,
      [questionId]: checkQuizAttempt(
        prev[questionId] ?? createInitialAttempt()
      ),
    }));
  };

  const handleReset = (questionId: string) => {
    setAttempts((prev) => ({
      ...prev,
      [questionId]: resetQuizAttempt(),
    }));
  };

  return (
    <section
      id="bai-tap-thuc-hanh"
      aria-labelledby="heading-bai-tap"
      className="scroll-mt-20 pt-8 border-t border-[#EAE3DC] dark:border-[#2E2926]"
    >
      <div className="mb-5">
        <h2
          id="heading-bai-tap"
          className="text-xl font-bold tracking-tight text-[#1F1B18] dark:text-[#F3EFEA]"
        >
          Bài tập thực hành
        </h2>
        <p className="mt-1 text-sm text-[#5C544E] dark:text-[#A89F98]">
          Chọn một đáp án cho từng câu rồi bấm “Kiểm tra” để xem giải thích. Kết quả bài tập không lưu bảng điểm và không tự đánh dấu đã đọc bài.
        </p>
      </div>

      {/* MCQ list */}
      <div className="space-y-6">
        {questions.map((question, index) => {
          const attempt = attempts[question.id] ?? createInitialAttempt();
          const checkAllowed = canCheckQuizAttempt(attempt);
          const evaluation = evaluateQuizAttempt(question, attempt);

          return (
            <div
              key={question.id}
              data-testid={`quiz-question-${index + 1}`}
              className="rounded-xl border border-[#E8E2DC] bg-white p-5 sm:p-6 dark:border-[#2E2926] dark:bg-[#1F1C1A]"
            >
              <div className="flex flex-wrap items-center gap-x-2 gap-y-0.5 text-xs text-[#6B625B] dark:text-[#9D948C]">
                <span className="font-semibold text-[#A93556] dark:text-[#F093AE] tabular-nums">
                  Câu {index + 1} / {questions.length}
                </span>
                {question.contextTag && (
                  <>
                    <span aria-hidden="true">·</span>
                    <span>{question.contextTag}</span>
                  </>
                )}
              </div>

              <p className="mt-2.5 text-[15px] sm:text-base font-medium leading-relaxed text-[#1F1B18] dark:text-[#F3EFEA]">
                {question.prompt}
              </p>

              {/* Options */}
              <div
                role="radiogroup"
                aria-label={`Các lựa chọn cho Câu ${index + 1}`}
                className="mt-4 space-y-2.5"
              >
                {question.options.map((opt) => {
                  const isSelected = attempt.selectedKey === opt.key;
                  const isCorrectOpt = opt.key === question.correctKey;

                  let optionStyle =
                    'border-[#E6DFD8] bg-[#FCFBF9] text-[#2A2521] hover:border-[#D9BAC4] hover:bg-[#FDF8FA] dark:border-[#332E2A] dark:bg-[#191615] dark:text-[#EAE4DE] dark:hover:border-[#5D3846] dark:hover:bg-[#231B1E]';

                  if (attempt.checked) {
                    if (isCorrectOpt) {
                      optionStyle =
                        'border-[#86EFAC] bg-[#F0FDF4] text-[#14532D] dark:border-[#226B3F] dark:bg-[#14261B] dark:text-[#BBF7D0]';
                    } else if (isSelected && !isCorrectOpt) {
                      optionStyle =
                        'border-[#FCA5A5] bg-[#FEF2F2] text-[#7F1D1D] dark:border-[#7F2929] dark:bg-[#2A1616] dark:text-[#FECACA]';
                    } else {
                      optionStyle =
                        'border-[#ECE6E0] bg-[#FAF8F6] text-[#7D746D] opacity-75 dark:border-[#2A2623] dark:bg-[#171514] dark:text-[#7E7670]';
                    }
                  } else if (isSelected) {
                    optionStyle =
                      'border-[#C84B6E] bg-[#FDF2F5] text-[#1F1B18] dark:border-[#E87A9A] dark:bg-[#2F1E25] dark:text-[#F3EFEA]';
                  }

                  return (
                    <button
                      key={opt.key}
                      type="button"
                      role="radio"
                      aria-checked={isSelected}
                      disabled={attempt.checked}
                      onClick={() => handleSelect(question.id, opt.key)}
                      className={`flex w-full items-start gap-3 rounded-lg border px-4 py-3 text-left text-sm sm:text-[15px] transition-colors duration-150 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#C84B6E] disabled:cursor-default ${optionStyle}`}
                    >
                      <span
                        className={`mt-0.5 flex h-5 w-5 shrink-0 items-center justify-center rounded-full border text-xs font-semibold font-mono ${
                          attempt.checked && isCorrectOpt
                            ? 'border-[#15803D] bg-[#15803D] text-white dark:border-[#4ADE80] dark:bg-[#228B4E] dark:text-white'
                            : attempt.checked && isSelected && !isCorrectOpt
                              ? 'border-[#B91C1C] bg-[#B91C1C] text-white'
                              : isSelected
                                ? 'border-[#C84B6E] bg-[#C84B6E] text-white dark:border-[#E87A9A] dark:bg-[#C84B6E]'
                                : 'border-[#CFC7BF] text-[#6B625B] dark:border-[#4A433E] dark:text-[#A89F98]'
                        }`}
                      >
                        {opt.key}
                      </span>
                      <span className="flex-1 leading-snug">{opt.text}</span>
                      {attempt.checked && isCorrectOpt && (
                        <CheckCircle2
                          className="mt-0.5 h-4 w-4 shrink-0 text-[#15803D] dark:text-[#4ADE80]"
                          aria-label="Đáp án đúng"
                        />
                      )}
                      {attempt.checked && isSelected && !isCorrectOpt && (
                        <XCircle
                          className="mt-0.5 h-4 w-4 shrink-0 text-[#B91C1C] dark:text-[#F87171]"
                          aria-label="Lựa chọn chưa đúng"
                        />
                      )}
                    </button>
                  );
                })}
              </div>

              {/* Action controls */}
              <div className="mt-4 flex flex-wrap items-center gap-3">
                {!attempt.checked ? (
                  <button
                    type="button"
                    disabled={!checkAllowed}
                    onClick={() => handleCheck(question.id)}
                    className="inline-flex items-center justify-center rounded-lg bg-[#C84B6E] px-4 py-2 text-sm font-medium text-white transition-colors duration-150 hover:bg-[#B23D5E] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#C84B6E] disabled:cursor-not-allowed disabled:bg-[#E7DCE0] disabled:text-[#8E7D83] dark:disabled:bg-[#2E2729] dark:disabled:text-[#7D7276]"
                  >
                    Kiểm tra
                  </button>
                ) : (
                  <button
                    type="button"
                    onClick={() => handleReset(question.id)}
                    className="inline-flex items-center justify-center gap-1.5 rounded-lg border border-[#DDD5CD] bg-[#FAF8F6] px-3.5 py-2 text-sm font-medium text-[#2A2521] transition-colors duration-150 hover:bg-[#F0EAE4] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#C84B6E] dark:border-[#3A3430] dark:bg-[#26221F] dark:text-[#F3EFEA] dark:hover:bg-[#312C28]"
                  >
                    <RotateCcw className="h-3.5 w-3.5" aria-hidden="true" />
                    <span>Làm lại</span>
                  </button>
                )}

                {!attempt.checked && attempt.selectedKey === null && (
                  <span className="text-xs text-[#7D746D] dark:text-[#8E857E]">
                    Hãy chọn một đáp án trước khi kiểm tra.
                  </span>
                )}
              </div>

              {/* Feedback & Explanation (STRICTLY hidden until checked) */}
              {attempt.checked && (
                <div
                  role="status"
                  aria-live="polite"
                  className={`mt-4 rounded-lg border p-4 text-sm leading-relaxed ${
                    evaluation.status === 'correct'
                      ? 'border-[#BBF7D0] bg-[#F3FCF6] text-[#14532D] dark:border-[#235436] dark:bg-[#132219] dark:text-[#D1FAE5]'
                      : 'border-[#FECACA] bg-[#FEF5F5] text-[#7F1D1D] dark:border-[#642626] dark:bg-[#251515] dark:text-[#FEE2E2]'
                  }`}
                >
                  <div className="flex items-center gap-2 font-semibold">
                    {evaluation.status === 'correct' ? (
                      <>
                        <CheckCircle2
                          className="h-4 w-4 shrink-0 text-[#15803D] dark:text-[#4ADE80]"
                          aria-hidden="true"
                        />
                        <span>Chính xác — Đáp án đúng là {evaluation.correctOptionText}</span>
                      </>
                    ) : (
                      <>
                        <XCircle
                          className="h-4 w-4 shrink-0 text-[#B91C1C] dark:text-[#F87171]"
                          aria-hidden="true"
                        />
                        <span>
                          Chưa chính xác — Đáp án đúng là {evaluation.correctOptionText}
                        </span>
                      </>
                    )}
                  </div>
                  <p className="mt-2 text-[#2E2824] dark:text-[#E5DFD9]">
                    {question.explanation}
                  </p>
                </div>
              )}
            </div>
          );
        })}
      </div>

      {/* Written / Essay self-practice (hints + sample answer ONLY, no auto-grading) */}
      {essayPrompt && (
        <div
          data-testid="essay-practice"
          className="mt-7 rounded-xl border border-[#E8E2DC] bg-white p-5 sm:p-6 dark:border-[#2E2926] dark:bg-[#1F1C1A]"
        >
          <div className="flex flex-wrap items-center justify-between gap-2">
            <h3 className="text-base font-semibold text-[#1F1B18] dark:text-[#F3EFEA]">
              {essayPrompt.title}
            </h3>
            <span className="text-xs text-[#6B625B] dark:text-[#9D948C]">
              Tự luyện — không tự động chấm điểm
            </span>
          </div>

          <p className="mt-2 text-sm leading-relaxed text-[#5C544E] dark:text-[#A89F98]">
            {essayPrompt.instruction}
          </p>

          <div className="mt-3 rounded-lg border border-[#ECE6E0] bg-[#FAF8F6] p-3.5 text-sm leading-relaxed text-[#2A2521] dark:border-[#302B28] dark:bg-[#171514] dark:text-[#E5DFD9]">
            {essayPrompt.taskText}
          </div>

          <div className="mt-4">
            <label
              htmlFor={`essay-input-${essayPrompt.id}`}
              className="block text-xs font-medium text-[#5C544E] dark:text-[#A89F98] mb-1.5"
            >
              Khung nháp tự luyện (tùy chọn)
            </label>
            <textarea
              id={`essay-input-${essayPrompt.id}`}
              rows={4}
              value={draftText}
              onChange={(e) => setDraftText(e.target.value)}
              placeholder="Viết nháp câu trả lời hoặc dàn ý của bạn tại đây trước khi đối chiếu với bài mẫu..."
              className="w-full rounded-lg border border-[#E2DBD4] bg-[#FCFBF9] p-3 text-sm leading-relaxed text-[#1F1B18] placeholder:text-[#8E847C] focus:border-[#C84B6E] focus:outline-none focus:ring-2 focus:ring-[#C84B6E]/20 dark:border-[#332E2A] dark:bg-[#181615] dark:text-[#F3EFEA] dark:placeholder:text-[#7D746D]"
            />
          </div>

          <div className="mt-4 flex flex-wrap items-center gap-2.5">
            <button
              type="button"
              aria-expanded={showHints}
              onClick={() => setShowHints((prev) => !prev)}
              className="inline-flex items-center gap-1.5 rounded-lg border border-[#DDD5CD] bg-[#FAF8F6] px-3.5 py-2 text-sm font-medium text-[#2A2521] transition-colors hover:bg-[#F0EAE4] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#C84B6E] dark:border-[#3A3430] dark:bg-[#26221F] dark:text-[#F3EFEA] dark:hover:bg-[#312C28]"
            >
              <Lightbulb className="h-4 w-4 text-[#C84B6E] dark:text-[#E87A9A]" aria-hidden="true" />
              <span>{showHints ? 'Ẩn gợi ý' : 'Xem gợi ý'}</span>
            </button>

            <button
              type="button"
              aria-expanded={showSample}
              onClick={() => setShowSample((prev) => !prev)}
              className="inline-flex items-center gap-1.5 rounded-lg border border-[#E5CCD5] bg-[#FDF2F5] px-3.5 py-2 text-sm font-medium text-[#A93556] transition-colors hover:bg-[#F9E3EA] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#C84B6E] dark:border-[#53303E] dark:bg-[#2F1E25] dark:text-[#F49BB4] dark:hover:bg-[#3C252E]"
            >
              {showSample ? (
                <EyeOff className="h-4 w-4" aria-hidden="true" />
              ) : (
                <Eye className="h-4 w-4" aria-hidden="true" />
              )}
              <span>{showSample ? 'Ẩn bài mẫu' : 'Xem bài mẫu'}</span>
            </button>
          </div>

          {showHints && (
            <div className="mt-4 rounded-lg border border-[#EAE3DC] bg-[#FAF8F6] p-4 dark:border-[#302B28] dark:bg-[#171514]">
              <p className="text-xs font-semibold text-[#5C544E] dark:text-[#C5BDB6]">
                Gợi ý triển khai
              </p>
              <ul className="mt-2 list-disc space-y-1.5 pl-5 text-sm leading-relaxed text-[#3D3631] dark:text-[#DDD6CF]">
                {essayPrompt.hints.map((hint, idx) => (
                  <li key={idx}>{hint}</li>
                ))}
              </ul>
            </div>
          )}

          {showSample && (
            <div className="mt-4 rounded-lg border border-[#ECD3DC] bg-[#FDF9FA] p-4 dark:border-[#4A2E38] dark:bg-[#241A1E]">
              <p className="text-xs font-semibold text-[#A93556] dark:text-[#F093AE]">
                Bài mẫu tham khảo
              </p>
              <p className="mt-2 whitespace-pre-line text-sm leading-relaxed text-[#1F1B18] dark:text-[#F3EFEA]">
                {essayPrompt.sampleAnswer}
              </p>
              <p className="mt-3 border-t border-[#EFE0E5] pt-2.5 text-xs leading-relaxed text-[#5C544E] dark:border-[#3D262F] dark:text-[#B5AAA2]">
                <strong className="font-semibold text-[#3D3631] dark:text-[#E5DFD9]">
                  Phân tích nhanh:
                </strong>{' '}
                {essayPrompt.sampleNotes}
              </p>
            </div>
          )}
        </div>
      )}
    </section>
  );
}

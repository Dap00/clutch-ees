"use client";

import { useEffect, useState } from "react";
import { answerPractice, finishPractice } from "../actions";

type Question = {
  id: string;
  subject: string;
  body: string;
  options: string[];
  answerCount: number;
};

export type Revealed = {
  selected: number[];
  correctIndices: number[];
  isCorrect: boolean;
  explanation: string | null;
};

type Props = {
  attemptId: string;
  questions: Question[];
  initialRevealed: Record<string, Revealed>;
};

const LETTERS = ["A", "B", "C", "D", "E", "F"];

export function PracticeClient({ attemptId, questions, initialRevealed }: Props) {
  const [revealed, setRevealed] = useState<Record<string, Revealed>>(initialRevealed);
  const [picks, setPicks] = useState<Record<string, number[]>>({});
  const [current, setCurrent] = useState(0);
  const [pendingId, setPendingId] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [finishing, setFinishing] = useState(false);

  const total = questions.length;
  const question = questions[current];
  const answeredCount = Object.keys(revealed).length;
  const correctCount = Object.values(revealed).filter((r) => r.isCorrect).length;

  async function submit(questionId: string, indices: number[]) {
    setPendingId(questionId);
    setError(null);
    const res = await answerPractice(attemptId, questionId, indices);
    setPendingId(null);
    if ("error" in res) {
      setError(res.error);
      return;
    }
    setRevealed((prev) => ({
      ...prev,
      [questionId]: {
        selected: indices,
        correctIndices: res.correctIndices,
        isCorrect: res.isCorrect,
        explanation: res.explanation,
      },
    }));
  }

  function choose(q: Question, index: number) {
    if (revealed[q.id] || pendingId) return;
    // One-answer questions are checked straight away. Two-answer questions toggle each option.
    if (q.answerCount === 1) {
      void submit(q.id, [index]);
      return;
    }
    setPicks((prev) => {
      const current = prev[q.id] ?? [];
      const next = current.includes(index)
        ? current.filter((i) => i !== index)
        : [...current, index];
      return { ...prev, [q.id]: next };
    });
  }

  function handleFinish() {
    if (finishing) return;
    const unanswered = total - answeredCount;
    const message =
      unanswered > 0
        ? `You have ${unanswered} question(s) not answered. They count as wrong. Finish anyway?`
        : "Finish this practice session?";
    if (!window.confirm(message)) return;
    setFinishing(true);
    void finishPractice(attemptId);
  }

  // Keyboard: 1 to 6 pick an option, arrows move, Enter checks a two-answer question.
  // This sits above the early return below, so React always sees the hooks in the same order.
  useEffect(() => {
    function onKey(e: KeyboardEvent) {
      const tag = (e.target as HTMLElement | null)?.tagName;
      if (tag === "INPUT" || tag === "TEXTAREA" || tag === "SELECT") return;
      if (e.ctrlKey || e.metaKey || e.altKey) return;
      const q = questions[current];
      if (!q) return;
      if (e.key === "ArrowLeft") setCurrent((c) => Math.max(0, c - 1));
      else if (e.key === "ArrowRight") setCurrent((c) => Math.min(questions.length - 1, c + 1));
      else if (e.key === "Enter" && q.answerCount > 1 && (picks[q.id]?.length ?? 0) === q.answerCount && !revealed[q.id] && !pendingId) {
        void submit(q.id, picks[q.id] ?? []);
      } else if (/^[1-6]$/.test(e.key) && Number(e.key) <= q.options.length) {
        choose(q, Number(e.key) - 1);
      }
    }
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  });

  if (total === 0 || !question) {
    return <p className="p-6">This practice session has no questions.</p>;
  }

  const result = revealed[question.id];
  const picked = picks[question.id] ?? [];
  const readyToCheck = picked.length === question.answerCount && pendingId === null;

  return (
    <main className="mx-auto flex max-w-2xl flex-col gap-4 p-4">
      <div className="sticky top-0 z-10 flex items-center justify-between rounded-lg bg-white/95 p-3 shadow">
        <span className="text-lg font-bold">Score {correctCount} / {answeredCount}</span>
        <span className="text-sm text-zinc-600">{answeredCount} of {total} answered</span>
      </div>

      {error && (
        <p className="rounded-lg bg-red-50 p-3 text-sm text-red-700">{error}</p>
      )}

      <section className="flex flex-col gap-4 rounded-lg border p-5">
        <p className="text-sm text-zinc-500">
          Question {current + 1} of {total} · {question.subject}
        </p>
        <p className="text-lg font-medium">{question.body}</p>

        {question.answerCount > 1 && !result && (
          <p className="text-sm font-medium">Choose {question.answerCount} answers.</p>
        )}

        <div className="flex flex-col gap-2">
          {question.options.map((option, i) => {
            let style = "hover:bg-zinc-50";
            if (result) {
              if (result.correctIndices.includes(i)) style = "border-green-700 bg-green-50";
              else if (result.selected.includes(i)) style = "border-red-600 bg-red-50";
            } else if (picked.includes(i)) {
              style = "border-zinc-900 bg-zinc-100";
            }
            return (
              <button
                key={i}
                type="button"
                disabled={!!result || pendingId !== null}
                onClick={() => choose(question, i)}
                className={`flex items-start gap-3 rounded-lg border p-3 text-left ${style} disabled:cursor-default`}
              >
                <span className="font-bold">{LETTERS[i]}.</span>
                <span>{option}</span>
              </button>
            );
          })}
        </div>

        {!result && question.answerCount > 1 && (
          <button
            type="button"
            onClick={() => submit(question.id, picked)}
            disabled={!readyToCheck}
            className="self-start rounded-lg bg-zinc-900 px-5 py-2 text-white disabled:opacity-40"
          >
            Check answer
          </button>
        )}

        {result && (
          <div className="flex flex-col gap-2 rounded-lg bg-zinc-50 p-4 text-sm">
            <p className={`font-bold ${result.isCorrect ? "text-green-700" : "text-red-700"}`}>
              {result.isCorrect
                ? "Correct"
                : `Not quite. The ${result.correctIndices.length > 1 ? "answers are" : "answer is"} ${result.correctIndices
                    .map((i) => LETTERS[i])
                    .join(" and ")}.`}
            </p>
            {result.explanation && <p className="text-zinc-700">{result.explanation}</p>}
          </div>
        )}
      </section>

      <div className="flex justify-between">
        <button
          type="button"
          onClick={() => setCurrent((c) => Math.max(0, c - 1))}
          disabled={current === 0}
          className="rounded-lg border px-4 py-2 disabled:opacity-40"
        >
          Previous
        </button>
        <button
          type="button"
          onClick={() => setCurrent((c) => Math.min(total - 1, c + 1))}
          disabled={current === total - 1}
          className="rounded-lg border px-4 py-2 disabled:opacity-40"
        >
          Next
        </button>
      </div>

      <div className="grid grid-cols-6 gap-2 sm:grid-cols-10">
        {questions.map((q, i) => {
          const r = revealed[q.id];
          const colour = !r ? "bg-zinc-50" : r.isCorrect ? "bg-green-100" : "bg-red-100";
          return (
            <button
              key={q.id}
              type="button"
              onClick={() => setCurrent(i)}
              className={`rounded border py-2 text-sm ${colour} ${
                i === current ? "border-zinc-900 font-bold" : ""
              }`}
            >
              {i + 1}
            </button>
          );
        })}
      </div>

      <button
        type="button"
        onClick={handleFinish}
        disabled={finishing}
        className="rounded-lg bg-zinc-900 px-6 py-3 text-white hover:bg-zinc-700 disabled:opacity-60"
      >
        {finishing ? "Finishing..." : "Finish practice"}
      </button>
    </main>
  );
}

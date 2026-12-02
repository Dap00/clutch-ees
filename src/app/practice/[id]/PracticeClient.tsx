"use client";

import { useState } from "react";
import { answerPractice, finishPractice } from "../actions";

type Question = { id: string; subject: string; body: string; options: string[] };

export type Revealed = {
  selected: number;
  correctIndex: number;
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
  const [current, setCurrent] = useState(0);
  const [pendingId, setPendingId] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [finishing, setFinishing] = useState(false);

  const total = questions.length;
  const question = questions[current];
  const answeredCount = Object.keys(revealed).length;
  const correctCount = Object.values(revealed).filter((r) => r.isCorrect).length;

  async function choose(questionId: string, index: number) {
    if (revealed[questionId] || pendingId) return;
    setPendingId(questionId);
    setError(null);
    const res = await answerPractice(attemptId, questionId, index);
    setPendingId(null);
    if ("error" in res) {
      setError(res.error);
      return;
    }
    setRevealed((prev) => ({
      ...prev,
      [questionId]: {
        selected: index,
        correctIndex: res.correctIndex,
        isCorrect: res.isCorrect,
        explanation: res.explanation,
      },
    }));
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

  if (total === 0 || !question) {
    return <p className="p-6">This practice session has no questions.</p>;
  }

  const result = revealed[question.id];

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

        <div className="flex flex-col gap-2">
          {question.options.map((option, i) => {
            let style = "hover:bg-zinc-50";
            if (result) {
              if (i === result.correctIndex) style = "border-green-700 bg-green-50";
              else if (i === result.selected) style = "border-red-600 bg-red-50";
            }
            return (
              <button
                key={i}
                type="button"
                disabled={!!result || pendingId !== null}
                onClick={() => choose(question.id, i)}
                className={`flex items-start gap-3 rounded-lg border p-3 text-left ${style} disabled:cursor-default`}
              >
                <span className="font-bold">{LETTERS[i]}.</span>
                <span>{option}</span>
              </button>
            );
          })}
        </div>

        {result && (
          <div className="flex flex-col gap-2 rounded-lg bg-zinc-50 p-4 text-sm">
            <p className={`font-bold ${result.isCorrect ? "text-green-700" : "text-red-700"}`}>
              {result.isCorrect
                ? "Correct"
                : `Not quite. The answer is ${LETTERS[result.correctIndex]}.`}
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

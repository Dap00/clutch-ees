"use client";

import { useEffect, useRef, useState } from "react";
import { saveAnswer, submitTest } from "../actions";

type Question = {
  id: string;
  subject: string;
  body: string;
  options: string[];
  answerCount: number;
};

type Props = {
  attemptId: string;
  startedAt: string;
  serverNow: string;
  timeLimitSeconds: number;
  questions: Question[];
  initialAnswers: Record<string, number[]>;
};

const LETTERS = ["A", "B", "C", "D", "E", "F"];

function formatTime(totalSeconds: number) {
  const s = Math.max(0, Math.ceil(totalSeconds));
  const m = Math.floor(s / 60);
  return `${m}:${(s % 60).toString().padStart(2, "0")}`;
}

export function TestClient({
  attemptId,
  startedAt,
  serverNow,
  timeLimitSeconds,
  questions,
  initialAnswers,
}: Props) {
  const startMs = new Date(startedAt).getTime();
  const serverMs = new Date(serverNow).getTime();

  const [nowMs, setNowMs] = useState<number | null>(null);
  const [answers, setAnswers] = useState<Record<string, number[]>>(initialAnswers);
  const [current, setCurrent] = useState(0);
  const [saveError, setSaveError] = useState<string | null>(null);
  const [submitting, setSubmitting] = useState(false);
  const submittedRef = useRef(false);

  // Count down using the server's clock, so a wrong time on the phone doesn't affect the test.
  useEffect(() => {
    const offset = serverMs - Date.now();
    const tick = () => setNowMs(Date.now() + offset);
    tick();
    const id = setInterval(tick, 250);
    return () => clearInterval(id);
  }, [serverMs]);

  const elapsed = nowMs === null ? 0 : Math.max(0, (nowMs - startMs) / 1000);
  const remaining = timeLimitSeconds - elapsed;
  const timeUp = nowMs !== null && remaining <= 0;

  // Submit automatically when the time runs out.
  useEffect(() => {
    if (!timeUp || submittedRef.current) return;
    submittedRef.current = true;
    setSubmitting(true);
    void submitTest(attemptId);
  }, [timeUp, attemptId]);

  function handleSubmit() {
    if (submittedRef.current) return;
    const unanswered = questions.filter((q) => !(answers[q.id]?.length)).length;
    const message =
      unanswered > 0
        ? `You have ${unanswered} unanswered question(s). Submit anyway?`
        : "Submit your test now?";
    if (!window.confirm(message)) return;
    submittedRef.current = true;
    setSubmitting(true);
    void submitTest(attemptId);
  }

  function choose(question: Question, index: number) {
    if (timeUp || submitting) return;
    const current = answers[question.id] ?? [];
    // One-answer questions replace the choice. Two-answer questions toggle each option.
    const next =
      question.answerCount === 1
        ? [index]
        : current.includes(index)
          ? current.filter((i) => i !== index)
          : [...current, index];
    setAnswers((prev) => ({ ...prev, [question.id]: next }));
    saveAnswer(attemptId, question.id, next).then((res) => {
      setSaveError(res.error ?? null);
    });
  }

  const total = questions.length;
  const question = questions[current];
  // Pace is worked out from this test's own length, so it stays right whatever time was chosen.
  const secondsPerQuestion = total ? timeLimitSeconds / total : 14;
  const onPaceQuestion = Math.min(total, Math.floor(elapsed / secondsPerQuestion) + 1);
  const behindPace = current + 1 < onPaceQuestion;
  const lowTime = remaining <= 60 && nowMs !== null;

  // Keyboard: 1 to 6 pick an option, left and right arrows move between questions.
  useEffect(() => {
    function onKey(e: KeyboardEvent) {
      const tag = (e.target as HTMLElement | null)?.tagName;
      if (tag === "INPUT" || tag === "TEXTAREA" || tag === "SELECT") return;
      if (e.ctrlKey || e.metaKey || e.altKey) return;
      const q = questions[current];
      if (!q) return;
      if (e.key === "ArrowLeft") setCurrent((c) => Math.max(0, c - 1));
      else if (e.key === "ArrowRight") setCurrent((c) => Math.min(questions.length - 1, c + 1));
      else if (/^[1-6]$/.test(e.key) && Number(e.key) <= q.options.length) choose(q, Number(e.key) - 1);
    }
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  });

  if (total === 0 || !question) {
    return <p className="p-6">This test has no questions.</p>;
  }

  return (
    <main className="mx-auto flex max-w-2xl flex-col gap-4 p-4">
      <div className="sticky top-0 z-10 flex items-center justify-between gap-3 rounded-lg bg-white p-3 text-zinc-900 shadow">
        {/* Timer block: dark normally, amber under 5 minutes, pulsing red under 1 minute. */}
        <span
          className={`rounded-lg px-4 py-2 font-mono text-4xl font-bold sm:text-5xl ${
            lowTime
              ? "animate-pulse bg-red-600 text-white"
              : nowMs !== null && remaining <= 300
                ? "bg-amber-400 text-zinc-900"
                : "bg-zinc-900 text-white"
          }`}
        >
          {nowMs === null ? "--:--" : formatTime(remaining)}
        </span>
        <span className={`text-sm ${behindPace ? "text-red-600" : "text-zinc-600"}`}>
          {behindPace
            ? `Behind pace. You should be on Q${onPaceQuestion}.`
            : `On pace (Q${onPaceQuestion} by now)`}
        </span>
      </div>

      {(timeUp || submitting) && (
        <p className="rounded-lg bg-amber-50 p-3 text-sm text-amber-800">
          {timeUp ? "Time is up. Submitting..." : "Submitting..."}
        </p>
      )}
      {saveError && (
        <p className="rounded-lg bg-red-50 p-3 text-sm text-red-700">
          Your last answer was not saved ({saveError}). Check your connection, then pick it again.
        </p>
      )}

      <section className="flex flex-col gap-4 rounded-lg border p-5">
        <p className="text-sm text-zinc-500">
          Question {current + 1} of {total} · {question.subject}
        </p>
        <p className="text-lg font-medium">{question.body}</p>

        {question.answerCount > 1 && (
          <p className="text-sm font-medium">Choose {question.answerCount} answers.</p>
        )}

        <div className="flex flex-col gap-2">
          {question.options.map((option, i) => {
            const selected = answers[question.id]?.includes(i) ?? false;
            return (
              <button
                key={i}
                type="button"
                disabled={timeUp || submitting}
                onClick={() => choose(question, i)}
                className={`flex items-start gap-3 rounded-lg border p-3 text-left text-zinc-900 ${
                  selected ? "border-green-700 bg-green-100 font-semibold" : "bg-white hover:bg-zinc-50"
                } disabled:opacity-60`}
              >
                <span className="font-bold">{LETTERS[i]}.</span>
                <span>{option}</span>
              </button>
            );
          })}
        </div>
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
          const answered = (answers[q.id]?.length ?? 0) > 0;
          return (
            <button
              key={q.id}
              type="button"
              onClick={() => setCurrent(i)}
              className={`rounded border py-2 text-sm ${
                i === current
                  ? "border-zinc-900 font-bold"
                  : answered
                    ? "bg-green-100"
                    : "bg-zinc-50"
              }`}
            >
              {i + 1}
            </button>
          );
        })}
      </div>

      <button
        type="button"
        onClick={handleSubmit}
        disabled={timeUp || submitting}
        className="rounded-lg bg-zinc-900 px-6 py-3 text-white hover:bg-zinc-700 disabled:opacity-60"
      >
        Submit test
      </button>
    </main>
  );
}

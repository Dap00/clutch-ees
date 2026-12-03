"use client";

import { useEffect, useRef, useState } from "react";
import { saveAnswer, submitTest } from "../actions";
import { IWO_SECONDS_PER_MINUTE } from "@/lib/test/config";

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
  iwo: boolean;
};

const LETTERS = ["A", "B", "C", "D", "E", "F"];
const IWO_PAGE_SIZE = 5;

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
  iwo,
}: Props) {
  const startMs = new Date(startedAt).getTime();
  const serverMs = new Date(serverNow).getTime();

  const [nowMs, setNowMs] = useState<number | null>(null);
  const [answers, setAnswers] = useState<Record<string, number[]>>(initialAnswers);
  // Index of the question the user is on. In Iwo mode, the page holds the 5 questions around it.
  const [current, setCurrent] = useState(0);
  const [saveError, setSaveError] = useState<string | null>(null);
  const [submitting, setSubmitting] = useState(false);
  const submittedRef = useRef(false);
  // Flags and crossed-out options live on this screen only, so they clear on refresh.
  const [flagged, setFlagged] = useState<Record<string, boolean>>({});
  const [struck, setStruck] = useState<Record<string, number[]>>({});
  const touchStartX = useRef<number | null>(null);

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
    const currentPicks = answers[question.id] ?? [];
    // One-answer questions replace the choice. Two-answer questions toggle each option.
    const next =
      question.answerCount === 1
        ? [index]
        : currentPicks.includes(index)
          ? currentPicks.filter((i) => i !== index)
          : [...currentPicks, index];
    setAnswers((prev) => ({ ...prev, [question.id]: next }));
    saveAnswer(attemptId, question.id, next).then((res) => {
      setSaveError(res.error ?? null);
    });
  }

  const total = questions.length;
  const pageSize = iwo ? IWO_PAGE_SIZE : 1;
  const pageCount = Math.max(1, Math.ceil(total / pageSize));
  const page = Math.floor(current / pageSize);
  const firstIndex = page * pageSize;
  const pageQuestions = questions.slice(firstIndex, firstIndex + pageSize);

  function goToPage(next: number) {
    const clamped = Math.max(0, Math.min(pageCount - 1, next));
    setCurrent(clamped * pageSize);
  }

  // Pace is worked out from this test's own length, so it stays right whatever time was chosen.
  const secondsPerQuestion = total ? timeLimitSeconds / total : 14;
  const onPaceQuestion = Math.min(total, Math.floor(elapsed / secondsPerQuestion) + 1);
  const behindPace = current + 1 < onPaceQuestion;
  // Iwo tests show the full minutes on the clock, while the real time runs at 30 seconds per minute.
  const clockRemaining = iwo ? remaining * (60 / IWO_SECONDS_PER_MINUTE) : remaining;
  const lowTime = clockRemaining <= 60 && nowMs !== null;

  function toggleFlag(questionId: string) {
    setFlagged((prev) => ({ ...prev, [questionId]: !prev[questionId] }));
  }

  function toggleStrike(questionId: string, index: number) {
    setStruck((prev) => {
      const currentStruck = prev[questionId] ?? [];
      const next = currentStruck.includes(index)
        ? currentStruck.filter((i) => i !== index)
        : [...currentStruck, index];
      return { ...prev, [questionId]: next };
    });
  }

  // Keyboard: arrows move between pages. In normal tests, 1 to 6 also pick an option.
  useEffect(() => {
    function onKey(e: KeyboardEvent) {
      const tag = (e.target as HTMLElement | null)?.tagName;
      if (tag === "INPUT" || tag === "TEXTAREA" || tag === "SELECT") return;
      if (e.ctrlKey || e.metaKey || e.altKey) return;
      if (total === 0) return;
      if (e.key === "ArrowLeft") goToPage(page - 1);
      else if (e.key === "ArrowRight") goToPage(page + 1);
      else if (!iwo && /^[1-6]$/.test(e.key)) {
        const q = questions[current];
        if (q && Number(e.key) <= q.options.length) choose(q, Number(e.key) - 1);
      }
    }
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  });

  if (total === 0 || pageQuestions.length === 0) {
    return <p className="p-6">This test has no questions.</p>;
  }

  function renderQuestion(question: Question, index: number) {
    return (
      <section key={question.id} className="flex flex-col gap-4 rounded-lg border bg-white p-5">
        <p className="text-sm text-zinc-500">
          Question {index + 1} of {total} · {question.subject}
        </p>
        <p className="text-lg font-medium">{question.body}</p>

        {question.answerCount > 1 && (
          <p className="text-sm font-medium">Choose {question.answerCount} answers.</p>
        )}

        <div className="flex flex-col gap-2">
          {question.options.map((option, i) => {
            const selected = answers[question.id]?.includes(i) ?? false;
            const crossedOut = struck[question.id]?.includes(i) ?? false;
            return (
              <div key={i} className="flex items-stretch gap-2">
                <button
                  type="button"
                  disabled={timeUp || submitting}
                  onClick={() => choose(question, i)}
                  className={`flex flex-1 items-start gap-3 rounded-lg border p-3 text-left text-zinc-900 ${
                    selected ? "border-green-700 bg-green-100 font-semibold" : "bg-white hover:bg-zinc-50"
                  } disabled:opacity-60`}
                >
                  <span className="font-bold">{LETTERS[i]}.</span>
                  <span className={crossedOut ? "text-zinc-400 line-through" : ""}>{option}</span>
                </button>
                <button
                  type="button"
                  aria-label={crossedOut ? "Restore option" : "Cross out option"}
                  onClick={() => toggleStrike(question.id, i)}
                  className={`rounded-lg border px-3 text-sm font-bold ${
                    crossedOut ? "bg-zinc-900 text-white" : "bg-white text-zinc-500 hover:bg-zinc-50"
                  }`}
                >
                  ✕
                </button>
              </div>
            );
          })}
        </div>

        <button
          type="button"
          onClick={() => toggleFlag(question.id)}
          className={`self-start rounded-lg border px-4 py-2 text-sm font-semibold ${
            flagged[question.id] ? "border-amber-500 bg-amber-100 text-amber-900" : "bg-white text-zinc-700"
          }`}
        >
          {flagged[question.id] ? "Flagged for review ⚑" : "Flag for review"}
        </button>
      </section>
    );
  }

  return (
    <main className="mx-auto flex max-w-2xl flex-col gap-4 p-4">
      <div className="sticky top-0 z-10 flex items-center justify-between gap-3 rounded-lg bg-white p-3 text-zinc-900 shadow">
        {/* Timer block: dark normally, amber under 5 minutes, pulsing red under 1 minute. */}
        <span
          className={`rounded-lg px-4 py-2 font-mono text-4xl font-bold sm:text-5xl ${
            lowTime
              ? "animate-pulse bg-red-600 text-white"
              : nowMs !== null && clockRemaining <= 300
                ? "bg-amber-400 text-zinc-900"
                : "bg-zinc-900 text-white"
          }`}
        >
          {nowMs === null ? "--:--" : formatTime(clockRemaining)}
        </span>
        {/* The pace reminder is not shown in Iwo CBT Center tests. */}
        {!iwo && (
          <span className={`text-sm ${behindPace ? "text-red-600" : "text-zinc-600"}`}>
            {behindPace
              ? `Behind pace. You should be on Q${onPaceQuestion}.`
              : `On pace (Q${onPaceQuestion} by now)`}
          </span>
        )}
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

      <div
        className="flex flex-col gap-4"
        onTouchStart={(e) => {
          touchStartX.current = e.touches[0].clientX;
        }}
        onTouchEnd={(e) => {
          if (touchStartX.current === null) return;
          const dx = e.changedTouches[0].clientX - touchStartX.current;
          touchStartX.current = null;
          // Swipe left for next page, right for previous, on phones.
          if (Math.abs(dx) < 60) return;
          if (dx < 0) goToPage(page + 1);
          else goToPage(page - 1);
        }}
      >
        {pageQuestions.map((q, i) => renderQuestion(q, firstIndex + i))}
      </div>

      <div className="flex items-center justify-between gap-3">
        <button
          type="button"
          onClick={() => goToPage(page - 1)}
          disabled={page === 0}
          className="rounded-lg border px-4 py-2 disabled:opacity-40"
        >
          Previous
        </button>
        {iwo && (
          <span className="text-sm text-zinc-600">
            Page {page + 1} of {pageCount}
          </span>
        )}
        <button
          type="button"
          onClick={() => goToPage(page + 1)}
          disabled={page >= pageCount - 1}
          className="rounded-lg border px-4 py-2 disabled:opacity-40"
        >
          Next
        </button>
      </div>

      <div className="grid grid-cols-6 gap-2 sm:grid-cols-10">
        {questions.map((q, i) => {
          const answered = (answers[q.id]?.length ?? 0) > 0;
          const onThisPage = i >= firstIndex && i < firstIndex + pageSize;
          return (
            <button
              key={q.id}
              type="button"
              onClick={() => setCurrent(i)}
              className={`relative rounded border py-2 text-sm ${
                onThisPage ? "border-zinc-900 font-bold" : "border-zinc-200"
              } ${answered ? "bg-green-100" : "bg-zinc-50"}`}
            >
              {i + 1}
              {flagged[q.id] && (
                <span className="absolute right-1 top-1 h-2 w-2 rounded-full bg-amber-500" />
              )}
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

import { connection } from "next/server";
import { redirect } from "next/navigation";
import { createClient } from "@/lib/supabase/server";
import { letterFor } from "@/lib/questions/grade";
import { createAdminClient } from "@/lib/supabase/admin";

export const instant = false;

type SearchParams = Promise<{ subject?: string }>;

type Miss = {
  questionId: string;
  body: string;
  options: string[];
  correctIndices: number[];
  explanation: string | null;
  subject: string;
  yourPicks: number[];
};

// Each question appears once, using your most recent wrong answer to it.
export default async function ReviewPage({ searchParams }: { searchParams: SearchParams }) {
  await connection();
  const params = await searchParams;
  const supabase = await createClient();
  const { data: { user } } = await supabase.auth.getUser();
  if (!user) redirect("/login");

  // Only finished sessions count. Answers in a test still running are not graded yet.
  const { data: finished } = await supabase
    .from("attempts")
    .select("id")
    .not("submitted_at", "is", null)
    .order("started_at", { ascending: false })
    .limit(200);

  const rankByAttempt = new Map((finished ?? []).map((a, i) => [a.id, i]));
  const attemptIds = [...rankByAttempt.keys()];

  const wrongByQuestion = new Map<string, { attemptRank: number; picks: number[] }>();
  if (attemptIds.length > 0) {
    const { data: wrong } = await supabase
      .from("attempt_answers")
      .select("attempt_id, question_id, selected_indices, selected_index")
      .in("attempt_id", attemptIds)
      .eq("is_correct", false)
      .limit(1000);

    // Most recent first: a lower rank means a more recent attempt.
    const sorted = [...(wrong ?? [])].sort(
      (a, b) => (rankByAttempt.get(a.attempt_id) ?? 0) - (rankByAttempt.get(b.attempt_id) ?? 0)
    );
    for (const w of sorted) {
      if (wrongByQuestion.has(w.question_id)) continue;
      const picks: number[] = w.selected_indices?.length
        ? w.selected_indices
        : w.selected_index == null
          ? []
          : [w.selected_index];
      wrongByQuestion.set(w.question_id, {
        attemptRank: rankByAttempt.get(w.attempt_id) ?? 0,
        picks,
      });
    }
  }

  const questionIds = [...wrongByQuestion.keys()];
  const details: {
    id: string;
    subject: string;
    body: string;
    options: string[];
    correct_indices: number[];
    explanation: string | null;
  }[] = [];
  for (let i = 0; i < questionIds.length; i += 100) {
    // Only the questions you got wrong are looked up, so the answers shown are ones you've already seen.
    const { data } = await createAdminClient()
      .from("questions")
      .select("id, subject, body, options, correct_indices, explanation")
      .in("id", questionIds.slice(i, i + 100));
    details.push(...(data ?? []));
  }

  const misses: Miss[] = details
    .map((d) => ({
      questionId: d.id,
      body: d.body,
      options: d.options,
      correctIndices: d.correct_indices,
      explanation: d.explanation,
      subject: d.subject,
      yourPicks: wrongByQuestion.get(d.id)?.picks ?? [],
      rank: wrongByQuestion.get(d.id)?.attemptRank ?? 0,
    }))
    .sort((a, b) => a.rank - b.rank)
    .map(({ rank: _rank, ...m }) => m);

  const subjects = [...new Set(misses.map((m) => m.subject))].sort();
  const visible = params.subject ? misses.filter((m) => m.subject === params.subject) : misses;

  return (
    <main className="mx-auto flex max-w-3xl flex-col gap-6 p-6">
      <div className="flex items-center justify-between">
        <h1 className="text-3xl font-bold">Review mistakes</h1>
        <a href="/dashboard" className="text-sm text-zinc-600 underline">Back to dashboard</a>
      </div>

      {misses.length === 0 ? (
        <p className="text-zinc-600">No mistakes yet. Finished tests and practice will show up here.</p>
      ) : (
        <>
          <form method="get" action="/review" className="flex flex-wrap items-end gap-3 rounded-lg border p-4">
            <label className="flex flex-col gap-1 text-sm">
              Subject
              <select name="subject" defaultValue={params.subject ?? ""} className="rounded border p-2">
                <option value="">All subjects</option>
                {subjects.map((s) => (
                  <option key={s} value={s}>{s}</option>
                ))}
              </select>
            </label>
            <button type="submit" className="rounded-lg bg-zinc-900 px-4 py-2 text-white">Show</button>
            <a href="/review" className="rounded-lg border px-4 py-2">Clear</a>
          </form>

          <p className="text-sm text-zinc-600">
            {visible.length} question{visible.length === 1 ? "" : "s"} to review
          </p>

          {visible.map((m) => (
            <div key={m.questionId} className="flex flex-col gap-3 rounded-lg border p-5">
              <p className="text-xs text-zinc-500">{m.subject}</p>
              <p className="font-medium">{m.body}</p>
              <ul className="flex flex-col gap-1 text-sm">
                {m.options.map((option, i) => {
                  const correct = m.correctIndices.includes(i);
                  const picked = m.yourPicks.includes(i);
                  return (
                    <li
                      key={i}
                      className={correct ? "font-semibold text-green-700" : picked ? "text-red-700" : "text-zinc-700"}
                    >
                      {letterFor(i)}. {option}
                      {correct && " (correct)"}
                      {picked && !correct && " (your answer)"}
                    </li>
                  );
                })}
              </ul>
              {m.explanation && <p className="rounded-lg bg-zinc-50 p-3 text-sm text-zinc-700">{m.explanation}</p>}
            </div>
          ))}
        </>
      )}
    </main>
  );
}

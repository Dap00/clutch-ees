import { connection } from "next/server";
import { redirect } from "next/navigation";
import { createClient } from "@/lib/supabase/server";
import { createAdminClient } from "@/lib/supabase/admin";
import { formatDuration, timeUsedSeconds } from "@/lib/results/format";
import { SubjectChart, type SubjectRow } from "./SubjectChart";

export const instant = false;

// Used for both timed tests and practice sessions. The attempt's mode decides the wording.
export default async function ResultsPage({ params }: { params: Promise<{ id: string }> }) {
  await connection();
  const { id } = await params;
  const supabase = await createClient();
  const { data: { user } } = await supabase.auth.getUser();
  if (!user) redirect("/login");

  const { data: attempt } = await supabase
    .from("attempts")
    .select("id, mode, subject, started_at, submitted_at, time_limit_seconds, score, total, timed_out, question_ids")
    .eq("id", id)
    .single();

  if (!attempt) redirect("/dashboard");
  if (!attempt.submitted_at) {
    redirect(attempt.mode === "practice" ? `/practice/${id}` : `/test/${id}`);
  }

  // Accuracy by subject. Unanswered questions count as wrong, matching the score.
  const questionIds: string[] = attempt.question_ids;
  const subjectById = new Map<string, string>();
  for (let i = 0; i < questionIds.length; i += 100) {
    const { data } = await createAdminClient()
      .from("questions_public")
      .select("id, subject")
      .in("id", questionIds.slice(i, i + 100));
    for (const q of data ?? []) subjectById.set(q.id, q.subject);
  }

  const { data: answers } = await supabase
    .from("attempt_answers")
    .select("question_id, is_correct")
    .eq("attempt_id", id);
  const correctIds = new Set((answers ?? []).filter((a) => a.is_correct).map((a) => a.question_id));

  const stats = new Map<string, { correct: number; total: number }>();
  for (const qid of questionIds) {
    const subject = subjectById.get(qid) ?? "Unknown";
    const entry = stats.get(subject) ?? { correct: 0, total: 0 };
    entry.total++;
    if (correctIds.has(qid)) entry.correct++;
    stats.set(subject, entry);
  }
  const rows: SubjectRow[] = [...stats.entries()]
    .map(([subject, s]) => ({
      subject,
      correct: s.correct,
      total: s.total,
      percent: s.total ? Math.round((s.correct / s.total) * 100) : 0,
    }))
    .sort((a, b) => a.subject.localeCompare(b.subject));

  const isPractice = attempt.mode === "practice";
  const percent = attempt.total ? Math.round((attempt.score / attempt.total) * 100) : 0;
  const timeUsed = formatDuration(timeUsedSeconds(attempt));

  return (
    <main className="mx-auto flex max-w-2xl flex-col items-center gap-6 p-6">
      <h1 className="text-3xl font-bold">{isPractice ? "Practice result" : "Test result"}</h1>
      <p className="text-5xl font-bold">
        {attempt.score} / {attempt.total}
      </p>
      <p className="text-zinc-600">
        {percent}% · time used {timeUsed}
        {!isPractice && ` of ${Math.round(attempt.time_limit_seconds / 60)} min`}
      </p>

      {attempt.timed_out && (
        <p className="rounded-lg bg-amber-50 p-3 text-sm text-amber-800">
          This test was submitted after the time limit, so later answers were not counted.
        </p>
      )}

      <section className="flex w-full flex-col gap-3 rounded-lg border p-5">
        <h2 className="text-lg font-semibold">Accuracy by subject</h2>
        {rows.length > 0 ? (
          <>
            <SubjectChart rows={rows} />
            <ul className="text-sm text-zinc-700">
              {rows.map((r) => (
                <li key={r.subject}>
                  {r.subject}: {r.correct} of {r.total} ({r.percent}%)
                </li>
              ))}
            </ul>
          </>
        ) : (
          <p className="text-sm text-zinc-600">No questions to show.</p>
        )}
      </section>

      <div className="flex flex-wrap justify-center gap-4">
        <a
          href={isPractice ? "/practice" : "/test"}
          className="rounded-lg bg-green-700 px-6 py-3 text-white hover:bg-green-600"
        >
          {isPractice ? "Another practice" : "Another test"}
        </a>
        <a href="/history" className="rounded-lg border px-6 py-3">
          History
        </a>
        <a href="/dashboard" className="rounded-lg border px-6 py-3">
          Dashboard
        </a>
      </div>
    </main>
  );
}

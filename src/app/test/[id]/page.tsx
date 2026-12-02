import { redirect } from "next/navigation";
import { createClient } from "@/lib/supabase/server";
import { TestClient } from "./TestClient";

export const instant = false;

export default async function TestPage({ params }: { params: Promise<{ id: string }> }) {
  const { id } = await params;
  const supabase = await createClient();
  const { data: { user } } = await supabase.auth.getUser();
  if (!user) redirect("/login");

  const { data: attempt } = await supabase
    .from("attempts")
    .select("id, started_at, submitted_at, time_limit_seconds, question_ids")
    .eq("id", id)
    .single();

  if (!attempt) redirect("/test");
  if (attempt.submitted_at) redirect(`/test/${id}/results`);

  // Fetch in chunks so long tests (up to 180 minutes) don't exceed request size limits.
  // The correct answers are read only to count them. Only the count is sent to the browser.
  const ids: string[] = attempt.question_ids;
  const raw: {
    id: string;
    subject: string;
    body: string;
    options: string[];
    correct_indices: number[];
  }[] = [];
  for (let i = 0; i < ids.length; i += 100) {
    const { data } = await supabase
      .from("questions")
      .select("id, subject, body, options, correct_indices")
      .in("id", ids.slice(i, i + 100));
    raw.push(...(data ?? []));
  }

  const { data: saved } = await supabase
    .from("attempt_answers")
    .select("question_id, selected_indices, selected_index")
    .eq("attempt_id", id);

  // Keep the test's original random order.
  const order = new Map<string, number>(attempt.question_ids.map((qid: string, i: number) => [qid, i]));
  const ordered = raw
    .sort((a, b) => (order.get(a.id) ?? 0) - (order.get(b.id) ?? 0))
    .map((q) => ({
      id: q.id,
      subject: q.subject,
      body: q.body,
      options: q.options,
      answerCount: q.correct_indices.length,
    }));

  const initialAnswers: Record<string, number[]> = {};
  for (const s of saved ?? []) {
    initialAnswers[s.question_id] = s.selected_indices?.length
      ? s.selected_indices
      : s.selected_index == null
        ? []
        : [s.selected_index];
  }

  return (
    <TestClient
      attemptId={id}
      startedAt={attempt.started_at}
      serverNow={new Date().toISOString()}
      timeLimitSeconds={attempt.time_limit_seconds}
      questions={ordered}
      initialAnswers={initialAnswers}
    />
  );
}

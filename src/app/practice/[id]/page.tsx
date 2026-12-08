import { connection } from "next/server";
import { redirect } from "next/navigation";
import { createClient } from "@/lib/supabase/server";
import { createAdminClient } from "@/lib/supabase/admin";
import { PracticeClient, type Revealed } from "./PracticeClient";

export const instant = false;

export default async function PracticePage({ params }: { params: Promise<{ id: string }> }) {
  await connection();
  const { id } = await params;
  const supabase = await createClient();
  const { data: { user } } = await supabase.auth.getUser();
  if (!user) redirect("/login");

  const { data: attempt } = await supabase
    .from("attempts")
    .select("id, mode, submitted_at, question_ids")
    .eq("id", id)
    .single();

  if (!attempt || attempt.mode !== "practice") redirect("/practice");
  if (attempt.submitted_at) redirect("/practice");

  // questions_public has no answers in it, so the browser only gets the question and the number of answers.
  const ids: string[] = attempt.question_ids;
  const raw: {
    id: string;
    subject: string;
    body: string;
    options: string[];
    answer_count: number;
  }[] = [];
  for (let i = 0; i < ids.length; i += 100) {
    const { data } = await createAdminClient()
      .from("questions_public")
      .select("id, subject, body, options, answer_count")
      .in("id", ids.slice(i, i + 100));
    raw.push(...(data ?? []));
  }

  const order = new Map<string, number>(ids.map((qid, i) => [qid, i]));
  const questions = raw
    .sort((a, b) => (order.get(a.id) ?? 0) - (order.get(b.id) ?? 0))
    .map((q) => ({
      id: q.id,
      subject: q.subject,
      body: q.body,
      options: q.options,
      answerCount: q.answer_count,
    }));

  const { data: saved } = await supabase
    .from("attempt_answers")
    .select("question_id, selected_indices, selected_index, is_correct")
    .eq("attempt_id", id);

  // Rebuild feedback for questions already answered, so a refresh keeps the same view.
  // Answers are only read here for questions this person has already answered.
  const initialRevealed: Record<string, Revealed> = {};
  const savedIds = (saved ?? []).map((s) => s.question_id);
  if (savedIds.length > 0) {
    const details: { id: string; correct_indices: number[]; explanation: string | null }[] = [];
    for (let i = 0; i < savedIds.length; i += 100) {
      const { data } = await createAdminClient()
        .from("questions")
        .select("id, correct_indices, explanation")
        .in("id", savedIds.slice(i, i + 100));
      details.push(...(data ?? []));
    }
    const detailById = new Map(details.map((d) => [d.id, d]));
    for (const s of saved ?? []) {
      const d = detailById.get(s.question_id);
      if (!d) continue;
      const picks: number[] = s.selected_indices?.length
        ? s.selected_indices
        : s.selected_index == null
          ? []
          : [s.selected_index];
      initialRevealed[s.question_id] = {
        selected: picks,
        correctIndices: d.correct_indices,
        isCorrect: s.is_correct,
        explanation: d.explanation,
      };
    }
  }

  return (
    <PracticeClient
      attemptId={id}
      questions={questions}
      initialRevealed={initialRevealed}
    />
  );
}

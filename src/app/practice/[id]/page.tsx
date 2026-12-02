import { redirect } from "next/navigation";
import { createClient } from "@/lib/supabase/server";
import { PracticeClient, type Revealed } from "./PracticeClient";

export const instant = false;

export default async function PracticePage({ params }: { params: Promise<{ id: string }> }) {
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

  // Questions are fetched in chunks. correct_index is left out here, so the answer is only
  // sent to the browser for questions the person has already answered (see below).
  const ids: string[] = attempt.question_ids;
  const questions: { id: string; subject: string; body: string; options: string[] }[] = [];
  for (let i = 0; i < ids.length; i += 100) {
    const { data } = await supabase
      .from("questions")
      .select("id, subject, body, options")
      .in("id", ids.slice(i, i + 100));
    questions.push(...(data ?? []));
  }

  const order = new Map<string, number>(ids.map((qid, i) => [qid, i]));
  const ordered = [...questions].sort((a, b) => (order.get(a.id) ?? 0) - (order.get(b.id) ?? 0));

  const { data: saved } = await supabase
    .from("attempt_answers")
    .select("question_id, selected_index, is_correct")
    .eq("attempt_id", id);

  // Rebuild feedback for questions already answered, so a refresh keeps the same view.
  const initialRevealed: Record<string, Revealed> = {};
  const savedIds = (saved ?? []).map((s) => s.question_id);
  if (savedIds.length > 0) {
    const details: { id: string; correct_index: number; explanation: string | null }[] = [];
    for (let i = 0; i < savedIds.length; i += 100) {
      const { data } = await supabase
        .from("questions")
        .select("id, correct_index, explanation")
        .in("id", savedIds.slice(i, i + 100));
      details.push(...(data ?? []));
    }
    const detailById = new Map(details.map((d) => [d.id, d]));
    for (const s of saved ?? []) {
      const d = detailById.get(s.question_id);
      if (!d) continue;
      initialRevealed[s.question_id] = {
        selected: s.selected_index,
        correctIndex: d.correct_index,
        isCorrect: s.is_correct,
        explanation: d.explanation,
      };
    }
  }

  return (
    <PracticeClient
      attemptId={id}
      questions={ordered}
      initialRevealed={initialRevealed}
    />
  );
}

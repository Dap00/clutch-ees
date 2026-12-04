"use server";

import { redirect } from "next/navigation";
import { createClient } from "@/lib/supabase/server";
import { PRACTICE_SIZES } from "@/lib/practice/config";
import { normaliseCorrect, sameAnswers } from "@/lib/questions/grade";
import { createAdminClient } from "@/lib/supabase/admin";

function shuffle<T>(items: T[]): T[] {
  const copy = [...items];
  for (let i = copy.length - 1; i > 0; i--) {
    const j = Math.floor(Math.random() * (i + 1));
    [copy[i], copy[j]] = [copy[j], copy[i]];
  }
  return copy;
}

export async function startPractice(formData: FormData) {
  const supabase = await createClient();
  const { data: { user } } = await supabase.auth.getUser();
  if (!user) redirect("/login");

  const subject = String(formData.get("subject") ?? "all");
  const size = Number(formData.get("size"));
  if (!(PRACTICE_SIZES as readonly number[]).includes(size)) {
    redirect(`/practice?error=${encodeURIComponent("Choose a session size from the list.")}`);
  }

  let query = createAdminClient().from("questions_public").select("id");
  if (subject !== "all") query = query.eq("subject", subject);
  const { data: pool, error } = await query.limit(1000);

  if (error) redirect(`/practice?error=${encodeURIComponent(error.message)}`);
  if (!pool || pool.length === 0) {
    redirect(`/practice?error=${encodeURIComponent("No questions available for that choice.")}`);
  }

  const questionIds = shuffle(pool.map((q) => q.id)).slice(0, size);

  const { data: attempt, error: insertError } = await supabase
    .from("attempts")
    .insert({
      user_id: user.id,
      mode: "practice",
      subject: subject === "all" ? null : subject,
      time_limit_seconds: 0, // practice is untimed
      total: questionIds.length,
      question_ids: questionIds,
    })
    .select("id")
    .single();

  if (insertError || !attempt) {
    redirect(`/practice?error=${encodeURIComponent(insertError?.message ?? "Could not start practice.")}`);
  }

  redirect(`/practice/${attempt.id}`);
}

export type AnswerResult =
  | { error: string }
  | { ok: true; correctIndices: number[]; isCorrect: boolean; explanation: string | null };

export async function answerPractice(
  attemptId: string,
  questionId: string,
  selected: number[]
): Promise<AnswerResult> {
  const supabase = await createClient();
  const { data: { user } } = await supabase.auth.getUser();
  if (!user) return { error: "Please log in again." };

  const { data: attempt } = await supabase
    .from("attempts")
    .select("id, mode, submitted_at, question_ids")
    .eq("id", attemptId)
    .single();

  if (!attempt || attempt.mode !== "practice") return { error: "Practice session not found." };
  if (attempt.submitted_at) return { error: "This practice session is finished." };
  if (!attempt.question_ids.includes(questionId)) return { error: "Question is not in this session." };

  // Each question can only be answered once, so the feedback can't be changed after seeing it.
  const { data: existing } = await supabase
    .from("attempt_answers")
    .select("question_id")
    .eq("attempt_id", attemptId)
    .eq("question_id", questionId)
    .maybeSingle();
  if (existing) return { error: "You have already answered this question." };

  // The correct answer is read with the server-only client, so the browser never receives it early.
  const { data: question } = await createAdminClient()
    .from("questions")
    .select("options, correct_indices, explanation")
    .eq("id", questionId)
    .single();
  if (!question) return { error: "Question not found." };

  const options = question.options as string[];
  const correct = normaliseCorrect(question.correct_indices as number[]);
  const picks = normaliseCorrect(selected);

  if (picks.length === 0 || picks.some((i) => !Number.isInteger(i) || i < 0 || i >= options.length)) {
    return { error: "That answer is not valid." };
  }
  // Two-answer questions must have exactly two picks, so the grading is never partial.
  if (picks.length !== correct.length) {
    return { error: `Choose exactly ${correct.length} answer${correct.length > 1 ? "s" : ""}.` };
  }

  const isCorrect = sameAnswers(picks, correct);

  const { error } = await supabase.from("attempt_answers").insert({
    attempt_id: attemptId,
    question_id: questionId,
    selected_index: null,
    selected_indices: picks,
    is_correct: isCorrect,
  });
  if (error) return { error: error.message };

  return {
    ok: true,
    correctIndices: correct,
    isCorrect,
    explanation: question.explanation ?? null,
  };
}

export async function finishPractice(attemptId: string) {
  const supabase = await createClient();
  const { data: { user } } = await supabase.auth.getUser();
  if (!user) redirect("/login");

  const { data: attempt } = await supabase
    .from("attempts")
    .select("id, mode, submitted_at, question_ids")
    .eq("id", attemptId)
    .single();

  if (!attempt || attempt.mode !== "practice" || attempt.submitted_at) redirect("/practice");

  const { data: answers } = await supabase
    .from("attempt_answers")
    .select("is_correct")
    .eq("attempt_id", attemptId);

  const score = (answers ?? []).filter((a) => a.is_correct).length;
  const total = attempt.question_ids.length;

  await supabase
    .from("attempts")
    .update({ submitted_at: new Date().toISOString(), score, total })
    .eq("id", attemptId);

  redirect(`/test/${attemptId}/results`);
}

"use server";

import { redirect } from "next/navigation";
import { createClient } from "@/lib/supabase/server";
import {
  IWO_SECONDS_PER_MINUTE,
  TEST_GRACE_SECONDS,
  TEST_MAX_MINUTES,
  TEST_MIN_MINUTES,
  questionCountFor,
} from "@/lib/test/config";
import { sameAnswers } from "@/lib/questions/grade";
import { createAdminClient } from "@/lib/supabase/admin";

function shuffle<T>(items: T[]): T[] {
  const copy = [...items];
  for (let i = copy.length - 1; i > 0; i--) {
    const j = Math.floor(Math.random() * (i + 1));
    [copy[i], copy[j]] = [copy[j], copy[i]];
  }
  return copy;
}

function secondsSince(iso: string) {
  return (Date.now() - new Date(iso).getTime()) / 1000;
}

export async function startTest(formData: FormData) {
  const supabase = await createClient();
  const { data: { user } } = await supabase.auth.getUser();
  if (!user) redirect("/login");

  const subject = String(formData.get("subject") ?? "all");
  const iwo = formData.get("center") === "iwo";
  const backTo = iwo ? "/iwo" : "/test";
  const minutes = Number(formData.get("minutes"));
  if (!Number.isInteger(minutes) || minutes < TEST_MIN_MINUTES || minutes > TEST_MAX_MINUTES) {
    redirect(
      `${backTo}?error=${encodeURIComponent(
        `Choose between ${TEST_MIN_MINUTES} and ${TEST_MAX_MINUTES} minutes.`
      )}`
    );
  }
  // Question count follows the minutes shown on the clock. Iwo tests run each minute as 30 real seconds.
  const wantedQuestions = questionCountFor(minutes * 60);
  const timeLimitSeconds = iwo ? minutes * IWO_SECONDS_PER_MINUTE : minutes * 60;

  let query = createAdminClient().from("questions_public").select("id");
  if (subject !== "all") query = query.eq("subject", subject);
  const { data: pool, error } = await query.limit(1000);

  if (error) redirect(`${backTo}?error=${encodeURIComponent(error.message)}`);
  if (!pool || pool.length === 0) {
    redirect(`${backTo}?error=${encodeURIComponent("No questions available for that choice.")}`);
  }

  const questionIds = shuffle(pool.map((q) => q.id)).slice(0, wantedQuestions);

  const { data: attempt, error: insertError } = await supabase
    .from("attempts")
    .insert({
      user_id: user.id,
      mode: "timed",
      subject: subject === "all" ? null : subject,
      time_limit_seconds: timeLimitSeconds,
      total: questionIds.length,
      question_ids: questionIds,
      iwo_center: iwo,
    })
    .select("id")
    .single();

  if (insertError || !attempt) {
    redirect(`${backTo}?error=${encodeURIComponent(insertError?.message ?? "Could not start the test.")}`);
  }

  redirect(`/test/${attempt.id}`);
}

export async function saveAnswer(attemptId: string, questionId: string, selected: number[]) {
  const supabase = await createClient();
  const { data: { user } } = await supabase.auth.getUser();
  if (!user) return { error: "Please log in again." };

  const { data: attempt } = await supabase
    .from("attempts")
    .select("id, started_at, submitted_at, time_limit_seconds, question_ids")
    .eq("id", attemptId)
    .single();

  if (!attempt) return { error: "Test not found." };
  if (attempt.submitted_at) return { error: "This test is already submitted." };
  if (secondsSince(attempt.started_at) > attempt.time_limit_seconds + TEST_GRACE_SECONDS) {
    return { error: "Time is up." };
  }
  if (!attempt.question_ids.includes(questionId)) return { error: "Question is not in this test." };

  const { data: question } = await createAdminClient()
    .from("questions_public")
    .select("options")
    .eq("id", questionId)
    .single();
  if (!question) return { error: "Question not found." };

  const optionCount = (question.options as string[]).length;
  if (!Array.isArray(selected) || selected.some((i) => !Number.isInteger(i) || i < 0 || i >= optionCount)) {
    return { error: "That answer is not valid." };
  }

  const { error } = await supabase.from("attempt_answers").upsert(
    {
      attempt_id: attemptId,
      question_id: questionId,
      selected_index: null,
      selected_indices: [...new Set(selected)].sort((a, b) => a - b),
      is_correct: false, // worked out when the test is submitted
    },
    { onConflict: "attempt_id,question_id" }
  );

  if (error) return { error: error.message };
  return { ok: true as const };
}

export async function submitTest(attemptId: string) {
  const supabase = await createClient();
  const { data: { user } } = await supabase.auth.getUser();
  if (!user) redirect("/login");

  const { data: attempt } = await supabase
    .from("attempts")
    .select("id, started_at, submitted_at, time_limit_seconds, question_ids")
    .eq("id", attemptId)
    .single();

  if (!attempt) redirect("/test");
  if (attempt.submitted_at) redirect(`/test/${attemptId}/results`);

  const timedOut = secondsSince(attempt.started_at) > attempt.time_limit_seconds + TEST_GRACE_SECONDS;

  const { data: answers } = await supabase
    .from("attempt_answers")
    .select("question_id, selected_indices")
    .eq("attempt_id", attemptId);

  // Answers are read with the server-only client, after ownership was checked above.
  const { data: questions } = await createAdminClient()
    .from("questions")
    .select("id, correct_indices")
    .in("id", attempt.question_ids);

  const correctById = new Map((questions ?? []).map((q) => [q.id, q.correct_indices as number[]]));

  let score = 0;
  const updates = (answers ?? []).map((a) => {
    // Two-answer questions only count as correct when the picks match the correct set exactly.
    const isCorrect = sameAnswers(a.selected_indices ?? [], correctById.get(a.question_id) ?? []);
    if (isCorrect) score++;
    return supabase
      .from("attempt_answers")
      .update({ is_correct: isCorrect })
      .eq("attempt_id", attemptId)
      .eq("question_id", a.question_id);
  });
  await Promise.all(updates);

  await supabase
    .from("attempts")
    .update({
      submitted_at: new Date().toISOString(),
      score,
      total: attempt.question_ids.length,
      timed_out: timedOut,
    })
    .eq("id", attemptId);

  redirect(`/test/${attemptId}/results`);
}

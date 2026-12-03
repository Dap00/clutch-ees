"use server";

import { redirect } from "next/navigation";
import { createClient } from "@/lib/supabase/server";
import { parseQuestions } from "@/lib/questions/parse";
import { normaliseCorrect, parseLetters, questionKey } from "@/lib/questions/grade";

// Any signed-in user can use the bank. Non-admins only change questions they added; the database enforces this too.
async function requireUser() {
  const supabase = await createClient();
  const { data: { user } } = await supabase.auth.getUser();
  if (!user) redirect("/login");
  const { data: admin } = await supabase.rpc("is_admin");
  return { supabase, userId: user.id, admin: admin === true };
}

// Every question already in the bank, as duplicate-check keys. Paged, so large banks load fully.
async function loadExistingKeys(supabase: Awaited<ReturnType<typeof createClient>>) {
  const keys = new Set<string>();
  for (let from = 0; ; from += 1000) {
    const { data } = await supabase.from("questions").select("body, options").range(from, from + 999);
    for (const q of data ?? []) keys.add(questionKey(q.body, q.options as string[]));
    if (!data || data.length < 1000) break;
  }
  return keys;
}

function fail(id: string, message: string): never {
  redirect(`/bank/${id}?error=${encodeURIComponent(message)}`);
}

export async function importQuestions(formData: FormData) {
  const { supabase, userId } = await requireUser();

  const format = String(formData.get("format") ?? "text");
  const content = String(formData.get("content") ?? "");
  const subject = String(formData.get("subject") ?? "").trim() || "General";
  const yearValue = Number(String(formData.get("year") ?? "").trim());
  const defaultYear = Number.isNaN(yearValue) || !String(formData.get("year") ?? "").trim()
    ? null
    : yearValue;

  const { rows, errors } = parseQuestions(format, content);

  if (errors.length > 0) {
    redirect(`/bank?error=${encodeURIComponent(errors.slice(0, 3).join(" "))}`);
  }
  if (rows.length === 0) {
    redirect(`/bank?error=${encodeURIComponent("No questions found in that text.")}`);
  }

  // Duplicate detection: skip questions already in the bank, and repeats within this import.
  const known = await loadExistingKeys(supabase);
  let skipped = 0;
  const fresh = rows.filter((r) => {
    const key = questionKey(r.body, r.options);
    if (known.has(key)) {
      skipped++;
      return false;
    }
    known.add(key);
    return true;
  });

  if (fresh.length === 0) {
    redirect(`/bank?error=${encodeURIComponent(`All ${rows.length} question(s) were already in the bank.`)}`);
  }

  const records = fresh.map((r) => ({
    subject: r.subject || subject,
    year: r.year ?? defaultYear,
    body: r.body,
    options: r.options,
    correct_index: r.correct_indices[0],
    correct_indices: r.correct_indices,
    explanation: r.explanation ?? null,
    created_by: userId,
  }));

  for (let i = 0; i < records.length; i += 100) {
    const { error } = await supabase.from("questions").insert(records.slice(i, i + 100));
    if (error) {
      redirect(`/bank?error=${encodeURIComponent(error.message)}`);
    }
  }

  redirect(`/bank?imported=${records.length}&skipped=${skipped}`);
}

export async function updateQuestion(formData: FormData) {
  const { supabase, userId, admin } = await requireUser();

  const id = String(formData.get("id") ?? "");
  const body = String(formData.get("body") ?? "").trim();
  const subject = String(formData.get("subject") ?? "").trim();
  const yearText = String(formData.get("year") ?? "").trim();
  const year = yearText === "" ? null : Number(yearText);
  const explanation = String(formData.get("explanation") ?? "").trim() || null;
  const options = String(formData.get("options") ?? "")
    .split("\n")
    .map((s) => s.trim())
    .filter(Boolean);
  const answers = normaliseCorrect(parseLetters(String(formData.get("answers") ?? "").trim()));

  if (!body) fail(id, "The question text cannot be empty.");
  if (!subject) fail(id, "Subject cannot be empty.");
  if (year !== null && !Number.isInteger(year)) fail(id, "Year must be a whole number.");
  if (options.length < 2) fail(id, "Give at least two options, one per line.");
  if (answers.length === 0 || answers.some((a) => a < 0 || a >= options.length)) {
    fail(id, "The answer must be letters that match the options, such as B or A, C.");
  }

  let query = supabase
    .from("questions")
    .update({
      subject,
      year,
      body,
      options,
      correct_index: answers[0],
      correct_indices: answers,
      explanation,
    })
    .eq("id", id);
  if (!admin) query = query.eq("created_by", userId);
  const { error } = await query;

  if (error) fail(id, error.message);
  redirect("/bank?updated=1");
}

export async function deleteQuestion(formData: FormData) {
  const { supabase, userId, admin } = await requireUser();

  const id = String(formData.get("id") ?? "");
  let query = supabase.from("questions").delete().eq("id", id);
  if (!admin) query = query.eq("created_by", userId);
  const { error } = await query;

  if (error) redirect(`/bank?error=${encodeURIComponent(error.message)}`);
  redirect("/bank?deleted=1");
}

"use server";

import { redirect } from "next/navigation";
import { createClient } from "@/lib/supabase/server";
import { parseQuestions } from "@/lib/questions/parse";

export async function importQuestions(formData: FormData) {
  const supabase = await createClient();
  const { data: { user } } = await supabase.auth.getUser();
  if (!user) redirect("/login");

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

  const records = rows.map((r) => ({
    subject: r.subject || subject,
    year: r.year ?? defaultYear,
    body: r.body,
    options: r.options,
    correct_index: r.correct_index,
    explanation: r.explanation ?? null,
    created_by: user.id,
  }));

  for (let i = 0; i < records.length; i += 100) {
    const { error } = await supabase.from("questions").insert(records.slice(i, i + 100));
    if (error) {
      redirect(`/bank?error=${encodeURIComponent(error.message)}`);
    }
  }

  redirect(`/bank?imported=${records.length}`);
}

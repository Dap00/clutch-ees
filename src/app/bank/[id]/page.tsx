import { connection } from "next/server";
import Link from "next/link";
import { redirect } from "next/navigation";
import { createClient } from "@/lib/supabase/server";
import { updateQuestion } from "../actions";
import { letterFor } from "@/lib/questions/grade";
import { DeleteForm } from "./DeleteForm";

export const instant = false;

type SearchParams = Promise<{ error?: string }>;

// Users can open questions they added. Admins can open any question. The database enforces this.
export default async function EditQuestionPage({
  params,
  searchParams,
}: {
  params: Promise<{ id: string }>;
  searchParams: SearchParams;
}) {
  await connection();
  const { id } = await params;
  const sp = await searchParams;
  const supabase = await createClient();
  const { data: { user } } = await supabase.auth.getUser();
  if (!user) redirect("/login");

  const { data: q } = await supabase
    .from("questions")
    .select("id, subject, year, body, options, correct_indices, explanation, created_by")
    .eq("id", id)
    .single();

  if (!q) redirect("/bank");

  const letters = (q.correct_indices as number[]).map(letterFor).join(", ");

  return (
    <main className="mx-auto flex max-w-2xl flex-col gap-6 p-6">
      <div className="flex items-center justify-between">
        <h1 className="text-3xl font-bold">Edit question</h1>
        <Link href="/bank" className="text-sm text-zinc-600 underline">Back to question bank</Link>
      </div>

      {sp.error && <p className="rounded-lg bg-red-50 p-4 text-sm text-red-700">{sp.error}</p>}

      <form action={updateQuestion} className="flex flex-col gap-4 rounded-lg border p-6">
        <input type="hidden" name="id" value={q.id} />

        <label className="flex flex-col gap-1 text-sm">
          Subject
          <input name="subject" defaultValue={q.subject} required className="rounded border p-2" />
        </label>

        <label className="flex flex-col gap-1 text-sm">
          Year
          <input name="year" defaultValue={q.year ?? ""} className="rounded border p-2" />
        </label>

        <label className="flex flex-col gap-1 text-sm">
          Question
          <textarea name="body" defaultValue={q.body} rows={4} required className="rounded border p-2" />
        </label>

        <label className="flex flex-col gap-1 text-sm">
          Options (one per line, in order A, B, C, D...)
          <textarea
            name="options"
            defaultValue={(q.options as string[]).join("\n")}
            rows={6}
            required
            className="rounded border p-2"
          />
        </label>

        <label className="flex flex-col gap-1 text-sm">
          Correct answer letters (for example B, or A, C for two answers)
          <input name="answers" defaultValue={letters} required className="rounded border p-2" />
        </label>

        <label className="flex flex-col gap-1 text-sm">
          Explanation
          <textarea name="explanation" defaultValue={q.explanation ?? ""} rows={3} className="rounded border p-2" />
        </label>

        <button type="submit" className="rounded-lg bg-zinc-900 px-6 py-3 text-white hover:bg-zinc-700">
          Save changes
        </button>
      </form>

      <DeleteForm id={q.id} />
    </main>
  );
}

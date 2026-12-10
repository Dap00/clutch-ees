import { connection } from "next/server";
import Link from "next/link";
import { redirect } from "next/navigation";
import { createClient } from "@/lib/supabase/server";
import { importQuestions } from "./actions";

export const instant = false;

type SearchParams = Promise<{
  imported?: string;
  skipped?: string;
  updated?: string;
  deleted?: string;
  error?: string;
  q?: string;
  subject?: string;
  year?: string;
}>;

const TEXT_EXAMPLE = `Q: What is 2 + 2?
A) 3
B) 4
C) 5
D) 6
Answer: B
Explanation: 2 + 2 is 4.

Q: Next question...
A) ...
B) ...
Answer: A`;

export default async function BankPage({ searchParams }: { searchParams: SearchParams }) {
  await connection();
  const params = await searchParams;
  const supabase = await createClient();
  const { data: { user } } = await supabase.auth.getUser();
  if (!user) redirect("/login");

  const { data: isAdmin } = await supabase.rpc("is_admin");

  // Non-admins only see the questions they added. Admins see the whole bank.
  let subjectQuery = supabase.from("questions").select("subject").limit(1000);
  if (!isAdmin) subjectQuery = subjectQuery.eq("created_by", user.id);
  const { data: subjectRows } = await subjectQuery;
  const subjects = [...new Set((subjectRows ?? []).map((r) => r.subject))].sort();

  let query = supabase
    .from("questions")
    .select("id, subject, year, body, options, correct_indices, created_by");
  if (!isAdmin) query = query.eq("created_by", user.id);
  if (params.subject) query = query.eq("subject", params.subject);
  if (params.year && Number.isInteger(Number(params.year))) query = query.eq("year", Number(params.year));
  if (params.q?.trim()) {
    // Escape the characters that have a special meaning in LIKE searches.
    query = query.ilike("body", `%${params.q.trim().replace(/[%_]/g, "\\$&")}%`);
  }
  const { data: questions, error } = await query
    .order("created_at", { ascending: false })
    .limit(200);

  return (
    <main className="mx-auto flex max-w-3xl flex-col gap-8 p-6">
      <div className="flex items-center justify-between">
        <h1 className="text-3xl font-bold">Question bank</h1>
        <a href="/dashboard" className="text-sm text-zinc-600 underline">Back to dashboard</a>
      </div>

      <p className="text-sm text-zinc-600">
        {isAdmin
          ? "You are an admin, so you can see and edit every question."
          : "You see the questions you have added. You can edit or delete only those."}
      </p>

      {params.imported && (
        <p className="rounded-lg bg-green-50 p-4 text-sm text-green-700">
          Imported {params.imported} question(s).
          {params.skipped && Number(params.skipped) > 0 ? ` Skipped ${params.skipped} duplicate(s).` : ""}
        </p>
      )}
      {params.updated && (
        <p className="rounded-lg bg-green-50 p-4 text-sm text-green-700">Question updated.</p>
      )}
      {params.deleted && (
        <p className="rounded-lg bg-green-50 p-4 text-sm text-green-700">Question deleted.</p>
      )}
      {params.error && (
        <p className="rounded-lg bg-red-50 p-4 text-sm text-red-700">{params.error}</p>
      )}

      <form action={importQuestions} className="flex flex-col gap-4 rounded-lg border p-6">
        <h2 className="text-xl font-semibold">Add questions</h2>

        <div className="grid grid-cols-3 gap-4">
          <label className="flex flex-col gap-1 text-sm">
            Format
            <select name="format" defaultValue="text" className="rounded border p-2">
              <option value="text">Pasted text</option>
              <option value="csv">CSV</option>
              <option value="json">JSON</option>
            </select>
          </label>
          <label className="flex flex-col gap-1 text-sm">
            Subject (default)
            <input name="subject" placeholder="e.g. Mathematics" className="rounded border p-2" />
          </label>
          <label className="flex flex-col gap-1 text-sm">
            Year (default)
            <input name="year" placeholder="e.g. 2023" className="rounded border p-2" />
          </label>
        </div>

        <textarea
          name="content"
          required
          rows={12}
          placeholder={TEXT_EXAMPLE}
          className="rounded border p-3 font-mono text-sm"
        />

        <button type="submit" className="rounded-lg bg-zinc-900 px-6 py-3 text-white hover:bg-zinc-700">
          Import
        </button>

        <details className="text-sm text-zinc-600">
          <summary className="cursor-pointer">Format examples</summary>
          <pre className="mt-2 whitespace-pre-wrap rounded bg-zinc-100 p-3">{TEXT_EXAMPLE}</pre>
          <p className="mt-2">
            CSV needs a header row: subject,year,question,optionA,optionB,optionC,optionD,answer,explanation
          </p>
          <p className="mt-2">
            Two-answer questions: write the letters with a space or comma, such as &quot;A C&quot; in CSV or
            &quot;Answer: A, C&quot; in pasted text. In JSON use &quot;correct_indices&quot;: [0, 2].
          </p>
        </details>
      </form>

      <section className="flex flex-col gap-3">
        <h2 className="text-xl font-semibold">
          Questions ({questions?.length ?? 0}{questions && questions.length === 200 ? "+" : ""})
        </h2>

        <form method="get" action="/bank" className="grid grid-cols-1 gap-3 rounded-lg border p-4 sm:grid-cols-4">
          <input
            name="q"
            defaultValue={params.q ?? ""}
            placeholder="Search question text"
            className="rounded border p-2 sm:col-span-2"
          />
          <select name="subject" defaultValue={params.subject ?? ""} className="rounded border p-2">
            <option value="">All subjects</option>
            {subjects.map((s) => (
              <option key={s} value={s}>{s}</option>
            ))}
          </select>
          <input name="year" defaultValue={params.year ?? ""} placeholder="Year" className="rounded border p-2" />
          <div className="flex gap-2 sm:col-span-4">
            <button type="submit" className="rounded-lg bg-zinc-900 px-4 py-2 text-white">Search</button>
            <Link href="/bank" className="rounded-lg border px-4 py-2">Clear</Link>
          </div>
        </form>

        {error && <p className="text-red-700">Could not load questions: {error.message}</p>}
        {questions && questions.length === 0 && <p className="text-zinc-600">No questions match.</p>}
        {questions?.map((q) => {
          const correct = q.correct_indices as number[];
          return (
            <div key={q.id} className="rounded-lg border p-4">
              <p className="text-xs text-zinc-500">
                {q.subject}{q.year ? ` · ${q.year}` : ""}
              </p>
              <p className="mt-1 font-medium">{q.body}</p>
              <p className="mt-2 text-sm text-green-700">
                {correct.length > 1 ? "Answers" : "Answer"}:{" "}
                {correct.map((i) => `${String.fromCharCode(65 + i)}. ${q.options[i]}`).join(" · ")}
              </p>
              {(isAdmin || q.created_by === user.id) && (
                <a href={`/bank/${q.id}`} className="mt-2 inline-block text-sm underline">
                  Edit
                </a>
              )}
            </div>
          );
        })}
      </section>
    </main>
  );
}

import { redirect } from "next/navigation";
import { createClient } from "@/lib/supabase/server";
import { importQuestions } from "./actions";

export const instant = false;

type SearchParams = Promise<{ imported?: string; error?: string }>;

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
  const params = await searchParams;
  const supabase = await createClient();
  const { data: { user } } = await supabase.auth.getUser();
  if (!user) redirect("/login");

  const { data: questions, error } = await supabase
    .from("questions")
    .select("id, subject, year, body, options, correct_index")
    .order("created_at", { ascending: false })
    .limit(200);

  return (
    <main className="mx-auto flex max-w-3xl flex-col gap-8 p-6">
      <div className="flex items-center justify-between">
        <h1 className="text-3xl font-bold">Question bank</h1>
        <a href="/dashboard" className="text-sm text-zinc-600 underline">Back to dashboard</a>
      </div>

      {params.imported && (
        <p className="rounded-lg bg-green-50 p-4 text-sm text-green-700">
          Imported {params.imported} question(s).
        </p>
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
        </details>
      </form>

      <section className="flex flex-col gap-3">
        <h2 className="text-xl font-semibold">
          Questions ({questions?.length ?? 0}{questions && questions.length === 200 ? "+" : ""})
        </h2>
        {error && <p className="text-red-700">Could not load questions: {error.message}</p>}
        {questions?.map((q) => (
          <div key={q.id} className="rounded-lg border p-4">
            <p className="text-xs text-zinc-500">
              {q.subject}{q.year ? ` · ${q.year}` : ""}
            </p>
            <p className="mt-1 font-medium">{q.body}</p>
            <p className="mt-2 text-sm text-green-700">
              Answer: {String.fromCharCode(65 + q.correct_index)}. {q.options[q.correct_index]}
            </p>
          </div>
        ))}
      </section>
    </main>
  );
}

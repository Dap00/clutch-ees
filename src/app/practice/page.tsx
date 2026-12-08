import { connection } from "next/server";
import { redirect } from "next/navigation";
import { createClient } from "@/lib/supabase/server";
import { createAdminClient } from "@/lib/supabase/admin";
import { startPractice } from "./actions";
import { PRACTICE_DEFAULT_SIZE, PRACTICE_SIZES } from "@/lib/practice/config";

export const instant = false;

type SearchParams = Promise<{ error?: string; done?: string; of?: string }>;

export default async function PracticeStartPage({ searchParams }: { searchParams: SearchParams }) {
  await connection();
  const params = await searchParams;
  const supabase = await createClient();
  const { data: { user } } = await supabase.auth.getUser();
  if (!user) redirect("/login");

  const { data: rows } = await createAdminClient().from("questions_public").select("subject").limit(1000);
  const subjects = [...new Set((rows ?? []).map((r) => r.subject))].sort();

  return (
    <main className="mx-auto flex max-w-xl flex-col gap-6 p-6">
      <div className="flex items-center justify-between">
        <h1 className="text-3xl font-bold">Practice</h1>
        <a href="/dashboard" className="text-sm text-zinc-600 underline">Back to dashboard</a>
      </div>

      {params.done && (
        <p className="rounded-lg bg-green-50 p-4 text-sm text-green-800">
          Last session: {params.done} of {params.of} correct.
        </p>
      )}
      {params.error && (
        <p className="rounded-lg bg-red-50 p-4 text-sm text-red-700">{params.error}</p>
      )}

      <form action={startPractice} className="flex flex-col gap-4 rounded-lg border p-6">
        <p className="text-sm text-zinc-600">
          No timer. You see whether each answer is right straight away, with the explanation.
        </p>

        <label className="flex flex-col gap-1 text-sm">
          Number of questions
          <select name="size" defaultValue={PRACTICE_DEFAULT_SIZE} className="rounded border p-2">
            {PRACTICE_SIZES.map((n) => (
              <option key={n} value={n}>{n}</option>
            ))}
          </select>
        </label>

        <label className="flex flex-col gap-1 text-sm">
          Subject
          <select name="subject" defaultValue="all" className="rounded border p-2">
            <option value="all">All subjects (mixed)</option>
            {subjects.map((s) => (
              <option key={s} value={s}>{s}</option>
            ))}
          </select>
        </label>

        <button type="submit" className="rounded-lg bg-zinc-900 px-6 py-3 text-white hover:bg-zinc-700">
          Start practice
        </button>
      </form>
    </main>
  );
}

import { connection } from "next/server";
import { redirect } from "next/navigation";
import { createClient } from "@/lib/supabase/server";
import { createAdminClient } from "@/lib/supabase/admin";
import { startTest } from "./actions";
import {
  TEST_DEFAULT_MINUTES,
  TEST_MAX_MINUTES,
  TEST_MIN_MINUTES,
} from "@/lib/test/config";

export const instant = false;

type SearchParams = Promise<{ error?: string; minutes?: string }>;

export default async function StartTestPage({ searchParams }: { searchParams: SearchParams }) {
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
        <h1 className="text-3xl font-bold">Start a test</h1>
        <a href="/dashboard" className="text-sm text-zinc-600 underline">Back to dashboard</a>
      </div>

      {params.error && (
        <p className="rounded-lg bg-red-50 p-4 text-sm text-red-700">{params.error}</p>
      )}

      <form action={startTest} className="flex flex-col gap-4 rounded-lg border p-6">
        <label className="flex flex-col gap-1 text-sm">
          Minutes ({TEST_MIN_MINUTES} to {TEST_MAX_MINUTES})
          <input
            name="minutes"
            type="number"
            min={TEST_MIN_MINUTES}
            max={TEST_MAX_MINUTES}
            defaultValue={params.minutes ?? TEST_DEFAULT_MINUTES}
            required
            className="rounded border p-2"
          />
        </label>
        <p className="text-sm text-zinc-600">
          About 4 questions per minute, so 7 minutes gives 30 questions. The test submits itself when time runs out.
        </p>

        <label className="flex flex-col gap-1 text-sm">
          Subject
          <select name="subject" defaultValue="all" className="rounded border p-2">
            <option value="all">All subjects (mixed)</option>
            {subjects.map((s) => (
              <option key={s} value={s}>{s}</option>
            ))}
          </select>
        </label>

        <button type="submit" className="rounded-lg bg-green-700 px-6 py-3 text-white hover:bg-green-600">
          Start test
        </button>
      </form>

      <a href={`/test?minutes=${TEST_MAX_MINUTES}`} className="text-sm text-zinc-700 underline">
        Full mock paper ({TEST_MAX_MINUTES} minutes, as many questions as the bank allows)
      </a>
    </main>
  );
}

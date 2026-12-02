import { redirect } from "next/navigation";
import { createClient } from "@/lib/supabase/server";

export const instant = false;

export default async function ResultsPage({ params }: { params: Promise<{ id: string }> }) {
  const { id } = await params;
  const supabase = await createClient();
  const { data: { user } } = await supabase.auth.getUser();
  if (!user) redirect("/login");

  const { data: attempt } = await supabase
    .from("attempts")
    .select("score, total, timed_out, submitted_at")
    .eq("id", id)
    .single();

  if (!attempt) redirect("/test");
  if (!attempt.submitted_at) redirect(`/test/${id}`);

  const percent = attempt.total ? Math.round((attempt.score / attempt.total) * 100) : 0;

  return (
    <main className="mx-auto flex max-w-xl flex-col items-center gap-6 p-6">
      <h1 className="text-3xl font-bold">Test result</h1>
      <p className="text-5xl font-bold">
        {attempt.score} / {attempt.total}
      </p>
      <p className="text-zinc-600">{percent}%</p>
      {attempt.timed_out && (
        <p className="rounded-lg bg-amber-50 p-3 text-sm text-amber-800">
          This test was submitted after the time limit, so later answers were not counted.
        </p>
      )}
      <div className="flex gap-4">
        <a href="/test" className="rounded-lg bg-green-700 px-6 py-3 text-white hover:bg-green-600">
          Another test
        </a>
        <a href="/dashboard" className="rounded-lg border px-6 py-3">
          Dashboard
        </a>
      </div>
    </main>
  );
}

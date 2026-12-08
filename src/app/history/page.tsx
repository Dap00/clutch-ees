import { connection } from "next/server";
import { redirect } from "next/navigation";
import { createClient } from "@/lib/supabase/server";
import { formatDuration, timeUsedSeconds } from "@/lib/results/format";

export const instant = false;

export default async function HistoryPage() {
  await connection();
  const supabase = await createClient();
  const { data: { user } } = await supabase.auth.getUser();
  if (!user) redirect("/login");

  const { data: attempts } = await supabase
    .from("attempts")
    .select("id, mode, subject, started_at, submitted_at, time_limit_seconds, score, total")
    .not("submitted_at", "is", null)
    .order("started_at", { ascending: false })
    .limit(50);

  return (
    <main className="mx-auto flex max-w-3xl flex-col gap-6 p-6">
      <div className="flex items-center justify-between">
        <h1 className="text-3xl font-bold">History</h1>
        <a href="/dashboard" className="text-sm text-zinc-600 underline">Back to dashboard</a>
      </div>

      {!attempts || attempts.length === 0 ? (
        <p className="text-zinc-600">No finished tests or practice sessions yet.</p>
      ) : (
        <div className="overflow-x-auto rounded-lg border">
          <table className="w-full text-left text-sm">
            <thead className="bg-zinc-50">
              <tr>
                <th className="p-3">Date</th>
                <th className="p-3">Type</th>
                <th className="p-3">Subject</th>
                <th className="p-3">Score</th>
                <th className="p-3">Time used</th>
                <th className="p-3"></th>
              </tr>
            </thead>
            <tbody>
              {attempts.map((a) => {
                const percent = a.total ? Math.round((a.score / a.total) * 100) : 0;
                return (
                  <tr key={a.id} className="border-t">
                    <td className="p-3">
                      {new Date(a.started_at).toLocaleString("en-GB", { dateStyle: "medium", timeStyle: "short" })}
                    </td>
                    <td className="p-3">{a.mode === "practice" ? "Practice" : "Test"}</td>
                    <td className="p-3">{a.subject ?? "Mixed"}</td>
                    <td className="p-3">
                      {a.score} / {a.total} ({percent}%)
                    </td>
                    <td className="p-3">{formatDuration(timeUsedSeconds(a))}</td>
                    <td className="p-3">
                      <a href={`/test/${a.id}/results`} className="underline">View</a>
                    </td>
                  </tr>
                );
              })}
            </tbody>
          </table>
        </div>
      )}
    </main>
  );
}

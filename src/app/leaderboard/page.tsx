import { connection } from "next/server";
import { redirect } from "next/navigation";
import { createClient } from "@/lib/supabase/server";

export const instant = false;

type Row = {
  display_name: string;
  sessions: number;
  correct: number;
  total: number;
  accuracy: number;
};

export default async function LeaderboardPage() {
  await connection();
  const supabase = await createClient();
  const { data: { user } } = await supabase.auth.getUser();
  if (!user) redirect("/login");

  const { data, error } = await supabase.rpc("leaderboard");
  const rows = (data ?? []) as Row[];
  const myName = (user.user_metadata?.full_name as string | undefined)?.trim() || "Player";

  return (
    <main className="mx-auto flex max-w-3xl flex-col gap-6 p-6">
      <div className="flex items-center justify-between">
        <h1 className="text-3xl font-bold">Leaderboard</h1>
        <a href="/dashboard" className="text-sm text-zinc-600 underline">Back to dashboard</a>
      </div>

      <p className="text-sm text-zinc-600">
        Ranked by total correct answers across all finished tests and practice sessions.
      </p>

      {error && (
        <p className="rounded-lg bg-red-50 p-4 text-sm text-red-700">
          Could not load the leaderboard: {error.message}
        </p>
      )}

      {!error && rows.length === 0 && (
        <p className="text-zinc-600">No one has signed up yet.</p>
      )}

      {rows.length > 0 && (
        <div className="overflow-x-auto rounded-lg border">
          <table className="w-full text-left text-sm">
            <thead className="bg-zinc-50">
              <tr>
                <th className="p-3">#</th>
                <th className="p-3">Name</th>
                <th className="p-3">Sessions</th>
                <th className="p-3">Correct</th>
                <th className="p-3">Accuracy</th>
              </tr>
            </thead>
            <tbody>
              {rows.map((r, i) => {
                const isMe = r.display_name === myName;
                return (
                  <tr key={`${r.display_name}-${i}`} className={`border-t ${isMe ? "bg-green-50 font-semibold" : ""}`}>
                    <td className="p-3">{i + 1}</td>
                    <td className="p-3">{r.display_name}{isMe ? " (you)" : ""}</td>
                    <td className="p-3">{r.sessions}</td>
                    <td className="p-3">{r.correct} / {r.total}</td>
                    <td className="p-3">{r.accuracy}%</td>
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

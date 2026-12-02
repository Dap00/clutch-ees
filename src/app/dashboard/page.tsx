import { createClient } from "@/lib/supabase/server";
import { redirect } from "next/navigation";

export const instant = false;

export default async function DashboardPage() {
  const supabase = await createClient();
  const { data: { user } } = await supabase.auth.getUser();
  if (!user) redirect("/login");

  return (
    <main className="flex min-h-screen flex-col items-center justify-center gap-4 p-6">
      <h1 className="text-3xl font-bold">Welcome, {user.user_metadata?.full_name ?? user.email}</h1>
      <p className="text-zinc-600">Tests and practice will appear here in the next steps.</p>
      <a href="/test" className="rounded-lg bg-green-700 px-6 py-3 text-white hover:bg-green-600">
        Start a test
      </a>
      <a href="/practice" className="rounded-lg bg-zinc-900 px-6 py-3 text-white hover:bg-zinc-700">
        Practice
      </a>
      <a href="/bank" className="rounded-lg bg-zinc-900 px-6 py-3 text-white hover:bg-zinc-700">
        Question bank
      </a>
      <a href="/history" className="rounded-lg border px-6 py-3">
        History
      </a>
      <a href="/review" className="rounded-lg border px-6 py-3">
        Review mistakes
      </a>
      <a href="/leaderboard" className="rounded-lg border px-6 py-3">
        Leaderboard
      </a>
    </main>
  );
}

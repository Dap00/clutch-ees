import { redirect } from "next/navigation";
import { createClient } from "@/lib/supabase/server";

export const instant = false;

const FEATURES = [
  {
    n: "01",
    title: "Timed mock tests",
    body: "Real CBT pace. Pick any length from 1 to 180 minutes, and the test submits itself when time runs out.",
  },
  {
    n: "02",
    title: "Practice with feedback",
    body: "Answer, see whether you're right, and read the explanation straight away. No clock.",
  },
  {
    n: "03",
    title: "Review your mistakes",
    body: "Every question you've missed in one place, filterable by subject, with the right answer beside it.",
  },
  {
    n: "04",
    title: "Friends leaderboard",
    body: "See where you stand against everyone using the app, ranked by correct answers.",
  },
];

export default async function HomePage() {
  const supabase = await createClient();
  const { data: { user } } = await supabase.auth.getUser();
  if (user) redirect("/dashboard");

  return (
    <main className="min-h-screen overflow-hidden bg-zinc-950 text-white">
      <header className="mx-auto flex max-w-6xl items-center justify-between px-6 py-6">
        <div className="flex items-center gap-3 text-lg font-extrabold tracking-tight">
          <span className="grid h-10 w-10 place-items-center rounded-xl bg-green-500 text-zinc-950">CE</span>
          Clutch Ees
        </div>
        <a href="/login" className="rounded-full border border-white/20 px-5 py-2 text-sm font-semibold hover:bg-white/10">
          Sign in
        </a>
      </header>

      <section className="mx-auto grid max-w-6xl items-center gap-14 px-6 pb-24 pt-8 lg:grid-cols-2 lg:pt-16">
        <div className="flex flex-col gap-6">
          <p className="text-sm font-semibold uppercase tracking-[0.2em] text-green-400">
            Practice like the real CBT
          </p>
          <h1 className="text-5xl font-black leading-[1.05] tracking-tight sm:text-7xl">
            Beat the clock.
            <br />
            <span className="bg-gradient-to-r from-green-400 to-amber-300 bg-clip-text text-transparent">
              Clutch the exam.
            </span>
          </h1>
          <p className="max-w-md text-lg leading-relaxed text-zinc-300">
            Timed mock tests from past questions, instant feedback, and a record of every mistake, so you
            finish on time and get more right.
          </p>
          <div className="flex flex-wrap gap-3 pt-2">
            <a href="/login" className="rounded-full bg-green-500 px-7 py-3.5 font-bold text-zinc-950 shadow-lg shadow-green-500/30 hover:bg-green-400">
              Sign in with Google
            </a>
            <a href="#features" className="rounded-full border border-white/20 px-7 py-3.5 font-semibold hover:bg-white/10">
              See how it works
            </a>
          </div>
        </div>

        {/* Sample question card, so people can see what a test looks like */}
        <div className="relative">
          <div className="absolute -inset-6 rounded-[2rem] bg-green-500/20 blur-3xl" />
          <div className="relative rotate-1 rounded-3xl border border-white/10 bg-white p-6 text-zinc-900 shadow-2xl sm:p-8">
            <div className="mb-5 flex items-center justify-between">
              <span className="text-xs font-semibold uppercase tracking-wide text-zinc-500">
                Question 12 of 30 · Sample
              </span>
              <span className="animate-pulse rounded-lg bg-amber-400 px-3 py-1.5 font-mono text-xl font-bold">
                04:38
              </span>
            </div>
            <p className="text-xl font-bold leading-snug">
              Choose the word that is closest in meaning to &ldquo;ancient&rdquo;.
            </p>
            <ul className="mt-5 flex flex-col gap-2.5 text-sm font-medium">
              <li className="flex items-center gap-3 rounded-xl border p-3.5">
                <span className="font-bold">A.</span> modern
              </li>
              <li className="flex items-center justify-between rounded-xl border-2 border-green-600 bg-green-50 p-3.5">
                <span><span className="font-bold">B.</span> old</span>
                <span className="text-xs font-bold text-green-700">Correct</span>
              </li>
              <li className="flex items-center gap-3 rounded-xl border p-3.5">
                <span className="font-bold">C.</span> recent
              </li>
              <li className="flex items-center gap-3 rounded-xl border p-3.5">
                <span className="font-bold">D.</span> new
              </li>
            </ul>
            <p className="mt-5 rounded-xl bg-zinc-100 p-3.5 text-xs leading-relaxed text-zinc-600">
              &ldquo;Ancient&rdquo; means very old, so &ldquo;old&rdquo; is the match.
            </p>
          </div>
        </div>
      </section>

      <section className="border-y border-white/10 bg-white/5">
        <div className="mx-auto grid max-w-6xl grid-cols-2 gap-6 px-6 py-8 text-center sm:grid-cols-4">
          {[
            ["1–180", "minutes per test"],
            ["Instant", "right or wrong feedback"],
            ["Every", "mistake kept for review"],
            ["Friends", "ranked on the leaderboard"],
          ].map(([big, small]) => (
            <div key={small}>
              <p className="text-2xl font-black text-green-400">{big}</p>
              <p className="text-sm text-zinc-400">{small}</p>
            </div>
          ))}
        </div>
      </section>

      <section id="features" className="mx-auto max-w-6xl px-6 py-24">
        <h2 className="max-w-2xl text-3xl font-black tracking-tight sm:text-4xl">
          Everything you need to get faster and more accurate.
        </h2>
        <div className="mt-12 grid gap-5 sm:grid-cols-2">
          {FEATURES.map((f) => (
            <div key={f.n} className="group rounded-2xl border border-white/10 bg-white/5 p-7 transition hover:-translate-y-1 hover:bg-white/10">
              <p className="font-mono text-sm font-bold text-green-400">{f.n}</p>
              <h3 className="mt-3 text-xl font-bold">{f.title}</h3>
              <p className="mt-2 leading-relaxed text-zinc-400">{f.body}</p>
            </div>
          ))}
        </div>
      </section>

      <section className="mx-auto max-w-6xl px-6 pb-24">
        <div className="flex flex-col items-start justify-between gap-6 rounded-3xl bg-gradient-to-br from-green-500 to-green-700 p-10 text-zinc-950 sm:flex-row sm:items-center">
          <div>
            <h2 className="text-3xl font-black tracking-tight">Ready to clutch it?</h2>
            <p className="mt-2 font-medium text-zinc-900/80">Sign in with Google and take your first practice session in under a minute.</p>
          </div>
          <a href="/login" className="rounded-full bg-zinc-950 px-7 py-3.5 font-bold text-white hover:bg-zinc-800">
            Sign in with Google
          </a>
        </div>
      </section>

      <footer className="border-t border-white/10 px-6 py-8 text-center text-sm text-zinc-500">
        Clutch Ees · Practice tests for CBT and beyond
      </footer>
    </main>
  );
}

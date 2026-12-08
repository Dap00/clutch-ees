import { connection } from "next/server";
import { redirect } from "next/navigation";
import { createClient } from "@/lib/supabase/server";
import { GoogleSignInButton } from "@/components/GoogleSignInButton";

export const instant = false;

const BENEFITS = [
  "Timed mock tests at real exam pace, from 1 to 180 minutes",
  "Instant feedback and an explanation on every practice question",
  "Mistakes saved for review, plus a leaderboard to track your progress",
];

export default async function HomePage() {
  await connection();
  const supabase = await createClient();
  const { data: { user } } = await supabase.auth.getUser();
  if (user) redirect("/dashboard");

  return (
    <main className="flex min-h-screen flex-col bg-zinc-100 text-zinc-900">
      <header className="mx-auto flex w-full max-w-5xl items-center justify-between px-4 py-5">
        <div className="flex items-center gap-2.5 text-lg font-extrabold tracking-tight">
          <span className="grid h-9 w-9 place-items-center rounded-lg bg-green-600 text-white">CE</span>
          Clutch Ees
        </div>
        <a href="/login" className="text-sm font-semibold text-zinc-700 hover:text-zinc-900">
          Sign in
        </a>
      </header>

      <section className="flex flex-1 items-start justify-center px-4 pb-12 pt-4">
        <div className="w-full max-w-md rounded-2xl bg-white p-6 shadow-lg sm:p-10">
          <div className="flex flex-col items-center text-center">
            <span className="grid h-14 w-14 place-items-center rounded-2xl bg-green-600 text-xl font-black text-white">
              CE
            </span>
            <h1 className="mt-5 text-2xl font-black tracking-tight sm:text-3xl">
              Start your free CBT practice
            </h1>
            <p className="mt-3 text-zinc-600">
              Sign in with Google and take your first timed test in under a minute.
            </p>
          </div>

          <div className="mt-7 rounded-xl border border-green-200 bg-green-50 p-5">
            <p className="font-bold text-green-900">✓ What you get</p>
            <ul className="mt-3 flex list-disc flex-col gap-2.5 pl-5 text-sm leading-relaxed text-green-900">
              {BENEFITS.map((b) => (
                <li key={b}>{b}</li>
              ))}
            </ul>
          </div>

          <p className="mt-4 text-center text-sm text-zinc-500">
            Free · No card needed · Your first test starts right after you sign in
          </p>

          <div className="mt-6 flex flex-col gap-3">
            <GoogleSignInButton
              label="Continue with Google"
              withGoogleIcon
              className="flex w-full items-center justify-center gap-3 rounded-xl border-2 border-zinc-200 bg-white px-5 py-3.5 font-semibold text-zinc-800 hover:bg-zinc-50 disabled:opacity-60"
            />
            <GoogleSignInButton
              label="Sign in & start your first test"
              className="w-full rounded-xl bg-green-700 px-5 py-3.5 font-bold text-white hover:bg-green-600 disabled:opacity-60"
            />
          </div>

          <p className="mt-6 text-center text-xs leading-relaxed text-zinc-500">
            By continuing, you agree to use Clutch Ees for practice and to keep your sign-in private.
          </p>

          <p className="mt-6 text-center text-sm text-zinc-600">
            Already have an account?{" "}
            <a href="/login" className="font-bold text-zinc-900 underline-offset-4 hover:underline">
              Sign in
            </a>
          </p>
        </div>
      </section>

      <footer className="bg-zinc-900 px-4 py-8 text-center text-sm text-zinc-400">
        <p className="font-bold text-white">Clutch Ees</p>
        <p className="mt-1">Timed CBT practice with past questions</p>
      </footer>
    </main>
  );
}

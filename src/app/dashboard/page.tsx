import { connection } from "next/server";
import { createClient } from "@/lib/supabase/server";
import { redirect } from "next/navigation";
import { ThemeToggle } from "@/components/ThemeToggle";

export const instant = false;

const ACTIONS = [
  {
    href: "/test",
    title: "Start a timed test",
    body: "Choose your minutes and subject. Questions scale with time.",
    style: "bg-green-600 text-white hover:bg-green-500",
    sub: "text-green-100",
  },
  {
    href: "/iwo",
    title: "Iwo CBT Center",
    body: "Iwo Brutal CBT Mode Session",
    style: "border-2 border-zinc-900 bg-white text-zinc-900 hover:border-zinc-600",
    sub: "text-zinc-500",
  },
  {
    href: "/practice",
    title: "Practice",
    body: "No clock. Get instant feedback and the explanation.",
    style: "bg-zinc-950 text-white hover:bg-zinc-800",
    sub: "text-zinc-400",
  },
  {
    href: "/review",
    title: "Review mistakes",
    body: "Every question you've missed, with the right answer.",
    style: "border bg-white text-zinc-900 hover:border-zinc-400",
    sub: "text-zinc-500",
  },
  {
    href: "/history",
    title: "History",
    body: "Your past tests and sessions, with scores and time used.",
    style: "border bg-white text-zinc-900 hover:border-zinc-400",
    sub: "text-zinc-500",
  },
  {
    href: "/leaderboard",
    title: "Leaderboard",
    body: "See who is on top. Turn yours on in your profile.",
    style: "border bg-white text-zinc-900 hover:border-zinc-400",
    sub: "text-zinc-500",
  },
  {
    href: "/profile",
    title: "Profile",
    body: "Your name, leaderboard setting, invites and help.",
    style: "border bg-white text-zinc-900 hover:border-zinc-400",
    sub: "text-zinc-500",
  },
];

export default async function DashboardPage() {
  await connection();
  const supabase = await createClient();
  const { data: { user } } = await supabase.auth.getUser();
  if (!user) redirect("/login");

  const { data: isAdmin } = await supabase.rpc("is_admin");

  const firstName = ((user.user_metadata?.full_name as string | undefined) ?? user.email ?? "there")
    .split(" ")[0];

  const cards = [
    ...ACTIONS,
    {
      href: "/bank",
      title: "Question bank",
      body: isAdmin
        ? "Add, search, edit and delete any question."
        : "Add questions and edit the ones you added.",
      style: "border-2 border-dashed border-green-600 bg-white text-zinc-900 hover:border-solid",
      sub: "text-zinc-500",
    },
  ];

  return (
    <main className="min-h-screen bg-zinc-100 text-zinc-900">
      <div className="mx-auto flex max-w-5xl flex-col gap-10 px-6 py-10">
        <header className="flex flex-wrap items-center justify-between gap-4">
          <div className="flex items-center gap-3">
            <span className="grid h-11 w-11 place-items-center rounded-xl bg-green-600 font-extrabold text-white">CE</span>
            <div>
              <p className="text-xs font-semibold uppercase tracking-widest text-zinc-500">Clutch Ees</p>
              <h1 className="text-3xl font-black tracking-tight">Hey, {firstName}</h1>
            </div>
          </div>
          <ThemeToggle />
        </header>

        <p className="max-w-xl text-lg text-zinc-600">
          What do you want to work on today? A timed test sharpens your pace. Practice builds accuracy.
        </p>

        <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
          {cards.map((a) => (
            <a
              key={a.href}
              href={a.href}
              className={`group flex flex-col gap-3 rounded-2xl p-6 shadow-sm transition hover:-translate-y-0.5 hover:shadow-md ${a.style}`}
            >
              <span className="text-xl font-bold">{a.title}</span>
              <span className={`text-sm leading-relaxed ${a.sub}`}>{a.body}</span>
              <span className="mt-auto pt-4 text-sm font-semibold opacity-70 group-hover:opacity-100">Open →</span>
            </a>
          ))}
        </div>
      </div>
    </main>
  );
}

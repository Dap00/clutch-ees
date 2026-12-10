import { connection } from "next/server";
import { redirect } from "next/navigation";
import { createClient } from "@/lib/supabase/server";
import { createAdminClient } from "@/lib/supabase/admin";
import { removeApiKey, reportIssue, saveApiKey, signOut, updateProfile } from "./actions";
import { CopyInviteButton } from "./CopyInviteButton";

export const instant = false;

type SearchParams = Promise<{ saved?: string; reported?: string; error?: string; key?: string }>;

function NavRow({ href, label }: { href: string; label: string }) {
  return (
    <a
      href={href}
      className="flex items-center justify-between border-b p-4 text-zinc-900 last:border-b-0 hover:bg-zinc-50"
    >
      <span className="font-medium">{label}</span>
      <span className="text-xl text-zinc-400">›</span>
    </a>
  );
}

export default async function ProfilePage({ searchParams }: { searchParams: SearchParams }) {
  await connection();
  const params = await searchParams;
  const supabase = await createClient();
  const { data: { user } } = await supabase.auth.getUser();
  if (!user) redirect("/login");

  const { data: profile } = await supabase
    .from("profiles")
    .select("display_name, show_on_leaderboard")
    .eq("user_id", user.id)
    .maybeSingle();

  // Only the server reads this table. The page shows whether a key is saved, never the key itself.
  const { data: keyRow } = await createAdminClient()
    .from("user_api_keys")
    .select("user_id")
    .eq("user_id", user.id)
    .maybeSingle();
  const hasKey = Boolean(keyRow);

  const googleName = (user.user_metadata?.full_name as string | undefined)?.trim() ?? "";
  const name: string = profile?.display_name || googleName || user.email || "Player";
  const initials =
    name
      .split(" ")
      .filter(Boolean)
      .slice(0, 2)
      .map((part) => part[0]?.toUpperCase())
      .join("") || "?";

  return (
    <main className="min-h-screen bg-zinc-100 text-zinc-900">
      <div className="mx-auto flex max-w-md flex-col gap-5 px-4 py-8">
        <header className="flex flex-col items-center gap-3 text-center">
          <span className="grid h-24 w-24 place-items-center rounded-full bg-gradient-to-br from-green-500 to-green-700 text-3xl font-black text-white shadow-lg">
            {initials}
          </span>
          <h1 className="text-2xl font-black">{name}</h1>
          <p className="text-sm text-zinc-500">{user.email}</p>
        </header>

        {params.saved && <p className="rounded-xl bg-green-50 p-3 text-sm text-green-800">Profile saved.</p>}
        {params.reported && (
          <p className="rounded-xl bg-green-50 p-3 text-sm text-green-800">Thanks. Your report was sent.</p>
        )}
        {params.error && <p className="rounded-xl bg-red-50 p-3 text-sm text-red-700">{params.error}</p>}
        {params.key === "saved" && <p className="rounded-xl bg-green-50 p-3 text-sm text-green-800">Your API key was saved.</p>}
        {params.key === "removed" && <p className="rounded-xl bg-green-50 p-3 text-sm text-green-800">Your API key was removed.</p>}

        <section className="flex flex-col gap-3 rounded-2xl bg-white p-5 shadow-sm">
          <h2 className="font-bold">Your Anthropic API key</h2>
          <p className="text-sm text-zinc-600">
            Clutch uses your own key to turn your lecture PDFs into questions, so you pay Anthropic directly for that use.
            {hasKey ? " A key is saved." : " No key is saved yet."}
          </p>
          <form action={saveApiKey} className="flex flex-col gap-3">
            <input
              name="api_key"
              type="password"
              autoComplete="off"
              required
              placeholder="sk-ant-..."
              className="rounded-xl border p-3"
            />
            <button type="submit" className="rounded-xl bg-green-700 px-5 py-3 font-bold text-white hover:bg-green-600">
              {hasKey ? "Replace key" : "Save key"}
            </button>
          </form>
          {hasKey && (
            <form action={removeApiKey}>
              <button type="submit" className="w-full rounded-xl border px-5 py-3 font-semibold text-red-600 hover:bg-red-50">
                Remove key
              </button>
            </form>
          )}
        </section>

        <section className="flex flex-col gap-4 rounded-2xl bg-white p-5 shadow-sm">
          <h2 className="font-bold">Profile details</h2>
          <form action={updateProfile} className="flex flex-col gap-4">
            <label className="flex flex-col gap-1 text-sm">
              Display name
              <input
                name="display_name"
                defaultValue={profile?.display_name ?? googleName}
                maxLength={40}
                className="rounded-xl border p-3"
              />
            </label>

            <label className="flex items-start gap-3 rounded-xl border p-4 text-sm">
              <input
                type="checkbox"
                name="show_on_leaderboard"
                defaultChecked={profile?.show_on_leaderboard ?? false}
                className="mt-1 h-5 w-5 accent-green-600"
              />
              <span>
                <span className="block font-semibold">Show me on the leaderboard</span>
                <span className="text-zinc-500">
                  Off by default. If on, other signed-in users see your name and totals.
                </span>
              </span>
            </label>

            <button type="submit" className="rounded-xl bg-green-700 px-5 py-3 font-bold text-white hover:bg-green-600">
              Save changes
            </button>
          </form>
        </section>

        <section className="overflow-hidden rounded-2xl bg-white shadow-sm">
          <NavRow href="/history" label="My results and history" />
          <NavRow href="/review" label="Review mistakes" />
          <NavRow href="/leaderboard" label="Leaderboard" />
          <NavRow href="/bank" label="Question bank" />
          <div className="flex items-center justify-between border-t p-4">
            <span className="font-medium">Invite friends</span>
            <CopyInviteButton />
          </div>
        </section>

        <section className="flex flex-col gap-3 rounded-2xl bg-white p-5 shadow-sm">
          <h2 className="font-bold">Report an issue</h2>
          <form action={reportIssue} className="flex flex-col gap-3">
            <textarea
              name="message"
              required
              rows={4}
              maxLength={2000}
              placeholder="What went wrong?"
              className="rounded-xl border p-3"
            />
            <button type="submit" className="rounded-xl border px-5 py-3 font-semibold hover:bg-zinc-50">
              Send report
            </button>
          </form>
        </section>

        <form action={signOut}>
          <button type="submit" className="w-full rounded-2xl bg-white p-4 font-semibold text-red-600 shadow-sm hover:bg-red-50">
            Sign out
          </button>
        </form>
      </div>
    </main>
  );
}

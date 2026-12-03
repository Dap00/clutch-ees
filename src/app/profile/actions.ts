"use server";

import { redirect } from "next/navigation";
import { createClient } from "@/lib/supabase/server";

async function currentUser() {
  const supabase = await createClient();
  const { data: { user } } = await supabase.auth.getUser();
  return { supabase, user };
}

export async function updateProfile(formData: FormData) {
  const { supabase, user } = await currentUser();
  if (!user) redirect("/login");

  const displayName = String(formData.get("display_name") ?? "").trim().slice(0, 40) || null;
  const showOnLeaderboard = formData.get("show_on_leaderboard") === "on";

  const { error } = await supabase.from("profiles").upsert(
    {
      user_id: user.id,
      display_name: displayName,
      show_on_leaderboard: showOnLeaderboard,
      updated_at: new Date().toISOString(),
    },
    { onConflict: "user_id" }
  );

  if (error) redirect(`/profile?error=${encodeURIComponent(error.message)}`);
  redirect("/profile?saved=1");
}

export async function reportIssue(formData: FormData) {
  const { supabase, user } = await currentUser();
  if (!user) redirect("/login");

  const message = String(formData.get("message") ?? "").trim();
  if (!message) redirect(`/profile?error=${encodeURIComponent("Please describe the issue first.")}`);

  const { error } = await supabase
    .from("issue_reports")
    .insert({ user_id: user.id, message: message.slice(0, 2000) });

  if (error) redirect(`/profile?error=${encodeURIComponent(error.message)}`);
  redirect("/profile?reported=1");
}

export async function signOut() {
  const { supabase } = await currentUser();
  await supabase.auth.signOut();
  redirect("/");
}

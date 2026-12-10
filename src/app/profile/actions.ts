"use server";

import { redirect } from "next/navigation";
import { createClient } from "@/lib/supabase/server";
import { createAdminClient } from "@/lib/supabase/admin";
import { encryptSecret } from "@/lib/keys/crypto";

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

// Saves the user's own Anthropic key, after checking it works with a cheap request.
// The key is encrypted before it is stored, and the browser never sees it again.
export async function saveApiKey(formData: FormData) {
  const { user } = await currentUser();
  if (!user) redirect("/login");

  const key = String(formData.get("api_key") ?? "").trim();
  if (!key.startsWith("sk-ant-")) {
    redirect(`/profile?error=${encodeURIComponent("That does not look like an Anthropic key. It starts with sk-ant-.")}`);
  }

  let response: Response;
  try {
    response = await fetch("https://api.anthropic.com/v1/models?limit=1", {
      headers: { "x-api-key": key, "anthropic-version": "2023-06-01" },
    });
  } catch {
    redirect(`/profile?error=${encodeURIComponent("Could not reach Anthropic. Try again in a moment.")}`);
  }
  if (!response.ok) {
    redirect(`/profile?error=${encodeURIComponent("Anthropic did not accept that key. Check it and try again.")}`);
  }

  const { error } = await createAdminClient().from("user_api_keys").upsert(
    {
      user_id: user.id,
      encrypted_key: encryptSecret(key),
      updated_at: new Date().toISOString(),
    },
    { onConflict: "user_id" }
  );

  if (error) redirect(`/profile?error=${encodeURIComponent(error.message)}`);
  redirect("/profile?key=saved");
}

export async function removeApiKey() {
  const { user } = await currentUser();
  if (!user) redirect("/login");

  const { error } = await createAdminClient().from("user_api_keys").delete().eq("user_id", user.id);
  if (error) redirect(`/profile?error=${encodeURIComponent(error.message)}`);
  redirect("/profile?key=removed");
}

export async function signOut() {
  const { supabase } = await currentUser();
  await supabase.auth.signOut();
  redirect("/");
}

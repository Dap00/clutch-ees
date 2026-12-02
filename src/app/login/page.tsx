"use client";

import { useSearchParams } from "next/navigation";
import { Suspense } from "react";
import { createClient } from "@/lib/supabase/client";

function LoginContent() {
  const searchParams = useSearchParams();
  const loginError = searchParams.get("error");

  async function signInWithGoogle() {
    const supabase = createClient();
    await supabase.auth.signInWithOAuth({
      provider: "google",
      options: { redirectTo: `${window.location.origin}/auth/callback` },
    });
  }

  return (
    <main className="flex min-h-screen flex-col items-center justify-center gap-6 p-6">
      <h1 className="text-4xl font-bold">Clutch Ees</h1>
      <p className="text-zinc-600">Timed CBT practice. Log in to start.</p>
      <button
        onClick={signInWithGoogle}
        className="rounded-lg bg-zinc-900 px-6 py-3 text-white hover:bg-zinc-700"
      >
        Continue with Google
      </button>
      {loginError && (
        <p className="max-w-xl rounded-lg bg-red-50 p-4 text-sm text-red-700">
          Login failed: {loginError}
        </p>
      )}
    </main>
  );
}

export default function LoginPage() {
  return (
    <Suspense>
      <LoginContent />
    </Suspense>
  );
}

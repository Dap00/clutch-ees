"use client";

import { useState } from "react";

// Copies the app's address so people can invite friends.
export function CopyInviteButton() {
  const [copied, setCopied] = useState(false);

  async function copy() {
    await navigator.clipboard.writeText(window.location.origin);
    setCopied(true);
    setTimeout(() => setCopied(false), 1500);
  }

  return (
    <button
      type="button"
      onClick={copy}
      className="rounded-lg border px-3 py-1.5 text-sm font-semibold text-zinc-800 hover:bg-zinc-50"
    >
      {copied ? "Copied!" : "Copy link"}
    </button>
  );
}

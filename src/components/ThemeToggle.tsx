"use client";

import { useEffect, useSyncExternalStore } from "react";

type Choice = "system" | "light" | "dark";

const OPTIONS: { value: Choice; label: string }[] = [
  { value: "system", label: "System" },
  { value: "light", label: "Light" },
  { value: "dark", label: "Dark" },
];

// Fired on this page when the choice changes, so the switch updates straight away.
const CHANGE_EVENT = "clutch-theme-change";

function readSaved(): Choice {
  const saved = localStorage.getItem("theme");
  return saved === "light" || saved === "dark" ? saved : "system";
}

function applyTheme(choice: Choice) {
  const prefersDark = window.matchMedia("(prefers-color-scheme: dark)").matches;
  const dark = choice === "dark" || (choice === "system" && prefersDark);
  document.documentElement.classList.toggle("dark", dark);
  document.documentElement.style.colorScheme = dark ? "dark" : "light";
}

function subscribe(onChange: () => void) {
  const media = window.matchMedia("(prefers-color-scheme: dark)");
  // If the choice is System, follow changes to the device setting.
  const onDeviceChange = () => {
    if (readSaved() === "system") applyTheme("system");
  };
  window.addEventListener(CHANGE_EVENT, onChange);
  window.addEventListener("storage", onChange);
  media.addEventListener("change", onDeviceChange);
  return () => {
    window.removeEventListener(CHANGE_EVENT, onChange);
    window.removeEventListener("storage", onChange);
    media.removeEventListener("change", onDeviceChange);
  };
}

const serverChoice = (): Choice => "system";

export function ThemeToggle() {
  const choice = useSyncExternalStore(subscribe, readSaved, serverChoice);

  useEffect(() => {
    applyTheme(choice);
  }, [choice]);

  function choose(next: Choice) {
    if (next === "system") localStorage.removeItem("theme");
    else localStorage.setItem("theme", next);
    window.dispatchEvent(new Event(CHANGE_EVENT));
  }

  return (
    <div role="radiogroup" aria-label="Colour theme" className="flex rounded-full border bg-white p-1 text-sm">
      {OPTIONS.map((o) => (
        <button
          key={o.value}
          type="button"
          role="radio"
          aria-checked={choice === o.value}
          onClick={() => choose(o.value)}
          className={`rounded-full px-3 py-1 font-semibold transition ${
            choice === o.value ? "bg-zinc-900 text-white" : "text-zinc-600 hover:text-zinc-900"
          }`}
        >
          {o.label}
        </button>
      ))}
    </div>
  );
}

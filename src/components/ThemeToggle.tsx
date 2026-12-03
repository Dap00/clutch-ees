"use client";

import { useEffect, useState } from "react";

type Choice = "system" | "light" | "dark";

const OPTIONS: { value: Choice; label: string }[] = [
  { value: "system", label: "System" },
  { value: "light", label: "Light" },
  { value: "dark", label: "Dark" },
];

function applyTheme(choice: Choice) {
  const prefersDark = window.matchMedia("(prefers-color-scheme: dark)").matches;
  const dark = choice === "dark" || (choice === "system" && prefersDark);
  document.documentElement.classList.toggle("dark", dark);
  document.documentElement.style.colorScheme = dark ? "dark" : "light";
}

export function ThemeToggle() {
  const [choice, setChoice] = useState<Choice>("system");

  // Read the saved choice once the page is in the browser.
  useEffect(() => {
    const saved = localStorage.getItem("theme");
    const initial: Choice = saved === "light" || saved === "dark" ? saved : "system";
    setChoice(initial);
    applyTheme(initial);

    // If the choice is System, follow changes to the device setting.
    const media = window.matchMedia("(prefers-color-scheme: dark)");
    const onChange = () => {
      if ((localStorage.getItem("theme") ?? "system") === "system") applyTheme("system");
    };
    media.addEventListener("change", onChange);
    return () => media.removeEventListener("change", onChange);
  }, []);

  function choose(next: Choice) {
    setChoice(next);
    if (next === "system") localStorage.removeItem("theme");
    else localStorage.setItem("theme", next);
    applyTheme(next);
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

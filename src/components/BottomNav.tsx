"use client";

import { usePathname } from "next/navigation";

const ITEMS = [
  { href: "/dashboard", label: "Home" },
  { href: "/practice", label: "Practice" },
  { href: "/test", label: "Test" },
  { href: "/review", label: "Review" },
  { href: "/leaderboard", label: "Ranks" },
];

// Hidden on the landing page, login, and during a live test or practice session,
// so nothing distracts from the timer or questions.
function isHidden(path: string) {
  if (path === "/" || path.startsWith("/login") || path.startsWith("/auth")) return true;
  return /^\/(test|practice)\/[^/]+$/.test(path);
}

export function BottomNav() {
  const path = usePathname();
  if (isHidden(path)) return null;

  return (
    <>
      {/* Spacer so the last part of each page isn't hidden behind the bar on phones. */}
      <div className="h-20 sm:hidden" aria-hidden />
      <nav className="fixed inset-x-0 bottom-0 z-20 border-t bg-white shadow-[0_-2px_8px_rgba(0,0,0,0.06)] sm:hidden">
        <ul className="grid grid-cols-5">
          {ITEMS.map((item) => {
            const active = path === item.href || path.startsWith(`${item.href}/`);
            return (
              <li key={item.href}>
                <a
                  href={item.href}
                  className={`flex flex-col items-center py-3 text-xs font-semibold ${
                    active ? "text-green-700" : "text-zinc-500"
                  }`}
                >
                  {item.label}
                </a>
              </li>
            );
          })}
        </ul>
      </nav>
    </>
  );
}

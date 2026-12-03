"use client";

import { usePathname } from "next/navigation";

type Item = { href: string; label: string; icon: React.ReactNode };

const stroke = {
  width: 22,
  height: 22,
  viewBox: "0 0 24 24",
  fill: "none",
  stroke: "currentColor",
  strokeWidth: 2,
  strokeLinecap: "round" as const,
  strokeLinejoin: "round" as const,
};

const LEFT: Item[] = [
  {
    href: "/dashboard",
    label: "Home",
    icon: (
      <svg {...stroke} aria-hidden>
        <path d="M3 11l9-8 9 8v9a1 1 0 0 1-1 1h-5v-6H9v6H4a1 1 0 0 1-1-1z" />
      </svg>
    ),
  },
  {
    href: "/practice",
    label: "Practice",
    icon: (
      <svg {...stroke} aria-hidden>
        <path d="M2 5h7a3 3 0 0 1 3 3v12a2 2 0 0 0-2-2H2zM22 5h-7a3 3 0 0 0-3 3v12a2 2 0 0 1 2-2h8z" />
      </svg>
    ),
  },
];

const RIGHT: Item[] = [
  {
    href: "/review",
    label: "Review",
    icon: (
      <svg {...stroke} aria-hidden>
        <path d="M9 11l3 3L22 4" />
        <path d="M21 12v7a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2V5a2 2 0 0 1 2-2h11" />
      </svg>
    ),
  },
  {
    href: "/profile",
    label: "Profile",
    icon: (
      <svg {...stroke} aria-hidden>
        <circle cx="12" cy="8" r="4" />
        <path d="M4 21v-1a6 6 0 0 1 6-6h4a6 6 0 0 1 6 6v1" />
      </svg>
    ),
  },
];

const CENTER: Item = {
  href: "/test",
  label: "Test",
  icon: (
    <svg {...stroke} width={26} height={26} aria-hidden>
      <path d="M12 5v14M5 12h14" />
    </svg>
  ),
};

// Hidden on the landing page, login, and during a live test or practice session,
// so nothing distracts from the timer or questions.
function isHidden(path: string) {
  if (path === "/" || path.startsWith("/login") || path.startsWith("/auth")) return true;
  return /^\/(test|practice)\/[^/]+$/.test(path);
}

function isActive(path: string, href: string) {
  return path === href || path.startsWith(`${href}/`);
}

export function BottomNav() {
  const path = usePathname();
  if (isHidden(path)) return null;

  const centerActive = isActive(path, CENTER.href);

  return (
    <>
      {/* Spacer so the bottom of each page isn't hidden behind the bar on phones. */}
      <div className="h-24 sm:hidden" aria-hidden />
      <nav className="fixed inset-x-0 bottom-0 z-20 border-t border-zinc-200 bg-white/95 pb-[env(safe-area-inset-bottom)] backdrop-blur sm:hidden">
        <ul className="grid grid-cols-5 items-end">
          {LEFT.map((item) => (
            <TabLink key={item.href} item={item} active={isActive(path, item.href)} />
          ))}
          <li className="flex justify-center">
            <a
              href={CENTER.href}
              aria-label="Start a test"
              className={`-mt-6 grid h-16 w-16 place-items-center rounded-full bg-green-600 text-white shadow-lg ring-4 ring-white ${
                centerActive ? "bg-green-700" : ""
              }`}
            >
              {CENTER.icon}
            </a>
          </li>
          {RIGHT.map((item) => (
            <TabLink key={item.href} item={item} active={isActive(path, item.href)} />
          ))}
        </ul>
      </nav>
    </>
  );
}

function TabLink({ item, active }: { item: Item; active: boolean }) {
  return (
    <li>
      <a
        href={item.href}
        className={`flex flex-col items-center gap-1 py-3 text-xs font-semibold ${
          active ? "text-green-700" : "text-zinc-500"
        }`}
      >
        {item.icon}
        {item.label}
      </a>
    </li>
  );
}

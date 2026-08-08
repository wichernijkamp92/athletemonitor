"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";

const TABS = [
  { href: "/rpe", label: "RPE" },
  { href: "/welzijn", label: "Welzijn" },
  { href: "/prs", label: "PR's" },
  { href: "/sessies", label: "Sessies" },
  { href: "/overzicht", label: "Overzicht" },
];

export default function NavTabs() {
  const pathname = usePathname();

  return (
    <nav className="sticky top-0 z-40 border-b border-white/10 bg-bg/95 backdrop-blur">
      <div className="mx-auto flex max-w-3xl overflow-x-auto">
        {TABS.map((tab) => {
          const active = pathname === tab.href;
          return (
            <Link
              key={tab.href}
              href={tab.href}
              className={`flex-1 whitespace-nowrap px-4 py-3 text-center text-sm font-medium transition-colors ${
                active
                  ? "border-b-2 border-lime text-lime"
                  : "border-b-2 border-transparent text-subtext hover:text-fg"
              }`}
            >
              {tab.label}
            </Link>
          );
        })}
      </div>
    </nav>
  );
}

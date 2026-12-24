"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";
import { Icon, type IconName } from "./icons";

const TABS: [string, string, IconName][] = [
  ["/today", "Today", "tag"],
  ["/fly", "Fly", "card"],
  ["/gear", "Drones", "drone"],
  ["/logbook", "Logbook", "book"],
  ["/team", "Team", "people"],
];

/** Along the bottom edge on a phone, in the top bar on a wide screen. */
export function Nav() {
  const path = usePathname();
  return (
    <nav aria-label="Main" className="fixed inset-x-0 bottom-0 z-20 bg-deep pb-[env(safe-area-inset-bottom)] md:static md:self-stretch md:bg-transparent md:pb-0">
      <ul className="flex md:h-full">
        {TABS.map(([href, label, icon]) => {
          const active = path.startsWith(href);
          return (
            <li key={href} className="flex-1 md:flex-none">
              <Link
                href={href}
                aria-current={active ? "page" : undefined}
                className={`flex min-h-16 flex-col items-center justify-center gap-0.5 text-[0.875rem] font-bold transition-colors md:h-full md:px-4 md:text-base lg:px-6 ${
                  active ? "bg-white text-ink" : "text-white hover:bg-seam"
                }`}
              >
                <Icon name={icon} className="size-5.5 md:hidden" />
                {label}
              </Link>
            </li>
          );
        })}
      </ul>
    </nav>
  );
}

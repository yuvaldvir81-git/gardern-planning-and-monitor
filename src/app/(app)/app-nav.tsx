"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";
import { useTranslations } from "next-intl";
import { UserButton } from "@clerk/nextjs";
import { Grid3x3, LayoutDashboard, MapPinned, Settings, Sprout } from "lucide-react";
import { cn } from "@/lib/utils";

const links = [
  { href: "/", key: "dashboard", icon: LayoutDashboard },
  { href: "/starters", key: "trays", icon: Grid3x3 },
  { href: "/garden", key: "gardenPlan", icon: MapPinned },
  { href: "/starters/seeds", key: "seedBank", icon: Sprout },
  { href: "/settings", key: "settings", icon: Settings },
] as const;

/** Picks the single most specific link matching the current path, so /starters/seeds highlights "Seed bank" only, not "Trays" too. */
function activeHref(pathname: string) {
  const matches = links
    .map((l) => l.href)
    .filter((href) => (href === "/" ? pathname === "/" : pathname === href || pathname.startsWith(`${href}/`)));
  return matches.sort((a, b) => b.length - a.length)[0];
}

export function AppNav() {
  const t = useTranslations("nav");
  const active = activeHref(usePathname());

  return (
    <header className="border-b">
      <div className="mx-auto flex w-full max-w-6xl items-center gap-4 px-4 py-3">
        <Link href="/" className="hidden shrink-0 text-sm font-medium sm:inline">
          {t("appName")}
        </Link>
        <nav className="-mx-1 flex min-w-0 flex-1 items-center gap-1 overflow-x-auto px-1 sm:justify-end">
          {links.map(({ href, key, icon: Icon }) => (
            <Link
              key={href}
              href={href}
              aria-current={active === href ? "page" : undefined}
              className={cn(
                "inline-flex shrink-0 items-center gap-1.5 rounded-md px-2.5 py-1.5 text-sm text-muted-foreground hover:bg-muted hover:text-foreground",
                active === href && "bg-muted font-medium text-foreground"
              )}
            >
              <Icon className="h-4 w-4" />
              <span className={cn(key === "settings" && "sr-only sm:not-sr-only")}>{t(key)}</span>
            </Link>
          ))}
        </nav>
        <UserButton />
      </div>
    </header>
  );
}

"use client";

import { NAV_LINKS } from "@/components/SidebarNav";
import { cn } from "@/lib/utils";
import Link from "next/link";
import { usePathname } from "next/navigation";

export default function MobileBottomNav() {
  const pathname = usePathname();

  return (
    <nav
      aria-label="Mobile navigation"
      className="bg-background/90 border-border/80 fixed inset-x-0 bottom-0 z-40 border-t pb-[env(safe-area-inset-bottom)] backdrop-blur-md md:hidden"
    >
      <div className="grid h-16 grid-cols-4 items-center px-1">
        {NAV_LINKS.map((link) => {
          const Icon = link.icon;
          const isActive = pathname === link.href;

          return (
            <Link
              key={link.href}
              href={link.href}
              aria-current={isActive ? "page" : undefined}
              className={cn(
                "relative flex h-full flex-col items-center justify-center gap-1 rounded-lg px-1 text-[11px] font-medium transition-colors",
                isActive
                  ? "text-primary font-semibold"
                  : "text-muted-foreground active:text-foreground",
              )}
            >
              {isActive && (
                <span
                  aria-hidden="true"
                  className="bg-primary absolute top-0 h-0.5 w-8 rounded-full"
                />
              )}
              <span
                className={cn(
                  "flex items-center justify-center rounded-full px-3 py-1 transition-colors",
                  isActive && "bg-primary/12",
                )}
              >
                <Icon className="size-4" />
              </span>
              <span className="max-w-full truncate leading-none">
                {link.text}
              </span>
            </Link>
          );
        })}
      </div>
    </nav>
  );
}

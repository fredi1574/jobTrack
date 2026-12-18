"use client";

import { NAV_LINKS } from "@/components/SidebarNav";
import { cn } from "@/lib/utils";
import { Loader2, type LucideIcon } from "lucide-react";
import Link, { useLinkStatus } from "next/link";
import { usePathname } from "next/navigation";

function MobileNavItemContent({
  icon: Icon,
  text,
  isActive,
}: {
  icon: LucideIcon;
  text: string;
  isActive: boolean;
}) {
  const { pending } = useLinkStatus();

  return (
    <>
      {pending && (
        <span
          aria-hidden="true"
          className="bg-primary fixed inset-x-0 top-0 z-50 h-0.5 animate-pulse"
        />
      )}
      {isActive && (
        <span
          aria-hidden="true"
          className="bg-primary absolute top-0 h-0.5 w-8 rounded-full"
        />
      )}
      <span
        className={cn(
          "flex items-center justify-center rounded-full px-3 py-1 transition-colors",
          (isActive || pending) && "bg-primary/12",
        )}
      >
        {pending ? (
          <Loader2 className="text-primary size-4 animate-spin" />
        ) : (
          <Icon className="size-4" />
        )}
      </span>
      <span className="max-w-full truncate leading-none">{text}</span>
    </>
  );
}

export default function MobileBottomNav() {
  const pathname = usePathname();

  return (
    <nav
      aria-label="Mobile navigation"
      className="fixed inset-x-0 bottom-0 z-40 pb-[env(safe-area-inset-bottom)] md:hidden"
    >
      <div
        aria-hidden="true"
        className="bg-background/90 border-border/80 pointer-events-none absolute inset-0 -z-10 border-t backdrop-blur-md"
      />
      <div className="grid h-16 grid-cols-4 items-center px-1">
        {NAV_LINKS.map((link) => {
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
              <MobileNavItemContent
                icon={link.icon}
                text={link.text}
                isActive={isActive}
              />
            </Link>
          );
        })}
      </div>
    </nav>
  );
}

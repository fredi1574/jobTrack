"use client";

import { Button } from "@/components/ui/button";
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuLabel,
  DropdownMenuSeparator,
  DropdownMenuTrigger,
} from "@/components/ui/dropdown-menu";
import { Coffee, LogOut, Moon, Shield, Sun } from "lucide-react";
import { signOut, useSession } from "next-auth/react";
import { useTheme } from "next-themes";
import Link from "next/link";
import { usePathname } from "next/navigation";
import { useEffect, useState } from "react";
import { BrandLogo } from "../BrandLogo";

const PAGE_TITLES: Record<string, string> = {
  "/": "Applications",
  "/contacts": "Contacts",
  "/statistics": "Statistics",
  "/settings": "Settings",
  "/support": "Support",
  "/privacy": "Privacy",
};

function getUserInitials(name?: string | null, email?: string | null): string {
  const source = (name || email || "U").trim();
  const parts = source.split(/\s+/).filter(Boolean);
  if (parts.length >= 2) {
    return `${parts[0][0]}${parts[1][0]}`.toUpperCase();
  }
  return source.slice(0, 2).toUpperCase();
}

export default function MobileHeader() {
  const pathname = usePathname();
  const { data: session } = useSession();
  const { setTheme, resolvedTheme } = useTheme();
  const [mounted, setMounted] = useState(false);

  useEffect(() => {
    setMounted(true);
  }, []);

  if (!session?.user) {
    return null;
  }

  const isDarkMode = mounted && resolvedTheme === "dark";
  const pageTitle = PAGE_TITLES[pathname] ?? "JobTrack";
  const initials = getUserInitials(session.user.name, session.user.email);

  return (
    <header className="bg-background/85 border-border/70 sticky top-0 z-40 flex items-center justify-between gap-2 border-b px-4 py-2.5 pt-[calc(0.625rem+env(safe-area-inset-top))] backdrop-blur-md md:hidden">
      <Link href="/" className="flex min-w-0 items-center gap-2.5">
        <BrandLogo className="size-8 shrink-0" />
        <div className="flex min-w-0 items-baseline gap-1.5">
          <span className="shrink-0 text-base font-bold tracking-tight">
            JobTrack
          </span>
          <span className="text-muted-foreground truncate text-xs font-medium">
            / {pageTitle}
          </span>
        </div>
      </Link>

      <div className="flex shrink-0 items-center gap-1.5">
        <Button
          type="button"
          variant="ghost"
          size="icon"
          onClick={() => setTheme(isDarkMode ? "light" : "dark")}
          aria-label={
            isDarkMode ? "Switch to light mode" : "Switch to dark mode"
          }
          className="size-9"
        >
          {isDarkMode ? (
            <Sun className="size-4 text-amber-400" />
          ) : (
            <Moon className="size-4 text-indigo-500" />
          )}
        </Button>

        <DropdownMenu>
          <DropdownMenuTrigger asChild>
            <button
              type="button"
              aria-label="Account menu"
              className="bg-primary/12 text-primary ring-primary/25 hover:bg-primary/20 flex size-8 cursor-pointer items-center justify-center rounded-full text-xs font-semibold ring-1 transition-colors"
            >
              {initials}
            </button>
          </DropdownMenuTrigger>
          <DropdownMenuContent align="end" className="w-52">
            <DropdownMenuLabel className="font-normal">
              <p className="truncate text-xs font-semibold">
                {session.user.name || "Account"}
              </p>
              {session.user.email && (
                <p className="text-muted-foreground truncate text-[11px]">
                  {session.user.email}
                </p>
              )}
            </DropdownMenuLabel>
            <DropdownMenuSeparator />
            <DropdownMenuItem asChild>
              <Link href="/support" className="flex cursor-pointer items-center gap-2">
                <Coffee className="size-4" />
                <span>Support</span>
              </Link>
            </DropdownMenuItem>
            <DropdownMenuItem asChild>
              <Link href="/privacy" className="flex cursor-pointer items-center gap-2">
                <Shield className="size-4" />
                <span>Privacy</span>
              </Link>
            </DropdownMenuItem>
            <DropdownMenuSeparator />
            <DropdownMenuItem
              onSelect={() => signOut({ callbackUrl: "/" })}
              className="cursor-pointer text-rose-600 focus:bg-rose-500/10 focus:text-rose-600 dark:text-rose-400 dark:focus:text-rose-400"
            >
              <LogOut className="mr-2 size-4" />
              <span>Sign out</span>
            </DropdownMenuItem>
          </DropdownMenuContent>
        </DropdownMenu>
      </div>
    </header>
  );
}

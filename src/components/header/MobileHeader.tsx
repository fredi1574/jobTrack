"use client";
import { Button } from "@/components/ui/button";
import {
  Drawer,
  DrawerContent,
  DrawerDescription,
  DrawerHeader,
  DrawerTitle,
  DrawerTrigger,
} from "@/components/ui/drawer";
import {
  Coffee,
  LogOut,
  Menu,
  Moon,
  Shield,
  Sun,
} from "lucide-react";
import { signOut, useSession } from "next-auth/react";
import { useTheme } from "next-themes";
import Link from "next/link";
import { usePathname } from "next/navigation";
import { useEffect, useState } from "react";
import { BrandLogo } from "../BrandLogo";
import { SidebarNav } from "../SidebarNav";

const PAGE_TITLES: Record<string, string> = {
  "/": "Applications",
  "/contacts": "Contacts",
  "/statistics": "Statistics",
  "/settings": "Settings",
  "/support": "Support",
  "/privacy": "Privacy",
};

export default function MobileHeader() {
  const pathname = usePathname();
  const { data: session } = useSession();
  const { setTheme, resolvedTheme } = useTheme();
  const [open, setOpen] = useState(false);
  const [mounted, setMounted] = useState(false);

  useEffect(() => {
    setMounted(true);
  }, []);

  if (!session?.user) {
    return null;
  }

  const isDarkMode = mounted && resolvedTheme === "dark";
  const pageTitle = PAGE_TITLES[pathname] ?? "JobTrack";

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

        <Drawer direction="left" open={open} onOpenChange={setOpen}>
          <DrawerTrigger asChild>
            <Button
              variant="outline"
              size="icon"
              aria-label="Open navigation menu"
              className="size-9"
            >
              <Menu className="size-5" />
            </Button>
          </DrawerTrigger>
          <DrawerContent className="flex h-full w-[82vw] max-w-[300px] flex-col p-4 pb-[calc(1rem+env(safe-area-inset-bottom))]">
            <DrawerHeader className="px-2 pt-1 pb-4 text-left">
              <DrawerTitle className="flex items-center gap-2.5">
                <BrandLogo className="size-8 shrink-0" />
                <span>JobTrack</span>
              </DrawerTitle>
              <DrawerDescription className="truncate">
                {session.user.name || session.user.email}
              </DrawerDescription>
            </DrawerHeader>

            <div className="flex-1 overflow-y-auto">
              <SidebarNav onNavigate={() => setOpen(false)} />
            </div>

            <div className="border-border flex flex-col gap-1 border-t pt-3">
              <span className="text-muted-foreground mb-1 px-3 text-[11px] font-semibold tracking-wider uppercase">
                General
              </span>
              <Link
                href="/support"
                onClick={() => setOpen(false)}
                className={`flex items-center gap-3 rounded-lg px-3 py-2.5 text-sm font-medium transition-colors ${
                  pathname === "/support"
                    ? "bg-primary/12 text-primary font-semibold"
                    : "text-muted-foreground hover:bg-accent hover:text-foreground"
                }`}
              >
                <Coffee className="size-4 shrink-0" />
                Support
              </Link>
              <Link
                href="/privacy"
                onClick={() => setOpen(false)}
                className={`flex items-center gap-3 rounded-lg px-3 py-2.5 text-sm font-medium transition-colors ${
                  pathname === "/privacy"
                    ? "bg-primary/12 text-primary font-semibold"
                    : "text-muted-foreground hover:bg-accent hover:text-foreground"
                }`}
              >
                <Shield className="size-4 shrink-0" />
                Privacy
              </Link>
              <button
                type="button"
                onClick={() => setTheme(isDarkMode ? "light" : "dark")}
                className="text-muted-foreground hover:bg-accent hover:text-foreground flex cursor-pointer items-center gap-3 rounded-lg px-3 py-2.5 text-sm font-medium"
              >
                {isDarkMode ? (
                  <Sun className="size-4 shrink-0 text-amber-400" />
                ) : (
                  <Moon className="size-4 shrink-0 text-indigo-500" />
                )}
                {isDarkMode ? "Light mode" : "Dark mode"}
              </button>
              <button
                type="button"
                onClick={() => signOut({ callbackUrl: "/" })}
                className="text-muted-foreground mt-1 flex cursor-pointer items-center gap-3 rounded-lg px-3 py-2.5 text-sm font-medium hover:bg-rose-500/10 hover:text-rose-600 dark:hover:text-rose-400"
              >
                <LogOut className="size-4 shrink-0" />
                Sign out
              </button>
            </div>
          </DrawerContent>
        </Drawer>
      </div>
    </header>
  );
}

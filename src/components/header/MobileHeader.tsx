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
    <header className="bg-background/85 border-border/70 sticky top-0 z-40 flex items-center justify-between border-b px-4 py-3 backdrop-blur-md md:hidden">
      <Link href="/" className="flex items-center gap-2.5">
        <BrandLogo className="size-8" />
        <div className="flex items-baseline gap-2">
          <span className="text-base font-bold tracking-tight">JobTrack</span>
          <span className="text-muted-foreground text-xs font-medium">
            / {pageTitle}
          </span>
        </div>
      </Link>

      <Drawer direction="left" open={open} onOpenChange={setOpen}>
        <DrawerTrigger asChild>
          <Button variant="outline" size="icon" aria-label="Open navigation menu">
            <Menu className="size-5" />
          </Button>
        </DrawerTrigger>
        <DrawerContent className="flex h-full flex-col p-4">
          <DrawerHeader className="px-2 pt-1 pb-4 text-left">
            <DrawerTitle className="flex items-center gap-2.5">
              <BrandLogo className="size-8" />
              <span>JobTrack</span>
            </DrawerTitle>
            <DrawerDescription className="truncate">
              {session.user.name || session.user.email}
            </DrawerDescription>
          </DrawerHeader>

          <div className="flex-1">
            <SidebarNav onNavigate={() => setOpen(false)} />
          </div>

          <div className="border-border flex flex-col gap-1 border-t pt-3">
            <span className="text-muted-foreground mb-1 px-3 text-[11px] font-semibold tracking-wider uppercase">
              General
            </span>
            <Link
              href="/support"
              onClick={() => setOpen(false)}
              className="text-muted-foreground hover:bg-accent hover:text-foreground flex items-center gap-3 rounded-lg px-3 py-2 text-sm font-medium"
            >
              <Coffee className="size-4" />
              Support
            </Link>
            <Link
              href="/privacy"
              onClick={() => setOpen(false)}
              className="text-muted-foreground hover:bg-accent hover:text-foreground flex items-center gap-3 rounded-lg px-3 py-2 text-sm font-medium"
            >
              <Shield className="size-4" />
              Privacy
            </Link>
            <button
              type="button"
              onClick={() => setTheme(isDarkMode ? "light" : "dark")}
              className="text-muted-foreground hover:bg-accent hover:text-foreground flex cursor-pointer items-center gap-3 rounded-lg px-3 py-2 text-sm font-medium"
            >
              {isDarkMode ? (
                <Sun className="size-4 text-amber-400" />
              ) : (
                <Moon className="size-4 text-indigo-500" />
              )}
              {isDarkMode ? "Light mode" : "Dark mode"}
            </button>
            <button
              type="button"
              onClick={() => signOut({ callbackUrl: "/" })}
              className="text-muted-foreground mt-1 flex cursor-pointer items-center gap-3 rounded-lg px-3 py-2 text-sm font-medium hover:bg-rose-500/10 hover:text-rose-600 dark:hover:text-rose-400"
            >
              <LogOut className="size-4" />
              Sign out
            </button>
          </div>
        </DrawerContent>
      </Drawer>
    </header>
  );
}

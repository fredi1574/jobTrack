"use client";
import {
  Coffee,
  LogOut,
  Moon,
  PanelLeftClose,
  PanelLeftOpen,
  Shield,
  Sun,
} from "lucide-react";
import { signOut, useSession } from "next-auth/react";
import { useTheme } from "next-themes";
import Link from "next/link";
import { usePathname } from "next/navigation";
import { useEffect, useState } from "react";
import { BrandLogo } from "./BrandLogo";
import { NavLinkContent, SidebarNav } from "./SidebarNav";
import { Button } from "./ui/button";

function getInitials(name?: string | null, email?: string | null): string {
  const source = name?.trim() || email?.split("@")[0] || "U";
  const parts = source.split(/\s+/).filter(Boolean);
  if (parts.length >= 2) {
    return `${parts[0][0]}${parts[1][0]}`.toUpperCase();
  }
  return source.slice(0, 2).toUpperCase();
}

const SIDEBAR_COLLAPSED_KEY = "jobtrack:sidebarCollapsed";

export default function Sidebar() {
  const pathname = usePathname();
  const { data: session, status } = useSession();
  const { setTheme, resolvedTheme } = useTheme();
  const [mounted, setMounted] = useState(false);
  const [collapsed, setCollapsed] = useState(false);

  useEffect(() => {
    setMounted(true);
    try {
      if (window.localStorage.getItem(SIDEBAR_COLLAPSED_KEY) === "true") {
        setCollapsed(true);
      }
    } catch {
      // Ignore storage errors
    }
  }, []);

  const toggleCollapsed = (next: boolean) => {
    setCollapsed(next);
    try {
      window.localStorage.setItem(SIDEBAR_COLLAPSED_KEY, String(next));
    } catch {
      // Ignore storage errors
    }
  };

  const isDarkMode = mounted && resolvedTheme === "dark";
  const displayName =
    session?.user?.name || session?.user?.email?.split("@")[0] || "User";
  const initials = getInitials(session?.user?.name, session?.user?.email);

  return (
    <aside
      className={`bg-sidebar border-sidebar-border sticky top-0 hidden h-screen shrink-0 flex-col border-r transition-[width] duration-200 md:flex ${
        collapsed ? "w-[72px] px-2.5 py-4" : "w-64 p-4"
      }`}
    >
      {/* Brand Header */}
      <div
        className={`flex items-center ${
          collapsed ? "justify-center" : "justify-between"
        }`}
      >
        <Link
          href="/"
          className="flex items-center gap-2.5 overflow-hidden"
          title="JobTrack"
        >
          <BrandLogo className="size-8" />
          {!collapsed && (
            <span className="truncate text-lg font-bold tracking-tight">
              JobTrack
            </span>
          )}
        </Link>
        {!collapsed && (
          <Button
            variant="ghost"
            size="icon"
            onClick={() => toggleCollapsed(true)}
            aria-label="Collapse sidebar"
            className="text-muted-foreground hover:text-foreground size-8"
          >
            <PanelLeftClose className="size-4" />
          </Button>
        )}
      </div>

      {collapsed && (
        <Button
          variant="ghost"
          size="icon"
          onClick={() => toggleCollapsed(false)}
          aria-label="Expand sidebar"
          className="text-muted-foreground hover:text-foreground mx-auto mt-2 size-8"
        >
          <PanelLeftOpen className="size-4" />
        </Button>
      )}

      {/* User Profile Card */}
      <div className="mt-5">
        {status === "loading" ? (
          <div className="bg-muted h-12 w-full animate-pulse rounded-lg" />
        ) : session?.user ? (
          <div
            className={`bg-muted/60 border-border/60 surface-elevated flex items-center gap-3 rounded-lg border p-2 ${
              collapsed ? "justify-center p-1.5" : ""
            }`}
            title={
              collapsed
                ? `${displayName} (${session.user.email ?? ""})`
                : undefined
            }
          >
            <div className="bg-primary/15 text-primary flex size-8 shrink-0 items-center justify-center rounded-full text-xs font-bold">
              {initials}
            </div>
            {!collapsed && (
              <div className="min-w-0 flex-1">
                <p className="truncate text-sm leading-tight font-medium">
                  {displayName}
                </p>
                {session.user.email && (
                  <p className="text-muted-foreground truncate text-xs">
                    {session.user.email}
                  </p>
                )}
              </div>
            )}
          </div>
        ) : null}
      </div>

      {/* Primary Navigation */}
      <div className="mt-6 min-h-0 flex-1 overflow-y-auto">
        <SidebarNav collapsed={collapsed} />
      </div>

      {/* General & Footer Actions */}
      <div className="border-sidebar-border flex flex-col gap-1 border-t pt-3">
        {!collapsed && (
          <span className="text-muted-foreground mb-1 px-3 text-[11px] font-semibold tracking-wider uppercase">
            General
          </span>
        )}
        <Link
          href="/support"
          title={collapsed ? "Support" : undefined}
          className={`relative flex items-center gap-3 rounded-lg px-3 py-2 text-sm font-medium transition-colors ${
            collapsed ? "justify-center px-2" : ""
          } ${
            pathname === "/support"
              ? "bg-primary/12 text-primary font-semibold"
              : "text-muted-foreground hover:bg-accent hover:text-foreground"
          }`}
        >
          {pathname === "/support" && (
            <span
              aria-hidden="true"
              className="bg-primary absolute top-1/2 left-0 h-4 w-1 -translate-y-1/2 rounded-r-full"
            />
          )}
          <NavLinkContent
            icon={Coffee}
            label="Support"
            collapsed={collapsed}
          />
        </Link>
        <Link
          href="/privacy"
          title={collapsed ? "Privacy" : undefined}
          className={`relative flex items-center gap-3 rounded-lg px-3 py-2 text-sm font-medium transition-colors ${
            collapsed ? "justify-center px-2" : ""
          } ${
            pathname === "/privacy"
              ? "bg-primary/12 text-primary font-semibold"
              : "text-muted-foreground hover:bg-accent hover:text-foreground"
          }`}
        >
          {pathname === "/privacy" && (
            <span
              aria-hidden="true"
              className="bg-primary absolute top-1/2 left-0 h-4 w-1 -translate-y-1/2 rounded-r-full"
            />
          )}
          <NavLinkContent
            icon={Shield}
            label="Privacy"
            collapsed={collapsed}
          />
        </Link>

        <button
          type="button"
          onClick={() => setTheme(isDarkMode ? "light" : "dark")}
          aria-label="Toggle theme"
          title={collapsed ? "Toggle theme" : undefined}
          className={`text-muted-foreground hover:bg-accent hover:text-foreground flex cursor-pointer items-center gap-3 rounded-lg px-3 py-2 text-sm font-medium transition-colors ${
            collapsed ? "justify-center px-2" : ""
          }`}
        >
          {isDarkMode ? (
            <Sun className="size-4 shrink-0 text-amber-400" />
          ) : (
            <Moon className="size-4 shrink-0 text-indigo-500" />
          )}
          {!collapsed && <span>{isDarkMode ? "Light mode" : "Dark mode"}</span>}
        </button>

        <button
          type="button"
          onClick={() => signOut({ callbackUrl: "/" })}
          aria-label="Sign out"
          title={collapsed ? "Sign out" : undefined}
          className={`text-muted-foreground mt-1 flex cursor-pointer items-center gap-3 rounded-lg px-3 py-2 text-sm font-medium transition-colors hover:bg-rose-500/10 hover:text-rose-600 dark:hover:text-rose-400 ${
            collapsed ? "justify-center px-2" : ""
          }`}
        >
          <LogOut className="size-4 shrink-0" />
          {!collapsed && <span>Sign out</span>}
        </button>
      </div>
    </aside>
  );
}

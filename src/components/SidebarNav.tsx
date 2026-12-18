"use client";
import { cn } from "@/lib/utils";
import {
  ChartLine,
  ChevronDown,
  FileText,
  KeyRound,
  List,
  Loader2,
  Plug,
  Settings,
  SlidersHorizontal,
  Users,
  type LucideIcon,
} from "lucide-react";
import Link, { useLinkStatus } from "next/link";
import { usePathname, useSearchParams } from "next/navigation";
import { Suspense, useEffect, useState } from "react";

export const NAV_LINKS = [
  {
    href: "/",
    icon: List,
    text: "Applications",
  },
  {
    href: "/contacts",
    icon: Users,
    text: "Contacts",
  },
  {
    href: "/statistics",
    icon: ChartLine,
    text: "Statistics",
  },
  {
    href: "/settings",
    icon: Settings,
    text: "Settings",
  },
];

export const SETTINGS_SUBMENU = [
  {
    section: "search",
    href: "/settings?section=search",
    icon: SlidersHorizontal,
    label: "Search Criteria",
  },
  {
    section: "resume",
    href: "/settings?section=resume",
    icon: FileText,
    label: "Resume & AI",
  },
  {
    section: "connections",
    href: "/settings?section=connections",
    icon: Plug,
    label: "Connections",
  },
  {
    section: "api",
    href: "/settings?section=api",
    icon: KeyRound,
    label: "Developer API",
  },
] as const;

export function NavLinkContent({
  icon: Icon,
  label,
  collapsed = false,
}: {
  icon: LucideIcon;
  label: string;
  collapsed?: boolean;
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
      {pending ? (
        <Loader2 className="text-primary size-4 shrink-0 animate-spin" />
      ) : (
        <Icon className="size-4 shrink-0" />
      )}
      {!collapsed && (
        <span className={cn("truncate", pending && "text-foreground")}>
          {label}
        </span>
      )}
    </>
  );
}

interface SidebarNavProps {
  collapsed?: boolean;
  onNavigate?: () => void;
}

function SidebarNavInner({ collapsed = false, onNavigate }: SidebarNavProps) {
  const pathname = usePathname();
  const searchParams = useSearchParams();
  const isOnSettings = pathname === "/settings";
  const activeSection = searchParams.get("section") || "search";
  const [settingsExpanded, setSettingsExpanded] = useState(isOnSettings);

  useEffect(() => {
    if (isOnSettings) {
      setSettingsExpanded(true);
    }
  }, [isOnSettings]);

  return (
    <nav className="flex flex-col gap-1">
      {!collapsed && (
        <span className="text-muted-foreground mb-1 px-3 text-[11px] font-semibold tracking-wider uppercase">
          Workspace
        </span>
      )}
      {NAV_LINKS.map((link) => {
        const isSettings = link.href === "/settings";
        const isActive = pathname === link.href;

        if (isSettings && !collapsed) {
          return (
            <div key={link.href} className="flex flex-col">
              <div
                className={cn(
                  "relative flex items-center justify-between rounded-lg transition-colors",
                  isActive
                    ? "bg-primary/10 text-primary font-semibold"
                    : "text-muted-foreground hover:bg-accent hover:text-foreground",
                )}
              >
                {isActive && (
                  <span
                    aria-hidden="true"
                    className="bg-primary absolute top-1/2 left-0 h-4 w-1 -translate-y-1/2 rounded-r-full"
                  />
                )}
                <Link
                  href="/settings?section=search"
                  onClick={() => {
                    setSettingsExpanded(true);
                    onNavigate?.();
                  }}
                  className="flex min-w-0 flex-1 items-center gap-3 px-3 py-2 text-sm font-medium"
                >
                  <NavLinkContent
                    icon={link.icon}
                    label={link.text}
                    collapsed={false}
                  />
                </Link>
                <button
                  type="button"
                  onClick={() => setSettingsExpanded((prev) => !prev)}
                  aria-label={
                    settingsExpanded
                      ? "Collapse settings menu"
                      : "Expand settings menu"
                  }
                  aria-expanded={settingsExpanded}
                  className="text-muted-foreground hover:text-foreground mr-1.5 flex size-7 shrink-0 cursor-pointer items-center justify-center rounded-md transition-colors"
                >
                  <ChevronDown
                    className={cn(
                      "size-3.5 transition-transform duration-200",
                      settingsExpanded && "rotate-180",
                    )}
                  />
                </button>
              </div>

              {settingsExpanded && (
                <div className="border-border/70 mt-1 ml-5 flex flex-col gap-0.5 border-l pl-3">
                  {SETTINGS_SUBMENU.map((item) => {
                    const SubIcon = item.icon;
                    const isSubActive =
                      isOnSettings && activeSection === item.section;
                    return (
                      <Link
                        key={item.section}
                        href={item.href}
                        onClick={onNavigate}
                        className={cn(
                          "flex items-center gap-2.5 rounded-md px-2.5 py-1.5 text-[13px] transition-colors",
                          isSubActive
                            ? "bg-primary/12 text-primary font-medium"
                            : "text-muted-foreground hover:bg-accent hover:text-foreground",
                        )}
                      >
                        <SubIcon className="size-3.5 shrink-0" />
                        <span className="truncate">{item.label}</span>
                      </Link>
                    );
                  })}
                </div>
              )}
            </div>
          );
        }

        return (
          <Link
            key={link.href}
            href={link.href}
            onClick={onNavigate}
            title={collapsed ? link.text : undefined}
            className={cn(
              "relative flex items-center gap-3 rounded-lg px-3 py-2 text-sm font-medium transition-colors",
              collapsed && "justify-center px-2",
              isActive
                ? "bg-primary/12 text-primary font-semibold"
                : "text-muted-foreground hover:bg-accent hover:text-foreground",
            )}
          >
            {isActive && (
              <span
                aria-hidden="true"
                className="bg-primary absolute top-1/2 left-0 h-4 w-1 -translate-y-1/2 rounded-r-full"
              />
            )}
            <NavLinkContent
              icon={link.icon}
              label={link.text}
              collapsed={collapsed}
            />
          </Link>
        );
      })}
    </nav>
  );
}

export function SidebarNav(props: SidebarNavProps) {
  return (
    <Suspense fallback={null}>
      <SidebarNavInner {...props} />
    </Suspense>
  );
}

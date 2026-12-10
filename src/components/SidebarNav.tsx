"use client";
import { ChartLine, List, Settings, Users } from "lucide-react";
import Link from "next/link";
import { usePathname } from "next/navigation";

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

interface SidebarNavProps {
  collapsed?: boolean;
  onNavigate?: () => void;
}

export function SidebarNav({ collapsed = false, onNavigate }: SidebarNavProps) {
  const pathname = usePathname();

  return (
    <nav className="flex flex-col gap-1">
      {!collapsed && (
        <span className="text-muted-foreground mb-1 px-3 text-[11px] font-semibold tracking-wider uppercase">
          Workspace
        </span>
      )}
      {NAV_LINKS.map((link) => {
        const Icon = link.icon;
        const isActive = pathname === link.href;
        return (
          <Link
            key={link.href}
            href={link.href}
            onClick={onNavigate}
            title={collapsed ? link.text : undefined}
            className={`flex items-center gap-3 rounded-lg px-3 py-2 text-sm font-medium transition-colors ${
              collapsed ? "justify-center px-2" : ""
            } ${
              isActive
                ? "bg-primary/12 text-primary font-semibold"
                : "text-muted-foreground hover:bg-accent hover:text-foreground"
            }`}
          >
            <Icon className="size-4 shrink-0" />
            {!collapsed && <span>{link.text}</span>}
          </Link>
        );
      })}
    </nav>
  );
}

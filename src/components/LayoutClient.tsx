"use client";
import MobileBottomNav from "@/components/header/MobileBottomNav";
import MobileHeader from "@/components/header/MobileHeader";
import Sidebar from "@/components/Sidebar";
import { cn } from "@/lib/utils";
import { useSession } from "next-auth/react";
import { usePathname } from "next/navigation";
import React from "react";

interface LayoutClientProps {
  children: React.ReactNode;
}

const NO_SIDEBAR_PAGES: string[] = [
  "/login",
  "/register",
  "/forgot-password",
  "/reset-password",
];

export default function LayoutClient({ children }: LayoutClientProps) {
  const pathname = usePathname();
  const { data: session } = useSession();

  const isAuthPage = NO_SIDEBAR_PAGES.includes(pathname);
  const shouldShowSidebar = Boolean(session && !isAuthPage);

  if ((pathname === "/" && !session) || isAuthPage) {
    return <>{children}</>;
  }

  return (
    <div className="flex min-h-dvh w-full">
      {shouldShowSidebar && <Sidebar />}
      <main
        className={cn(
          "bg-background/90 min-w-0 flex-1",
          shouldShowSidebar &&
            "pb-[calc(4.5rem+env(safe-area-inset-bottom))] md:pb-0",
        )}
      >
        {shouldShowSidebar && <MobileHeader />}
        {children}
      </main>
      {shouldShowSidebar && <MobileBottomNav />}
    </div>
  );
}

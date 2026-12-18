"use client";
import type { Session } from "next-auth";
import { SessionProvider } from "next-auth/react";
import { useTheme } from "next-themes";
import { Toaster } from "sonner";

interface SessionWrapperProps {
  session: Session | null;
  children: React.ReactNode;
}

export default function SessionWrapper({
  session,
  children,
}: SessionWrapperProps) {
  const { resolvedTheme } = useTheme();
  return (
    <SessionProvider session={session}>
      <Toaster
        theme={resolvedTheme === "dark" ? "dark" : "light"}
        duration={2000}
      />
      {children}
    </SessionProvider>
  );
}

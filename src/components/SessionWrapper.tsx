"use client";
import type { Session } from "next-auth";
import { SessionProvider } from "next-auth/react";
import { Toaster } from "sonner";

interface SessionWrapperProps {
  session: Session | null;
  children: React.ReactNode;
}

export default function SessionWrapper({
  session,
  children,
}: SessionWrapperProps) {
  return (
    <SessionProvider session={session}>
      <Toaster theme="system" duration={2000} />
      {children}
    </SessionProvider>
  );
}

import LayoutClient from "@/components/LayoutClient";
import SessionWrapper from "@/components/SessionWrapper";
import ThemeProvider from "@/components/ThemeProvider";
import { getServerAuthSession } from "@/lib/auth";
import type { Metadata, Viewport } from "next";
import { Geist, Geist_Mono } from "next/font/google";
import React from "react";
import "./globals.css";

export const viewport: Viewport = {
  width: "device-width",
  initialScale: 1,
  viewportFit: "cover",
  themeColor: [
    { media: "(prefers-color-scheme: light)", color: "#f7f8fc" },
    { media: "(prefers-color-scheme: dark)", color: "#151828" },
  ],
};

const geistSans = Geist({
  variable: "--font-geist-sans",
  subsets: ["latin"],
});

const geistMono = Geist_Mono({
  variable: "--font-geist-mono",
  subsets: ["latin"],
});

const APP_URL =
  process.env.NEXT_PUBLIC_APP_URL ||
  process.env.NEXTAUTH_URL ||
  "http://localhost:3000";

export const metadata: Metadata = {
  metadataBase: new URL(APP_URL),
  title: {
    default: "jobTrack — Autonomous Job Search & Application Tracker",
    template: "%s | jobTrack",
  },
  description:
    "Track every job application from discovery to offer with AI job matching, tailored PDF resumes, Telegram alerts, Kanban pipeline, and analytics.",
  applicationName: "jobTrack",
  openGraph: {
    type: "website",
    siteName: "jobTrack",
    title: "jobTrack — Autonomous Job Search & Application Tracker",
    description:
      "Track every job application from discovery to offer with AI job matching, tailored PDF resumes, and instant Telegram alerts.",
  },
  twitter: {
    card: "summary_large_image",
    title: "jobTrack — Autonomous Job Search & Application Tracker",
    description:
      "Track every job application from discovery to offer with AI job matching, tailored PDF resumes, and instant Telegram alerts.",
  },
  appleWebApp: {
    capable: true,
    statusBarStyle: "default",
    title: "jobTrack",
  },
  icons: {
    icon: [
      { url: "/favicon.svg", type: "image/svg+xml" },
      { url: "/icon-192.png", sizes: "192x192", type: "image/png" },
      { url: "/icon-512.png", sizes: "512x512", type: "image/png" },
    ],
    apple: [
      { url: "/apple-touch-icon.png", sizes: "180x180", type: "image/png" },
    ],
  },
};

interface RootLayoutProps {
  children: React.ReactNode;
}

export default async function RootLayout({ children }: RootLayoutProps) {
  const session = await getServerAuthSession();

  return (
    <html lang="en" suppressHydrationWarning>
      <body className={`${geistSans.variable} ${geistMono.variable}`}>
        <ThemeProvider
          attribute="class"
          defaultTheme="system"
          enableSystem
          disableTransitionOnChange
        >
          <SessionWrapper session={session}>
            <LayoutClient>{children}</LayoutClient>
          </SessionWrapper>
        </ThemeProvider>
      </body>
    </html>
  );
}

"use client";

import { SETTINGS_SUBMENU } from "@/components/SidebarNav";
import { Button } from "@/components/ui/button";
import { cn } from "@/lib/utils";
import { Loader2, Search } from "lucide-react";
import Link from "next/link";
import { useSearchParams } from "next/navigation";
import { useState } from "react";
import { toast } from "sonner";
import { ConnectionsSection } from "./ConnectionsSection";
import { DeveloperApiSection } from "./DeveloperApiSection";
import { ResumeTailoringSection } from "./ResumeTailoringSection";
import { SearchCriteriaSection } from "./SearchCriteriaSection";
import { SettingsProvider, useSettings } from "./SettingsContext";
import {
  resolveSection,
  SECTION_META,
  type InitialSettings,
} from "./types";

interface SettingsClientProps {
  initialSettings: InitialSettings;
  initialSection?: string;
}

function SettingsStatusPills({
  isTelegramReady,
  isGeminiReady,
  isResumeReady,
}: {
  isTelegramReady: boolean;
  isGeminiReady: boolean;
  isResumeReady: boolean;
}) {
  const items = [
    {
      label: "Telegram",
      href: "/settings?section=connections",
      ready: isTelegramReady,
    },
    {
      label: "Gemini",
      href: "/settings?section=connections",
      ready: isGeminiReady,
    },
    {
      label: "Resume",
      href: "/settings?section=resume",
      ready: isResumeReady,
    },
  ];

  return (
    <div className="text-muted-foreground flex items-center gap-3 text-[11px]">
      {items.map((item) => (
        <Link
          key={item.label}
          href={item.href}
          className="hover:text-foreground inline-flex items-center gap-1 transition-colors"
        >
          <span
            className={cn(
              "size-1.5 rounded-full",
              item.ready ? "bg-emerald-500" : "bg-amber-500",
            )}
          />
          {item.label}
        </Link>
      ))}
    </div>
  );
}

function SettingsContent({ initialSection }: { initialSection?: string }) {
  const searchParams = useSearchParams();
  const activeSection = resolveSection(
    searchParams.get("section") ?? initialSection,
  );
  const { initialSettings, isTelegramReady, isGeminiReady, isResumeReady } =
    useSettings();

  const [isRunningSearch, setIsRunningSearch] = useState(false);
  const [searchTriggeredAt, setSearchTriggeredAt] = useState<string | null>(
    null,
  );

  const handleRunJobSearchNow = async () => {
    setIsRunningSearch(true);
    try {
      const res = await fetch("/api/agent/run", { method: "POST" });
      const data = await res.json();
      if (!res.ok) {
        toast.error(data.error || "Failed to start job search.");
        return;
      }
      setSearchTriggeredAt(
        new Date().toLocaleTimeString([], {
          hour: "2-digit",
          minute: "2-digit",
        }),
      );
      toast.success(
        data.message ||
          "Job search started! Check your dashboard or Telegram in 1–2 minutes.",
      );
    } catch {
      toast.error("Failed to start job search. Please try again.");
    } finally {
      setIsRunningSearch(false);
    }
  };

  const meta = SECTION_META[activeSection];

  return (
    <div className="mx-auto max-w-4xl px-3 py-4 md:px-6 md:py-8">
      <div className="bg-card/85 rounded-2xl px-4 py-6 shadow-xs md:px-10 md:py-9">
        {/* Top Page Header */}
        <div className="border-border/70 flex flex-col gap-4 border-b pb-6 sm:flex-row sm:items-start sm:justify-between">
          <div className="min-w-0 space-y-1">
            <div className="text-muted-foreground flex items-center gap-2 text-xs font-medium">
              <span>Settings</span>
              <span>/</span>
              <span className="text-foreground">{meta.title}</span>
            </div>
            <h1 className="text-2xl font-semibold tracking-tight">
              {meta.title}
            </h1>
            <p className="text-muted-foreground max-w-xl text-sm">
              {meta.description}
            </p>
          </div>

          <div className="flex shrink-0 flex-col items-start gap-1.5 sm:items-end">
            <Button
              type="button"
              size="sm"
              onClick={handleRunJobSearchNow}
              disabled={
                isRunningSearch || !initialSettings.manualSearchConfigured
              }
              title={
                !initialSettings.manualSearchConfigured
                  ? "Add GITHUB_ACTIONS_TOKEN in server environment variables to enable on-demand search"
                  : "Run the AI job discovery agent now for your account"
              }
              className="w-full sm:w-auto"
            >
              {isRunningSearch ? (
                <Loader2 className="mr-2 size-3.5 animate-spin" />
              ) : (
                <Search className="mr-2 size-3.5" />
              )}
              {isRunningSearch ? "Starting..." : "Search Jobs Now"}
            </Button>
            {searchTriggeredAt ? (
              <span className="text-[11px] text-emerald-600 dark:text-emerald-400">
                Started at {searchTriggeredAt} — results in 1–2 min
              </span>
            ) : (
              <SettingsStatusPills
                isTelegramReady={isTelegramReady}
                isGeminiReady={isGeminiReady}
                isResumeReady={isResumeReady}
              />
            )}
          </div>
        </div>

        {/* Mobile-only compact section switcher (desktop uses sidebar submenu) */}
        <div className="border-border/60 -mx-4 flex gap-1.5 overflow-x-auto border-b px-4 py-2.5 md:hidden">
          {SETTINGS_SUBMENU.map((item) => {
            const active = activeSection === item.section;
            return (
              <Link
                key={item.section}
                href={item.href}
                className={cn(
                  "shrink-0 rounded-full px-3 py-1 text-xs font-medium transition-colors",
                  active
                    ? "bg-primary text-primary-foreground"
                    : "bg-muted/70 text-muted-foreground hover:text-foreground",
                )}
              >
                {item.label}
              </Link>
            );
          })}
        </div>

        {activeSection === "search" && <SearchCriteriaSection />}
        {activeSection === "resume" && <ResumeTailoringSection />}
        {activeSection === "connections" && <ConnectionsSection />}
        {activeSection === "api" && <DeveloperApiSection />}
      </div>
    </div>
  );
}

export default function SettingsClient({
  initialSettings,
  initialSection,
}: SettingsClientProps) {
  return (
    <SettingsProvider initialSettings={initialSettings}>
      <SettingsContent initialSection={initialSection} />
    </SettingsProvider>
  );
}

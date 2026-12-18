"use client";

import { SETTINGS_SUBMENU } from "@/components/SidebarNav";
import { Button } from "@/components/ui/button";
import type { ResumePreferences } from "@/lib/resume-preferences";
import { cn } from "@/lib/utils";
import { Loader2, Search } from "lucide-react";
import Link from "next/link";
import { useSearchParams } from "next/navigation";
import { useEffect, useState } from "react";
import { toast } from "sonner";
import { ConnectionsSection } from "./ConnectionsSection";
import { DeveloperApiSection } from "./DeveloperApiSection";
import { ResumeTailoringSection } from "./ResumeTailoringSection";
import { SearchCriteriaSection } from "./SearchCriteriaSection";
import {
  resolveSection,
  SECTION_META,
  type InitialSettings,
} from "./types";

interface SettingsClientProps {
  initialSettings: InitialSettings;
  initialSection?: string;
}

export default function SettingsClient({
  initialSettings,
  initialSection,
}: SettingsClientProps) {
  const searchParams = useSearchParams();
  const activeSection = resolveSection(
    searchParams.get("section") ?? initialSection,
  );

  const [preferences, setPreferences] = useState<ResumePreferences>(
    initialSettings.resumePreferences,
  );
  const [savedChatId, setSavedChatId] = useState(
    initialSettings.telegramChatId,
  );
  const [hasGeminiApiKey, setHasGeminiApiKey] = useState(
    initialSettings.hasGeminiApiKey,
  );
  const [geminiApiKeyMasked, setGeminiApiKeyMasked] = useState(
    initialSettings.geminiApiKeyMasked,
  );
  const [masterResumeText, setMasterResumeText] = useState(
    initialSettings.masterResume
      ? JSON.stringify(initialSettings.masterResume, null, 2)
      : "",
  );
  const [hasSavedMasterResume, setHasSavedMasterResume] = useState(
    Boolean(initialSettings.masterResume),
  );

  useEffect(() => {
    setPreferences(initialSettings.resumePreferences);
    setSavedChatId(initialSettings.telegramChatId);
    setHasGeminiApiKey(initialSettings.hasGeminiApiKey);
    setGeminiApiKeyMasked(initialSettings.geminiApiKeyMasked);
    setMasterResumeText(
      initialSettings.masterResume
        ? JSON.stringify(initialSettings.masterResume, null, 2)
        : "",
    );
    setHasSavedMasterResume(Boolean(initialSettings.masterResume));
  }, [initialSettings]);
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

  const isTelegramReady = Boolean(
    initialSettings.telegramBotConfigured && savedChatId,
  );
  const isGeminiReady = Boolean(
    hasGeminiApiKey || initialSettings.isOwnerFallbackEligible,
  );
  const isResumeReady = hasSavedMasterResume;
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
              <div className="text-muted-foreground flex items-center gap-3 text-[11px]">
                <Link
                  href="/settings?section=connections"
                  className="hover:text-foreground inline-flex items-center gap-1 transition-colors"
                >
                  <span
                    className={cn(
                      "size-1.5 rounded-full",
                      isTelegramReady ? "bg-emerald-500" : "bg-amber-500",
                    )}
                  />
                  Telegram
                </Link>
                <Link
                  href="/settings?section=connections"
                  className="hover:text-foreground inline-flex items-center gap-1 transition-colors"
                >
                  <span
                    className={cn(
                      "size-1.5 rounded-full",
                      isGeminiReady ? "bg-emerald-500" : "bg-amber-500",
                    )}
                  />
                  Gemini
                </Link>
                <Link
                  href="/settings?section=resume"
                  className="hover:text-foreground inline-flex items-center gap-1 transition-colors"
                >
                  <span
                    className={cn(
                      "size-1.5 rounded-full",
                      isResumeReady ? "bg-emerald-500" : "bg-amber-500",
                    )}
                  />
                  Resume
                </Link>
              </div>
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

        {activeSection === "search" && (
          <SearchCriteriaSection
            preferences={preferences}
            initialMinFitScore={initialSettings.agentMinFitScore}
            initialCurrency={initialSettings.currency}
            agentRuns={initialSettings.agentRuns}
            onPreferencesUpdated={setPreferences}
          />
        )}

        {activeSection === "resume" && (
          <ResumeTailoringSection
            preferences={preferences}
            masterResumeText={masterResumeText}
            hasSavedMasterResume={hasSavedMasterResume}
            isGeminiReady={isGeminiReady}
            onMasterResumeChange={setMasterResumeText}
            onSavedMasterResumeChange={setHasSavedMasterResume}
            onPreferencesUpdated={setPreferences}
          />
        )}

        {activeSection === "connections" && (
          <ConnectionsSection
            preferences={preferences}
            savedChatId={savedChatId}
            telegramBotConfigured={initialSettings.telegramBotConfigured}
            telegramBotUsername={initialSettings.telegramBotUsername}
            hasGeminiApiKey={hasGeminiApiKey}
            geminiApiKeyMasked={geminiApiKeyMasked}
            isOwner={initialSettings.isOwner}
            isOwnerFallbackEligible={initialSettings.isOwnerFallbackEligible}
            inviteCodes={initialSettings.inviteCodes}
            appUrl={initialSettings.appUrl}
            onChatIdSaved={setSavedChatId}
            onGeminiKeyChanged={(hasKey, masked) => {
              setHasGeminiApiKey(hasKey);
              setGeminiApiKeyMasked(masked);
            }}
            onPreferencesUpdated={setPreferences}
          />
        )}

        {activeSection === "api" && (
          <DeveloperApiSection initialApiKeys={initialSettings.apiKeys} />
        )}
      </div>
    </div>
  );
}

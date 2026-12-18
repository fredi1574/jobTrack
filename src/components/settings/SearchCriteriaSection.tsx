"use client";

import {
  updateCurrency,
  updateNotificationSettings,
  updateResumePreferences,
} from "@/app/actions/settings";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import {
  CURRENCY_META,
  SUPPORTED_CURRENCIES,
  type CurrencyCode,
} from "@/lib/currency";
import {
  formatSeniorityLabel,
  formatWorkModeLabel,
  SENIORITY_LEVELS,
  WORK_MODES,
  type ResumePreferences,
  type SeniorityLevel,
  type WorkMode,
} from "@/lib/resume-preferences";
import { cn } from "@/lib/utils";
import { RotateCcw } from "lucide-react";
import { useState, useTransition } from "react";
import { toast } from "sonner";
import { SettingRow } from "./SettingRow";
import { formatUtcDate, parseCsv, type AgentRunItem } from "./types";

interface SearchCriteriaSectionProps {
  preferences: ResumePreferences;
  initialMinFitScore: number;
  initialCurrency: CurrencyCode;
  agentRuns: AgentRunItem[];
  onPreferencesUpdated: (next: ResumePreferences) => void;
}

export function SearchCriteriaSection({
  preferences,
  initialMinFitScore,
  initialCurrency,
  agentRuns,
  onPreferencesUpdated,
}: SearchCriteriaSectionProps) {
  const [currency, setCurrency] = useState<CurrencyCode>(initialCurrency);
  const [isSavingCurrency, startSaveCurrency] = useTransition();
  const [agentMinFitScore, setAgentMinFitScore] = useState(
    String(initialMinFitScore),
  );
  const [targetRolesText, setTargetRolesText] = useState(
    preferences.targetRoles.join(", "),
  );
  const [excludeRolesText, setExcludeRolesText] = useState(
    preferences.excludeRoles.join(", "),
  );
  const [targetLocationsText, setTargetLocationsText] = useState(
    preferences.targetLocations.join(", "),
  );
  const [seniorityLevels, setSeniorityLevels] = useState<SeniorityLevel[]>(
    preferences.seniorityLevels,
  );
  const [workModes, setWorkModes] = useState<WorkMode[]>(preferences.workModes);
  const [enableGeminiSearch, setEnableGeminiSearch] = useState(
    preferences.enableGeminiSearch,
  );
  const [isSaving, startSave] = useTransition();

  const syncFields = (saved: ResumePreferences) => {
    setTargetRolesText(saved.targetRoles.join(", "));
    setExcludeRolesText(saved.excludeRoles.join(", "));
    setTargetLocationsText(saved.targetLocations.join(", "));
    setSeniorityLevels(saved.seniorityLevels);
    setWorkModes(saved.workModes);
    setEnableGeminiSearch(saved.enableGeminiSearch);
    onPreferencesUpdated(saved);
  };

  const toggleSeniority = (level: SeniorityLevel) => {
    setSeniorityLevels((prev) =>
      prev.includes(level) ? prev.filter((x) => x !== level) : [...prev, level],
    );
  };

  const toggleWorkMode = (mode: WorkMode) => {
    setWorkModes((prev) =>
      prev.includes(mode) ? prev.filter((x) => x !== mode) : [...prev, mode],
    );
  };

  const handleSave = (e: React.FormEvent) => {
    e.preventDefault();
    const parsedScore = Number(agentMinFitScore);
    if (
      agentMinFitScore.trim() === "" ||
      !Number.isInteger(parsedScore) ||
      parsedScore < 0 ||
      parsedScore > 100
    ) {
      toast.error(
        "Minimum AI match score must be a whole number between 0 and 100.",
      );
      return;
    }

    startSave(async () => {
      try {
        const [prefRes, scoreRes] = await Promise.all([
          updateResumePreferences({
            ...preferences,
            targetRoles: parseCsv(targetRolesText),
            excludeRoles: parseCsv(excludeRolesText),
            targetLocations: parseCsv(targetLocationsText),
            seniorityLevels,
            workModes,
            enableGeminiSearch,
          }),
          updateNotificationSettings({
            agentMinFitScore: parsedScore,
          }),
        ]);

        if (prefRes.success && prefRes.resumePreferences) {
          syncFields(prefRes.resumePreferences);
        }

        if (prefRes.success && scoreRes.success) {
          toast.success(
            "Search criteria saved (synced with Telegram /filters & /minscore).",
          );
        } else {
          toast.error(
            (!prefRes.success && prefRes.error) ||
              (!scoreRes.success && scoreRes.error) ||
              "Failed to save search criteria.",
          );
        }
      } catch {
        toast.error("Failed to save search criteria.");
      }
    });
  };

  const handleCurrencyChange = (nextCurrency: CurrencyCode) => {
    const prevCurrency = currency;
    setCurrency(nextCurrency);
    startSaveCurrency(async () => {
      try {
        const res = await updateCurrency(nextCurrency);
        if (res.success) {
          toast.success(`Display currency set to ${nextCurrency}.`);
        } else {
          setCurrency(prevCurrency);
          toast.error(res.error || "Failed to update currency.");
        }
      } catch {
        setCurrency(prevCurrency);
        toast.error("Failed to update currency.");
      }
    });
  };

  const handleReset = () => {
    startSave(async () => {
      const res = await updateResumePreferences({
        ...preferences,
        targetRoles: [],
        excludeRoles: [],
        targetLocations: [],
        seniorityLevels: [],
        workModes: [],
        enableGeminiSearch: false,
      });
      if (res.success && res.resumePreferences) {
        syncFields(res.resumePreferences);
        toast.success("Search criteria reset to defaults.");
      } else {
        toast.error(res.error || "Failed to reset search criteria.");
      }
    });
  };

  return (
    <form onSubmit={handleSave} className="divide-border/60 divide-y">
      <SettingRow
        title="Seniority levels"
        description="Unselected levels are automatically excluded. Leave empty for default Junior."
      >
        <div className="flex flex-wrap gap-2">
          {SENIORITY_LEVELS.map((level) => {
            const active = seniorityLevels.includes(level);
            return (
              <button
                key={level}
                type="button"
                onClick={() => toggleSeniority(level)}
                className={cn(
                  "cursor-pointer rounded-full border px-3 py-1 text-xs font-medium transition-colors",
                  active
                    ? "border-primary bg-primary text-primary-foreground"
                    : "border-border bg-background text-muted-foreground hover:border-foreground/30 hover:text-foreground",
                )}
              >
                {formatSeniorityLabel(level)}
              </button>
            );
          })}
        </div>
      </SettingRow>

      <SettingRow
        title="Work modes"
        description="Remote roles automatically filter out mismatched regions (e.g. US-only)."
      >
        <div className="flex flex-wrap gap-2">
          {WORK_MODES.map((mode) => {
            const active = workModes.includes(mode);
            return (
              <button
                key={mode}
                type="button"
                onClick={() => toggleWorkMode(mode)}
                className={cn(
                  "cursor-pointer rounded-full border px-3 py-1 text-xs font-medium transition-colors",
                  active
                    ? "border-primary bg-primary text-primary-foreground"
                    : "border-border bg-background text-muted-foreground hover:border-foreground/30 hover:text-foreground",
                )}
              >
                {formatWorkModeLabel(mode)}
              </button>
            );
          })}
        </div>
      </SettingRow>

      <SettingRow
        title="Roles & exclusions"
        description="Comma-separated title keywords to match or ignore across all job boards."
      >
        <div className="grid gap-3 sm:grid-cols-2">
          <div className="space-y-1.5">
            <Label htmlFor="targetRoles" className="text-xs">
              Target roles
            </Label>
            <Input
              id="targetRoles"
              placeholder="e.g. devops, full stack, backend, python, react"
              value={targetRolesText}
              onChange={(e) => setTargetRolesText(e.target.value)}
            />
          </div>
          <div className="space-y-1.5">
            <Label htmlFor="excludeRoles" className="text-xs">
              Extra exclusions
            </Label>
            <Input
              id="excludeRoles"
              placeholder="e.g. unpaid, sales, helpdesk, security clearance"
              value={excludeRolesText}
              onChange={(e) => setExcludeRolesText(e.target.value)}
            />
          </div>
        </div>
      </SettingRow>

      <SettingRow
        title="Locations & match threshold"
        description="First location gets highest priority. Only jobs scoring at or above your threshold are saved."
      >
        <div className="grid gap-3 sm:grid-cols-[1fr_140px]">
          <div className="space-y-1.5">
            <Label htmlFor="targetLocations" className="text-xs">
              Target locations
            </Label>
            <Input
              id="targetLocations"
              placeholder="e.g. Tel Aviv, Ramat Gan, Herzliya, Central Israel, Israel"
              value={targetLocationsText}
              onChange={(e) => setTargetLocationsText(e.target.value)}
            />
          </div>
          <div className="space-y-1.5">
            <Label htmlFor="agentMinFitScore" className="text-xs">
              Min AI score (0–100)
            </Label>
            <Input
              id="agentMinFitScore"
              type="number"
              min={0}
              max={100}
              step={1}
              placeholder="70"
              value={agentMinFitScore}
              onChange={(e) => setAgentMinFitScore(e.target.value)}
            />
          </div>
        </div>
      </SettingRow>

      <SettingRow
        title="Gemini Web Search"
        description="Runs multi-query Google Search across Comeet, Israeli job boards & startup career pages using your Gemini key."
      >
        <label
          htmlFor="enableGeminiSearch"
          className="flex cursor-pointer items-center gap-2.5 text-sm"
        >
          <input
            id="enableGeminiSearch"
            type="checkbox"
            checked={enableGeminiSearch}
            onChange={(e) => setEnableGeminiSearch(e.target.checked)}
            className="accent-primary size-4 rounded"
          />
          <span>
            {enableGeminiSearch
              ? "Enabled — search the broader web in addition to ATS boards & LinkedIn"
              : "Disabled — use ATS boards, LinkedIn, Remotive & Israeli boards only"}
          </span>
        </label>
      </SettingRow>

      <div className="flex flex-col gap-2 pt-6 sm:flex-row sm:items-center sm:justify-end">
        <Button
          type="button"
          variant="ghost"
          size="sm"
          disabled={isSaving}
          onClick={handleReset}
          className="text-muted-foreground w-full sm:w-auto"
        >
          <RotateCcw className="mr-1.5 size-3.5" />
          Reset defaults
        </Button>
        <Button
          type="submit"
          size="sm"
          disabled={isSaving}
          className="w-full sm:w-auto"
        >
          {isSaving ? "Saving..." : "Save changes"}
        </Button>
      </div>

      <SettingRow
        title="Salary currency"
        description="Used to format salaries across your Dashboard, Kanban board, and Statistics."
      >
        <select
          id="salaryCurrency"
          aria-label="Salary currency"
          value={currency}
          disabled={isSavingCurrency}
          onChange={(e) => handleCurrencyChange(e.target.value as CurrencyCode)}
          className="border-input bg-background focus-visible:ring-ring flex h-9 w-full max-w-xs rounded-md border px-3 py-1 text-sm focus-visible:ring-1 focus-visible:outline-none"
        >
          {SUPPORTED_CURRENCIES.map((code) => (
            <option key={code} value={code}>
              {CURRENCY_META[code].label}
            </option>
          ))}
        </select>
      </SettingRow>

      <SettingRow
        title="Recent agent runs"
        description="History of your last 10 scheduled and manual AI job discovery runs."
      >
        {agentRuns.length === 0 ? (
          <p className="text-muted-foreground text-xs">
            No discovery runs recorded yet. Click{" "}
            <strong className="text-foreground">Search Jobs Now</strong> above
            or wait for the next scheduled run.
          </p>
        ) : (
          <div className="divide-border/60 border-border/70 divide-y rounded-lg border">
            {agentRuns.map((run) => {
              const isFailed = run.status === "failed";
              return (
                <div
                  key={run.id}
                  className="flex flex-col justify-between gap-1.5 p-3 sm:flex-row sm:items-center"
                >
                  <div className="min-w-0 space-y-0.5">
                    <div className="flex flex-wrap items-center gap-2 text-xs">
                      <span
                        className={cn(
                          "inline-flex items-center rounded-full px-2 py-0.5 text-[11px] font-medium",
                          isFailed
                            ? "bg-rose-500/12 text-rose-700 dark:text-rose-300"
                            : "bg-emerald-500/12 text-emerald-700 dark:text-emerald-300",
                        )}
                      >
                        {isFailed ? "Failed" : "Completed"}
                      </span>
                      <span className="text-muted-foreground capitalize">
                        {run.trigger}
                      </span>
                      <span className="text-muted-foreground tabular-nums">
                        • {formatUtcDate(run.startedAt)}
                      </span>
                    </div>
                    {isFailed && run.errorMessage ? (
                      <p className="text-rose-600 dark:text-rose-400 truncate text-xs">
                        {run.errorMessage}
                      </p>
                    ) : (
                      <p className="text-muted-foreground text-xs tabular-nums">
                        {run.totalRaw} scanned → {run.freshCount} new →{" "}
                        <strong className="text-foreground">
                          {run.createdCount} added
                        </strong>{" "}
                        (min score {run.minFitScore})
                      </p>
                    )}
                  </div>
                </div>
              );
            })}
          </div>
        )}
      </SettingRow>
    </form>
  );
}

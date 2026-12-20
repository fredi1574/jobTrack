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
import { RotateCcw } from "lucide-react";
import { useState, useTransition } from "react";
import { toast } from "sonner";
import { SettingRow } from "./SettingRow";
import { useSettings } from "./SettingsContext";
import { AgentRunHistory } from "./search/AgentRunHistory";
import { TogglePillGroup } from "./search/TogglePillGroup";
import { parseCsv } from "./types";

function toggleListItem<T>(prev: T[], item: T): T[] {
  return prev.includes(item) ? prev.filter((x) => x !== item) : [...prev, item];
}

export function SearchCriteriaSection() {
  const { initialSettings, preferences, setPreferences } = useSettings();

  const [currency, setCurrency] = useState<CurrencyCode>(
    initialSettings.currency,
  );
  const [isSavingCurrency, startSaveCurrency] = useTransition();
  const [agentMinFitScore, setAgentMinFitScore] = useState(
    String(initialSettings.agentMinFitScore),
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
    setPreferences(saved);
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
        <TogglePillGroup
          options={SENIORITY_LEVELS}
          selected={seniorityLevels}
          formatLabel={formatSeniorityLabel}
          onToggle={(level) =>
            setSeniorityLevels((prev) => toggleListItem(prev, level))
          }
        />
      </SettingRow>

      <SettingRow
        title="Work modes"
        description="Remote roles automatically filter out mismatched regions (e.g. US-only)."
      >
        <TogglePillGroup
          options={WORK_MODES}
          selected={workModes}
          formatLabel={formatWorkModeLabel}
          onToggle={(mode) =>
            setWorkModes((prev) => toggleListItem(prev, mode))
          }
        />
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

      <AgentRunHistory agentRuns={initialSettings.agentRuns} />
    </form>
  );
}

"use client";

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
} from "@/lib/resume-preferences";
import { RotateCcw } from "lucide-react";
import { SettingRow } from "./SettingRow";
import { AgentRunHistory } from "./search/AgentRunHistory";
import { TogglePillGroup } from "./search/TogglePillGroup";
import { useSearchCriteriaForm } from "./search/useSearchCriteriaForm";

export function SearchCriteriaSection() {
  const form = useSearchCriteriaForm();

  return (
    <form onSubmit={form.handleSave} className="divide-border/60 divide-y">
      <SettingRow
        title="Seniority levels"
        description="Unselected levels are automatically excluded. Leave empty for default Junior."
      >
        <TogglePillGroup
          options={SENIORITY_LEVELS}
          selected={form.seniorityLevels}
          formatLabel={formatSeniorityLabel}
          onToggle={form.toggleSeniority}
        />
      </SettingRow>

      <SettingRow
        title="Work modes"
        description="Remote roles automatically filter out mismatched regions (e.g. US-only)."
      >
        <TogglePillGroup
          options={WORK_MODES}
          selected={form.workModes}
          formatLabel={formatWorkModeLabel}
          onToggle={form.toggleWorkMode}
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
              value={form.targetRolesText}
              onChange={(e) => form.setTargetRolesText(e.target.value)}
            />
          </div>
          <div className="space-y-1.5">
            <Label htmlFor="excludeRoles" className="text-xs">
              Extra exclusions
            </Label>
            <Input
              id="excludeRoles"
              placeholder="e.g. unpaid, sales, helpdesk, security clearance"
              value={form.excludeRolesText}
              onChange={(e) => form.setExcludeRolesText(e.target.value)}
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
              value={form.targetLocationsText}
              onChange={(e) => form.setTargetLocationsText(e.target.value)}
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
              value={form.agentMinFitScore}
              onChange={(e) => form.setAgentMinFitScore(e.target.value)}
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
            checked={form.enableGeminiSearch}
            onChange={(e) => form.setEnableGeminiSearch(e.target.checked)}
            className="accent-primary size-4 rounded"
          />
          <span>
            {form.enableGeminiSearch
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
          disabled={form.isSaving}
          onClick={form.handleReset}
          className="text-muted-foreground w-full sm:w-auto"
        >
          <RotateCcw className="mr-1.5 size-3.5" />
          Reset defaults
        </Button>
        <Button
          type="submit"
          size="sm"
          disabled={form.isSaving}
          className="w-full sm:w-auto"
        >
          {form.isSaving ? "Saving..." : "Save changes"}
        </Button>
      </div>

      <SettingRow
        title="Salary currency"
        description="Used to format salaries across your Dashboard, Kanban board, and Statistics."
      >
        <select
          id="salaryCurrency"
          aria-label="Salary currency"
          value={form.currency}
          disabled={form.isSavingCurrency}
          onChange={(e) =>
            form.handleCurrencyChange(e.target.value as CurrencyCode)
          }
          className="border-input bg-background focus-visible:ring-ring flex h-9 w-full max-w-xs rounded-md border px-3 py-1 text-sm focus-visible:ring-1 focus-visible:outline-none"
        >
          {SUPPORTED_CURRENCIES.map((code) => (
            <option key={code} value={code}>
              {CURRENCY_META[code].label}
            </option>
          ))}
        </select>
      </SettingRow>

      <AgentRunHistory agentRuns={form.agentRuns} />
    </form>
  );
}

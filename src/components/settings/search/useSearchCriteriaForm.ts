"use client";

import {
  updateCurrency,
  updateNotificationSettings,
  updateResumePreferences,
} from "@/app/actions/settings";
import type { CurrencyCode } from "@/lib/currency";
import type {
  ResumePreferences,
  SeniorityLevel,
  WorkMode,
} from "@/lib/resume-preferences";
import { useState, useTransition } from "react";
import { toast } from "sonner";
import { useSettings } from "../SettingsContext";
import { parseCsv } from "../types";

function toggleListItem<T>(prev: T[], item: T): T[] {
  return prev.includes(item) ? prev.filter((x) => x !== item) : [...prev, item];
}

export function useSearchCriteriaForm() {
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

  const toggleSeniority = (level: SeniorityLevel) =>
    setSeniorityLevels((prev) => toggleListItem(prev, level));

  const toggleWorkMode = (mode: WorkMode) =>
    setWorkModes((prev) => toggleListItem(prev, mode));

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
          updateNotificationSettings({ agentMinFitScore: parsedScore }),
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

  return {
    agentRuns: initialSettings.agentRuns,
    currency,
    isSavingCurrency,
    agentMinFitScore,
    setAgentMinFitScore,
    targetRolesText,
    setTargetRolesText,
    excludeRolesText,
    setExcludeRolesText,
    targetLocationsText,
    setTargetLocationsText,
    seniorityLevels,
    toggleSeniority,
    workModes,
    toggleWorkMode,
    enableGeminiSearch,
    setEnableGeminiSearch,
    isSaving,
    handleSave,
    handleCurrencyChange,
    handleReset,
  };
}

"use client";

import type { ResumePreferences } from "@/lib/resume-preferences";
import {
  createContext,
  useCallback,
  useContext,
  useEffect,
  useMemo,
  useState,
} from "react";
import type { InitialSettings } from "./types";

interface SettingsContextValue {
  initialSettings: InitialSettings;
  preferences: ResumePreferences;
  setPreferences: (next: ResumePreferences) => void;
  savedChatId: string;
  setSavedChatId: (chatId: string) => void;
  hasGeminiApiKey: boolean;
  geminiApiKeyMasked: string;
  setGeminiKeyState: (hasKey: boolean, masked: string) => void;
  masterResumeText: string;
  setMasterResumeText: (text: string) => void;
  hasSavedMasterResume: boolean;
  setHasSavedMasterResume: (hasSaved: boolean) => void;
  isTelegramReady: boolean;
  isGeminiReady: boolean;
  isResumeReady: boolean;
}

const SettingsContext = createContext<SettingsContextValue | null>(null);

export function SettingsProvider({
  initialSettings,
  children,
}: {
  initialSettings: InitialSettings;
  children: React.ReactNode;
}) {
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

  const setGeminiKeyState = useCallback((hasKey: boolean, masked: string) => {
    setHasGeminiApiKey(hasKey);
    setGeminiApiKeyMasked(masked);
  }, []);

  const value = useMemo<SettingsContextValue>(
    () => ({
      initialSettings,
      preferences,
      setPreferences,
      savedChatId,
      setSavedChatId,
      hasGeminiApiKey,
      geminiApiKeyMasked,
      setGeminiKeyState,
      masterResumeText,
      setMasterResumeText,
      hasSavedMasterResume,
      setHasSavedMasterResume,
      isTelegramReady: Boolean(
        initialSettings.telegramBotConfigured && savedChatId,
      ),
      isGeminiReady: Boolean(
        hasGeminiApiKey || initialSettings.isOwnerFallbackEligible,
      ),
      isResumeReady: hasSavedMasterResume,
    }),
    [
      initialSettings,
      preferences,
      savedChatId,
      hasGeminiApiKey,
      geminiApiKeyMasked,
      setGeminiKeyState,
      masterResumeText,
      hasSavedMasterResume,
    ],
  );

  return (
    <SettingsContext.Provider value={value}>
      {children}
    </SettingsContext.Provider>
  );
}

export function useSettings(): SettingsContextValue {
  const ctx = useContext(SettingsContext);
  if (!ctx) {
    throw new Error("useSettings must be used within a SettingsProvider");
  }
  return ctx;
}

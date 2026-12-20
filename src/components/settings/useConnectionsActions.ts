"use client";

import {
  clearGeminiApiKey,
  disconnectTelegram,
  generateTelegramLinkToken,
  sendTestNotification,
  updateGeminiApiKey,
  updateResumePreferences,
} from "@/app/actions/settings";
import { useState, useTransition } from "react";
import { toast } from "sonner";
import { useSettings } from "./SettingsContext";

export function useConnectionsActions() {
  const {
    preferences,
    setPreferences,
    setSavedChatId,
    setGeminiKeyState,
  } = useSettings();

  const [pendingDeepLink, setPendingDeepLink] = useState<string | null>(null);
  const [geminiApiKeyInput, setGeminiApiKeyInput] = useState("");
  const [copiedInvite, setCopiedInvite] = useState<string | null>(null);

  const [isDisconnectingTelegram, startDisconnectTelegram] = useTransition();
  const [isLinkingTelegram, startLinkTelegram] = useTransition();
  const [isTestingNotif, startTestNotif] = useTransition();
  const [isSavingEmptyNotif, startSaveEmptyNotif] = useTransition();
  const [isSavingGemini, startSaveGemini] = useTransition();

  const handleDisconnectTelegram = () => {
    startDisconnectTelegram(async () => {
      const res = await disconnectTelegram();
      if (res.success) {
        setPendingDeepLink(null);
        setSavedChatId("");
        toast.success("Telegram disconnected.");
      } else {
        toast.error(res.error || "Failed to disconnect Telegram.");
      }
    });
  };

  const handleOneClickTelegramLink = () => {
    startLinkTelegram(async () => {
      const res = await generateTelegramLinkToken();
      if (res.success && res.deepLink) {
        setPendingDeepLink(res.deepLink);
        const popup = window.open(
          res.deepLink,
          "_blank",
          "noopener,noreferrer",
        );
        if (popup) {
          toast.success(
            "Telegram opened! Tap Start in the bot, then refresh this page to see it connected.",
          );
        } else {
          toast.info(
            'Your browser blocked the popup — click "Open Telegram Link" below to finish connecting.',
          );
        }
      } else {
        toast.error(res.error || "Could not create Telegram link.");
      }
    });
  };

  const handleTestNotification = () => {
    startTestNotif(async () => {
      const res = await sendTestNotification();
      if (res.success) {
        toast.success("Test message sent! Check Telegram on your phone.");
      } else {
        toast.error(res.error || "Failed to send test message.");
      }
    });
  };

  const handleToggleNotifyOnEmpty = (next: boolean) => {
    setPreferences({ ...preferences, notifyOnEmpty: next });
    startSaveEmptyNotif(async () => {
      const res = await updateResumePreferences({
        ...preferences,
        notifyOnEmpty: next,
      });
      if (res.success && res.resumePreferences) {
        setPreferences(res.resumePreferences);
        toast.success(
          next
            ? "You'll be notified on Telegram even when scheduled searches find 0 new matches."
            : "Empty scheduled search summaries muted.",
        );
      } else {
        setPreferences({ ...preferences, notifyOnEmpty: !next });
        toast.error(res.error || "Failed to update notification preference.");
      }
    });
  };

  const handleSaveGeminiKey = (e: React.FormEvent) => {
    e.preventDefault();
    if (!geminiApiKeyInput.trim()) {
      toast.error("Please paste your Gemini API key.");
      return;
    }
    startSaveGemini(async () => {
      const res = await updateGeminiApiKey(geminiApiKeyInput);
      if (res.success) {
        setGeminiKeyState(true, res.masked);
        setGeminiApiKeyInput("");
        toast.success("Gemini API key encrypted and saved.");
      } else {
        toast.error(res.error || "Failed to save Gemini API key.");
      }
    });
  };

  const handleRemoveGeminiKey = () => {
    startSaveGemini(async () => {
      const res = await clearGeminiApiKey();
      if (res.success) {
        setGeminiKeyState(false, "");
        toast.success("Gemini API key removed.");
      } else {
        toast.error(res.error || "Failed to remove Gemini API key.");
      }
    });
  };

  const handleCopyText = async (key: string, text: string, label: string) => {
    try {
      await navigator.clipboard.writeText(text);
      setCopiedInvite(key);
      toast.success(`${label} copied to clipboard.`);
      setTimeout(() => {
        setCopiedInvite((curr) => (curr === key ? null : curr));
      }, 2500);
    } catch {
      toast.error(`Failed to copy ${label.toLowerCase()}.`);
    }
  };

  return {
    pendingDeepLink,
    geminiApiKeyInput,
    setGeminiApiKeyInput,
    copiedInvite,
    isDisconnectingTelegram,
    isLinkingTelegram,
    isTestingNotif,
    isSavingEmptyNotif,
    isSavingGemini,
    handleDisconnectTelegram,
    handleOneClickTelegramLink,
    handleTestNotification,
    handleToggleNotifyOnEmpty,
    handleSaveGeminiKey,
    handleRemoveGeminiKey,
    handleCopyText,
  };
}

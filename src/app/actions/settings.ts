"use server";

import { getAuthUserId } from "@/lib/action-helpers";
import type { ResumePreferences } from "@/lib/resume-preferences";
import {
  createApiKeyForUser,
  revokeApiKeyForUser,
} from "@/lib/settings-service/api-keys";
import {
  clearGeminiApiKeyForUser,
  updateCurrencyForUser,
  updateGeminiApiKeyForUser,
  updateMasterResumeJsonForUser,
  updateResumePreferencesForUser,
} from "@/lib/settings-service/preferences";
import {
  disconnectTelegramForUser,
  generateTelegramLinkTokenForUser,
  sendTestNotificationForUser,
  updateNotificationSettingsForUser,
} from "@/lib/settings-service/telegram";

const UNAUTHORIZED = { success: false as const, error: "Unauthorized" };

export async function createApiKey(name: string) {
  const userId = await getAuthUserId();
  if (!userId) return UNAUTHORIZED;
  return createApiKeyForUser(userId, name);
}

export async function revokeApiKey(id: string) {
  const userId = await getAuthUserId();
  if (!userId) return UNAUTHORIZED;
  return revokeApiKeyForUser(userId, id);
}

export async function updateNotificationSettings(input: {
  telegramChatId?: string;
  agentMinFitScore?: number;
}) {
  const userId = await getAuthUserId();
  if (!userId) return UNAUTHORIZED;
  return updateNotificationSettingsForUser(userId, input);
}

export async function disconnectTelegram() {
  const userId = await getAuthUserId();
  if (!userId) return UNAUTHORIZED;
  return disconnectTelegramForUser(userId);
}

export async function generateTelegramLinkToken() {
  const userId = await getAuthUserId();
  if (!userId) return UNAUTHORIZED;
  return generateTelegramLinkTokenForUser(userId);
}

export async function sendTestNotification() {
  const userId = await getAuthUserId();
  if (!userId) return UNAUTHORIZED;
  return sendTestNotificationForUser(userId);
}

export async function updateResumePreferences(input: ResumePreferences) {
  const userId = await getAuthUserId();
  if (!userId) return UNAUTHORIZED;
  return updateResumePreferencesForUser(userId, input);
}

export async function updateGeminiApiKey(rawKey: string) {
  const userId = await getAuthUserId();
  if (!userId) return UNAUTHORIZED;
  return updateGeminiApiKeyForUser(userId, rawKey);
}

export async function clearGeminiApiKey() {
  const userId = await getAuthUserId();
  if (!userId) return UNAUTHORIZED;
  return clearGeminiApiKeyForUser(userId);
}

export async function updateMasterResumeJson(jsonText: string) {
  const userId = await getAuthUserId();
  if (!userId) return UNAUTHORIZED;
  return updateMasterResumeJsonForUser(userId, jsonText);
}

export async function updateCurrency(rawCurrency: string) {
  const userId = await getAuthUserId();
  if (!userId) return UNAUTHORIZED;
  return updateCurrencyForUser(userId, rawCurrency);
}

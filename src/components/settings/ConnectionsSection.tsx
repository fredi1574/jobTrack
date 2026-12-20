"use client";

import { GeminiApiKeyCard } from "./connections/GeminiApiKeyCard";
import { InviteCodesCard } from "./connections/InviteCodesCard";
import { TelegramConnectionCard } from "./connections/TelegramConnectionCard";
import { useSettings } from "./SettingsContext";
import { useConnectionsActions } from "./useConnectionsActions";

export function ConnectionsSection() {
  const {
    initialSettings,
    preferences,
    savedChatId,
    hasGeminiApiKey,
    geminiApiKeyMasked,
    isTelegramReady,
    isGeminiReady,
  } = useSettings();

  const actions = useConnectionsActions();

  return (
    <div className="divide-border/60 divide-y">
      <TelegramConnectionCard
        isTelegramReady={isTelegramReady}
        telegramBotConfigured={initialSettings.telegramBotConfigured}
        telegramBotUsername={initialSettings.telegramBotUsername}
        savedChatId={savedChatId}
        notifyOnEmpty={preferences.notifyOnEmpty}
        pendingDeepLink={actions.pendingDeepLink}
        isLinkingTelegram={actions.isLinkingTelegram}
        isTestingNotif={actions.isTestingNotif}
        isDisconnectingTelegram={actions.isDisconnectingTelegram}
        isSavingEmptyNotif={actions.isSavingEmptyNotif}
        onOneClickLink={actions.handleOneClickTelegramLink}
        onTestNotification={actions.handleTestNotification}
        onDisconnect={actions.handleDisconnectTelegram}
        onToggleNotifyOnEmpty={actions.handleToggleNotifyOnEmpty}
      />

      <GeminiApiKeyCard
        hasGeminiApiKey={hasGeminiApiKey}
        geminiApiKeyMasked={geminiApiKeyMasked}
        isGeminiReady={isGeminiReady}
        apiKeyInput={actions.geminiApiKeyInput}
        isSaving={actions.isSavingGemini}
        onInputChange={actions.setGeminiApiKeyInput}
        onSave={actions.handleSaveGeminiKey}
        onRemove={actions.handleRemoveGeminiKey}
      />

      {initialSettings.isOwner && (
        <InviteCodesCard
          inviteCodes={initialSettings.inviteCodes}
          appUrl={initialSettings.appUrl}
          telegramBotUsername={initialSettings.telegramBotUsername}
          copiedInvite={actions.copiedInvite}
          onCopy={actions.handleCopyText}
        />
      )}
    </div>
  );
}

"use client";

import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { cn } from "@/lib/utils";
import { ChevronDown, ExternalLink, Trash2 } from "lucide-react";
import { SettingRow } from "../SettingRow";

interface GeminiApiKeyCardProps {
  hasGeminiApiKey: boolean;
  geminiApiKeyMasked: string;
  isGeminiReady: boolean;
  apiKeyInput: string;
  isSaving: boolean;
  onInputChange: (val: string) => void;
  onSave: (e: React.FormEvent) => void;
  onRemove: () => void;
}

export function GeminiApiKeyCard({
  hasGeminiApiKey,
  geminiApiKeyMasked,
  isGeminiReady,
  apiKeyInput,
  isSaving,
  onInputChange,
  onSave,
  onRemove,
}: GeminiApiKeyCardProps) {
  return (
    <SettingRow
      title={
        <span className="inline-flex items-center gap-2">
          Gemini API key
          <span
            className={cn(
              "inline-flex items-center rounded-full px-2 py-0.5 text-[11px] font-medium",
              hasGeminiApiKey
                ? "bg-emerald-500/12 text-emerald-700 dark:text-emerald-300"
                : isGeminiReady
                  ? "bg-blue-500/12 text-blue-700 dark:text-blue-300"
                  : "bg-amber-500/12 text-amber-700 dark:text-amber-300",
            )}
          >
            {hasGeminiApiKey
              ? geminiApiKeyMasked
              : isGeminiReady
                ? "Owner key"
                : "Required"}
          </span>
        </span>
      }
      description="Bring your own free Google AI Studio key. Encrypted at rest with AES-256-GCM."
    >
      <form onSubmit={onSave} className="flex flex-col gap-2 sm:flex-row">
        <Input
          type="password"
          aria-label="Google Gemini API key"
          placeholder={
            hasGeminiApiKey
              ? "Paste a new key to replace existing"
              : "Paste your Google AI Studio API key"
          }
          value={apiKeyInput}
          onChange={(e) => onInputChange(e.target.value)}
          disabled={isSaving}
          className="flex-1 font-mono text-xs"
        />
        <Button
          type="submit"
          size="sm"
          disabled={isSaving}
          className="w-full sm:w-auto"
        >
          {isSaving ? "Saving..." : "Save key"}
        </Button>
        {hasGeminiApiKey && (
          <Button
            type="button"
            variant="ghost"
            size="sm"
            disabled={isSaving}
            onClick={onRemove}
            className="text-rose-600 hover:bg-rose-500/10 hover:text-rose-700 dark:text-rose-400"
          >
            <Trash2 className="mr-1 size-3.5" />
            Remove
          </Button>
        )}
      </form>

      <details
        open={!isGeminiReady}
        className="group border-border/70 rounded-lg border"
      >
        <summary className="text-muted-foreground hover:text-foreground flex cursor-pointer list-none items-center justify-between px-3 py-2 text-xs font-medium select-none">
          <span>How to get a free Gemini API key (30 seconds)</span>
          <ChevronDown className="size-3.5 transition-transform group-open:rotate-180" />
        </summary>
        <ol className="text-muted-foreground border-border/70 list-decimal space-y-1 border-t py-2.5 pr-3 pl-7 text-xs leading-relaxed">
          <li>
            Open{" "}
            <a
              href="https://aistudio.google.com/apikey"
              target="_blank"
              rel="noreferrer"
              className="text-primary inline-flex items-center gap-0.5 font-medium underline"
            >
              Google AI Studio
              <ExternalLink className="size-3" />
            </a>{" "}
            and sign in with Google.
          </li>
          <li>
            Click <strong className="text-foreground">Create API key</strong>{" "}
            (free tier — no credit card required).
          </li>
          <li>Paste it above and click Save key.</li>
        </ol>
      </details>
    </SettingRow>
  );
}

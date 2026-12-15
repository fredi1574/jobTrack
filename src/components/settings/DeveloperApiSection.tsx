"use client";

import { createApiKey, revokeApiKey } from "@/app/actions/settings";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Check, Copy, Plus, Trash2 } from "lucide-react";
import { useState, useTransition } from "react";
import { toast } from "sonner";
import { SettingRow } from "./SettingRow";
import { formatUtcDate, type ApiKeyItem } from "./types";

interface DeveloperApiSectionProps {
  initialApiKeys: ApiKeyItem[];
}

export function DeveloperApiSection({
  initialApiKeys,
}: DeveloperApiSectionProps) {
  const [apiKeys, setApiKeys] = useState<ApiKeyItem[]>(initialApiKeys);
  const [newKeyName, setNewKeyName] = useState("");
  const [newlyCreatedKey, setNewlyCreatedKey] = useState<string | null>(null);
  const [copiedKey, setCopiedKey] = useState(false);
  const [revokingId, setRevokingId] = useState<string | null>(null);
  const [isCreatingKey, startCreateKey] = useTransition();

  const handleCreateKey = (e: React.FormEvent) => {
    e.preventDefault();
    if (!newKeyName.trim()) {
      toast.error("Please enter a name for your API key.");
      return;
    }

    startCreateKey(async () => {
      const res = await createApiKey(newKeyName);
      if (res.success && res.apiKey && res.rawKey) {
        setApiKeys((prev) => [res.apiKey!, ...prev]);
        setNewlyCreatedKey(res.rawKey);
        setCopiedKey(false);
        setNewKeyName("");
        toast.success("API key created! Copy it now — it won't be shown again.");
      } else {
        toast.error(res.error || "Failed to create API key.");
      }
    });
  };

  const handleCopyKey = async () => {
    if (!newlyCreatedKey) return;
    try {
      await navigator.clipboard.writeText(newlyCreatedKey);
      setCopiedKey(true);
      toast.success("API key copied to clipboard.");
    } catch {
      toast.error("Failed to copy API key.");
    }
  };

  const handleRevokeKey = async (id: string) => {
    setRevokingId(id);
    try {
      const res = await revokeApiKey(id);
      if (res.success) {
        setApiKeys((prev) => prev.filter((k) => k.id !== id));
        toast.success("API key revoked.");
      } else {
        toast.error(res.error || "Failed to revoke API key.");
      }
    } finally {
      setRevokingId(null);
    }
  };

  return (
    <div className="divide-border/60 divide-y">
      <SettingRow
        title="Personal API keys"
        description="Use a Bearer token in local scripts, Antigravity, or custom automations."
      >
        <form
          onSubmit={handleCreateKey}
          className="flex flex-col gap-2 sm:flex-row"
        >
          <Input
            placeholder="Key name (e.g. Local CLI, Antigravity, n8n)"
            value={newKeyName}
            onChange={(e) => setNewKeyName(e.target.value)}
            disabled={isCreatingKey}
            className="flex-1"
          />
          <Button type="submit" size="sm" disabled={isCreatingKey}>
            <Plus className="mr-1 size-3.5" />
            {isCreatingKey ? "Generating..." : "Generate key"}
          </Button>
        </form>

        {newlyCreatedKey && (
          <div className="rounded-lg border border-emerald-500/30 bg-emerald-500/10 p-3">
            <p className="text-xs font-medium text-emerald-700 dark:text-emerald-300">
              Save this key now — it won&apos;t be displayed again:
            </p>
            <div className="mt-2 flex flex-col gap-2 sm:flex-row sm:items-center">
              <code className="bg-background border-border flex-1 overflow-x-auto rounded border px-2.5 py-1.5 font-mono text-xs">
                {newlyCreatedKey}
              </code>
              <Button
                type="button"
                variant="outline"
                size="sm"
                onClick={handleCopyKey}
              >
                {copiedKey ? (
                  <>
                    <Check className="mr-1 size-3.5 text-emerald-600" />
                    Copied
                  </>
                ) : (
                  <>
                    <Copy className="mr-1 size-3.5" />
                    Copy
                  </>
                )}
              </Button>
            </div>
          </div>
        )}

        {apiKeys.length === 0 ? (
          <p className="text-muted-foreground text-xs">
            No active API keys yet.
          </p>
        ) : (
          <div className="divide-border/60 border-border/70 divide-y rounded-lg border">
            {apiKeys.map((key) => (
              <div
                key={key.id}
                className="flex flex-col justify-between gap-2 p-3 sm:flex-row sm:items-center"
              >
                <div className="min-w-0">
                  <p className="truncate text-sm font-medium">{key.name}</p>
                  <p className="text-muted-foreground text-xs tabular-nums">
                    <code className="font-mono text-[11px]">
                      {key.keyPrefix}••••••••
                    </code>
                    <span className="mx-1.5">•</span>
                    Created {formatUtcDate(key.createdAt)}
                    <span className="mx-1.5">•</span>
                    Last used: {formatUtcDate(key.lastUsedAt)}
                  </p>
                </div>
                <Button
                  type="button"
                  variant="ghost"
                  size="sm"
                  disabled={revokingId === key.id}
                  onClick={() => handleRevokeKey(key.id)}
                  className="self-start text-rose-600 hover:bg-rose-500/10 hover:text-rose-700 sm:self-center dark:text-rose-400"
                >
                  <Trash2 className="mr-1 size-3.5" />
                  {revokingId === key.id ? "Revoking..." : "Revoke"}
                </Button>
              </div>
            ))}
          </div>
        )}
      </SettingRow>

      <SettingRow
        title="REST API endpoints"
        description="Authenticate with Authorization: Bearer <your-key>."
      >
        <div className="text-muted-foreground flex flex-wrap gap-1.5 font-mono text-xs">
          {[
            "/api/v1/applications",
            "/api/v1/contacts",
            "/api/v1/agent-config",
            "/api/v1/notify",
          ].map((ep) => (
            <code
              key={ep}
              className="bg-muted text-foreground rounded-md px-2 py-1"
            >
              {ep}
            </code>
          ))}
        </div>
      </SettingRow>
    </div>
  );
}

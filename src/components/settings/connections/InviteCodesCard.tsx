"use client";

import { Button } from "@/components/ui/button";
import { Check, Copy, Send } from "lucide-react";
import { SettingRow } from "../SettingRow";

interface InviteCodesCardProps {
  inviteCodes: string[];
  appUrl: string;
  telegramBotUsername: string;
  copiedInvite: string | null;
  onCopy: (key: string, text: string, label: string) => void;
}

export function InviteCodesCard({
  inviteCodes,
  appUrl,
  telegramBotUsername,
  copiedInvite,
  onCopy,
}: InviteCodesCardProps) {
  return (
    <SettingRow
      title={
        <span className="inline-flex items-center gap-2">
          Invite friends
          <span className="bg-primary/10 text-primary rounded-full px-2 py-0.5 text-[11px] font-medium">
            Owner
          </span>
        </span>
      }
      description="Share pre-filled invite links so friends can sign up and connect their own Gemini key & Telegram."
    >
      {inviteCodes.length === 0 ? (
        <p className="text-muted-foreground text-xs">
          Signups are open. Add{" "}
          <code className="bg-muted rounded px-1 font-mono">INVITE_CODES</code>{" "}
          in Vercel Environment Variables to gate signups.
        </p>
      ) : (
        <div className="divide-border/60 border-border/70 divide-y rounded-lg border">
          {inviteCodes.map((code) => {
            const inviteUrl = `${appUrl}/register?invite=${encodeURIComponent(code)}`;
            const botMention = telegramBotUsername
              ? `@${telegramBotUsername}`
              : "the JobTrack Telegram bot";
            const inviteMessage = [
              `Hey! You're invited to JobTrack (AI job discovery + tailored PDF resumes + Telegram alerts):`,
              inviteUrl,
              "",
              "Quick 2-minute setup after signing up (on /settings):",
              `1. Connect Telegram: click "Connect Telegram in 1 Click" on /settings and tap Start in ${botMention}.`,
              "2. Get a free Gemini API key at https://aistudio.google.com/apikey and save it.",
              "3. Upload your resume PDF (auto-parsed by AI) and customize your search criteria.",
              "4. Use /filters, /minscore, and /resume in Telegram anytime!",
            ].join("\n");

            return (
              <div
                key={code}
                className="flex flex-col justify-between gap-2 p-3 sm:flex-row sm:items-center"
              >
                <div className="min-w-0">
                  <code className="text-xs font-semibold">{code}</code>
                  <p className="text-muted-foreground truncate font-mono text-[11px]">
                    {inviteUrl}
                  </p>
                </div>
                <div className="flex shrink-0 gap-1.5">
                  <Button
                    type="button"
                    variant="outline"
                    size="sm"
                    onClick={() =>
                      onCopy(`link:${code}`, inviteUrl, "Invite link")
                    }
                  >
                    {copiedInvite === `link:${code}` ? (
                      <Check className="mr-1 size-3.5 text-emerald-600" />
                    ) : (
                      <Copy className="mr-1 size-3.5" />
                    )}
                    Link
                  </Button>
                  <Button
                    type="button"
                    size="sm"
                    onClick={() =>
                      onCopy(`msg:${code}`, inviteMessage, "Invite message")
                    }
                  >
                    {copiedInvite === `msg:${code}` ? (
                      <Check className="mr-1 size-3.5 text-emerald-600" />
                    ) : (
                      <Send className="mr-1 size-3.5" />
                    )}
                    Message
                  </Button>
                </div>
              </div>
            );
          })}
        </div>
      )}
    </SettingRow>
  );
}

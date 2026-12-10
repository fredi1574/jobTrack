import "server-only";

export interface NotificationPayload {
  title: string;
  message: string;
  url?: string | null;
}

export interface NotificationResult {
  sent: boolean;
  channels: string[];
  errors: string[];
}

/**
 * Sends a phone push notification via any configured channel:
 * - Telegram Bot (`TELEGRAM_BOT_TOKEN` + `TELEGRAM_CHAT_ID`)
 * - ntfy (`NTFY_TOPIC_URL`, e.g. `https://ntfy.sh/my-secret-jobtrack-topic`)
 *
 * Gracefully returns `{ sent: false }` if no channel is configured.
 */
export async function sendPhoneNotification(
  payload: NotificationPayload,
): Promise<NotificationResult> {
  const channels: string[] = [];
  const errors: string[] = [];

  const telegramToken = process.env.TELEGRAM_BOT_TOKEN?.trim();
  const telegramChatId = process.env.TELEGRAM_CHAT_ID?.trim();
  const ntfyUrl = process.env.NTFY_TOPIC_URL?.trim();

  const tasks: Promise<void>[] = [];

  if (telegramToken && telegramChatId) {
    tasks.push(
      (async () => {
        try {
          const textLines = [
            `*${escapeTelegramMarkdown(payload.title)}*`,
            escapeTelegramMarkdown(payload.message),
          ];
          if (payload.url) {
            textLines.push(`\n${payload.url}`);
          }

          const res = await fetch(
            `https://api.telegram.org/bot${telegramToken}/sendMessage`,
            {
              method: "POST",
              headers: { "Content-Type": "application/json" },
              body: JSON.stringify({
                chat_id: telegramChatId,
                text: textLines.join("\n"),
                parse_mode: "Markdown",
                disable_web_page_preview: false,
              }),
            },
          );

          if (!res.ok) {
            const errBody = await res.text();
            errors.push(`Telegram error (${res.status}): ${errBody}`);
          } else {
            channels.push("telegram");
          }
        } catch (err) {
          errors.push(
            `Telegram request failed: ${err instanceof Error ? err.message : String(err)}`,
          );
        }
      })(),
    );
  }

  if (ntfyUrl) {
    tasks.push(
      (async () => {
        try {
          const headers: Record<string, string> = {
            Title: payload.title,
          };
          if (payload.url) {
            headers.Click = payload.url;
          }

          const res = await fetch(ntfyUrl, {
            method: "POST",
            headers,
            body: payload.message,
          });

          if (!res.ok) {
            const errBody = await res.text();
            errors.push(`ntfy error (${res.status}): ${errBody}`);
          } else {
            channels.push("ntfy");
          }
        } catch (err) {
          errors.push(
            `ntfy request failed: ${err instanceof Error ? err.message : String(err)}`,
          );
        }
      })(),
    );
  }

  await Promise.all(tasks);

  return {
    sent: channels.length > 0,
    channels,
    errors,
  };
}

function escapeTelegramMarkdown(text: string): string {
  return text.replace(/([_*`\[])/g, "\\$1");
}

import { handleTelegramCallback } from "@/lib/telegram/callbacks";
import { handleTelegramMessage } from "@/lib/telegram/commands";
import {
  ensureTelegramBotCommands,
  verifyWebhookSecret,
  type TelegramUpdate,
} from "@/lib/telegram/helpers";
import { metric, waitUntil } from "@vercel/functions";
import { NextRequest, NextResponse } from "next/server";

export async function POST(request: NextRequest) {
  const startedAt = performance.now();
  if (!verifyWebhookSecret(request)) {
    metric("telegram.webhook", 1, { outcome: "unauthorized" });
    return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  }

  waitUntil(ensureTelegramBotCommands());

  let update: TelegramUpdate;
  try {
    update = (await request.json()) as TelegramUpdate;
  } catch {
    metric("telegram.webhook", 1, { outcome: "bad_request" });
    return NextResponse.json({ error: "Invalid JSON" }, { status: 400 });
  }

  try {
    const incomingText = update.message?.text?.trim() || "";
    const messageChatId = update.message?.chat?.id;
    if (messageChatId && incomingText) {
      const handled = await handleTelegramMessage(messageChatId, incomingText);
      if (handled) {
        metric("telegram.webhook", 1, { outcome: "command" });
        return NextResponse.json({ ok: true });
      }
    }

    if (update.callback_query) {
      await handleTelegramCallback(update.callback_query);
      metric("telegram.webhook", 1, { outcome: "callback" });
      return NextResponse.json({ ok: true });
    }

    metric("telegram.webhook", 1, { outcome: "ignored" });
    return NextResponse.json({ ok: true });
  } catch (error) {
    console.error("Telegram webhook handler error:", error);
    metric("telegram.webhook", 1, { outcome: "error" });
    // Return 200 so Telegram does not infinitely retry permanently failing updates
    return NextResponse.json({ ok: false });
  } finally {
    metric("telegram.webhook.duration_ms", performance.now() - startedAt);
  }
}

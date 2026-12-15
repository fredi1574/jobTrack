import { handleTelegramCallback } from "@/lib/telegram/callbacks";
import { handleTelegramMessage } from "@/lib/telegram/commands";
import {
  ensureTelegramBotCommands,
  verifyWebhookSecret,
  type TelegramUpdate,
} from "@/lib/telegram/helpers";
import { NextRequest, NextResponse } from "next/server";

export async function POST(request: NextRequest) {
  if (!verifyWebhookSecret(request)) {
    return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  }

  await ensureTelegramBotCommands();

  let update: TelegramUpdate;
  try {
    update = (await request.json()) as TelegramUpdate;
  } catch {
    return NextResponse.json({ error: "Invalid JSON" }, { status: 400 });
  }

  const incomingText = update.message?.text?.trim() || "";
  const messageChatId = update.message?.chat?.id;
  if (messageChatId && incomingText) {
    const handled = await handleTelegramMessage(messageChatId, incomingText);
    if (handled) {
      return NextResponse.json({ ok: true });
    }
  }

  if (update.callback_query) {
    await handleTelegramCallback(update.callback_query);
  }

  return NextResponse.json({ ok: true });
}

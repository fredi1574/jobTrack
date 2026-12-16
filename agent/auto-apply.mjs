#!/usr/bin/env node
import { mkdtemp, writeFile } from "node:fs/promises";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { chromium } from "playwright";

const APP_URL = (process.env.JOBTRACK_API_URL || "").replace(/\/$/, "");
const RUNNER_SECRET = (process.env.JOBTRACK_RUNNER_SECRET || "").trim();
const TELEGRAM_BOT_TOKEN = (process.env.TELEGRAM_BOT_TOKEN || "").trim();
const APPLICATION_ID = (process.env.APPLICATION_ID || "").trim();
const USER_ID = (process.env.USER_ID || "").trim();
const DRY_RUN = String(process.env.DRY_RUN || "false").toLowerCase() === "true";

if (!APP_URL || !RUNNER_SECRET || !APPLICATION_ID || !USER_ID) {
  console.error(
    "Missing required env vars: JOBTRACK_API_URL, JOBTRACK_RUNNER_SECRET, APPLICATION_ID, USER_ID",
  );
  process.exit(1);
}

function escapeHtml(text) {
  return String(text || "")
    .replace(/&/g, "&amp;")
    .replace(/</g, "&lt;")
    .replace(/>/g, "&gt;");
}

async function sendTelegram(chatId, html) {
  if (!TELEGRAM_BOT_TOKEN || !chatId) return;
  await fetch(
    `https://api.telegram.org/bot${TELEGRAM_BOT_TOKEN}/sendMessage`,
    {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        chat_id: chatId,
        text: html,
        parse_mode: "HTML",
        disable_web_page_preview: true,
      }),
    },
  ).catch(() => {});
}

async function reportOutcome(outcome, message) {
  await fetch(`${APP_URL}/api/v1/runner/application`, {
    method: "POST",
    headers: {
      "Content-Type": "application/json",
      Authorization: `Bearer ${RUNNER_SECRET}`,
    },
    body: JSON.stringify({
      applicationId: APPLICATION_ID,
      userId: USER_ID,
      outcome,
      message,
    }),
  }).catch(() => {});
}

async function tryFill(page, selectors, value) {
  if (!value) return false;
  for (const selector of selectors) {
    const loc = page.locator(selector).first();
    if ((await loc.count()) > 0 && (await loc.isVisible().catch(() => false))) {
      await loc.fill(value).catch(() => {});
      return true;
    }
  }
  return false;
}

async function hasCaptcha(page) {
  const captchaSelectors = [
    'iframe[src*="recaptcha"]',
    'iframe[src*="hcaptcha"]',
    'iframe[src*="challenges.cloudflare.com"]',
    ".cf-turnstile",
    ".g-recaptcha",
    ".h-captcha",
  ];
  for (const sel of captchaSelectors) {
    if ((await page.locator(sel).count()) > 0) {
      return true;
    }
  }
  return false;
}

async function main() {
  const res = await fetch(
    `${APP_URL}/api/v1/runner/application?applicationId=${encodeURIComponent(APPLICATION_ID)}&userId=${encodeURIComponent(USER_ID)}`,
    {
      headers: { Authorization: `Bearer ${RUNNER_SECRET}` },
    },
  );
  if (!res.ok) {
    throw new Error(`Failed to fetch application payload (HTTP ${res.status})`);
  }

  const { application, user } = await res.json();
  const chatId = user?.telegramChatId || "";
  const contact = user?.masterResume?.contact || {};
  const fullName = String(contact.fullName || user?.name || "").trim();
  const [firstName = "", ...rest] = fullName.split(/\s+/);
  const lastName = rest.join(" ");
  const email = String(contact.email || user?.email || "").trim();
  const phone = String(contact.phone || "").trim();
  const location = String(contact.location || "").trim();
  const linkedin = String(contact.linkedin || "").trim();
  const github = String(contact.github || "").trim();

  if (!application?.url) {
    await reportOutcome("failed", "Application has no job URL.");
    return;
  }

  let resumePath = null;
  if (application.resumeUrl) {
    const pdfRes = await fetch(application.resumeUrl);
    if (pdfRes.ok) {
      const buf = Buffer.from(await pdfRes.arrayBuffer());
      const cleanName = [firstName, lastName]
        .filter(Boolean)
        .join(" ")
        .replace(/[^a-zA-Z0-9 -]/g, "")
        .replace(/\s+/g, " ")
        .trim();
      const pdfFileName = `${cleanName || "Resume"}.pdf`;
      const workDir = await mkdtemp(join(tmpdir(), "jobtrack-resume-"));
      resumePath = join(workDir, pdfFileName);
      await writeFile(resumePath, buf);
    }
  }

  const browser = await chromium.launch({ headless: true });
  try {
    const page = await browser.newPage();
    await page.goto(application.url, {
      waitUntil: "domcontentloaded",
      timeout: 30_000,
    });
    await page.waitForTimeout(2000);

    // On Lever, the form is at /apply if not already on it
    if (
      application.url.includes("lever.co") &&
      !page.url().endsWith("/apply")
    ) {
      const applyBtn = page.locator('a[href*="/apply"]').first();
      if ((await applyBtn.count()) > 0) {
        await applyBtn.click();
        await page.waitForLoadState("domcontentloaded");
        await page.waitForTimeout(1500);
      }
    }

    if (await hasCaptcha(page)) {
      const msg =
        "CAPTCHA / bot verification detected. Stopped cleanly — please complete manually.";
      await reportOutcome("blocked_captcha", msg);
      await sendTelegram(
        chatId,
        `🛡️ <b>Auto-Apply paused (CAPTCHA)</b>\n` +
          `<b>${escapeHtml(application.company)}</b> — ${escapeHtml(application.position)}\n` +
          `This form requires human verification.\n\n` +
          `<a href="${application.url}">Open application form →</a>`,
      );
      return;
    }

    const filled = [];
    if (
      await tryFill(
        page,
        ['input[name="first_name"]', 'input[id*="first_name"]', 'input[autocomplete="given-name"]'],
        firstName,
      )
    ) {
      filled.push("first name");
    }
    if (
      await tryFill(
        page,
        ['input[name="last_name"]', 'input[id*="last_name"]', 'input[autocomplete="family-name"]'],
        lastName,
      )
    ) {
      filled.push("last name");
    }
    if (
      filled.length === 0 &&
      (await tryFill(
        page,
        ['input[name="name"]', 'input[id="name"]', 'input[autocomplete="name"]'],
        fullName,
      ))
    ) {
      filled.push("full name");
    }
    if (
      await tryFill(
        page,
        ['input[type="email"]', 'input[name*="email"]', 'input[autocomplete="email"]'],
        email,
      )
    ) {
      filled.push("email");
    }
    if (
      await tryFill(
        page,
        ['input[type="tel"]', 'input[name*="phone"]', 'input[autocomplete="tel"]'],
        phone,
      )
    ) {
      filled.push("phone");
    }
    if (
      await tryFill(
        page,
        ['input[name*="location"]', 'input[id*="location"]'],
        location,
      )
    ) {
      filled.push("location");
    }
    if (
      await tryFill(
        page,
        ['input[name*="linkedin" i]', 'input[placeholder*="linkedin" i]'],
        linkedin,
      )
    ) {
      filled.push("LinkedIn");
    }
    if (
      await tryFill(
        page,
        ['input[name*="github" i]', 'input[placeholder*="github" i]'],
        github,
      )
    ) {
      filled.push("GitHub");
    }

    if (resumePath) {
      const fileInput = page.locator('input[type="file"]').first();
      if ((await fileInput.count()) > 0) {
        await fileInput.setInputFiles(resumePath).catch(() => {});
        filled.push("tailored PDF resume");
      }
    }

    if (DRY_RUN) {
      const summary = `Dry-run filled: ${filled.join(", ") || "no matching fields"}.`;
      await reportOutcome("dry_run", summary);
      await sendTelegram(
        chatId,
        `🧪 <b>Auto-Apply Dry-Run Complete</b>\n` +
          `<b>${escapeHtml(application.company)}</b> — ${escapeHtml(application.position)}\n` +
          `${escapeHtml(summary)}\n\n` +
          `<a href="${application.url}">Open form →</a>`,
      );
      return;
    }

    const submitBtn = page
      .locator(
        'button[type="submit"], input[type="submit"], button:has-text("Submit Application"), button:has-text("Submit")',
      )
      .first();

    if ((await submitBtn.count()) === 0) {
      const msg = "Could not locate submit button on form.";
      await reportOutcome("failed", msg);
      await sendTelegram(
        chatId,
        `⚠️ <b>Auto-Apply could not submit</b>\n` +
          `<b>${escapeHtml(application.company)}</b> — ${escapeHtml(application.position)}\n` +
          `${escapeHtml(msg)}\n\n` +
          `<a href="${application.url}">Finish manually →</a>`,
      );
      return;
    }

    await submitBtn.click();
    await page.waitForTimeout(3000);

    if (await hasCaptcha(page)) {
      const msg = "CAPTCHA appeared on submit. Please complete manually.";
      await reportOutcome("blocked_captcha", msg);
      await sendTelegram(
        chatId,
        `🛡️ <b>Auto-Apply paused (CAPTCHA on submit)</b>\n` +
          `<b>${escapeHtml(application.company)}</b> — ${escapeHtml(application.position)}\n\n` +
          `<a href="${application.url}">Complete manually →</a>`,
      );
      return;
    }

    await reportOutcome(
      "submitted",
      `Submitted with fields: ${filled.join(", ") || "standard fields"}.`,
    );
    await sendTelegram(
      chatId,
      `✅ <b>Auto-Applied!</b>\n` +
        `<b>${escapeHtml(application.company)}</b> — ${escapeHtml(application.position)}\n` +
        `Status updated to <b>Applied</b>.\n` +
        `Filled: ${escapeHtml(filled.join(", ") || "standard fields")}.`,
    );
  } finally {
    await browser.close();
  }
}

main().catch(async (err) => {
  console.error("Auto-apply error:", err);
  await reportOutcome("failed", err?.message || "Unexpected runner error.");
  process.exit(1);
});

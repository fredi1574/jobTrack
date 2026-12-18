#!/usr/bin/env node
import { mkdtemp, rm, writeFile } from "node:fs/promises";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { chromium } from "@playwright/test";

const APP_URL = (
  process.env.JOBTRACK_BASE_URL ||
  process.env.JOBTRACK_API_URL ||
  ""
)
  .trim()
  .replace(/\/+$/, "");
const RUNNER_SECRET = (process.env.JOBTRACK_RUNNER_SECRET || "").trim();
const TELEGRAM_BOT_TOKEN = (process.env.TELEGRAM_BOT_TOKEN || "").trim();
const APPLICATION_ID = (process.env.APPLICATION_ID || "").trim();
const USER_ID = (process.env.USER_ID || "").trim();
const DRY_RUN = String(process.env.DRY_RUN || "false").toLowerCase() === "true";

if (!APP_URL || !RUNNER_SECRET || !APPLICATION_ID || !USER_ID) {
  console.error(
    "Missing required env vars: JOBTRACK_BASE_URL (or JOBTRACK_API_URL), JOBTRACK_RUNNER_SECRET, APPLICATION_ID, USER_ID",
  );
  process.exit(1);
}

const ALLOWED_ATS_DOMAINS = ["greenhouse.io", "lever.co", "ashbyhq.com"];

function detectAllowedAts(rawUrl) {
  if (!rawUrl) return null;
  try {
    const parsed = new URL(String(rawUrl).trim());
    if (parsed.protocol !== "http:" && parsed.protocol !== "https:") {
      return null;
    }
    const h = parsed.hostname.toLowerCase();
    for (const domain of ALLOWED_ATS_DOMAINS) {
      if (h === domain || h.endsWith(`.${domain}`)) {
        if (domain === "greenhouse.io") return "greenhouse";
        if (domain === "lever.co") return "lever";
        if (domain === "ashbyhq.com") return "ashby";
      }
    }
    return null;
  } catch {
    return null;
  }
}

function escapeHtml(text) {
  return String(text || "")
    .replace(/&/g, "&amp;")
    .replace(/</g, "&lt;")
    .replace(/>/g, "&gt;")
    .replace(/"/g, "&quot;");
}

async function sendTelegram(chatId, html) {
  if (!TELEGRAM_BOT_TOKEN || !chatId) return;
  try {
    const res = await fetch(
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
        signal: AbortSignal.timeout(10_000),
      },
    );
    if (!res.ok) {
      console.error(
        `Telegram sendMessage failed (HTTP ${res.status}):`,
        await res.text().catch(() => ""),
      );
    }
  } catch (err) {
    console.error("Telegram sendMessage error:", err);
  }
}

async function reportOutcome(outcome, message) {
  try {
    const res = await fetch(`${APP_URL}/api/v1/runner/application`, {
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
      signal: AbortSignal.timeout(15_000),
    });
    if (!res.ok) {
      console.error(
        `Failed to report outcome "${outcome}" (HTTP ${res.status}):`,
        await res.text().catch(() => ""),
      );
    }
  } catch (err) {
    console.error(`Error reporting outcome "${outcome}":`, err);
  }
}

async function tryFill(scope, selectors, value) {
  if (!value) return false;
  for (const selector of selectors) {
    const loc = scope.locator(selector).first();
    if ((await loc.count()) > 0 && (await loc.isVisible().catch(() => false))) {
      try {
        await loc.fill(value, { timeout: 5_000 });
        return true;
      } catch {
        // Try next selector
      }
    }
  }
  return false;
}

async function hasCaptcha(page, formScope) {
  const captchaSelectors = [
    'iframe[src*="recaptcha"]',
    'iframe[src*="hcaptcha"]',
    'iframe[src*="challenges.cloudflare.com"]',
    ".cf-turnstile",
    ".g-recaptcha",
    ".h-captcha",
  ];
  for (const sel of captchaSelectors) {
    if ((await page.locator(sel).count()) > 0) return true;
    if (formScope !== page && (await formScope.locator(sel).count()) > 0) {
      return true;
    }
  }
  return false;
}

async function countMissingRequiredFields(formScope) {
  return formScope
    .locator(
      'input[required]:not([type="hidden"]):not([type="submit"]), textarea[required], select[required], input[aria-required="true"]:not([type="hidden"]), textarea[aria-required="true"], select[aria-required="true"]',
    )
    .evaluateAll((elements) => {
      let missing = 0;
      for (const el of elements) {
        const style = window.getComputedStyle(el);
        if (style.display === "none" || style.visibility === "hidden") continue;
        if (el.disabled) continue;
        if (el.tagName === "INPUT" && (el.type === "checkbox" || el.type === "radio")) {
          if (el.type === "checkbox" && !el.checked) missing += 1;
          if (el.type === "radio" && el.name) {
            const group = document.querySelectorAll(
              `input[type="radio"][name="${CSS.escape(el.name)}"]`,
            );
            const anyChecked = Array.from(group).some((r) => r.checked);
            if (!anyChecked) missing += 1;
          }
          continue;
        }
        if (el.tagName === "INPUT" && el.type === "file") {
          if (!el.files || el.files.length === 0) missing += 1;
          continue;
        }
        if (!String(el.value || "").trim()) {
          missing += 1;
        }
      }
      return missing;
    })
    .catch(() => 0);
}

async function detectValidationErrors(formScope) {
  const invalidCount = await formScope
    .locator("input:invalid, textarea:invalid, select:invalid")
    .count()
    .catch(() => 0);
  if (invalidCount > 0) return true;

  const errorBannerSelectors = [
    '[role="alert"]',
    ".field-error",
    ".error-message",
    ".application-error",
    '[data-qa="error"]',
    ".ashby-application-form-error",
  ];
  for (const sel of errorBannerSelectors) {
    const loc = formScope.locator(sel).first();
    if ((await loc.count()) > 0 && (await loc.isVisible().catch(() => false))) {
      const txt = (await loc.innerText().catch(() => "")).trim();
      if (txt.length > 0) return true;
    }
  }
  return false;
}

async function detectSubmissionConfirmed(page, formScope, urlBeforeSubmit, submitBtn) {
  const urlAfter = page.url();
  if (
    urlAfter !== urlBeforeSubmit &&
    /confirm|thank|success|submitted|complete/i.test(urlAfter)
  ) {
    return true;
  }

  const confirmationRe =
    /(thank you for applying|thanks for applying|application (has been )?(submitted|received)|we('ve| have) received your application|your application was submitted)/i;

  const pageText = await page
    .locator("body")
    .innerText()
    .catch(() => "");
  if (confirmationRe.test(pageText)) {
    return true;
  }

  if (formScope !== page) {
    const frameText = await formScope
      .locator("body")
      .innerText()
      .catch(() => "");
    if (confirmationRe.test(frameText)) {
      return true;
    }
  }

  const submitStillVisible = await submitBtn.isVisible().catch(() => false);
  if (!submitStillVisible && urlAfter !== urlBeforeSubmit) {
    return true;
  }

  return false;
}

let activeChatId = "";
let activeApp = null;

async function main() {
  const res = await fetch(
    `${APP_URL}/api/v1/runner/application?applicationId=${encodeURIComponent(APPLICATION_ID)}&userId=${encodeURIComponent(USER_ID)}`,
    {
      headers: { Authorization: `Bearer ${RUNNER_SECRET}` },
      signal: AbortSignal.timeout(20_000),
    },
  );
  if (!res.ok) {
    throw new Error(`Failed to fetch application payload (HTTP ${res.status})`);
  }

  const { application, user } = await res.json();
  activeApp = application;
  const chatId = user?.telegramChatId || "";
  activeChatId = chatId;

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
    const msg = "Application has no job URL.";
    await reportOutcome("failed", msg);
    await sendTelegram(chatId, `⚠️ <b>Auto-Apply failed</b>\n${escapeHtml(msg)}`);
    return;
  }

  const safeHref = escapeHtml(application.url);
  const ats = detectAllowedAts(application.url);
  if (!ats) {
    const msg =
      "Blocked: Auto-Apply only navigates to verified Greenhouse, Lever, or Ashby URLs.";
    await reportOutcome("failed", msg);
    await sendTelegram(
      chatId,
      `⚠️ <b>Auto-Apply blocked</b>\n<b>${escapeHtml(application.company)}</b> — ${escapeHtml(application.position)}\n${escapeHtml(msg)}`,
    );
    return;
  }

  let workDir = null;
  let resumePath = null;
  if (application.resumeUrl) {
    const pdfRes = await fetch(application.resumeUrl, {
      signal: AbortSignal.timeout(15_000),
    });
    if (!pdfRes.ok) {
      const msg = `Could not download tailored resume PDF (HTTP ${pdfRes.status}). Stopped so we don't submit without your resume.`;
      await reportOutcome("failed", msg);
      await sendTelegram(
        chatId,
        `⚠️ <b>Auto-Apply stopped</b>\n<b>${escapeHtml(application.company)}</b> — ${escapeHtml(application.position)}\n${escapeHtml(msg)}\n\n<a href="${safeHref}">Apply manually →</a>`,
      );
      return;
    }
    const buf = Buffer.from(await pdfRes.arrayBuffer());
    const cleanName = [firstName, lastName]
      .filter(Boolean)
      .join(" ")
      .replace(/[^a-zA-Z0-9 -]/g, "")
      .replace(/\s+/g, " ")
      .trim();
    const pdfFileName = `${cleanName || "Resume"}.pdf`;
    workDir = await mkdtemp(join(tmpdir(), "jobtrack-resume-"));
    resumePath = join(workDir, pdfFileName);
    await writeFile(resumePath, buf);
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
    if (ats === "lever") {
      const currentPathname = new URL(page.url()).pathname.replace(/\/+$/, "");
      if (!currentPathname.endsWith("/apply")) {
        const applyBtn = page.locator('a[href*="/apply"]').first();
        if ((await applyBtn.count()) > 0) {
          await applyBtn.click();
          await page.waitForLoadState("domcontentloaded");
          await page.waitForTimeout(1500);
        }
      }
    }

    // On Ashby, switch to the /application tab if needed
    if (ats === "ashby") {
      const currentPathname = new URL(page.url()).pathname.replace(/\/+$/, "");
      if (!currentPathname.endsWith("/application")) {
        const applyTab = page
          .locator(
            'a[href*="/application"], button:has-text("Apply for this Job"), button:has-text("Apply")',
          )
          .first();
        if (
          (await applyTab.count()) > 0 &&
          (await applyTab.isVisible().catch(() => false))
        ) {
          await applyTab.click();
          await page.waitForTimeout(1500);
        }
      }
    }

    // Greenhouse forms may be embedded inside iframe#grnhse_iframe
    let formScope = page;
    if (ats === "greenhouse") {
      const iframeCount = await page.locator("iframe#grnhse_iframe").count();
      if (iframeCount > 0) {
        formScope = page.frameLocator("iframe#grnhse_iframe");
      }
    }

    if (await hasCaptcha(page, formScope)) {
      const msg =
        "CAPTCHA / bot verification detected. Stopped cleanly — please complete manually.";
      await reportOutcome("blocked_captcha", msg);
      await sendTelegram(
        chatId,
        `🛡️ <b>Auto-Apply paused (CAPTCHA)</b>\n` +
          `<b>${escapeHtml(application.company)}</b> — ${escapeHtml(application.position)}\n` +
          `This form requires human verification.\n\n` +
          `<a href="${safeHref}">Open application form →</a>`,
      );
      return;
    }

    const filled = [];
    if (
      await tryFill(
        formScope,
        [
          'input[name="first_name"]',
          'input[id*="first_name"]',
          'input[autocomplete="given-name"]',
        ],
        firstName,
      )
    ) {
      filled.push("first name");
    }
    if (
      await tryFill(
        formScope,
        [
          'input[name="last_name"]',
          'input[id*="last_name"]',
          'input[autocomplete="family-name"]',
        ],
        lastName,
      )
    ) {
      filled.push("last name");
    }
    if (
      filled.length === 0 &&
      (await tryFill(
        formScope,
        [
          'input[name="name"]',
          'input[id="name"]',
          'input[autocomplete="name"]',
        ],
        fullName,
      ))
    ) {
      filled.push("full name");
    }
    if (
      await tryFill(
        formScope,
        [
          'input[type="email"]',
          'input[name*="email"]',
          'input[autocomplete="email"]',
        ],
        email,
      )
    ) {
      filled.push("email");
    }
    if (
      await tryFill(
        formScope,
        [
          'input[type="tel"]',
          'input[name*="phone"]',
          'input[autocomplete="tel"]',
        ],
        phone,
      )
    ) {
      filled.push("phone");
    }
    if (
      await tryFill(
        formScope,
        ['input[name*="location"]', 'input[id*="location"]'],
        location,
      )
    ) {
      filled.push("location");
    }
    if (
      await tryFill(
        formScope,
        ['input[name*="linkedin" i]', 'input[placeholder*="linkedin" i]'],
        linkedin,
      )
    ) {
      filled.push("LinkedIn");
    }
    if (
      await tryFill(
        formScope,
        ['input[name*="github" i]', 'input[placeholder*="github" i]'],
        github,
      )
    ) {
      filled.push("GitHub");
    }

    if (resumePath) {
      const fileInput = formScope.locator('input[type="file"]').first();
      if ((await fileInput.count()) > 0) {
        try {
          await fileInput.setInputFiles(resumePath);
          filled.push("tailored PDF resume");
        } catch (uploadErr) {
          console.warn("Could not attach resume file input:", uploadErr);
        }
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
          `<a href="${safeHref}">Open form →</a>`,
      );
      return;
    }

    const missingRequired = await countMissingRequiredFields(formScope);
    if (missingRequired > 0) {
      const msg = `Form has ${missingRequired} additional required field(s) (e.g. screening questions) that need manual answers.`;
      await reportOutcome("needs_manual", msg);
      await sendTelegram(
        chatId,
        `📝 <b>Auto-Apply needs manual completion</b>\n` +
          `<b>${escapeHtml(application.company)}</b> — ${escapeHtml(application.position)}\n` +
          `${escapeHtml(msg)}\n` +
          `Status kept as <b>To Apply</b>.\n\n` +
          `<a href="${safeHref}">Complete manually →</a>`,
      );
      return;
    }

    const submitBtn = formScope
      .locator(
        'form button[type="submit"], form input[type="submit"], button:has-text("Submit Application"), button:has-text("Submit application")',
      )
      .first();

    if ((await submitBtn.count()) === 0) {
      const msg = "Could not locate application submit button on form.";
      await reportOutcome("failed", msg);
      await sendTelegram(
        chatId,
        `⚠️ <b>Auto-Apply could not submit</b>\n` +
          `<b>${escapeHtml(application.company)}</b> — ${escapeHtml(application.position)}\n` +
          `${escapeHtml(msg)}\n\n` +
          `<a href="${safeHref}">Finish manually →</a>`,
      );
      return;
    }

    const urlBeforeSubmit = page.url();
    await submitBtn.click();
    await page.waitForTimeout(3500);

    if (await hasCaptcha(page, formScope)) {
      const msg = "CAPTCHA appeared on submit. Please complete manually.";
      await reportOutcome("blocked_captcha", msg);
      await sendTelegram(
        chatId,
        `🛡️ <b>Auto-Apply paused (CAPTCHA on submit)</b>\n` +
          `<b>${escapeHtml(application.company)}</b> — ${escapeHtml(application.position)}\n\n` +
          `<a href="${safeHref}">Complete manually →</a>`,
      );
      return;
    }

    if (await detectValidationErrors(formScope)) {
      const msg =
        "Form validation errors prevented submission (likely required custom questions). Status kept as To Apply.";
      await reportOutcome("needs_manual", msg);
      await sendTelegram(
        chatId,
        `📝 <b>Auto-Apply could not complete (validation required)</b>\n` +
          `<b>${escapeHtml(application.company)}</b> — ${escapeHtml(application.position)}\n` +
          `${escapeHtml(msg)}\n\n` +
          `<a href="${safeHref}">Finish manually →</a>`,
      );
      return;
    }

    const confirmed = await detectSubmissionConfirmed(
      page,
      formScope,
      urlBeforeSubmit,
      submitBtn,
    );
    if (!confirmed) {
      const msg =
        "Could not confirm submission succeeded on the ATS page. Status kept as To Apply so you can verify.";
      await reportOutcome("needs_manual", msg);
      await sendTelegram(
        chatId,
        `⚠️ <b>Auto-Apply unconfirmed</b>\n` +
          `<b>${escapeHtml(application.company)}</b> — ${escapeHtml(application.position)}\n` +
          `${escapeHtml(msg)}\n\n` +
          `<a href="${safeHref}">Check &amp; submit manually →</a>`,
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
    if (workDir) {
      await rm(workDir, { recursive: true, force: true }).catch(() => {});
    }
  }
}

main().catch(async (err) => {
  const errMsg = err?.message || "Unexpected runner error.";
  console.error("Auto-apply error:", err);
  await reportOutcome("failed", errMsg);
  if (activeChatId) {
    const titleLine = activeApp
      ? `<b>${escapeHtml(activeApp.company)}</b> — ${escapeHtml(activeApp.position)}\n`
      : "";
    const linkLine = activeApp?.url
      ? `\n\n<a href="${escapeHtml(activeApp.url)}">Apply manually →</a>`
      : "";
    await sendTelegram(
      activeChatId,
      `⚠️ <b>Auto-Apply failed</b>\n${titleLine}${escapeHtml(errMsg)}${linkLine}`,
    );
  }
  process.exit(1);
});

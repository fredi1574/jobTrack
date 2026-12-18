import "server-only";

interface SendPasswordResetEmailParams {
  to: string;
  resetUrl: string;
}

function escapeHtmlAttr(value: string): string {
  return value
    .replace(/&/g, "&amp;")
    .replace(/"/g, "&quot;")
    .replace(/</g, "&lt;")
    .replace(/>/g, "&gt;");
}

export async function sendPasswordResetEmail({
  to,
  resetUrl,
}: SendPasswordResetEmailParams): Promise<{ sent: boolean; provider: string }> {
  const apiKey = process.env.RESEND_API_KEY?.trim();
  const from =
    process.env.RESEND_FROM_EMAIL?.trim() || "jobTrack <onboarding@resend.dev>";

  if (!apiKey) {
    if (process.env.NODE_ENV !== "production") {
      console.info(`[jobTrack] Password reset link for ${to}: ${resetUrl}`);
    }
    return { sent: false, provider: "console" };
  }

  const safeResetUrl = escapeHtmlAttr(resetUrl);

  try {
    const res = await fetch("https://api.resend.com/emails", {
      method: "POST",
      headers: {
        Authorization: `Bearer ${apiKey}`,
        "Content-Type": "application/json",
      },
      body: JSON.stringify({
        from,
        to: [to],
        subject: "Reset your jobTrack password",
        html: `
        <div style="font-family: -apple-system, BlinkMacSystemFont, 'Segoe UI', Roboto, sans-serif; max-width: 480px; margin: 0 auto; padding: 24px;">
          <h2 style="margin: 0 0 12px; color: #0f172a;">Reset your password</h2>
          <p style="margin: 0 0 20px; color: #475569; line-height: 1.5;">
            We received a request to reset the password for your jobTrack account. Click the button below to choose a new password. This link expires in 1 hour.
          </p>
          <a href="${safeResetUrl}" style="display: inline-block; background: #2563eb; color: #ffffff; text-decoration: none; padding: 12px 20px; border-radius: 8px; font-weight: 600;">
            Reset Password
          </a>
          <p style="margin: 24px 0 0; font-size: 12px; color: #64748b;">
            If you didn&apos;t request this, you can safely ignore this email.
          </p>
        </div>
      `,
      }),
      signal: AbortSignal.timeout(10_000),
    });

    if (!res.ok) {
      const errText = await res.text().catch(() => "");
      console.error("Resend email error:", res.status, errText);
      return { sent: false, provider: "resend" };
    }

    return { sent: true, provider: "resend" };
  } catch (err) {
    console.error("Resend email request failed:", err);
    return { sent: false, provider: "resend" };
  }
}

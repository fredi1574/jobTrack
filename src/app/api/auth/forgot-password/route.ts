import { sendPasswordResetEmail } from "@/lib/email";
import { prisma } from "@/lib/prisma";
import {
  checkRateLimit,
  getClientIp,
  rateLimitResponse,
} from "@/lib/rate-limit";
import { metric } from "@vercel/functions";
import { createHash, randomBytes } from "crypto";
import { NextResponse } from "next/server";

const TOKEN_TTL_MS = 60 * 60 * 1000; // 1 hour

export async function POST(req: Request) {
  const ip = getClientIp(req);
  const rl = await checkRateLimit(`forgot-password:${ip}`, {
    limit: 5,
    windowMs: 15 * 60 * 1000,
  });
  if (!rl.allowed) {
    return rateLimitResponse(rl.retryAfterSeconds);
  }

  let body: { email?: string };
  try {
    body = await req.json();
  } catch {
    return NextResponse.json({ error: "Invalid JSON body." }, { status: 400 });
  }

  const email = String(body.email || "").trim().toLowerCase();
  if (!email || !email.includes("@")) {
    return NextResponse.json(
      { error: "Please enter a valid email address." },
      { status: 400 },
    );
  }

  try {
    const user = await prisma.user.findUnique({
      where: { email },
      select: { id: true, email: true, password: true },
    });

    if (user?.password) {
      const rawToken = randomBytes(32).toString("hex");
      const tokenHash = createHash("sha256").update(rawToken).digest("hex");
      const expiresAt = new Date(Date.now() + TOKEN_TTL_MS);

      await prisma.$transaction([
        prisma.passwordResetToken.deleteMany({
          where: { userId: user.id, usedAt: null },
        }),
        prisma.passwordResetToken.create({
          data: {
            userId: user.id,
            tokenHash,
            expiresAt,
          },
        }),
      ]);

      const appUrl = (
        process.env.NEXTAUTH_URL ||
        process.env.NEXT_PUBLIC_APP_URL ||
        "http://localhost:3000"
      ).replace(/\/$/, "");
      const resetUrl = `${appUrl}/reset-password?token=${rawToken}`;

      const emailResult = await sendPasswordResetEmail({
        to: user.email,
        resetUrl,
      });
      metric("auth.password_reset_requested", 1, {
        outcome: emailResult.sent ? "sent" : "logged",
      });
    } else {
      metric("auth.password_reset_requested", 1, { outcome: "ignored" });
    }

    // Always return 200 to prevent account enumeration
    return NextResponse.json({
      message:
        "If an email/password account exists for that address, we've sent a password reset link.",
    });
  } catch (error) {
    console.error("Forgot password error:", error);
    metric("auth.password_reset_requested", 1, { outcome: "error" });
    return NextResponse.json(
      { error: "Something went wrong. Please try again." },
      { status: 500 },
    );
  }
}

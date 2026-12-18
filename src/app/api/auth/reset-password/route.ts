import { prisma } from "@/lib/prisma";
import {
  checkRateLimit,
  getClientIp,
  rateLimitResponse,
} from "@/lib/rate-limit";
import { metric } from "@vercel/functions";
import { hash } from "bcryptjs";
import { createHash } from "crypto";
import { NextResponse } from "next/server";

export async function POST(req: Request) {
  const ip = getClientIp(req);
  const rl = await checkRateLimit(`reset-password:${ip}`, {
    limit: 10,
    windowMs: 15 * 60 * 1000,
  });
  if (!rl.allowed) {
    return rateLimitResponse(rl.retryAfterSeconds);
  }

  let body: { token?: string; password?: string };
  try {
    body = await req.json();
  } catch {
    return NextResponse.json({ error: "Invalid JSON body." }, { status: 400 });
  }

  const token = String(body.token || "").trim();
  const password = String(body.password || "");

  if (!token) {
    return NextResponse.json(
      { error: "Missing password reset token." },
      { status: 400 },
    );
  }

  if (password.length < 8) {
    return NextResponse.json(
      { error: "Password must be at least 8 characters long." },
      { status: 400 },
    );
  }

  if (password.length > 72) {
    return NextResponse.json(
      { error: "Password must be at most 72 characters long." },
      { status: 400 },
    );
  }

  try {
    const tokenHash = createHash("sha256").update(token).digest("hex");
    const now = new Date();
    const record = await prisma.passwordResetToken.findUnique({
      where: { tokenHash },
      select: { id: true, userId: true, expiresAt: true, usedAt: true },
    });

    if (!record || record.usedAt || record.expiresAt <= now) {
      metric("auth.password_reset_completed", 1, { outcome: "invalid_token" });
      return NextResponse.json(
        { error: "This reset link is invalid or has expired." },
        { status: 400 },
      );
    }

    const hashedPassword = await hash(password, 12);
    const updated = await prisma.$transaction(async (tx) => {
      const claimed = await tx.passwordResetToken.updateMany({
        where: {
          id: record.id,
          usedAt: null,
          expiresAt: { gt: new Date() },
        },
        data: { usedAt: new Date() },
      });
      if (claimed.count !== 1) {
        return false;
      }
      await tx.user.update({
        where: { id: record.userId },
        data: { password: hashedPassword },
      });
      return true;
    });

    if (!updated) {
      metric("auth.password_reset_completed", 1, { outcome: "invalid_token" });
      return NextResponse.json(
        { error: "This reset link is invalid or has expired." },
        { status: 400 },
      );
    }

    metric("auth.password_reset_completed", 1, { outcome: "success" });
    return NextResponse.json({
      message: "Password updated successfully. You can now sign in.",
    });
  } catch (error) {
    console.error("Reset password error:", error);
    metric("auth.password_reset_completed", 1, { outcome: "error" });
    return NextResponse.json(
      { error: "Failed to reset password. Please try again." },
      { status: 500 },
    );
  }
}

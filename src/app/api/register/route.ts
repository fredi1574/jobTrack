import { prisma } from "@/lib/prisma";
import {
  checkRateLimit,
  getClientIp,
  rateLimitResponse,
} from "@/lib/rate-limit";
import { registerSchema } from "@/lib/validations";
import { Prisma } from "@prisma/client";
import { hash } from "bcryptjs";
import { NextResponse } from "next/server";

function getAllowedInviteCodes(): string[] {
  const raw = process.env.INVITE_CODES?.trim() || "";
  if (!raw) return [];
  return raw
    .split(",")
    .map((c) => c.trim().toLowerCase())
    .filter(Boolean);
}

export async function GET() {
  const codes = getAllowedInviteCodes();
  return NextResponse.json({
    inviteRequired: codes.length > 0,
  });
}

export async function POST(req: Request) {
  const ip = getClientIp(req);
  const rl = await checkRateLimit(`register:${ip}`, {
    limit: 10,
    windowMs: 15 * 60 * 1000,
  });
  if (!rl.allowed) {
    return rateLimitResponse(rl.retryAfterSeconds);
  }

  try {
    let body: unknown;
    try {
      body = await req.json();
    } catch {
      return NextResponse.json(
        { error: "Invalid JSON request body." },
        { status: 400 },
      );
    }

    const parsed = registerSchema.safeParse(body);
    if (!parsed.success) {
      return NextResponse.json(
        { error: parsed.error.issues[0]?.message || "Invalid input." },
        { status: 400 },
      );
    }

    const { name, email, password, inviteCode } = parsed.data;

    const allowedCodes = getAllowedInviteCodes();
    if (allowedCodes.length > 0) {
      const provided = (inviteCode || "").trim().toLowerCase();
      if (!provided || !allowedCodes.includes(provided)) {
        return NextResponse.json(
          { error: "A valid invite code is required to register." },
          { status: 403 },
        );
      }
    }

    const existing = await prisma.user.findUnique({
      where: { email },
      select: { id: true },
    });
    if (existing) {
      return NextResponse.json(
        { error: "An account with this email already exists." },
        { status: 409 },
      );
    }

    const hashed = await hash(password, 12);
    const user = await prisma.user.create({
      data: {
        name: name || null,
        email,
        password: hashed,
      },
      select: { id: true },
    });

    return NextResponse.json(
      { message: "User created successfully", userId: user.id },
      { status: 201 },
    );
  } catch (error) {
    if (
      error instanceof Prisma.PrismaClientKnownRequestError &&
      error.code === "P2002"
    ) {
      return NextResponse.json(
        { error: "An account with this email already exists." },
        { status: 409 },
      );
    }
    console.error("Registration Error:", error);
    return NextResponse.json(
      { error: "Something went wrong during registration." },
      { status: 500 },
    );
  }
}

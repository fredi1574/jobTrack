import { authenticateAgentRequest } from "@/lib/api-auth";
import { prisma } from "@/lib/prisma";
import { NextRequest, NextResponse } from "next/server";

export async function GET(request: NextRequest) {
  const auth = await authenticateAgentRequest(request);
  if (!auth.ok) {
    return auth.response;
  }

  const user = await prisma.user.findUnique({
    where: { id: auth.userId },
    select: {
      name: true,
      email: true,
      masterResume: true,
    },
  });

  if (!user) {
    return NextResponse.json({ error: "User not found" }, { status: 404 });
  }

  const master = (user.masterResume || {}) as {
    contact?: {
      fullName?: string;
      email?: string;
      phone?: string;
      location?: string;
      linkedin?: string;
      github?: string;
      portfolio?: string;
    };
  };

  const fullName = (master.contact?.fullName || user.name || "").trim();
  const [firstName = "", ...rest] = fullName.split(/\s+/);
  const lastName = rest.join(" ");

  return NextResponse.json({
    profile: {
      fullName,
      firstName,
      lastName,
      email: (master.contact?.email || user.email || "").trim(),
      phone: (master.contact?.phone || "").trim(),
      location: (master.contact?.location || "").trim(),
      linkedin: (master.contact?.linkedin || "").trim(),
      github: (master.contact?.github || "").trim(),
      portfolio: (master.contact?.portfolio || "").trim(),
    },
  });
}

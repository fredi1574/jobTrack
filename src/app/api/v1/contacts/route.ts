import { authenticateAgentRequest } from "@/lib/api-auth";
import { contactsTag } from "@/lib/cache-tags";
import { prisma } from "@/lib/prisma";
import { contactSchema } from "@/lib/validations";
import { revalidateTag } from "next/cache";
import { NextRequest, NextResponse } from "next/server";

export async function GET(request: NextRequest) {
  const auth = await authenticateAgentRequest(request);
  if (!auth.ok) return auth.response;

  const { searchParams } = new URL(request.url);
  const company = searchParams.get("company")?.trim();

  try {
    const contacts = await prisma.contact.findMany({
      where: {
        userId: auth.userId,
        ...(company
          ? { company: { contains: company, mode: "insensitive" } }
          : {}),
      },
      orderBy: { name: "asc" },
    });

    return NextResponse.json({ count: contacts.length, contacts });
  } catch (error) {
    console.error("GET /api/v1/contacts error:", error);
    return NextResponse.json(
      { error: "Failed to fetch contacts." },
      { status: 500 },
    );
  }
}

export async function POST(request: NextRequest) {
  const auth = await authenticateAgentRequest(request);
  if (!auth.ok) return auth.response;

  let body: unknown;
  try {
    body = await request.json();
  } catch {
    return NextResponse.json(
      { error: "Invalid JSON request body." },
      { status: 400 },
    );
  }

  const parsed = contactSchema.safeParse(body);
  if (!parsed.success) {
    return NextResponse.json(
      {
        error: "Validation failed.",
        issues: parsed.error.flatten().fieldErrors,
      },
      { status: 400 },
    );
  }

  try {
    let validatedApplicationId: string | null = null;
    const rawAppId = parsed.data.applicationId?.trim();
    if (rawAppId) {
      const ownedApp = await prisma.application.findFirst({
        where: { id: rawAppId, UserId: auth.userId },
        select: { id: true },
      });
      if (!ownedApp) {
        return NextResponse.json(
          { error: "Linked application not found." },
          { status: 400 },
        );
      }
      validatedApplicationId = ownedApp.id;
    }

    const contact = await prisma.contact.create({
      data: {
        userId: auth.userId,
        name: parsed.data.name,
        email: parsed.data.email || null,
        phone: parsed.data.phone || null,
        company: parsed.data.company || null,
        position: parsed.data.position || null,
        notes: parsed.data.notes || null,
        applicationId: validatedApplicationId,
      },
    });

    revalidateTag(contactsTag(auth.userId));
    return NextResponse.json({ created: true, contact }, { status: 201 });
  } catch (error) {
    console.error("POST /api/v1/contacts error:", error);
    return NextResponse.json(
      { error: "Failed to create contact." },
      { status: 500 },
    );
  }
}

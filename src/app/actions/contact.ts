"use server";

import { getServerAuthSession } from "@/lib/auth";
import { prisma } from "@/lib/prisma";
import { contactSchema } from "@/lib/validations";
import { contactsTag } from "@/lib/cache-tags";
import { ContactForm } from "@/types/contact";
import { revalidatePath, revalidateTag } from "next/cache";

export async function addContact(contact: ContactForm) {
  const session = await getServerAuthSession();
  if (!session?.user?.id) {
    return { success: false as const, error: "Unauthorized" };
  }

  const parsed = contactSchema.safeParse(contact);
  if (!parsed.success) {
    return {
      success: false as const,
      error: parsed.error.issues[0]?.message || "Invalid contact details.",
    };
  }

  try {
    let linkedApplicationId: string | null = null;
    if (parsed.data.applicationId) {
      const app = await prisma.application.findFirst({
        where: { id: parsed.data.applicationId, UserId: session.user.id },
        select: { id: true },
      });
      if (app) linkedApplicationId = app.id;
    }

    const newContact = await prisma.contact.create({
      data: {
        name: parsed.data.name,
        email: parsed.data.email || null,
        phone: parsed.data.phone || null,
        notes: parsed.data.notes || null,
        company: parsed.data.company || null,
        position: parsed.data.position || null,
        applicationId: linkedApplicationId,
        userId: session.user.id,
      },
    });
    revalidateTag(contactsTag(session.user.id));
    revalidatePath("/contacts");
    return { success: true as const, contact: newContact };
  } catch (error) {
    console.error("Failed to create contact:", error);
    return { success: false as const, error: "Failed to create contact." };
  }
}

export async function updateContact(id: string, contact: ContactForm) {
  const session = await getServerAuthSession();
  if (!session?.user?.id) {
    return { success: false as const, error: "Unauthorized" };
  }

  const parsed = contactSchema.safeParse(contact);
  if (!parsed.success) {
    return {
      success: false as const,
      error: parsed.error.issues[0]?.message || "Invalid contact details.",
    };
  }

  try {
    const existing = await prisma.contact.findFirst({
      where: { id, userId: session.user.id },
      select: { id: true },
    });

    if (!existing) {
      return {
        success: false as const,
        error: "Contact not found or permission denied.",
      };
    }

    let linkedApplicationId: string | null = null;
    if (parsed.data.applicationId) {
      const app = await prisma.application.findFirst({
        where: { id: parsed.data.applicationId, UserId: session.user.id },
        select: { id: true },
      });
      if (app) linkedApplicationId = app.id;
    }

    const updatedContact = await prisma.contact.update({
      where: { id: existing.id },
      data: {
        name: parsed.data.name,
        email: parsed.data.email || null,
        phone: parsed.data.phone || null,
        notes: parsed.data.notes || null,
        company: parsed.data.company || null,
        position: parsed.data.position || null,
        applicationId: linkedApplicationId,
      },
    });
    revalidateTag(contactsTag(session.user.id));
    revalidatePath("/contacts");
    return { success: true as const, contact: updatedContact };
  } catch (error) {
    console.error("Failed to update contact:", error);
    return { success: false as const, error: "Failed to update contact." };
  }
}

export async function deleteContact(id: string) {
  const session = await getServerAuthSession();
  if (!session?.user?.id) {
    return { success: false as const, error: "Unauthorized" };
  }

  try {
    const result = await prisma.contact.deleteMany({
      where: { id, userId: session.user.id },
    });

    if (result.count === 0) {
      return {
        success: false as const,
        error: "Contact not found or permission denied.",
      };
    }

    revalidateTag(contactsTag(session.user.id));
    revalidatePath("/contacts");
    return { success: true as const };
  } catch (error) {
    console.error("Failed to delete contact:", error);
    return { success: false as const, error: "Failed to delete contact." };
  }
}

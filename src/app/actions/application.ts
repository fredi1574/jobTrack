"use server";

import { getServerAuthSession } from "@/lib/auth";
import { prisma } from "@/lib/prisma";
import { ensureUrlProtocol } from "@/lib/utils";
import {
  applicationFormSchema,
  applicationStatusSchema,
  formatZodFieldErrors,
} from "@/lib/validations";
import { ActionResult } from "@/types/actions";
import { ApplicationStatus } from "@/types/application";
import { Prisma } from "@prisma/client";
import { applicationsTag } from "@/lib/cache-tags";
import { safeDeleteBlob } from "@/lib/blob";
import { recordStatusTransition } from "@/lib/status-history";
import { put } from "@vercel/blob";
import { revalidatePath, revalidateTag } from "next/cache";

type FormState = ActionResult | undefined | null;

const ALLOWED_RESUME_TYPES = [
  "application/pdf",
  "application/msword",
  "application/vnd.openxmlformats-officedocument.wordprocessingml.document",
];
const MAX_RESUME_BYTES = 5 * 1024 * 1024;

function revalidateApplicationViews(userId: string) {
  revalidateTag(applicationsTag(userId));
  revalidatePath("/");
  revalidatePath("/statistics");
}

function validateResumeFile(file: File | null): string | null {
  if (!file || file.size === 0) return null;
  if (!ALLOWED_RESUME_TYPES.includes(file.type)) {
    return "Resume must be a PDF or Word document.";
  }
  if (file.size > MAX_RESUME_BYTES) {
    return "Resume must be less than 5MB.";
  }
  return null;
}

async function uploadResumeBlob(file: File): Promise<string> {
  const safeName = file.name.replace(/[^a-zA-Z0-9._-]/g, "_").slice(0, 100);
  const uniqueFilename = `resumes/${crypto.randomUUID()}-${safeName}`;
  const blob = await put(uniqueFilename, file, {
    access: "public",
  });
  return blob.url;
}

function parseApplicationFormData(formData: FormData) {
  return applicationFormSchema.safeParse({
    company: formData.get("company")?.toString() ?? "",
    position: formData.get("position")?.toString() ?? "",
    location: formData.get("location")?.toString() ?? "",
    status: formData.get("status")?.toString() ?? "",
    url: formData.get("url")?.toString() ?? "",
    appliedAt: formData.get("appliedAt")?.toString() ?? "",
    notes: formData.get("notes")?.toString() ?? "",
    jobSource: formData.get("jobSource")?.toString() ?? "",
    salary: formData.get("salary")?.toString() ?? "",
    interviewDate: formData.get("interviewDate")?.toString() ?? "",
  });
}

export async function createApplication(
  _previousState: FormState,
  formData: FormData,
): Promise<ActionResult> {
  const session = await getServerAuthSession();
  if (!session?.user?.id) {
    return { success: false, error: "Unauthorized" };
  }

  const parsed = parseApplicationFormData(formData);
  if (!parsed.success) {
    return {
      success: false,
      error: "Please fix the highlighted fields.",
      fieldErrors: formatZodFieldErrors(parsed.error),
    };
  }

  const resumeFileValue = formData.get("resumeFile");
  const resumeFile =
    resumeFileValue instanceof File && resumeFileValue.size > 0
      ? resumeFileValue
      : null;

  const resumeError = validateResumeFile(resumeFile);
  if (resumeError) {
    return { success: false, error: resumeError };
  }

  const sanitizedUrl = ensureUrlProtocol(parsed.data.url);
  if (parsed.data.url && !sanitizedUrl) {
    return {
      success: false,
      error: "Please enter a valid http(s) job link.",
      fieldErrors: { url: ["Please enter a valid http(s) URL."] },
    };
  }

  let resumeBlobUrl: string | null = null;
  if (resumeFile) {
    try {
      resumeBlobUrl = await uploadResumeBlob(resumeFile);
    } catch (uploadError) {
      console.error("Failed to upload resume - Blob Error:", uploadError);
      return { success: false, error: "Failed to upload resume." };
    }
  }

  try {
    const created = await prisma.application.create({
      data: {
        company: parsed.data.company,
        position: parsed.data.position,
        status: parsed.data.status,
        url: sanitizedUrl,
        location: parsed.data.location,
        appliedAt: parsed.data.appliedAt,
        notes: parsed.data.notes || null,
        resumeUrl: resumeBlobUrl,
        jobSource: parsed.data.jobSource || null,
        salary: parsed.data.salary,
        interviewDate:
          parsed.data.status === "Interview" ? parsed.data.interviewDate : null,
        User: { connect: { id: session.user.id } },
      },
      select: { id: true },
    });
    await recordStatusTransition(created.id, null, parsed.data.status);
  } catch (dbError) {
    console.error("Database error:", dbError);
    await safeDeleteBlob(resumeBlobUrl);
    return { success: false, error: "Failed to save application to database." };
  }

  revalidateApplicationViews(session.user.id);
  return { message: "Application saved successfully", success: true };
}

export async function updateApplication(
  _previousState: FormState,
  formData: FormData,
): Promise<ActionResult> {
  const session = await getServerAuthSession();
  if (!session?.user?.id) {
    return { success: false, error: "Unauthorized" };
  }

  const id = formData.get("id")?.toString()?.trim();
  if (!id) {
    return { success: false, error: "Application ID is missing." };
  }

  const parsed = parseApplicationFormData(formData);
  if (!parsed.success) {
    return {
      success: false,
      error: "Please fix the highlighted fields.",
      fieldErrors: formatZodFieldErrors(parsed.error),
    };
  }

  const sanitizedUrl = ensureUrlProtocol(parsed.data.url);
  if (parsed.data.url && !sanitizedUrl) {
    return {
      success: false,
      error: "Please enter a valid http(s) job link.",
      fieldErrors: { url: ["Please enter a valid http(s) URL."] },
    };
  }

  const resumeFileValue = formData.get("resumeFile");
  const resumeFile =
    resumeFileValue instanceof File && resumeFileValue.size > 0
      ? resumeFileValue
      : null;

  const resumeError = validateResumeFile(resumeFile);
  if (resumeError) {
    return { success: false, error: resumeError };
  }

  const existingApplication = await prisma.application.findFirst({
    where: { id, UserId: session.user.id },
  });

  if (!existingApplication) {
    return {
      success: false,
      error: "Application not found or permission denied.",
    };
  }

  let newResumeBlobUrl: string | undefined;
  if (resumeFile) {
    try {
      newResumeBlobUrl = await uploadResumeBlob(resumeFile);
    } catch (uploadError) {
      console.error("Failed to upload resume - Blob Error:", uploadError);
      return { success: false, error: "Failed to upload resume." };
    }
  }

  try {
    const updateData: Prisma.ApplicationUpdateInput = {
      company: parsed.data.company,
      position: parsed.data.position,
      status: parsed.data.status,
      url: sanitizedUrl,
      appliedAt: parsed.data.appliedAt,
      location: parsed.data.location,
      notes: parsed.data.notes || null,
      resumeUrl:
        newResumeBlobUrl !== undefined
          ? newResumeBlobUrl
          : existingApplication.resumeUrl,
      jobSource: parsed.data.jobSource || null,
      salary: parsed.data.salary,
      interviewDate:
        parsed.data.status === "Interview" ? parsed.data.interviewDate : null,
    };

    if (existingApplication.status !== parsed.data.status) {
      updateData.lastStatusChangeDate = new Date();
    }

    await prisma.application.update({
      where: { id: existingApplication.id },
      data: updateData,
    });

    if (existingApplication.status !== parsed.data.status) {
      await recordStatusTransition(
        existingApplication.id,
        existingApplication.status,
        parsed.data.status,
      );
    }

    if (newResumeBlobUrl && existingApplication.resumeUrl) {
      await safeDeleteBlob(existingApplication.resumeUrl);
    }
  } catch (dbError) {
    console.error("Database error during update:", dbError);
    await safeDeleteBlob(newResumeBlobUrl);
    return { success: false, error: "Database error during update." };
  }

  revalidateApplicationViews(session.user.id);
  return { success: true, message: "Application updated successfully!" };
}

export async function deleteApplication(
  id: string,
): Promise<{ success: boolean; error?: string }> {
  const session = await getServerAuthSession();
  if (!session?.user?.id) {
    return { success: false, error: "Unauthorized" };
  }

  try {
    const application = await prisma.application.findFirst({
      where: { id, UserId: session.user.id },
    });
    if (!application) {
      return {
        success: false,
        error: "Application not found or permission denied.",
      };
    }

    await prisma.application.delete({ where: { id: application.id } });
    await safeDeleteBlob(application.resumeUrl);
    revalidateApplicationViews(session.user.id);
    return { success: true };
  } catch (dbError) {
    console.error("Database error during delete:", dbError);
    return { success: false, error: "Database error during delete." };
  }
}

export async function removeResume(
  id: string,
): Promise<{ success: boolean; error?: string }> {
  const session = await getServerAuthSession();
  if (!session?.user?.id) {
    return { success: false, error: "Unauthorized" };
  }

  try {
    const application = await prisma.application.findFirst({
      where: { id, UserId: session.user.id },
    });
    if (!application) {
      return {
        success: false,
        error: "Application not found or permission denied.",
      };
    }

    await prisma.application.update({
      where: { id: application.id },
      data: { resumeUrl: null },
    });
    await safeDeleteBlob(application.resumeUrl);
    revalidateApplicationViews(session.user.id);
    return { success: true };
  } catch (dbError) {
    console.error("Database error during removeResume:", dbError);
    return { success: false, error: "Database error during resume removal." };
  }
}

export async function updateApplicationStatus(
  id: string,
  status: ApplicationStatus,
): Promise<{ success: boolean; error?: string }> {
  const session = await getServerAuthSession();
  if (!session?.user?.id) {
    return { success: false, error: "Unauthorized" };
  }

  const parsedStatus = applicationStatusSchema.safeParse(status);
  if (!parsedStatus.success) {
    return { success: false, error: "Invalid application status." };
  }

  try {
    const existing = await prisma.application.findFirst({
      where: { id, UserId: session.user.id },
      select: { id: true, status: true },
    });

    if (!existing) {
      return {
        success: false,
        error: "Application not found or permission denied.",
      };
    }

    await prisma.application.update({
      where: { id: existing.id },
      data: { status: parsedStatus.data, lastStatusChangeDate: new Date() },
    });
    await recordStatusTransition(
      existing.id,
      existing.status,
      parsedStatus.data,
    );

    revalidateApplicationViews(session.user.id);
    return { success: true };
  } catch (dbError) {
    console.error("Database error during update:", dbError);
    return { success: false, error: "Database error during update." };
  }
}

export async function toggleApplicationPin(
  id: string,
): Promise<{ success: boolean; pinned?: boolean; error?: string }> {
  const session = await getServerAuthSession();
  if (!session?.user?.id) {
    return { success: false, error: "Unauthorized" };
  }

  try {
    const application = await prisma.application.findFirst({
      where: { id, UserId: session.user.id },
      select: { id: true, pinned: true },
    });
    if (!application) {
      return {
        success: false,
        error: "Application not found or permission denied.",
      };
    }

    const nextPinned = !application.pinned;
    await prisma.application.update({
      where: { id: application.id },
      data: { pinned: nextPinned },
    });
    revalidateApplicationViews(session.user.id);
    return { success: true, pinned: nextPinned };
  } catch (dbError) {
    console.error("Database error during pin toggle:", dbError);
    return { success: false, error: "Database error during update." };
  }
}

export async function resetLastStatusChangeDate(
  id: string,
): Promise<{ success: boolean; error?: string }> {
  const session = await getServerAuthSession();
  if (!session?.user?.id) {
    return { success: false, error: "Unauthorized" };
  }

  try {
    const result = await prisma.application.updateMany({
      where: { id, UserId: session.user.id },
      data: { lastStatusChangeDate: new Date() },
    });

    if (result.count === 0) {
      return {
        success: false,
        error: "Application not found or permission denied.",
      };
    }

    revalidateApplicationViews(session.user.id);
    return { success: true };
  } catch (dbError) {
    console.error("Database error during resetLastStatusChangeDate:", dbError);
    return {
      success: false,
      error: "Database error during status date reset.",
    };
  }
}

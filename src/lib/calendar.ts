"use client";
import { Application as PrismaApplication } from "@prisma/client";
import type { Session } from "next-auth";
import { toast } from "sonner";
import { getUserTimeZone } from "./time.utils";

export const addInterviewToCalendar = async (
  application: PrismaApplication,
  session: Session | null,
) => {
  if (!session) {
    toast.error("You need to be logged in to add to calendar.");
    return;
  }

  if (application.status !== "Interview" || !application.interviewDate) {
    toast.error("Only interviews with a set date can be added to calendar.");
    return;
  }

  const startDate = new Date(application.interviewDate);
  const endDate = new Date(startDate.getTime() + 60 * 60 * 1000);

  try {
    const response = await fetch("/api/reminders", {
      method: "POST",
      headers: {
        "Content-Type": "application/json",
      },
      body: JSON.stringify({
        summary: `Interview - ${application.company} - ${application.position}`,
        description: `Interview for ${application.position} at ${application.company}.\nURL: ${application.url || "N/A"}`,
        startDateTime: startDate.toISOString(),
        endDateTime: endDate.toISOString(),
        timeZone: getUserTimeZone(),
      }),
    });

    if (response.ok) {
      toast.success("Interview added to Google Calendar!");
    } else {
      const contentType = response.headers.get("content-type") ?? "";
      let message = "Failed to add to Google Calendar.";
      if (contentType.includes("application/json")) {
        const errorData = (await response.json()) as {
          message?: string;
          error?: string;
        };
        message = errorData.message || errorData.error || message;
      } else {
        const text = await response.text();
        if (text) message = text;
      }
      toast.error(message);
    }
  } catch (error) {
    console.error("Error adding to calendar:", error);
    toast.error("An unexpected error occurred.");
  }
};

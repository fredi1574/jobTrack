"use client";

import { updateApplication } from "@/app/actions/application";
import { type CurrencyCode } from "@/lib/currency";
import { ActionResult } from "@/types/actions";
import { Application as PrismaApplication } from "@prisma/client";
import { BadgeCheck, Save } from "lucide-react";
import { useRouter } from "next/navigation";
import {
  startTransition,
  useActionState,
  useEffect,
  useRef,
  useState,
} from "react";
import { toast } from "sonner";
import ApplicationFormFields from "./ApplicationFormFields";
import {
  type ApplicationFormValues,
  buildApplicationFormData,
  toLocalDateTimeInput,
  toUtcDateInput,
} from "./applicationFormUtils";
import { CancelButton, SubmitButton } from "./FormButtons";

const initialEditState: ActionResult = {
  message: undefined,
  error: undefined,
  fieldErrors: undefined,
  success: false,
};

interface EditApplicationFormProps {
  applicationData: PrismaApplication;
  onClose?: () => void;
  currency?: CurrencyCode;
}

function toFormValues(app: PrismaApplication): ApplicationFormValues {
  return {
    company: app.company,
    position: app.position,
    location: app.location,
    url: app.url || "",
    appliedAt: toUtcDateInput(app.appliedAt),
    jobSource: app.jobSource ?? "",
    salary: app.salary != null ? String(app.salary) : "",
    status: app.status,
    notes: app.notes ?? "",
    interviewDate: toLocalDateTimeInput(app.interviewDate),
  };
}

export default function EditApplicationForm({
  applicationData,
  onClose,
  currency = "ILS",
}: EditApplicationFormProps): React.ReactElement {
  const [state, formAction, isPending] = useActionState(
    updateApplication,
    initialEditState,
  );
  const router = useRouter();
  const onCloseRef = useRef(onClose);
  onCloseRef.current = onClose;

  const [values, setValues] = useState<ApplicationFormValues>(() =>
    toFormValues(applicationData),
  );
  const [resumeFile, setResumeFile] = useState<File | null>(null);

  useEffect(() => {
    setValues(toFormValues(applicationData));
    setResumeFile(null);
  }, [applicationData]);

  useEffect(() => {
    if (state?.success) {
      onCloseRef.current?.();
      router.refresh();
      toast.info("Application updated successfully!", {
        icon: <span>✏️</span>,
      });
    } else if (state?.error && !state.fieldErrors) {
      toast.error(state.error);
    }
  }, [state, router]);

  const handleFieldChange = <K extends keyof ApplicationFormValues>(
    field: K,
    value: ApplicationFormValues[K],
  ) => {
    setValues((prev) => ({ ...prev, [field]: value }));
  };

  const handleSubmit = (e: React.FormEvent<HTMLFormElement>) => {
    e.preventDefault();
    const payload = buildApplicationFormData(
      values,
      resumeFile,
      applicationData.id,
    );
    startTransition(() => {
      formAction(payload);
    });
  };

  return (
    <form onSubmit={handleSubmit} className="space-y-6 pt-4">
      {state?.error && !state.fieldErrors && (
        <div className="rounded-md bg-red-50 p-3 text-sm text-red-600 dark:bg-red-900/20 dark:text-red-400">
          {state.error}
        </div>
      )}

      <ApplicationFormFields
        values={values}
        onChange={handleFieldChange}
        onFileChange={setResumeFile}
        fieldErrors={state?.fieldErrors}
        currency={currency}
        currentResumeUrl={applicationData.resumeUrl}
        statusIcon={
          <BadgeCheck className="h-4 w-4 text-gray-500 dark:text-gray-400" />
        }
      />

      <div className="flex flex-col-reverse gap-2 border-t pt-4 sm:flex-row sm:justify-end">
        <CancelButton />
        <SubmitButton
          text="Save Changes"
          pendingText="Updating..."
          icon={<Save className="h-4 w-4" />}
          isPending={isPending}
        />
      </div>
    </form>
  );
}

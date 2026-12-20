"use client";

import { createApplication } from "@/app/actions/application";
import { type CurrencyCode } from "@/lib/currency";
import { ActionResult } from "@/types/actions";
import { Application } from "@prisma/client";
import { CirclePlus } from "lucide-react";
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
  getTodayLocalDate,
} from "./applicationFormUtils";
import { CancelButton, SubmitButton } from "./FormButtons";
import QuickUrlExtractor from "./QuickUrlExtractor";

const initialState: ActionResult = {
  success: false,
};

interface AddApplicationFormProps {
  onSuccess?: () => void;
  initialData?: Partial<Application> | null;
  currency?: CurrencyCode;
}

export default function AddApplicationForm({
  onSuccess,
  initialData,
  currency = "ILS",
}: AddApplicationFormProps) {
  const [state, formAction, isPending] = useActionState(
    createApplication,
    initialState,
  );
  const onSuccessRef = useRef(onSuccess);
  onSuccessRef.current = onSuccess;

  const [values, setValues] = useState<ApplicationFormValues>(() => ({
    company: initialData?.company || "",
    position: initialData?.position || "",
    location: initialData?.location || "",
    url: initialData?.url || "",
    appliedAt: getTodayLocalDate(),
    jobSource: initialData?.jobSource || "",
    salary: initialData?.salary?.toString() || "",
    status: "Applied",
    notes: initialData?.notes || "",
    interviewDate: "",
  }));
  const [resumeFile, setResumeFile] = useState<File | null>(null);

  useEffect(() => {
    if (state.success) {
      toast.success("Application added successfully!", {
        icon: <span>➕</span>,
      });
      onSuccessRef.current?.();
    } else if (state.error && !state.fieldErrors) {
      toast.error(state.error);
    }
  }, [state]);

  const handleFieldChange = <K extends keyof ApplicationFormValues>(
    field: K,
    value: ApplicationFormValues[K],
  ) => {
    setValues((prev) => ({ ...prev, [field]: value }));
  };

  const handleExtracted = (partial: Partial<ApplicationFormValues>) => {
    setValues((prev) => ({
      ...prev,
      company: partial.company || prev.company,
      position: partial.position || prev.position,
      location: partial.location || prev.location,
      salary: partial.salary || prev.salary,
      jobSource: partial.jobSource || prev.jobSource,
      url: partial.url || prev.url,
      notes: partial.notes || prev.notes,
    }));
  };

  const handleSubmit = (e: React.FormEvent<HTMLFormElement>) => {
    e.preventDefault();
    const payload = buildApplicationFormData(values, resumeFile);
    startTransition(() => {
      formAction(payload);
    });
  };

  return (
    <form
      onSubmit={handleSubmit}
      className="mx-auto w-full space-y-6 pt-4 md:max-w-3xl lg:max-w-4xl"
    >
      {state.error && !state.fieldErrors && (
        <div className="rounded-md bg-red-50 p-3 text-sm text-red-600 dark:bg-red-900/20 dark:text-red-400">
          {state.error}
        </div>
      )}

      <QuickUrlExtractor onExtracted={handleExtracted} />

      <ApplicationFormFields
        values={values}
        onChange={handleFieldChange}
        onFileChange={setResumeFile}
        fieldErrors={state.fieldErrors}
        currency={currency}
      />

      <div className="flex flex-col-reverse gap-2 border-t pt-4 sm:flex-row sm:justify-end">
        <CancelButton />
        <SubmitButton
          text="Add Application"
          pendingText="Adding..."
          icon={<CirclePlus className="h-4 w-4" />}
          isPending={isPending}
        />
      </div>
    </form>
  );
}

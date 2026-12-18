"use client";
import { createApplication } from "@/app/actions/application";
import { CURRENCY_META, type CurrencyCode } from "@/lib/currency";
import { ActionResult } from "@/types/actions";
import { Application } from "@prisma/client";
import {
  BadgeX,
  Bookmark,
  Briefcase,
  Calendar,
  CircleCheck,
  CirclePlus,
  ClipboardList,
  FileText,
  Globe,
  Handshake,
  LinkIcon,
  Loader2,
  MailCheck,
  MapPin,
  MessageSquare,
  MessagesSquare,
  Sparkles,
} from "lucide-react";
import { startTransition, useActionState, useEffect, useRef, useState } from "react";
import { toast } from "sonner";
import { Button } from "../ui/button";
import FormField from "../ui/FormField";
import { Input } from "../ui/input";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "../ui/select";
import { Textarea } from "../ui/textarea";
import FileUploadDropzone from "./FileUploadDropzone";
import { CancelButton, SubmitButton } from "./FormButtons";

interface ApplicationFormData {
  company: string;
  position: string;
  location: string;
  url: string;
  appliedAt: string;
  jobSource: string;
  salary: string;
  notes: string;
  interviewDate: string;
}

function getTodayLocalDate(): string {
  const now = new Date();
  const year = now.getFullYear();
  const month = String(now.getMonth() + 1).padStart(2, "0");
  const day = String(now.getDate()).padStart(2, "0");
  return `${year}-${month}-${day}`;
}

function localDateTimeToUtcIso(value: string): string {
  if (!value.trim()) return "";
  const parsed = new Date(value);
  return Number.isNaN(parsed.getTime()) ? value : parsed.toISOString();
}

const initialFormData: ApplicationFormData = {
  company: "",
  position: "",
  location: "",
  url: "",
  appliedAt: "",
  jobSource: "",
  salary: "",
  notes: "",
  interviewDate: "",
};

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

  const [formData, setFormData] = useState<ApplicationFormData>(() => ({
    company: initialData?.company || initialFormData.company,
    position: initialData?.position || initialFormData.position,
    location: initialData?.location || initialFormData.location,
    url: initialData?.url || initialFormData.url,
    appliedAt: getTodayLocalDate(),
    jobSource: initialData?.jobSource || initialFormData.jobSource,
    salary: initialData?.salary?.toString() || initialFormData.salary,
    notes: initialData?.notes || initialFormData.notes,
    interviewDate: "",
  }));
  const [selectedStatus, setSelectedStatus] = useState<string>("Applied");
  const [resumeFile, setResumeFile] = useState<File | null>(null);
  const [quickUrl, setQuickUrl] = useState("");
  const [isExtracting, setIsExtracting] = useState(false);

  const handleExtractUrl = async () => {
    const trimmed = quickUrl.trim();
    if (!trimmed) {
      toast.error("Paste a job URL first.");
      return;
    }
    setIsExtracting(true);
    try {
      const res = await fetch("/api/applications/extract-url", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ url: trimmed }),
      });
      const payload = await res.json();
      if (!res.ok) {
        toast.error(payload.error || "Could not extract details from URL.");
        return;
      }
      const d = payload.data || {};
      setFormData((prev) => ({
        ...prev,
        company: d.company || prev.company,
        position: d.position || prev.position,
        location: d.location || prev.location,
        salary: d.salary || prev.salary,
        jobSource: d.jobSource || prev.jobSource,
        url: d.url || trimmed,
        notes: d.notes || prev.notes,
      }));
      toast.success(
        payload.usedAi
          ? "Job details extracted with Gemini!"
          : "Job details extracted from page metadata.",
      );
    } catch {
      toast.error("Failed to extract job details.");
    } finally {
      setIsExtracting(false);
    }
  };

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

  const handleChange = (
    e: React.ChangeEvent<HTMLInputElement | HTMLTextAreaElement>,
  ) => {
    const { name, value } = e.target;
    setFormData((prev) => ({ ...prev, [name]: value }));
  };

  const handleSubmit = (e: React.FormEvent<HTMLFormElement>) => {
    e.preventDefault();
    const payload = new FormData();
    payload.set("company", formData.company);
    payload.set("position", formData.position);
    payload.set("location", formData.location);
    payload.set("url", formData.url);
    payload.set("appliedAt", formData.appliedAt);
    payload.set("jobSource", formData.jobSource);
    payload.set("salary", formData.salary);
    payload.set("status", selectedStatus);
    payload.set("notes", formData.notes);
    payload.set(
      "interviewDate",
      selectedStatus === "Interview"
        ? localDateTimeToUtcIso(formData.interviewDate)
        : "",
    );
    if (resumeFile) {
      payload.set("resumeFile", resumeFile);
    }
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

      {/* Paste-URL Quick Add */}
      <div className="border-border/80 bg-muted/40 rounded-xl border p-3.5">
        <div className="mb-2 flex items-center gap-1.5 text-xs font-medium text-slate-700 dark:text-slate-200">
          <Sparkles className="h-3.5 w-3.5 text-blue-600 dark:text-blue-400" />
          Quick Fill from Job URL
          <span className="text-muted-foreground font-normal">
            (LinkedIn, Greenhouse, Lever, Ashby…)
          </span>
        </div>
        <div className="flex flex-col gap-2 sm:flex-row">
          <Input
            type="url"
            value={quickUrl}
            onChange={(e) => setQuickUrl(e.target.value)}
            onKeyDown={(e) => {
              if (e.key === "Enter") {
                e.preventDefault();
                void handleExtractUrl();
              }
            }}
            placeholder="https://boards.greenhouse.io/company/jobs/..."
            disabled={isExtracting}
            className="h-9 flex-1 bg-white text-sm dark:bg-slate-900"
          />
          <Button
            type="button"
            variant="secondary"
            size="sm"
            onClick={handleExtractUrl}
            disabled={isExtracting || !quickUrl.trim()}
            className="h-9 shrink-0 cursor-pointer gap-1.5"
          >
            {isExtracting ? (
              <>
                <Loader2 className="h-3.5 w-3.5 animate-spin" />
                Extracting…
              </>
            ) : (
              <>
                <Sparkles className="h-3.5 w-3.5" />
                Auto-fill
              </>
            )}
          </Button>
        </div>
      </div>

      <div className="grid grid-cols-1 gap-6 md:grid-cols-2">
        <FormField
          id="company"
          name="company"
          label="Company Name *"
          icon={
            <Briefcase className="h-4 w-4 text-gray-500 dark:text-gray-400" />
          }
          errorMessage={state.fieldErrors?.company?.join(", ")}
        >
          <Input
            type="text"
            id="company"
            name="company"
            required
            placeholder="e.g. Google"
            value={formData.company}
            onChange={handleChange}
            className="border-gray-300 focus:border-sky-500 focus:ring-sky-500 dark:border-gray-700"
          />
        </FormField>

        <FormField
          id="position"
          name="position"
          label="Position / Job Title *"
          icon={
            <FileText className="h-4 w-4 text-gray-500 dark:text-gray-400" />
          }
          errorMessage={state.fieldErrors?.position?.join(", ")}
        >
          <Input
            type="text"
            id="position"
            name="position"
            required
            placeholder="e.g. Frontend Developer"
            value={formData.position}
            onChange={handleChange}
            className="border-gray-300 focus:border-sky-500 focus:ring-sky-500 dark:border-gray-700"
          />
        </FormField>

        <FormField
          id="location"
          name="location"
          label="Location *"
          icon={<MapPin className="h-4 w-4 text-gray-500 dark:text-gray-400" />}
          errorMessage={state.fieldErrors?.location?.join(", ")}
        >
          <Input
            type="text"
            id="location"
            name="location"
            required
            placeholder="e.g. Tel-Aviv"
            value={formData.location}
            onChange={handleChange}
            className="border-gray-300 focus:border-sky-500 focus:ring-sky-500 dark:border-gray-700"
          />
        </FormField>

        <FormField
          id="url"
          name="url"
          label="Job Link"
          icon={
            <LinkIcon className="h-4 w-4 text-gray-500 dark:text-gray-400" />
          }
          errorMessage={state.fieldErrors?.url?.join(", ")}
        >
          <Input
            type="url"
            id="url"
            name="url"
            placeholder="https://www.example.com/job"
            value={formData.url}
            onChange={handleChange}
            className="border-gray-300 focus:border-sky-500 focus:ring-sky-500 dark:border-gray-700"
          />
        </FormField>

        <FormField
          id="appliedAt"
          name="appliedAt"
          label="Date Applied *"
          icon={
            <Calendar className="h-4 w-4 text-gray-500 dark:text-gray-400" />
          }
          errorMessage={state.fieldErrors?.appliedAt?.join(", ")}
        >
          <Input
            type="date"
            id="appliedAt"
            name="appliedAt"
            required
            value={formData.appliedAt}
            onChange={handleChange}
            className="w-full border-gray-300 focus:border-sky-500 focus:ring-sky-500 sm:w-fit dark:border-gray-700"
          />
        </FormField>

        <FormField
          id="jobSource"
          name="jobSource"
          label="Job Source"
          icon={<Globe className="h-4 w-4 text-gray-500 dark:text-gray-400" />}
          errorMessage={state.fieldErrors?.jobSource?.join(", ")}
        >
          <Input
            type="text"
            id="jobSource"
            name="jobSource"
            placeholder="e.g. LinkedIn, Company Website"
            value={formData.jobSource}
            onChange={handleChange}
            className="border-gray-300 focus:border-sky-500 focus:ring-sky-500 dark:border-gray-700"
          />
        </FormField>

        <FormField
          id="salary"
          name="salary"
          label={`Salary (${currency})`}
          icon={
            <span className="text-gray-500 dark:text-gray-400">
              {CURRENCY_META[currency].symbol}
            </span>
          }
          errorMessage={state.fieldErrors?.salary?.join(", ")}
        >
          <Input
            type="number"
            id="salary"
            name="salary"
            placeholder="e.g. 20000"
            min="1"
            value={formData.salary}
            onChange={handleChange}
            className="border-gray-300 focus:border-sky-500 focus:ring-sky-500 dark:border-gray-700"
          />
        </FormField>
      </div>

      <FileUploadDropzone
        id="resumeFile"
        name="resumeFile"
        label="Resume"
        accept="application/pdf,application/msword,application/vnd.openxmlformats-officedocument.wordprocessingml.document"
        maxSizeMB={5}
        onFileChange={setResumeFile}
      />

      <div className="grid grid-cols-1 gap-6 md:grid-cols-2">
        <FormField
          id="status"
          name="status"
          label="Application Status *"
          icon={
            <CircleCheck className="h-4 w-4 text-gray-500 dark:text-gray-400" />
          }
          errorMessage={state.fieldErrors?.status?.join(", ")}
        >
          <Select
            name="status"
            required
            value={selectedStatus}
            onValueChange={setSelectedStatus}
          >
            <SelectTrigger
              id="status"
              className="w-full border-gray-300 focus:border-sky-500 focus:ring-sky-500 dark:border-gray-700"
            >
              <SelectValue placeholder="Select status" />
            </SelectTrigger>
            <SelectContent>
              <SelectItem
                className="flex items-center gap-2"
                value="To Apply"
              >
                <Bookmark className="size-4" />
                To Apply
              </SelectItem>
              <SelectItem className="flex items-center gap-2" value="Applied">
                <MailCheck className="size-4" />
                Applied
              </SelectItem>
              <SelectItem
                className="flex items-center gap-2"
                value="Assessment"
              >
                <ClipboardList className="size-4" />
                Assessment
              </SelectItem>
              <SelectItem className="flex items-center gap-2" value="Interview">
                <MessagesSquare className="size-4" />
                Interview
              </SelectItem>
              <SelectItem className="flex items-center gap-2" value="Offer">
                <Handshake className="size-4" />
                Offer
              </SelectItem>
              <SelectItem className="flex items-center gap-2" value="Rejected">
                <BadgeX className="size-4" />
                Rejected
              </SelectItem>
            </SelectContent>
          </Select>
        </FormField>

        {selectedStatus === "Interview" && (
          <FormField
            id="interviewDate"
            name="interviewDate"
            label="Interview Date and Time"
            icon={
              <Calendar className="h-4 w-4 text-gray-500 dark:text-gray-400" />
            }
            errorMessage={state.fieldErrors?.interviewDate?.join(", ")}
          >
            <Input
              type="datetime-local"
              id="interviewDate"
              value={formData.interviewDate}
              onChange={(e) =>
                setFormData((prev) => ({
                  ...prev,
                  interviewDate: e.target.value,
                }))
              }
              className="border-gray-300 focus:border-sky-500 focus:ring-sky-500 dark:border-gray-700"
            />
          </FormField>
        )}

        <FormField
          id="notes"
          name="notes"
          label="Notes"
          icon={
            <MessageSquare className="h-4 w-4 text-gray-500 dark:text-gray-400" />
          }
          errorMessage={state.fieldErrors?.notes?.join(", ")}
          className="md:col-span-2"
        >
          <Textarea
            id="notes"
            name="notes"
            rows={4}
            value={formData.notes}
            onChange={handleChange}
            placeholder="Add any relevant details about the application..."
            className="resize-y border-gray-300 focus:border-sky-500 focus:ring-sky-500 dark:border-gray-700"
          />
        </FormField>
      </div>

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

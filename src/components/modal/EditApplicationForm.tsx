"use client";
import { updateApplication } from "@/app/actions/application";
import { CURRENCY_META, type CurrencyCode } from "@/lib/currency";
import { ActionResult } from "@/types/actions";
import { Application as PrismaApplication } from "@prisma/client";
import {
  BadgeCheck,
  BadgeX,
  Bookmark,
  Briefcase,
  Calendar,
  ClipboardList,
  FileText,
  Globe,
  Handshake,
  LinkIcon,
  MailCheck,
  MapPin,
  MessageSquare,
  MessagesSquare,
  Save,
} from "lucide-react";
import { useRouter } from "next/navigation";
import {
  startTransition,
  useActionState,
  useEffect,
  useRef,
  useState,
} from "react";
import { toast } from "sonner";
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

function toLocalDateTimeInput(dateValue: Date | string | null): string {
  if (!dateValue) return "";
  const d = new Date(dateValue);
  if (Number.isNaN(d.getTime())) return "";
  const year = d.getFullYear();
  const month = String(d.getMonth() + 1).padStart(2, "0");
  const day = String(d.getDate()).padStart(2, "0");
  const hours = String(d.getHours()).padStart(2, "0");
  const minutes = String(d.getMinutes()).padStart(2, "0");
  return `${year}-${month}-${day}T${hours}:${minutes}`;
}

function localDateTimeToUtcIso(value: string): string {
  if (!value.trim()) return "";
  const parsed = new Date(value);
  return Number.isNaN(parsed.getTime()) ? value : parsed.toISOString();
}

function toUtcDateInput(dateValue: Date | string | null): string {
  if (!dateValue) return "";
  const d = new Date(dateValue);
  if (Number.isNaN(d.getTime())) return "";
  return d.toISOString().split("T")[0];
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

  const [company, setCompany] = useState(applicationData.company);
  const [position, setPosition] = useState(applicationData.position);
  const [location, setLocation] = useState(applicationData.location);
  const [url, setUrl] = useState(applicationData.url || "");
  const [appliedAt, setAppliedAt] = useState(() =>
    toUtcDateInput(applicationData.appliedAt),
  );
  const [jobSource, setJobSource] = useState(applicationData.jobSource ?? "");
  const [salary, setSalary] = useState(
    applicationData.salary != null ? String(applicationData.salary) : "",
  );
  const [notes, setNotes] = useState(applicationData.notes ?? "");
  const [selectedStatus, setSelectedStatus] = useState<string>(
    applicationData.status,
  );
  const [interviewDate, setInterviewDate] = useState<string>(() =>
    toLocalDateTimeInput(applicationData.interviewDate),
  );
  const [resumeFile, setResumeFile] = useState<File | null>(null);

  useEffect(() => {
    setCompany(applicationData.company);
    setPosition(applicationData.position);
    setLocation(applicationData.location);
    setUrl(applicationData.url || "");
    setAppliedAt(toUtcDateInput(applicationData.appliedAt));
    setJobSource(applicationData.jobSource ?? "");
    setSalary(
      applicationData.salary != null ? String(applicationData.salary) : "",
    );
    setNotes(applicationData.notes ?? "");
    setSelectedStatus(applicationData.status);
    setInterviewDate(toLocalDateTimeInput(applicationData.interviewDate));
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

  const handleSubmit = (e: React.FormEvent<HTMLFormElement>) => {
    e.preventDefault();
    const payload = new FormData();
    payload.set("id", applicationData.id);
    payload.set("company", company);
    payload.set("position", position);
    payload.set("location", location);
    payload.set("url", url);
    payload.set("appliedAt", appliedAt);
    payload.set("jobSource", jobSource);
    payload.set("salary", salary);
    payload.set("status", selectedStatus);
    payload.set("notes", notes);
    payload.set(
      "interviewDate",
      selectedStatus === "Interview"
        ? localDateTimeToUtcIso(interviewDate)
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
    <form onSubmit={handleSubmit} className="space-y-6 pt-4">
      {state?.error && !state.fieldErrors && (
        <div className="rounded-md bg-red-50 p-3 text-sm text-red-600 dark:bg-red-900/20 dark:text-red-400">
          {state.error}
        </div>
      )}

      <div className="grid grid-cols-1 gap-6 md:grid-cols-2">
        <FormField
          id="company"
          name="company"
          label="Company Name *"
          icon={
            <Briefcase className="h-4 w-4 text-gray-500 dark:text-gray-400" />
          }
          errorMessage={state?.fieldErrors?.company?.join(", ")}
        >
          <Input
            type="text"
            id="company"
            name="company"
            required
            value={company}
            onChange={(e) => setCompany(e.target.value)}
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
          errorMessage={state?.fieldErrors?.position?.join(", ")}
        >
          <Input
            type="text"
            id="position"
            name="position"
            required
            value={position}
            onChange={(e) => setPosition(e.target.value)}
            className="border-gray-300 focus:border-sky-500 focus:ring-sky-500 dark:border-gray-700"
          />
        </FormField>

        <FormField
          id="location"
          name="location"
          label="Location *"
          icon={<MapPin className="h-4 w-4 text-gray-500 dark:text-gray-400" />}
          errorMessage={state?.fieldErrors?.location?.join(", ")}
        >
          <Input
            type="text"
            id="location"
            name="location"
            required
            value={location}
            onChange={(e) => setLocation(e.target.value)}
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
          errorMessage={state?.fieldErrors?.url?.join(", ")}
        >
          <Input
            type="url"
            id="url"
            name="url"
            value={url}
            onChange={(e) => setUrl(e.target.value)}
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
          errorMessage={state?.fieldErrors?.appliedAt?.join(", ")}
        >
          <Input
            type="date"
            id="appliedAt"
            name="appliedAt"
            required
            value={appliedAt}
            onChange={(e) => setAppliedAt(e.target.value)}
            className="w-full border-gray-300 focus:border-sky-500 focus:ring-sky-500 sm:w-fit dark:border-gray-700"
          />
        </FormField>

        <FormField
          id="jobSource"
          name="jobSource"
          label="Job Source"
          icon={<Globe className="h-4 w-4 text-gray-500 dark:text-gray-400" />}
          errorMessage={state?.fieldErrors?.jobSource?.join(", ")}
        >
          <Input
            type="text"
            id="jobSource"
            name="jobSource"
            value={jobSource}
            onChange={(e) => setJobSource(e.target.value)}
            placeholder="e.g. LinkedIn, Company Website"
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
          errorMessage={state?.fieldErrors?.salary?.join(", ")}
        >
          <Input
            type="number"
            id="salary"
            name="salary"
            min="1"
            value={salary}
            onChange={(e) => setSalary(e.target.value)}
            placeholder="e.g. 20000"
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
        currentFileUrl={applicationData.resumeUrl}
        currentFileName="View current resume"
        onFileChange={setResumeFile}
      />

      <div className="grid grid-cols-1 gap-6 md:grid-cols-2">
        <FormField
          id="status"
          name="status"
          label="Application Status *"
          icon={
            <BadgeCheck className="h-4 w-4 text-gray-500 dark:text-gray-400" />
          }
          errorMessage={state?.fieldErrors?.status?.join(", ")}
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
            errorMessage={state?.fieldErrors?.interviewDate?.join(", ")}
          >
            <Input
              type="datetime-local"
              id="interviewDate"
              value={interviewDate}
              onChange={(e) => setInterviewDate(e.target.value)}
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
          errorMessage={state?.fieldErrors?.notes?.join(", ")}
          className="md:col-span-2"
        >
          <Textarea
            id="notes"
            name="notes"
            rows={4}
            value={notes}
            onChange={(e) => setNotes(e.target.value)}
            className="resize-y border-gray-300 focus:border-sky-500 focus:ring-sky-500 dark:border-gray-700"
          />
        </FormField>
      </div>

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

"use client";

import { CURRENCY_META, type CurrencyCode } from "@/lib/currency";
import {
  BadgeX,
  Bookmark,
  Briefcase,
  Calendar,
  CircleCheck,
  ClipboardList,
  FileText,
  Globe,
  Handshake,
  LinkIcon,
  MailCheck,
  MapPin,
  MessageSquare,
  MessagesSquare,
} from "lucide-react";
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
import { type ApplicationFormValues } from "./applicationFormUtils";
import FileUploadDropzone from "./FileUploadDropzone";

const INPUT_CLASS =
  "border-gray-300 focus:border-sky-500 focus:ring-sky-500 dark:border-gray-700";

const STATUS_OPTIONS = [
  { value: "To Apply", label: "To Apply", Icon: Bookmark },
  { value: "Applied", label: "Applied", Icon: MailCheck },
  { value: "Assessment", label: "Assessment", Icon: ClipboardList },
  { value: "Interview", label: "Interview", Icon: MessagesSquare },
  { value: "Offer", label: "Offer", Icon: Handshake },
  { value: "Rejected", label: "Rejected", Icon: BadgeX },
] as const;

interface ApplicationFormFieldsProps {
  values: ApplicationFormValues;
  onChange: <K extends keyof ApplicationFormValues>(
    field: K,
    value: ApplicationFormValues[K],
  ) => void;
  onFileChange: (file: File | null) => void;
  fieldErrors?: Record<string, string[] | undefined>;
  currency?: CurrencyCode;
  currentResumeUrl?: string | null;
  statusIcon?: React.ReactNode;
}

export default function ApplicationFormFields({
  values,
  onChange,
  onFileChange,
  fieldErrors,
  currency = "ILS",
  currentResumeUrl,
  statusIcon,
}: ApplicationFormFieldsProps) {
  return (
    <>
      <div className="grid grid-cols-1 gap-6 md:grid-cols-2">
        <FormField
          id="company"
          name="company"
          label="Company Name *"
          icon={
            <Briefcase className="h-4 w-4 text-gray-500 dark:text-gray-400" />
          }
          errorMessage={fieldErrors?.company?.join(", ")}
        >
          <Input
            type="text"
            id="company"
            name="company"
            required
            placeholder="e.g. Google"
            value={values.company}
            onChange={(e) => onChange("company", e.target.value)}
            className={INPUT_CLASS}
          />
        </FormField>

        <FormField
          id="position"
          name="position"
          label="Position / Job Title *"
          icon={
            <FileText className="h-4 w-4 text-gray-500 dark:text-gray-400" />
          }
          errorMessage={fieldErrors?.position?.join(", ")}
        >
          <Input
            type="text"
            id="position"
            name="position"
            required
            placeholder="e.g. Frontend Developer"
            value={values.position}
            onChange={(e) => onChange("position", e.target.value)}
            className={INPUT_CLASS}
          />
        </FormField>

        <FormField
          id="location"
          name="location"
          label="Location *"
          icon={<MapPin className="h-4 w-4 text-gray-500 dark:text-gray-400" />}
          errorMessage={fieldErrors?.location?.join(", ")}
        >
          <Input
            type="text"
            id="location"
            name="location"
            required
            placeholder="e.g. Tel-Aviv"
            value={values.location}
            onChange={(e) => onChange("location", e.target.value)}
            className={INPUT_CLASS}
          />
        </FormField>

        <FormField
          id="url"
          name="url"
          label="Job Link"
          icon={
            <LinkIcon className="h-4 w-4 text-gray-500 dark:text-gray-400" />
          }
          errorMessage={fieldErrors?.url?.join(", ")}
        >
          <Input
            type="url"
            id="url"
            name="url"
            placeholder="https://www.example.com/job"
            value={values.url}
            onChange={(e) => onChange("url", e.target.value)}
            className={INPUT_CLASS}
          />
        </FormField>

        <FormField
          id="appliedAt"
          name="appliedAt"
          label="Date Applied *"
          icon={
            <Calendar className="h-4 w-4 text-gray-500 dark:text-gray-400" />
          }
          errorMessage={fieldErrors?.appliedAt?.join(", ")}
        >
          <Input
            type="date"
            id="appliedAt"
            name="appliedAt"
            required
            value={values.appliedAt}
            onChange={(e) => onChange("appliedAt", e.target.value)}
            className={`w-full sm:w-fit ${INPUT_CLASS}`}
          />
        </FormField>

        <FormField
          id="jobSource"
          name="jobSource"
          label="Job Source"
          icon={<Globe className="h-4 w-4 text-gray-500 dark:text-gray-400" />}
          errorMessage={fieldErrors?.jobSource?.join(", ")}
        >
          <Input
            type="text"
            id="jobSource"
            name="jobSource"
            placeholder="e.g. LinkedIn, Company Website"
            value={values.jobSource}
            onChange={(e) => onChange("jobSource", e.target.value)}
            className={INPUT_CLASS}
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
          errorMessage={fieldErrors?.salary?.join(", ")}
        >
          <Input
            type="number"
            id="salary"
            name="salary"
            placeholder="e.g. 20000"
            min="1"
            value={values.salary}
            onChange={(e) => onChange("salary", e.target.value)}
            className={INPUT_CLASS}
          />
        </FormField>
      </div>

      <FileUploadDropzone
        id="resumeFile"
        name="resumeFile"
        label="Resume"
        accept="application/pdf,application/msword,application/vnd.openxmlformats-officedocument.wordprocessingml.document"
        maxSizeMB={5}
        currentFileUrl={currentResumeUrl}
        currentFileName={currentResumeUrl ? "View current resume" : undefined}
        onFileChange={onFileChange}
      />

      <div className="grid grid-cols-1 gap-6 md:grid-cols-2">
        <FormField
          id="status"
          name="status"
          label="Application Status *"
          icon={
            statusIcon ?? (
              <CircleCheck className="h-4 w-4 text-gray-500 dark:text-gray-400" />
            )
          }
          errorMessage={fieldErrors?.status?.join(", ")}
        >
          <Select
            name="status"
            required
            value={values.status}
            onValueChange={(val) => onChange("status", val)}
          >
            <SelectTrigger id="status" className={`w-full ${INPUT_CLASS}`}>
              <SelectValue placeholder="Select status" />
            </SelectTrigger>
            <SelectContent>
              {STATUS_OPTIONS.map(({ value, label, Icon }) => (
                <SelectItem
                  key={value}
                  className="flex items-center gap-2"
                  value={value}
                >
                  <Icon className="size-4" />
                  {label}
                </SelectItem>
              ))}
            </SelectContent>
          </Select>
        </FormField>

        {values.status === "Interview" && (
          <FormField
            id="interviewDate"
            name="interviewDate"
            label="Interview Date and Time"
            icon={
              <Calendar className="h-4 w-4 text-gray-500 dark:text-gray-400" />
            }
            errorMessage={fieldErrors?.interviewDate?.join(", ")}
          >
            <Input
              type="datetime-local"
              id="interviewDate"
              value={values.interviewDate}
              onChange={(e) => onChange("interviewDate", e.target.value)}
              className={INPUT_CLASS}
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
          errorMessage={fieldErrors?.notes?.join(", ")}
          className="md:col-span-2"
        >
          <Textarea
            id="notes"
            name="notes"
            rows={4}
            value={values.notes}
            onChange={(e) => onChange("notes", e.target.value)}
            placeholder="Add any relevant details about the application..."
            className={`resize-y ${INPUT_CLASS}`}
          />
        </FormField>
      </div>
    </>
  );
}

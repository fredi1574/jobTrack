"use client";

import { updateMasterResumeJson } from "@/app/actions/settings";
import { Button } from "@/components/ui/button";
import { cn } from "@/lib/utils";
import { ChevronDown, FileUp } from "lucide-react";
import Link from "next/link";
import { useState, useTransition } from "react";
import { toast } from "sonner";
import { SettingRow } from "../SettingRow";
import { useSettings } from "../SettingsContext";

export function MasterResumeCard() {
  const {
    masterResumeText,
    setMasterResumeText,
    hasSavedMasterResume,
    setHasSavedMasterResume,
    isGeminiReady,
  } = useSettings();

  const [isParsingPdf, setIsParsingPdf] = useState(false);
  const [isJsonEditorOpen, setIsJsonEditorOpen] = useState(
    !hasSavedMasterResume,
  );
  const [isSavingMasterResume, startSaveMasterResume] = useTransition();

  const handleUploadPdfResume = async (
    e: React.ChangeEvent<HTMLInputElement>,
  ) => {
    const file = e.target.files?.[0];
    e.target.value = "";
    if (!file) return;

    setIsParsingPdf(true);
    try {
      const formData = new FormData();
      formData.append("file", file);
      const res = await fetch("/api/settings/parse-resume", {
        method: "POST",
        body: formData,
      });
      const data = await res.json();
      if (!res.ok) {
        toast.error(data.error || "Failed to parse PDF resume.");
        return;
      }
      setMasterResumeText(JSON.stringify(data.masterResume, null, 2));
      setHasSavedMasterResume(true);
      toast.success("PDF resume parsed with Gemini and saved!");
    } catch {
      toast.error("Failed to upload PDF resume.");
    } finally {
      setIsParsingPdf(false);
    }
  };

  const handleSaveMasterResume = (e: React.FormEvent) => {
    e.preventDefault();
    startSaveMasterResume(async () => {
      const res = await updateMasterResumeJson(masterResumeText);
      if (res.success) {
        const hasContent = Boolean(masterResumeText.trim());
        setHasSavedMasterResume(hasContent);
        toast.success(
          hasContent ? "Master resume JSON saved." : "Master resume cleared.",
        );
      } else {
        toast.error(res.error || "Failed to save master resume.");
      }
    });
  };

  return (
    <SettingRow
      title={
        <span className="inline-flex items-center gap-2">
          Master resume
          <span
            className={cn(
              "inline-flex items-center rounded-full px-2 py-0.5 text-[11px] font-medium",
              hasSavedMasterResume
                ? "bg-emerald-500/12 text-emerald-700 dark:text-emerald-300"
                : "bg-amber-500/12 text-amber-700 dark:text-amber-300",
            )}
          >
            {hasSavedMasterResume ? "Ready" : "Not uploaded"}
          </span>
        </span>
      }
      description="Upload a PDF resume to auto-extract structured JSON using your Gemini key."
    >
      <div className="flex flex-wrap items-center gap-3">
        <label
          className={cn(
            "border-border bg-background focus-within:ring-ring inline-flex items-center gap-2 rounded-md border px-3 py-1.5 text-sm font-medium transition-colors focus-within:ring-2",
            isParsingPdf || !isGeminiReady
              ? "cursor-not-allowed opacity-50"
              : "hover:bg-accent hover:text-accent-foreground cursor-pointer",
          )}
        >
          <FileUp className="size-4" />
          {isParsingPdf
            ? "Parsing PDF..."
            : hasSavedMasterResume
              ? "Replace PDF"
              : "Upload PDF"}
          <input
            type="file"
            accept="application/pdf,.pdf"
            className="sr-only"
            disabled={isParsingPdf || !isGeminiReady}
            onChange={handleUploadPdfResume}
          />
        </label>
        {!isGeminiReady && (
          <Link
            href="/settings?section=connections"
            className="text-primary text-xs underline underline-offset-2"
          >
            Add Gemini API key first
          </Link>
        )}
      </div>

      <details
        open={isJsonEditorOpen}
        onToggle={(e) => setIsJsonEditorOpen(e.currentTarget.open)}
        className="group border-border/70 rounded-lg border"
      >
        <summary className="text-muted-foreground hover:text-foreground flex cursor-pointer list-none items-center justify-between px-3 py-2 text-xs font-medium select-none">
          <span>View / edit raw Master Resume JSON</span>
          <ChevronDown className="size-3.5 transition-transform group-open:rotate-180" />
        </summary>
        <form
          onSubmit={handleSaveMasterResume}
          className="border-border/70 space-y-2.5 border-t p-3"
        >
          <textarea
            id="masterResumeJson"
            rows={8}
            placeholder='Upload a PDF above or paste your master-resume.json here (must include "contact.fullName")...'
            value={masterResumeText}
            onChange={(e) => setMasterResumeText(e.target.value)}
            className="border-input bg-background placeholder:text-muted-foreground focus-visible:ring-ring flex w-full rounded-md border px-3 py-2 font-mono text-xs focus-visible:ring-1 focus-visible:outline-none"
          />
          <Button type="submit" size="sm" disabled={isSavingMasterResume}>
            {isSavingMasterResume ? "Saving..." : "Save JSON"}
          </Button>
        </form>
      </details>
    </SettingRow>
  );
}

"use client";

import {
  updateMasterResumeJson,
  updateResumePreferences,
} from "@/app/actions/settings";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import {
  DEFAULT_RESUME_PREFERENCES,
  formatTrackLabel,
  RESUME_TRACKS,
  type ResumePreferences,
  type ResumeTrack,
} from "@/lib/resume-preferences";
import { cn } from "@/lib/utils";
import { ChevronDown, FileUp, RotateCcw } from "lucide-react";
import Link from "next/link";
import { useState, useTransition } from "react";
import { toast } from "sonner";
import { SettingRow } from "./SettingRow";
import { parseCsv } from "./types";

interface ResumeTailoringSectionProps {
  preferences: ResumePreferences;
  masterResumeText: string;
  hasSavedMasterResume: boolean;
  isGeminiReady: boolean;
  onMasterResumeChange: (text: string) => void;
  onSavedMasterResumeChange: (hasSaved: boolean) => void;
  onPreferencesUpdated: (next: ResumePreferences) => void;
}

export function ResumeTailoringSection({
  preferences,
  masterResumeText,
  hasSavedMasterResume,
  isGeminiReady,
  onMasterResumeChange,
  onSavedMasterResumeChange,
  onPreferencesUpdated,
}: ResumeTailoringSectionProps) {
  const [preferredTrack, setPreferredTrack] = useState<ResumeTrack>(
    preferences.preferredTrack,
  );
  const [aiSummaryTailoring, setAiSummaryTailoring] = useState(
    preferences.aiSummaryTailoring,
  );
  const [customHeadline, setCustomHeadline] = useState(
    preferences.customHeadline ?? "",
  );
  const [highlightedSkillsText, setHighlightedSkillsText] = useState(
    preferences.highlightedSkills.join(", "),
  );
  const [tailoringNote, setTailoringNote] = useState(
    preferences.tailoringNote ?? "",
  );
  const [isParsingPdf, setIsParsingPdf] = useState(false);
  const [isJsonEditorOpen, setIsJsonEditorOpen] = useState(
    !hasSavedMasterResume,
  );
  const [isSavingResume, startSaveResume] = useTransition();
  const [isSavingMasterResume, startSaveMasterResume] = useTransition();

  const isResumeReady = hasSavedMasterResume;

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
      onMasterResumeChange(JSON.stringify(data.masterResume, null, 2));
      onSavedMasterResumeChange(true);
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
        onSavedMasterResumeChange(hasContent);
        toast.success(
          hasContent
            ? "Master resume JSON saved."
            : "Master resume cleared.",
        );
      } else {
        toast.error(res.error || "Failed to save master resume.");
      }
    });
  };

  const handleSaveResumePreferences = (e: React.FormEvent) => {
    e.preventDefault();
    startSaveResume(async () => {
      const res = await updateResumePreferences({
        ...preferences,
        preferredTrack,
        aiSummaryTailoring,
        customHeadline: customHeadline.trim() || null,
        highlightedSkills: parseCsv(highlightedSkillsText),
        tailoringNote: tailoringNote.trim() || null,
      });
      if (res.success && res.resumePreferences) {
        setHighlightedSkillsText(
          res.resumePreferences.highlightedSkills.join(", "),
        );
        onPreferencesUpdated(res.resumePreferences);
        toast.success(
          "Resume tailoring preferences saved (synced with Telegram /resume).",
        );
      } else {
        toast.error(res.error || "Failed to save resume preferences.");
      }
    });
  };

  const handleResetResumePreferences = () => {
    startSaveResume(async () => {
      const res = await updateResumePreferences({
        ...preferences,
        preferredTrack: DEFAULT_RESUME_PREFERENCES.preferredTrack,
        aiSummaryTailoring: DEFAULT_RESUME_PREFERENCES.aiSummaryTailoring,
        customHeadline: null,
        highlightedSkills: [],
        tailoringNote: null,
      });
      if (res.success && res.resumePreferences) {
        setPreferredTrack("auto");
        setAiSummaryTailoring(true);
        setCustomHeadline("");
        setHighlightedSkillsText("");
        setTailoringNote("");
        onPreferencesUpdated(res.resumePreferences);
        toast.success("Resume tailoring preferences reset to defaults.");
      } else {
        toast.error(res.error || "Failed to reset resume preferences.");
      }
    });
  };

  return (
    <div className="divide-border/60 divide-y">
      <SettingRow
        title={
          <span className="inline-flex items-center gap-2">
            Master resume
            <span
              className={cn(
                "inline-flex items-center rounded-full px-2 py-0.5 text-[11px] font-medium",
                isResumeReady
                  ? "bg-emerald-500/12 text-emerald-700 dark:text-emerald-300"
                  : "bg-amber-500/12 text-amber-700 dark:text-amber-300",
              )}
            >
              {isResumeReady ? "Ready" : "Not uploaded"}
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
              : isResumeReady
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
              onChange={(e) => onMasterResumeChange(e.target.value)}
              className="border-input bg-background placeholder:text-muted-foreground focus-visible:ring-ring flex w-full rounded-md border px-3 py-2 font-mono text-xs focus-visible:ring-1 focus-visible:outline-none"
            />
            <Button type="submit" size="sm" disabled={isSavingMasterResume}>
              {isSavingMasterResume ? "Saving..." : "Save JSON"}
            </Button>
          </form>
        </details>
      </SettingRow>

      <form
        onSubmit={handleSaveResumePreferences}
        className="divide-border/60 divide-y"
      >
        <SettingRow
          title="Preferred track & summary"
          description="Let Gemini pick the best track per role or lock a specific track."
        >
          <div className="grid gap-3 sm:grid-cols-2">
            <select
              id="preferredTrack"
              aria-label="Preferred resume track"
              value={preferredTrack}
              onChange={(e) => setPreferredTrack(e.target.value as ResumeTrack)}
              className="border-input bg-background focus-visible:ring-ring flex h-9 w-full rounded-md border px-3 py-1 text-sm focus-visible:ring-1 focus-visible:outline-none"
            >
              {RESUME_TRACKS.map((track) => (
                <option key={track} value={track}>
                  {formatTrackLabel(track)}
                </option>
              ))}
            </select>

            <label
              htmlFor="aiSummaryTailoring"
              className="flex h-9 cursor-pointer items-center gap-2 text-sm"
            >
              <input
                id="aiSummaryTailoring"
                type="checkbox"
                checked={aiSummaryTailoring}
                onChange={(e) => setAiSummaryTailoring(e.target.checked)}
                className="accent-primary size-4 rounded"
              />
              <span>Tailor summary per job</span>
            </label>
          </div>
        </SettingRow>

        <SettingRow
          title="Headline & highlighted skills"
          description="Optional headline override and up to 15 skills featured at the top of your resume."
        >
          <div className="grid gap-3 sm:grid-cols-2">
            <div className="space-y-1.5">
              <Label htmlFor="customHeadline" className="text-xs">
                Custom headline
              </Label>
              <Input
                id="customHeadline"
                maxLength={120}
                placeholder="Leave blank for track default"
                value={customHeadline}
                onChange={(e) => setCustomHeadline(e.target.value)}
              />
            </div>
            <div className="space-y-1.5">
              <Label htmlFor="highlightedSkills" className="text-xs">
                Highlighted skills
              </Label>
              <Input
                id="highlightedSkills"
                placeholder="e.g. Docker, Terraform, Kubernetes"
                value={highlightedSkillsText}
                onChange={(e) => setHighlightedSkillsText(e.target.value)}
              />
            </div>
          </div>
        </SettingRow>

        <SettingRow
          title="AI tailoring instructions"
          description="Extra guidance passed to Gemini when scoring and writing your summary."
        >
          <textarea
            id="tailoringNote"
            rows={2}
            maxLength={400}
            placeholder='e.g. "Emphasize Docker & CI/CD automation, keep summary under 2 sentences."'
            value={tailoringNote}
            onChange={(e) => setTailoringNote(e.target.value)}
            className="border-input bg-background placeholder:text-muted-foreground focus-visible:ring-ring flex w-full rounded-md border px-3 py-2 text-sm focus-visible:ring-1 focus-visible:outline-none"
          />
        </SettingRow>

        <div className="flex flex-col gap-2 pt-6 sm:flex-row sm:items-center sm:justify-end">
          <Button
            type="button"
            variant="ghost"
            size="sm"
            disabled={isSavingResume}
            onClick={handleResetResumePreferences}
            className="text-muted-foreground w-full sm:w-auto"
          >
            <RotateCcw className="mr-1.5 size-3.5" />
            Reset tailoring
          </Button>
          <Button
            type="submit"
            size="sm"
            disabled={isSavingResume}
            className="w-full sm:w-auto"
          >
            {isSavingResume ? "Saving..." : "Save changes"}
          </Button>
        </div>
      </form>
    </div>
  );
}

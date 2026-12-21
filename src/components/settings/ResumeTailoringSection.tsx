"use client";

import { updateResumePreferences } from "@/app/actions/settings";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import {
  DEFAULT_RESUME_PREFERENCES,
  formatTrackLabel,
  RESUME_TRACKS,
  type ResumeTrack,
} from "@/lib/resume-preferences";
import { RotateCcw } from "lucide-react";
import { useState, useTransition } from "react";
import { toast } from "sonner";
import { MasterResumeCard } from "./resume/MasterResumeCard";
import { SettingRow } from "./SettingRow";
import { useSettings } from "./SettingsContext";
import { parseCsv } from "./types";

export function ResumeTailoringSection() {
  const { preferences, setPreferences } = useSettings();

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
  const [isSavingResume, startSaveResume] = useTransition();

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
        setPreferences(res.resumePreferences);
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
        setPreferences(res.resumePreferences);
        toast.success("Resume tailoring preferences reset to defaults.");
      } else {
        toast.error(res.error || "Failed to reset resume preferences.");
      }
    });
  };

  return (
    <div className="divide-border/60 divide-y">
      <MasterResumeCard />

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

"use client";

import { Loader2, Sparkles } from "lucide-react";
import { useState } from "react";
import { toast } from "sonner";
import { Button } from "../ui/button";
import { Input } from "../ui/input";
import { type ApplicationFormValues } from "./applicationFormUtils";

interface QuickUrlExtractorProps {
  onExtracted: (partial: Partial<ApplicationFormValues>) => void;
}

export default function QuickUrlExtractor({
  onExtracted,
}: QuickUrlExtractorProps) {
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
      onExtracted({
        company: d.company,
        position: d.position,
        location: d.location,
        salary: d.salary,
        jobSource: d.jobSource,
        url: d.url || trimmed,
        notes: d.notes,
      });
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

  return (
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
  );
}

"use client";
import { Button } from "@/components/ui/button";
import { DrawerTrigger } from "@/components/ui/drawer";
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuTrigger,
} from "@/components/ui/dropdown-menu";
import type { CurrencyCode } from "@/lib/currency";
import {
  Calendar,
  ChevronDown,
  Columns3,
  Download,
  FileSpreadsheet,
  Table2,
  Upload,
} from "lucide-react";
import { useState } from "react";
import ExportCSVButton, { downloadApplicationsCsv } from "./ExportCSVButton";
import AddApplication from "./modal/AddApplication";
import ImportApplicationModal from "./modal/ImportApplicationModal";

interface DashboardHeaderProps {
  dataForCsv: Record<string, string | number | boolean | null | undefined>[];
  viewMode: "table" | "kanban";
  onViewModeChange: (mode: "table" | "kanban") => void;
  scheduleAlertCount: number;
  currency?: CurrencyCode;
}

export default function DashboardHeader({
  dataForCsv,
  viewMode,
  onViewModeChange,
  scheduleAlertCount,
  currency = "ILS",
}: DashboardHeaderProps) {
  const [importOpen, setImportOpen] = useState(false);

  return (
    <div className="mb-5 flex flex-col gap-3.5 md:mb-6 md:flex-row md:items-center md:justify-between md:gap-4">
      <div>
        <h1 className="text-2xl font-bold tracking-tight md:text-3xl">
          Job Applications
        </h1>
        <p className="text-muted-foreground mt-0.5 text-sm">
          Track your pipeline, upcoming interviews, and follow-ups.
        </p>
      </div>

      {/* Mobile Primary + Secondary Action Rows (< md) */}
      <div className="flex flex-col gap-2 md:hidden">
        <div className="flex items-center gap-2">
          <AddApplication className="h-10 flex-1" currency={currency} />
          <DrawerTrigger asChild>
            <Button variant="outline" className="relative h-10 shrink-0 gap-1.5 px-3">
              <Calendar className="h-4 w-4" />
              <span>Schedule</span>
              {scheduleAlertCount > 0 && (
                <span className="bg-primary text-primary-foreground rounded-full px-1.5 py-0.5 text-[10px] leading-none font-semibold tabular-nums">
                  {scheduleAlertCount}
                </span>
              )}
            </Button>
          </DrawerTrigger>
        </div>

        <div className="flex items-center justify-between gap-2">
          <div
            role="group"
            aria-label="View mode"
            className="bg-muted/70 border-border inline-flex items-center rounded-lg border p-0.5"
          >
            <Button
              type="button"
              variant={viewMode === "table" ? "default" : "ghost"}
              size="sm"
              aria-label="List view"
              onClick={() => onViewModeChange("table")}
              className="h-8 gap-1.5 px-2.5 text-xs"
            >
              <Table2 className="size-3.5" />
              <span>List</span>
            </Button>
            <Button
              type="button"
              variant={viewMode === "kanban" ? "default" : "ghost"}
              size="sm"
              aria-label="Board view"
              onClick={() => onViewModeChange("kanban")}
              className="h-8 gap-1.5 px-2.5 text-xs"
            >
              <Columns3 className="size-3.5" />
              <span>Board</span>
            </Button>
          </div>

          <div className="flex items-center gap-1.5">
            <ImportApplicationModal className="h-9 px-2.5 text-xs" />
            <ExportCSVButton data={dataForCsv} className="h-9 px-2.5 text-xs" />
          </div>
        </div>
      </div>

      {/* Desktop Action Bar (>= md) */}
      <div className="hidden flex-wrap items-center gap-2 md:flex">
        <div
          role="group"
          aria-label="View mode"
          className="bg-muted/70 border-border inline-flex items-center rounded-lg border p-0.5"
        >
          <Button
            type="button"
            variant={viewMode === "table" ? "default" : "ghost"}
            size="sm"
            onClick={() => onViewModeChange("table")}
            className="h-8 gap-1.5 px-2.5"
          >
            <Table2 className="size-3.5" />
            <span>Table</span>
          </Button>
          <Button
            type="button"
            variant={viewMode === "kanban" ? "default" : "ghost"}
            size="sm"
            onClick={() => onViewModeChange("kanban")}
            className="h-8 gap-1.5 px-2.5"
          >
            <Columns3 className="size-3.5" />
            <span>Board</span>
          </Button>
        </div>

        <DrawerTrigger asChild>
          <Button variant="outline" size="sm" className="h-9 gap-1.5">
            <Calendar className="size-3.5" />
            <span>Schedule</span>
            {scheduleAlertCount > 0 && (
              <span className="bg-primary text-primary-foreground rounded-full px-1.5 py-0.5 text-[10px] leading-none font-semibold tabular-nums">
                {scheduleAlertCount}
              </span>
            )}
          </Button>
        </DrawerTrigger>

        <DropdownMenu>
          <DropdownMenuTrigger asChild>
            <Button variant="outline" size="sm" className="h-9 gap-1.5">
              <FileSpreadsheet className="size-3.5" />
              <span>Data</span>
              <ChevronDown className="text-muted-foreground size-3.5" />
            </Button>
          </DropdownMenuTrigger>
          <DropdownMenuContent align="end" className="w-44">
            <DropdownMenuItem
              onSelect={() => setImportOpen(true)}
              className="cursor-pointer gap-2"
            >
              <Upload className="size-3.5" />
              Import CSV
            </DropdownMenuItem>
            <DropdownMenuItem
              onSelect={() => downloadApplicationsCsv(dataForCsv)}
              disabled={dataForCsv.length === 0}
              className="cursor-pointer gap-2"
            >
              <Download className="size-3.5" />
              Export CSV
            </DropdownMenuItem>
          </DropdownMenuContent>
        </DropdownMenu>

        <ImportApplicationModal
          open={importOpen}
          onOpenChange={setImportOpen}
          hideTrigger
        />
        <AddApplication currency={currency} />
      </div>
    </div>
  );
}

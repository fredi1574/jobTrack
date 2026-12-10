"use client";
import { Button } from "@/components/ui/button";
import { DrawerTrigger } from "@/components/ui/drawer";
import { Calendar, Columns3, Table2 } from "lucide-react";
import ExportCSVButton from "./ExportCSVButton";
import AddApplication from "./modal/AddApplication";
import ImportApplicationModal from "./modal/ImportApplicationModal";

interface DashboardHeaderProps {
  dataForCsv: Record<string, string | number | boolean | null | undefined>[];
  viewMode: "table" | "kanban";
  onViewModeChange: (mode: "table" | "kanban") => void;
  scheduleAlertCount: number;
}

export default function DashboardHeader({
  dataForCsv,
  viewMode,
  onViewModeChange,
  scheduleAlertCount,
}: DashboardHeaderProps) {
  return (
    <div className="mb-6 flex flex-col gap-4 md:flex-row md:items-center md:justify-between">
      <div>
        <h1 className="text-2xl font-bold tracking-tight md:text-3xl">
          Job Applications
        </h1>
        <p className="text-muted-foreground mt-0.5 text-sm">
          Track your pipeline, upcoming interviews, and follow-ups.
        </p>
      </div>

      <div className="flex flex-wrap items-center gap-2">
        {/* Table / Kanban View Toggle */}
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
            <span className="hidden sm:inline">Table</span>
          </Button>
          <Button
            type="button"
            variant={viewMode === "kanban" ? "default" : "ghost"}
            size="sm"
            onClick={() => onViewModeChange("kanban")}
            className="h-8 gap-1.5 px-2.5"
          >
            <Columns3 className="size-3.5" />
            <span className="hidden sm:inline">Board</span>
          </Button>
        </div>

        <ImportApplicationModal />
        <ExportCSVButton data={dataForCsv} />

        {/* Mobile Schedule Button */}
        <div className="md:hidden">
          <DrawerTrigger asChild>
            <Button variant="outline" className="relative gap-1.5">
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

        <AddApplication />
      </div>
    </div>
  );
}

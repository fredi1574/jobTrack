"use client";
import { formatDate } from "@/lib/time.utils";
import { Download } from "lucide-react";
import { toast } from "sonner";
import { Button } from "./ui/button";

type CsvRow = Record<string, string | number | boolean | null | undefined>;

interface ExportCSVButtonProps {
  data: CsvRow[];
  className?: string;
}

function escapeCsvCell(
  value: string | number | boolean | null | undefined,
): string {
  if (value === null || value === undefined) return "";
  let str = String(value);
  // Neutralize spreadsheet formula injection when opened in Excel/Sheets
  if (/^[=+\-@\t\r]/.test(str)) {
    str = `'${str}`;
  }
  if (/[",\r\n]/.test(str)) {
    return `"${str.replace(/"/g, '""')}"`;
  }
  return str;
}

function buildCsvContent(rows: CsvRow[]): string {
  if (rows.length === 0) return "";
  const headers = Object.keys(rows[0]);
  const headerLine = headers.map(escapeCsvCell).join(",");
  const dataLines = rows.map((row) =>
    headers.map((header) => escapeCsvCell(row[header])).join(","),
  );
  // Prepend UTF-8 BOM so Excel opens Unicode/Hebrew characters cleanly
  return `\uFEFF${[headerLine, ...dataLines].join("\r\n")}`;
}

export function downloadApplicationsCsv(data: CsvRow[]): void {
  if (data.length === 0) {
    toast.info("No applications to export.");
    return;
  }

  const csv = buildCsvContent(data);
  const blob = new Blob([csv], { type: "text/csv;charset=utf-8;" });
  const url = URL.createObjectURL(blob);
  const filename = `job-applications-${formatDate(new Date(), "yyyy-MM-dd")}.csv`;

  const link = document.createElement("a");
  link.href = url;
  link.download = filename;
  document.body.appendChild(link);
  link.click();
  document.body.removeChild(link);
  URL.revokeObjectURL(url);
}

export default function ExportCSVButton({
  data,
  className,
}: ExportCSVButtonProps) {
  const handleExport = () => downloadApplicationsCsv(data);

  return (
    <Button
      type="button"
      variant="outline"
      onClick={handleExport}
      disabled={data.length === 0}
      className={className}
    >
      <Download className="h-4 w-4" />
      Export
    </Button>
  );
}

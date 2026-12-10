import { SortDirection } from "@/hooks/useSortableData";
import type { Application as PrismaApplication } from "@prisma/client";
import { ArrowDown, ArrowDownUp, ArrowUp } from "lucide-react";

type SortColumnKey = keyof PrismaApplication;
type SortDirectionValue = typeof SortDirection.ASC | typeof SortDirection.DESC;

interface RenderSortIconProps {
  sortColumn: SortColumnKey | null;
  sortDirection: SortDirectionValue;
  columnKey: SortColumnKey;
}

const RenderSortIcon = ({
  sortColumn,
  sortDirection,
  columnKey,
}: RenderSortIconProps) => {
  if (sortColumn !== columnKey) {
    return <ArrowDownUp className="text-muted-foreground/60 ml-1 size-3" />;
  }
  if (sortDirection === SortDirection.ASC) {
    return <ArrowUp className="text-primary ml-1 size-3" />;
  }
  return <ArrowDown className="text-primary ml-1 size-3" />;
};

interface ApplicationsHeaderProps {
  sortColumn: SortColumnKey | null;
  sortDirection: SortDirectionValue;
  onSort: (columnKey: SortColumnKey) => void;
}

export default function ApplicationsHeader({
  sortColumn,
  sortDirection,
  onSort,
}: ApplicationsHeaderProps) {
  const SortableHeader = ({
    columnKey,
    label,
    className = "",
    justify = "justify-start",
  }: {
    columnKey: SortColumnKey;
    label: string;
    className?: string;
    justify?: string;
  }) => (
    <button
      type="button"
      onClick={() => onSort(columnKey)}
      className={`hover:text-foreground flex cursor-pointer items-center transition-colors ${justify} ${className}`}
    >
      <span>{label}</span>
      <RenderSortIcon
        sortColumn={sortColumn}
        sortDirection={sortDirection}
        columnKey={columnKey}
      />
    </button>
  );

  return (
    <div className="bg-muted/60 border-border text-muted-foreground hidden w-full items-center gap-3 rounded-t-xl border border-b-0 px-4 py-3 text-xs font-semibold tracking-wide uppercase sm:grid sm:grid-cols-[24px_minmax(0,1fr)_136px_52px_36px]">
      <div aria-hidden="true" />
      <div className="grid grid-cols-[minmax(0,1.4fr)_minmax(0,1.4fr)_minmax(0,1fr)_92px] items-center gap-3">
        <SortableHeader columnKey="company" label="Company" />
        <SortableHeader columnKey="position" label="Position" />
        <SortableHeader columnKey="location" label="Location" />
        <SortableHeader columnKey="appliedAt" label="Date" />
      </div>
      <SortableHeader
        columnKey="status"
        label="Status"
        justify="justify-center"
      />
      <span className="text-center">Info</span>
      <span className="text-right">More</span>
    </div>
  );
}

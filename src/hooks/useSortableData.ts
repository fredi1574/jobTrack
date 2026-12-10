import { useCallback, useMemo, useState } from "react";

export const SortDirection = {
  ASC: "asc",
  DESC: "desc",
} as const;

export type SortDirectionType =
  | typeof SortDirection.ASC
  | typeof SortDirection.DESC;

interface UseSortableDataReturn<T> {
  sortedData: T[];
  sortColumn: keyof T | null;
  sortDirection: SortDirectionType;
  handleSort: (columnKey: keyof T) => void;
}

const ISO_DATE_PREFIX = /^\d{4}-\d{2}-\d{2}(?:T.*)?$/;

function toDateTimestamp(value: unknown): number | null {
  if (value instanceof Date) {
    const ms = value.getTime();
    return Number.isNaN(ms) ? null : ms;
  }
  if (typeof value === "string" && ISO_DATE_PREFIX.test(value.trim())) {
    const ms = Date.parse(value);
    return Number.isNaN(ms) ? null : ms;
  }
  return null;
}

export function useSortableData<T extends object>(
  initialData: T[] = [],
  defaultSortColumn: keyof T | null = null,
  defaultSortDirection: SortDirectionType = SortDirection.ASC,
): UseSortableDataReturn<T> {
  const [sortColumn, setSortColumn] = useState<keyof T | null>(
    defaultSortColumn,
  );
  const [sortDirection, setSortDirection] =
    useState<SortDirectionType>(defaultSortDirection);

  const sortedData = useMemo<T[]>(() => {
    if (!sortColumn) {
      return [...initialData];
    }

    const sortable = [...initialData];

    sortable.sort((a: T, b: T) => {
      const valA = a[sortColumn];
      const valB = b[sortColumn];

      const isANullish = valA === null || valA === undefined;
      const isBNullish = valB === null || valB === undefined;
      if (isANullish && isBNullish) return 0;
      if (isANullish) return sortDirection === SortDirection.ASC ? -1 : 1;
      if (isBNullish) return sortDirection === SortDirection.ASC ? 1 : -1;

      let comparison = 0;
      const dateA = toDateTimestamp(valA);
      const dateB = toDateTimestamp(valB);

      if (dateA !== null && dateB !== null) {
        comparison = dateA - dateB;
      } else if (typeof valA === "number" && typeof valB === "number") {
        comparison = valA - valB;
      } else if (typeof valA === "boolean" && typeof valB === "boolean") {
        comparison = Number(valA) - Number(valB);
      } else {
        const stringA = String(valA).toLowerCase();
        const stringB = String(valB).toLowerCase();
        comparison = stringA.localeCompare(stringB);
      }

      return sortDirection === SortDirection.ASC ? comparison : -comparison;
    });
    return sortable;
  }, [initialData, sortColumn, sortDirection]);

  const handleSort = useCallback(
    (column: keyof T) => {
      if (sortColumn === column) {
        setSortDirection((prev) =>
          prev === SortDirection.ASC ? SortDirection.DESC : SortDirection.ASC,
        );
      } else {
        setSortColumn(column);
        setSortDirection(SortDirection.ASC);
      }
    },
    [sortColumn],
  );

  return { sortedData, sortColumn, sortDirection, handleSort };
}

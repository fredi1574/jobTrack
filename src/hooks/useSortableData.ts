import { useCallback, useMemo, useState } from "react";

export const SortDirection = {
  ASC: "asc",
  DESC: "desc",
} as const;

export type SortDirectionType =
  | typeof SortDirection.ASC
  | typeof SortDirection.DESC;

interface UseSortableDataReturn<T, K extends string = Extract<keyof T, string>> {
  sortedData: T[];
  sortColumn: K | null;
  sortDirection: SortDirectionType;
  handleSort: (columnKey: K) => void;
}

interface UseSortableDataOptions<T, K extends string> {
  customAccessors?: Partial<Record<K, (item: T) => unknown>>;
  defaultDescColumns?: readonly K[];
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

export function useSortableData<
  T extends object,
  K extends string = Extract<keyof T, string>,
>(
  initialData: T[] = [],
  defaultSortColumn: K | null = null,
  defaultSortDirection: SortDirectionType = SortDirection.ASC,
  options?: UseSortableDataOptions<T, K>,
): UseSortableDataReturn<T, K> {
  const [sortColumn, setSortColumn] = useState<K | null>(defaultSortColumn);
  const [sortDirection, setSortDirection] =
    useState<SortDirectionType>(defaultSortDirection);

  const customAccessors = options?.customAccessors;
  const defaultDescColumns = options?.defaultDescColumns;

  const sortedData = useMemo<T[]>(() => {
    if (!sortColumn) {
      return [...initialData];
    }

    const sortable = [...initialData];
    const accessor = customAccessors?.[sortColumn];

    sortable.sort((a: T, b: T) => {
      const valA = accessor
        ? accessor(a)
        : (a as Record<string, unknown>)[sortColumn];
      const valB = accessor
        ? accessor(b)
        : (b as Record<string, unknown>)[sortColumn];

      const isANullish = valA === null || valA === undefined;
      const isBNullish = valB === null || valB === undefined;
      if (isANullish && isBNullish) return 0;
      if (isANullish) return 1;
      if (isBNullish) return -1;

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
  }, [initialData, sortColumn, sortDirection, customAccessors]);

  const handleSort = useCallback(
    (column: K) => {
      if (sortColumn === column) {
        setSortDirection((prev) =>
          prev === SortDirection.ASC ? SortDirection.DESC : SortDirection.ASC,
        );
      } else {
        setSortColumn(column);
        setSortDirection(
          defaultDescColumns?.includes(column)
            ? SortDirection.DESC
            : SortDirection.ASC,
        );
      }
    },
    [sortColumn, defaultDescColumns],
  );

  return { sortedData, sortColumn, sortDirection, handleSort };
}

"use client";

import { cn } from "@/lib/utils";

interface TogglePillGroupProps<T extends string> {
  options: readonly T[];
  selected: readonly T[];
  formatLabel: (option: T) => string;
  onToggle: (option: T) => void;
}

export function TogglePillGroup<T extends string>({
  options,
  selected,
  formatLabel,
  onToggle,
}: TogglePillGroupProps<T>) {
  return (
    <div className="flex flex-wrap gap-2">
      {options.map((option) => {
        const active = selected.includes(option);
        return (
          <button
            key={option}
            type="button"
            onClick={() => onToggle(option)}
            className={cn(
              "cursor-pointer rounded-full border px-3 py-1 text-xs font-medium transition-colors",
              active
                ? "border-primary bg-primary text-primary-foreground"
                : "border-border bg-background text-muted-foreground hover:border-foreground/30 hover:text-foreground",
            )}
          >
            {formatLabel(option)}
          </button>
        );
      })}
    </div>
  );
}

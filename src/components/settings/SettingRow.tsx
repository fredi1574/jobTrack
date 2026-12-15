"use client";

import React from "react";

export function SettingRow({
  title,
  description,
  children,
}: {
  title: React.ReactNode;
  description?: React.ReactNode;
  children: React.ReactNode;
}) {
  return (
    <div className="grid gap-3 py-6 md:grid-cols-[240px_1fr] md:gap-8">
      <div className="space-y-1">
        <div className="text-foreground text-sm font-medium">{title}</div>
        {description && (
          <p className="text-muted-foreground text-xs leading-relaxed">
            {description}
          </p>
        )}
      </div>
      <div className="min-w-0 space-y-3">{children}</div>
    </div>
  );
}

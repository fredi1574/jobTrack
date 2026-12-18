"use client";

import { getCompanyAvatar, getCompanyLogoUrl } from "@/lib/agent-match";
import { cn } from "@/lib/utils";
import { useState } from "react";

interface CompanyAvatarProps {
  company: string;
  url?: string | null;
  size?: "sm" | "md" | "lg";
  className?: string;
}

const SIZE_CLASSES = {
  sm: "size-7 rounded-md text-[10px]",
  md: "size-8 rounded-lg text-xs",
  lg: "size-10 rounded-xl text-sm",
} as const;

export default function CompanyAvatar({
  company,
  url,
  size = "md",
  className,
}: CompanyAvatarProps) {
  const avatar = getCompanyAvatar(company);
  const logoUrl = getCompanyLogoUrl(company, url);
  const [failedUrl, setFailedUrl] = useState<string | null>(null);
  const failed = Boolean(logoUrl && failedUrl === logoUrl);

  if (!logoUrl || failed) {
    return (
      <div
        className={cn(
          "flex shrink-0 items-center justify-center font-bold",
          SIZE_CLASSES[size],
          avatar.className,
          className,
        )}
      >
        {avatar.initials}
      </div>
    );
  }

  return (
    <div
      className={cn(
        "border-border/60 flex shrink-0 items-center justify-center overflow-hidden border bg-white p-1",
        SIZE_CLASSES[size],
        className,
      )}
    >
      {/* eslint-disable-next-line @next/next/no-img-element */}
      <img
        src={logoUrl}
        alt={`${company} logo`}
        loading="lazy"
        referrerPolicy="no-referrer"
        onError={() => setFailedUrl(logoUrl)}
        onLoad={(e) => {
          // Google's fallback generic globe favicon is 16x16; fall back to monogram
          if (e.currentTarget.naturalWidth <= 16) {
            setFailedUrl(logoUrl);
          }
        }}
        className="size-full object-contain"
      />
    </div>
  );
}

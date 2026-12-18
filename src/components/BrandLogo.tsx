import { cn } from "@/lib/utils";
import { useId } from "react";

interface BrandLogoProps {
  className?: string;
}

export function BrandLogo({ className }: BrandLogoProps) {
  const gradId = useId();
  return (
    <svg
      xmlns="http://www.w3.org/2000/svg"
      viewBox="0 0 64 64"
      fill="none"
      aria-hidden="true"
      className={cn("size-8 shrink-0 rounded-lg shadow-xs", className)}
    >
      <defs>
        <linearGradient
          id={gradId}
          x1="6"
          y1="4"
          x2="58"
          y2="60"
          gradientUnits="userSpaceOnUse"
        >
          <stop offset="0%" stopColor="#4F46E5" />
          <stop offset="100%" stopColor="#2563EB" />
        </linearGradient>
      </defs>
      <rect width="64" height="64" rx="16" fill={`url(#${gradId})`} />
      <path
        d="M24 21V17.5C24 15.567 25.567 14 27.5 14H36.5C38.433 14 40 15.567 40 17.5V21"
        stroke="white"
        strokeWidth="3.2"
        strokeLinecap="round"
      />
      <rect
        x="14"
        y="21"
        width="36"
        height="27"
        rx="6"
        fill="white"
        fillOpacity="0.16"
        stroke="white"
        strokeWidth="3.2"
      />
      <path
        d="M23.5 35.5L29.5 41L41.5 29"
        stroke="white"
        strokeWidth="3.8"
        strokeLinecap="round"
        strokeLinejoin="round"
      />
    </svg>
  );
}

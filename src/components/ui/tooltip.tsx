"use client";

import * as React from "react";
import * as TooltipPrimitive from "@radix-ui/react-tooltip";

import { cn } from "@/lib/utils";

function TooltipProvider({
  delayDuration = 0,
  ...props
}: React.ComponentProps<typeof TooltipPrimitive.Provider>) {
  return (
    <TooltipPrimitive.Provider
      data-slot="tooltip-provider"
      delayDuration={delayDuration}
      {...props}
    />
  );
}

function Tooltip({
  ...props
}: React.ComponentProps<typeof TooltipPrimitive.Root>) {
  return (
    <TooltipProvider>
      <TooltipPrimitive.Root data-slot="tooltip" {...props} />
    </TooltipProvider>
  );
}

function TooltipTrigger({
  ...props
}: React.ComponentProps<typeof TooltipPrimitive.Trigger>) {
  return <TooltipPrimitive.Trigger data-slot="tooltip-trigger" {...props} />;
}

function TooltipContent({
  className,
  sideOffset = 4,
  side = "left",
  children,
  color = "blue",
  ...props
}: React.ComponentProps<typeof TooltipPrimitive.Content> & {
  color?: "blue" | "red" | "purple";
}) {
  const bgColorClass =
    color === "red"
      ? "bg-red-500 dark:bg-red-700"
      : color === "purple"
        ? "bg-purple-300 dark:bg-purple-500"
        : "bg-blue-300 dark:bg-blue-500";
  const textColorClass =
    color === "red" ? "text-white" : "text-gray-700 dark:text-gray-200";
  const arrowBgColorClass =
    color === "red"
      ? "bg-red-500 fill-red-500 dark:bg-red-700 dark:fill-red-700"
      : color === "purple"
        ? "bg-purple-300 fill-purple-300 dark:bg-purple-500 dark:fill-purple-500"
        : "bg-blue-300 fill-blue-300 dark:bg-blue-500 dark:fill-blue-500";

  return (
    <TooltipPrimitive.Portal>
      <TooltipPrimitive.Content
        data-slot="tooltip-content"
        side={side}
        sideOffset={sideOffset}
        className={cn(
          "animate-in fade-in-0 zoom-in-95 data-[state=closed]:animate-out data-[state=closed]:fade-out-0 data-[state=closed]:zoom-out-95 data-[side=bottom]:slide-in-from-top-2 data-[side=left]:slide-in-from-right-2 data-[side=right]:slide-in-from-left-2 data-[side=top]:slide-in-from-bottom-2 z-50 w-fit origin-(--radix-tooltip-content-transform-origin) rounded-md px-3 py-1.5 text-xs font-semibold text-balance",
          bgColorClass,
          textColorClass,
          className,
        )}
        {...props}
      >
        {children}
        <TooltipPrimitive.Arrow
          className={cn(
            "z-50 size-2.5 translate-y-[calc(-50%_-_2px)] rotate-45 rounded-[2px]",
            arrowBgColorClass,
          )}
        />
      </TooltipPrimitive.Content>
    </TooltipPrimitive.Portal>
  );
}

export { Tooltip, TooltipTrigger, TooltipContent, TooltipProvider };

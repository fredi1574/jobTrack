"use client";

import { Button } from "@/components/ui/button";
import { Loader2 } from "lucide-react";
import { signIn } from "next-auth/react";
import { useState } from "react";

interface GoogleAuthButtonProps {
  label?: string;
  callbackUrl?: string;
  disabled?: boolean;
}

export function GoogleAuthButton({
  label = "Continue with Google",
  callbackUrl = "/",
  disabled = false,
}: GoogleAuthButtonProps) {
  const [isRedirecting, setIsRedirecting] = useState(false);

  const handleClick = async () => {
    setIsRedirecting(true);
    try {
      await signIn("google", { callbackUrl });
    } catch {
      setIsRedirecting(false);
    }
  };

  return (
    <Button
      type="button"
      variant="outline"
      onClick={handleClick}
      disabled={disabled || isRedirecting}
      className="h-11 w-full cursor-pointer border-slate-200 bg-white text-sm font-medium text-slate-700 shadow-xs transition-colors hover:bg-slate-50 dark:border-slate-700 dark:bg-slate-900 dark:text-slate-100 dark:hover:bg-slate-800"
    >
      {isRedirecting ? (
        <Loader2 className="mr-2.5 h-4 w-4 animate-spin" />
      ) : (
        <svg
          className="mr-2.5 h-4 w-4"
          viewBox="0 0 48 48"
          aria-hidden="true"
        >
          <path
            fill="#EA4335"
            d="M24 9.5c3.54 0 6.71 1.22 9.21 3.6l6.85-6.85C35.9 2.38 30.47 0 24 0 14.62 0 6.51 5.38 2.56 13.22l7.98 6.19C12.43 13.72 17.74 9.5 24 9.5z"
          />
          <path
            fill="#4285F4"
            d="M46.98 24c0-1.57-.15-3.09-.38-4.55H24v9.02h12.94c-.58 2.96-2.27 5.48-4.9 7.18l7.71 5.98c4.51-4.18 7.11-10.59 7.11-18.63z"
          />
          <path
            fill="#FBBC04"
            d="M10.53 28.59c-.48-1.45-.76-2.99-.76-4.59s.27-3.14.76-4.59l-7.98-6.19C3.38 15.53 2.56 19.73 2.56 24c0 4.27.82 8.47 2.56 12.22l7.98-6.19z"
          />
          <path
            fill="#34A853"
            d="M24 48c6.48 0 11.93-2.13 15.89-5.81l-7.71-5.98c-2.05 1.3-4.73 2.08-8.18 2.08-6.27 0-11.59-4.22-13.47-9.91l-7.98 6.19C6.51 42.62 14.62 48 24 48z"
          />
        </svg>
      )}
      {isRedirecting ? "Redirecting to Google..." : label}
    </Button>
  );
}

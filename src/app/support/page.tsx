import { Coffee } from "lucide-react";
import Link from "next/link";

export default function SupportPage() {
  return (
    <div className="flex min-h-[calc(100dvh-8rem)] flex-col items-center justify-center p-4 md:min-h-screen">
      <div className="bg-card border-border animate-fade-scale w-full max-w-xl rounded-xl border p-6 text-center shadow-xl sm:p-10">
        <div style={{ animationDelay: "100ms" }} className="animate-fade-up">
          <Coffee className="mx-auto mb-5 size-16 text-yellow-500 sm:mb-6 sm:size-20 dark:text-yellow-400" />
        </div>
        <h1
          style={{ animationDelay: "180ms" }}
          className="animate-fade-up mb-3 text-3xl font-extrabold tracking-tight text-gray-900 sm:mb-4 sm:text-5xl dark:text-white"
        >
          Support My Work!
        </h1>
        <p
          style={{ animationDelay: "260ms" }}
          className="animate-fade-up mb-5 text-base text-gray-700 sm:mb-8 sm:text-xl dark:text-gray-300"
        >
          If you find JobTrack useful, consider buying me a coffee! Your support
          helps me continue developing and improving.
        </p>
        <p
          style={{ animationDelay: "340ms" }}
          className="animate-fade-up mb-7 text-sm leading-relaxed text-gray-600 sm:mb-8 sm:text-base dark:text-gray-400"
        >
          Your support helps keep JobTrack running and accessible to everyone.
          If you find value in this tool, please consider contributing what you
          can. Every donation, no matter the amount, makes a difference and is
          greatly appreciated!
        </p>
        <div
          style={{ animationDelay: "420ms" }}
          className="animate-fade-up inline-block w-full sm:w-auto"
        >
          <Link
            href="https://buymeacoffee.com/fredi1574"
            target="_blank"
            rel="noopener noreferrer"
            className="inline-flex w-full items-center justify-center rounded-lg bg-yellow-400 px-6 py-3 text-base font-semibold text-gray-900 shadow-lg transition-all duration-300 ease-in-out hover:scale-105 hover:bg-yellow-500 hover:shadow-xl focus:ring-4 focus:ring-yellow-300 focus:outline-none motion-reduce:hover:scale-100 sm:w-auto sm:px-8 sm:text-lg dark:bg-yellow-500 dark:hover:bg-yellow-600 dark:focus:ring-yellow-700"
          >
            <Coffee className="mr-2.5 size-5 sm:mr-3 sm:size-6" />
            Buy Me A Coffee!
          </Link>
        </div>
      </div>
    </div>
  );
}

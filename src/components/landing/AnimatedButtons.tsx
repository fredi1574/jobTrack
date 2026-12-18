import { Button } from "@/components/ui/button";
import Link from "next/link";

export default function AnimatedButtons() {
  return (
    <div
      style={{ animationDelay: "280ms" }}
      className="animate-fade-up mt-8 flex w-full flex-col justify-center gap-3 sm:mt-10 sm:w-auto sm:flex-row sm:gap-4"
    >
      <Button
        variant="default"
        size="lg"
        className="h-12 w-full rounded-full bg-gradient-to-r from-blue-600 to-blue-700 px-8 py-3 text-base font-semibold text-white shadow-lg transition-all duration-300 hover:scale-105 hover:from-blue-700 hover:to-blue-800 hover:shadow-xl focus:ring-2 focus:ring-blue-500 focus:ring-offset-2 focus:outline-none motion-reduce:hover:scale-100 sm:h-auto sm:w-auto sm:text-lg dark:from-blue-700 dark:to-blue-800 dark:hover:from-blue-800 dark:hover:to-blue-900"
        asChild
      >
        <Link href="/register">Get Started</Link>
      </Button>
      <Button
        variant="outline"
        size="lg"
        className="h-12 w-full rounded-full border-2 border-blue-600 bg-white/90 px-8 py-3 text-base font-semibold text-blue-600 shadow-md transition-all duration-300 hover:scale-105 hover:bg-blue-50 hover:text-blue-700 hover:shadow-xl focus:ring-2 focus:ring-blue-500 focus:ring-offset-2 focus:outline-none motion-reduce:hover:scale-100 sm:h-auto sm:w-auto sm:text-lg dark:border-blue-400 dark:bg-slate-900/80 dark:text-blue-400 dark:hover:bg-slate-800"
        asChild
      >
        <Link href="/login">Sign In</Link>
      </Button>
    </div>
  );
}

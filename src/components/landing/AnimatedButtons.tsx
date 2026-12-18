import { Button } from "@/components/ui/button";
import { ArrowRight } from "lucide-react";
import Link from "next/link";

export default function AnimatedButtons() {
  return (
    <div
      style={{ animationDelay: "240ms" }}
      className="animate-fade-up mt-8 flex w-full flex-col justify-center gap-3 sm:mt-9 sm:w-auto sm:flex-row sm:gap-3.5"
    >
      <Button
        variant="default"
        size="lg"
        className="h-11 w-full rounded-lg px-7 text-sm font-semibold shadow-md transition-all duration-200 hover:-translate-y-0.5 hover:shadow-lg motion-reduce:hover:translate-y-0 sm:w-auto sm:text-base"
        asChild
      >
        <Link href="/register">
          Get Started Free
          <ArrowRight className="ml-1.5 size-4" />
        </Link>
      </Button>
      <Button
        variant="outline"
        size="lg"
        className="bg-card/85 hover:bg-accent h-11 w-full rounded-lg px-7 text-sm font-semibold backdrop-blur-xs transition-all duration-200 hover:-translate-y-0.5 motion-reduce:hover:translate-y-0 sm:w-auto sm:text-base"
        asChild
      >
        <Link href="/login">Sign In</Link>
      </Button>
    </div>
  );
}

import { Sparkles } from "lucide-react";

export default function AnimatedHeader() {
  return (
    <>
      <div className="animate-fade-up mb-5 inline-flex items-center gap-1.5 rounded-full border border-primary/20 bg-primary/8 px-3.5 py-1 text-xs font-semibold text-primary">
        <Sparkles className="size-3.5" />
        AI-Powered Job Pipeline &amp; Resume Tailoring
      </div>
      <h1 className="animate-fade-up text-foreground text-3xl font-extrabold tracking-tight text-balance sm:text-5xl lg:text-6xl">
        Your Journey to Success Starts Here
        <span className="text-primary mt-1.5 block">
          Job Application Tracker
        </span>
      </h1>
      <p
        style={{ animationDelay: "150ms" }}
        className="animate-fade-up text-muted-foreground mx-auto mt-4 max-w-2xl text-base leading-relaxed text-pretty sm:mt-6 sm:text-lg"
      >
        Effortlessly manage your job applications, discover high-fit roles with
        AI, and land your dream job from one calm, focused workspace.
      </p>
    </>
  );
}

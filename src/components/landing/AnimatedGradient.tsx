export default function AnimatedGradient() {
  return (
    <div
      aria-hidden="true"
      className="pointer-events-none absolute inset-0 z-0 overflow-hidden"
    >
      {/* Subtle architectural grid masked toward the top hero */}
      <div className="bg-grid-masked absolute inset-0 opacity-80" />

      {/* Top primary spotlight */}
      <div className="bg-primary/14 dark:bg-primary/18 absolute -top-40 left-1/2 h-[520px] w-[920px] -translate-x-1/2 rounded-full blur-3xl" />

      {/* Secondary soft ambient accent */}
      <div className="absolute top-56 right-1/4 h-[340px] w-[420px] rounded-full bg-indigo-400/10 blur-3xl dark:bg-indigo-500/10" />
    </div>
  );
}

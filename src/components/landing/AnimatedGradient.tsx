import type { CSSProperties } from "react";

type BlobStyle = CSSProperties & {
  "--blob-duration": string;
  "--blob-delay": string;
  "--blob-min-opacity": string;
  "--blob-max-opacity": string;
};

export default function AnimatedGradient() {
  return (
    <div aria-hidden="true" className="pointer-events-none absolute inset-0 z-0">
      <div
        style={
          {
            "--blob-duration": "7s",
            "--blob-delay": "0s",
            "--blob-min-opacity": "0.25",
            "--blob-max-opacity": "0.5",
          } as BlobStyle
        }
        className="animate-blob-breathe absolute top-1/2 left-1/2 h-[1000px] w-[1000px] -translate-x-1/2 -translate-y-1/2 rounded-full bg-gradient-to-r from-blue-300 to-rose-300 opacity-40 blur-3xl dark:from-blue-900 dark:to-purple-900"
      />
      <div
        style={
          {
            "--blob-duration": "10s",
            "--blob-delay": "0.5s",
            "--blob-min-opacity": "0.1",
            "--blob-max-opacity": "0.25",
          } as BlobStyle
        }
        className="animate-blob-breathe absolute right-0 bottom-0 h-[600px] w-[600px] rounded-full bg-gradient-to-r from-teal-300 to-indigo-300 opacity-20 blur-3xl dark:from-teal-900 dark:to-indigo-900"
      />
      <div
        style={
          {
            "--blob-duration": "12s",
            "--blob-delay": "1s",
            "--blob-min-opacity": "0.15",
            "--blob-max-opacity": "0.3",
          } as BlobStyle
        }
        className="animate-blob-breathe absolute top-0 left-0 h-[400px] w-[400px] rounded-full bg-gradient-to-r from-yellow-300 to-pink-300 opacity-25 blur-3xl dark:from-yellow-900 dark:to-pink-900"
      />
      <div
        style={
          {
            "--blob-duration": "5s",
            "--blob-delay": "1.5s",
            "--blob-min-opacity": "0.2",
            "--blob-max-opacity": "0.4",
          } as BlobStyle
        }
        className="animate-blob-breathe absolute right-1/2 bottom-0 h-[500px] w-[500px] rounded-full bg-gradient-to-r from-green-300 to-cyan-300 opacity-35 blur-3xl dark:from-green-900 dark:to-cyan-900"
      />
    </div>
  );
}

import { ImageResponse } from "next/og";

export const alt = "jobTrack — Autonomous Job Search & Application Tracker";
export const size = {
  width: 1200,
  height: 630,
};
export const contentType = "image/png";

export default function OpenGraphImage() {
  return new ImageResponse(
    (
      <div
        style={{
          height: "100%",
          width: "100%",
          display: "flex",
          flexDirection: "column",
          justifyContent: "space-between",
          backgroundColor: "#020617",
          backgroundImage:
            "radial-gradient(circle at 85% 15%, rgba(37, 99, 235, 0.35), transparent 45%), radial-gradient(circle at 15% 85%, rgba(79, 70, 229, 0.25), transparent 45%)",
          padding: "64px 72px",
          color: "#f8fafc",
          fontFamily: "sans-serif",
        }}
      >
        <div style={{ display: "flex", alignItems: "center", gap: "16px" }}>
          <div
            style={{
              width: "52px",
              height: "52px",
              borderRadius: "14px",
              backgroundColor: "#2563eb",
              display: "flex",
              alignItems: "center",
              justifyContent: "center",
              fontSize: "28px",
              fontWeight: 800,
              color: "#ffffff",
            }}
          >
            J
          </div>
          <span style={{ fontSize: "34px", fontWeight: 700, letterSpacing: "-0.02em" }}>
            jobTrack
          </span>
        </div>

        <div style={{ display: "flex", flexDirection: "column", gap: "20px", maxWidth: "900px" }}>
          <div
            style={{
              fontSize: "60px",
              fontWeight: 800,
              lineHeight: 1.1,
              letterSpacing: "-0.03em",
              color: "#ffffff",
            }}
          >
            Your job search, organized and on autopilot.
          </div>
          <div style={{ fontSize: "26px", color: "#cbd5e1", lineHeight: 1.4 }}>
            AI job discovery, tailored PDF resumes, instant Telegram alerts, Kanban pipeline, and conversion analytics.
          </div>
        </div>

        <div style={{ display: "flex", gap: "16px", fontSize: "20px", color: "#93c5fd" }}>
          <span>• AI Match Scoring</span>
          <span>• Tailored PDF Resumes</span>
          <span>• Telegram Alerts</span>
          <span>• Kanban & Funnel Analytics</span>
        </div>
      </div>
    ),
    {
      ...size,
    },
  );
}

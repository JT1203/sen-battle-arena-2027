import { ImageResponse } from "next/og";
import { EVENT_CONFIG } from "@/config/event";

export const alt = "SEN BATTLE ARENA 2027 — Sarvodaya College, Rajkot";
export const size = { width: 1200, height: 630 };
export const contentType = "image/png";

export default function OpengraphImage() {
  return new ImageResponse(
    (
      <div
        style={{
          width: "100%",
          height: "100%",
          backgroundColor: "#090A0C",
          display: "flex",
          flexDirection: "column",
          justifyContent: "space-between",
          padding: "56px 68px",
          borderTop: "8px solid #FF5A1F",
          fontFamily: "sans-serif",
          position: "relative",
        }}
      >
        {/* Top presenter row */}
        <div
          style={{
            display: "flex",
            justifyContent: "space-between",
            alignItems: "center",
            width: "100%",
          }}
        >
          <div
            style={{
              display: "flex",
              alignItems: "center",
              gap: "14px",
              color: "#A9B0BC",
              fontSize: 20,
              letterSpacing: "0.22em",
              textTransform: "uppercase",
            }}
          >
            <div
              style={{
                width: 36,
                height: 4,
                backgroundColor: "#FF5A1F",
              }}
            />
            {EVENT_CONFIG.brand.presenter}
          </div>

          <div
            style={{
              border: "2px solid #252A34",
              backgroundColor: "#14171D",
              color: "#F4F5F7",
              padding: "10px 20px",
              fontSize: 18,
              letterSpacing: "0.14em",
              textTransform: "uppercase",
            }}
          >
            BGMI · FREE FIRE
          </div>
        </div>

        {/* Center headline */}
        <div style={{ display: "flex", flexDirection: "column" }}>
          <div
            style={{
              fontSize: 108,
              fontWeight: 900,
              color: "#FF5A1F",
              lineHeight: 0.88,
              letterSpacing: "-0.02em",
            }}
          >
            SEN
          </div>
          <div
            style={{
              fontSize: 100,
              fontWeight: 900,
              color: "#F4F5F7",
              lineHeight: 0.9,
              letterSpacing: "-0.02em",
            }}
          >
            BATTLE ARENA 2027
          </div>
          <div
            style={{
              marginTop: 24,
              fontSize: 28,
              color: "#A9B0BC",
              letterSpacing: "0.06em",
              textTransform: "uppercase",
              borderLeft: "5px solid #FF5A1F",
              paddingLeft: 18,
            }}
          >
            {EVENT_CONFIG.brand.tagline}
          </div>
        </div>

        {/* Bottom metadata bar */}
        <div
          style={{
            display: "flex",
            justifyContent: "space-between",
            alignItems: "center",
            width: "100%",
            borderTop: "2px solid #252A34",
            paddingTop: 24,
            color: "#F4F5F7",
            fontSize: 22,
          }}
        >
          <div style={{ display: "flex", gap: 36 }}>
            <span>{EVENT_CONFIG.event.dateDisplay}</span>
            <span style={{ color: "#6E7685" }}>|</span>
            <span>{EVENT_CONFIG.event.timeDisplay}</span>
          </div>
          <span style={{ color: "#FF5A1F", fontWeight: 700 }}>
            {EVENT_CONFIG.venue.collegeName}, Rajkot
          </span>
        </div>
      </div>
    ),
    { ...size }
  );
}

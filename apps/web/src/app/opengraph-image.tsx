import { ImageResponse } from "next/og";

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
          width: "100%",
          height: "100%",
          display: "flex",
          flexDirection: "column",
          justifyContent: "space-between",
          padding: "64px 72px",
          background: "linear-gradient(135deg, #09090B 0%, #14121D 55%, #0D1821 100%)",
          color: "#FAFAFA",
          fontFamily: "sans-serif",
        }}
      >
        <div style={{ display: "flex", alignItems: "center", gap: "18px" }}>
          <div
            style={{
              width: "56px",
              height: "56px",
              borderRadius: "16px",
              background: "linear-gradient(135deg, #EC168C 0%, #D946EF 55%, #00B8CC 100%)",
              display: "flex",
              alignItems: "center",
              justifyContent: "center",
              fontSize: "28px",
              fontWeight: 800,
              color: "#FFFFFF",
            }}
          >
            M
          </div>
          <div style={{ display: "flex", flexDirection: "column" }}>
            <span style={{ fontSize: "28px", fontWeight: 800, letterSpacing: "-0.02em" }}>
              MusicKH AI
            </span>
            <span
              style={{
                fontSize: "13px",
                fontWeight: 700,
                letterSpacing: "0.2em",
                color: "#EC168C",
                textTransform: "uppercase",
              }}
            >
              AI MUSIC & KHMER VOICE STUDIO
            </span>
          </div>
        </div>

        <div style={{ display: "flex", flexDirection: "column", gap: "18px", maxWidth: "920px" }}>
          <div
            style={{
              fontSize: "54px",
              fontWeight: 800,
              lineHeight: 1.12,
              letterSpacing: "-0.03em",
            }}
          >
            Create Original Music & Authorized Khmer Voice Productions
          </div>
          <div style={{ fontSize: "22px", lineHeight: 1.45, color: "#A1A1AA" }}>
            AI Music Generation · Authorized RVC Voice Studio · Stem Separation · Audio Mastering
          </div>
        </div>

        <div
          style={{
            display: "flex",
            alignItems: "center",
            justifyContent: "space-between",
            borderTop: "1px solid rgba(255,255,255,0.12)",
            paddingTop: "24px",
            fontSize: "18px",
            color: "#D4D4D8",
          }}
        >
          <span>musickh.ai</span>
          <span style={{ color: "#00B8CC", fontWeight: 700 }}>Public · Studio · Enterprise</span>
        </div>
      </div>
    ),
    { ...size }
  );
}

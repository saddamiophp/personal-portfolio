import { ImageResponse } from "next/og";
import { getContent } from "@/lib/content";

export const alt = "AI Engineer & Full-Stack Developer";
export const size = { width: 1200, height: 630 };
export const contentType = "image/png";

// next/og renders outside the CSS pipeline, so it cannot read design tokens.
const BASE = "#07070b"; // allow-hex: mirrors --color-base in app/theme.css
const INK = "#ededf2"; // allow-hex: mirrors --color-ink
const MUTED = "#9a9ab0"; // allow-hex: mirrors --color-muted
const VIOLET = "#a38fff"; // allow-hex: mirrors --color-violet-text

export default function OgImage() {
  const { profile } = getContent();
  const name = profile.name.includes("[[TODO") ? "Portfolio" : profile.name;
  return new ImageResponse(
    <div
      style={{
        width: "100%",
        height: "100%",
        display: "flex",
        flexDirection: "column",
        justifyContent: "center",
        padding: 80,
        background: BASE,
        color: INK,
      }}
    >
      <div style={{ fontSize: 32, color: VIOLET, letterSpacing: 4 }}>
        {name.toUpperCase()}
      </div>
      <div style={{ fontSize: 84, fontWeight: 700, marginTop: 24 }}>
        AI Engineer &amp; Full-Stack Developer
      </div>
      <div style={{ fontSize: 34, color: MUTED, marginTop: 32 }}>
        Agentic AI, multi-agent systems and shipped products
      </div>
    </div>,
    size,
  );
}

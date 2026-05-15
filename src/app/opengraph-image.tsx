import { ImageResponse } from "next/og";

/**
 * Default share card. A poster, not a screenshot: paper, a signal-flag rule,
 * the title in a serif, and a four-stop route reduced to its essentials.
 */

export const runtime = "edge";
export const alt = "Latent Tourism — a travel app for the embedding space";
export const size = { width: 1200, height: 630 };
export const contentType = "image/png";

const PAPER = "#FAFAF7";
const INK = "#1A1814";
const MUTED = "#6B6760";
const ACCENT = "#C24A1E";
const RULE = "#DDDAD0";

export default function OpengraphImage() {
  // Four stops on a gentle arc, drawn with positioned dots and dashes.
  const stops = [
    { left: 180, top: 470 },
    { left: 440, top: 372 },
    { left: 720, top: 360 },
    { left: 1010, top: 430 },
  ];

  return new ImageResponse(
    (
      <div
        style={{
          width: "100%",
          height: "100%",
          display: "flex",
          flexDirection: "column",
          justifyContent: "space-between",
          background: PAPER,
          padding: "72px 80px",
          fontFamily: "Georgia, serif",
          position: "relative",
        }}
      >
        <div style={{ width: 64, height: 5, background: ACCENT }} />

        <div style={{ display: "flex", flexDirection: "column" }}>
          <div
            style={{
              fontSize: 132,
              color: INK,
              letterSpacing: "-0.03em",
              lineHeight: 1,
            }}
          >
            Latent Tourism
          </div>
          <div
            style={{
              fontSize: 36,
              color: MUTED,
              marginTop: 28,
              fontFamily: "system-ui, sans-serif",
            }}
          >
            A travel app for the embedding space.
          </div>
        </div>

        <div
          style={{
            fontSize: 26,
            color: MUTED,
            letterSpacing: "0.18em",
            textTransform: "uppercase",
            fontFamily: "system-ui, sans-serif",
          }}
        >
          kendo &nbsp;→&nbsp; regret
        </div>

        {/* The route, reduced to its skeleton: dots on an arc. */}
        {stops.map((s, i) => (
          <div
            key={i}
            style={{
              position: "absolute",
              left: s.left - 9,
              top: s.top - 9,
              width: 18,
              height: 18,
              borderRadius: 18,
              background: i === 0 || i === stops.length - 1 ? ACCENT : PAPER,
              border: `3px solid ${i === 0 || i === stops.length - 1 ? ACCENT : RULE}`,
            }}
          />
        ))}
        {stops.slice(0, -1).map((s, i) => {
          const n = stops[i + 1];
          const dx = n.left - s.left;
          const dy = n.top - s.top;
          const len = Math.sqrt(dx * dx + dy * dy);
          const angle = (Math.atan2(dy, dx) * 180) / Math.PI;
          return (
            <div
              key={`l${i}`}
              style={{
                position: "absolute",
                left: s.left,
                top: s.top,
                width: len,
                height: 0,
                borderTop: `3px dashed ${ACCENT}`,
                transform: `rotate(${angle}deg)`,
                transformOrigin: "0 0",
              }}
            />
          );
        })}
      </div>
    ),
    { ...size },
  );
}

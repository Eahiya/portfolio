import { readFile } from "node:fs/promises";
import { join } from "node:path";
import { ImageResponse } from "next/og";

export const ogSize = { width: 1200, height: 630 };

const dir = join(process.cwd(), "src/assets/fonts");

/** The shared link-preview card: carbon, a red livery slash and a ghost "13". */
export async function ogCard({
  kicker,
  title,
  sub,
  big,
}: {
  kicker: string;
  title: string;
  sub: string;
  big?: boolean;
}) {
  const [headline, mono] = await Promise.all([
    readFile(join(dir, "BigShoulders-Bold.ttf")),
    readFile(join(dir, "JetBrainsMono-Regular.ttf")),
  ]);

  return new ImageResponse(
    <div
      style={{
        width: "100%",
        height: "100%",
        display: "flex",
        position: "relative",
        background: "#141417",
        color: "#f1f1ef",
        fontFamily: "Mono",
        overflow: "hidden",
      }}
    >
      <div
        style={{
          position: "absolute",
          right: -40,
          top: -170,
          fontFamily: "Headline",
          fontSize: 820,
          lineHeight: 1,
          color: "rgba(212,0,0,0.16)",
          letterSpacing: -20,
        }}
      >
        13
      </div>
      <div
        style={{
          position: "absolute",
          left: -120,
          bottom: 92,
          width: 760,
          height: 70,
          background: "#d40000",
          transform: "skewX(-28deg)",
        }}
      />
      <div
        style={{
          position: "absolute",
          left: -120,
          bottom: 66,
          width: 560,
          height: 12,
          background: "#f1f1ef",
          transform: "skewX(-28deg)",
        }}
      />

      <div style={{ display: "flex", flexDirection: "column", padding: "64px 72px", width: "100%" }}>
        <div
          style={{ display: "flex", alignItems: "center", gap: 14, fontSize: 22, letterSpacing: 4, color: "#a3a3a8" }}
        >
          <div style={{ width: 12, height: 12, borderRadius: 6, background: "#d40000" }} />
          {kicker.toUpperCase()}
        </div>
        <div
          style={{ display: "flex", alignItems: "flex-end", marginTop: 30, fontFamily: "Headline", lineHeight: 0.9 }}
        >
          <span style={{ fontSize: big ? 190 : 64 }}>EA</span>
          <span style={{ fontSize: big ? 190 : 64, color: "#d40000" }}>13</span>
        </div>
        <div
          style={{
            display: "flex",
            marginTop: big ? 26 : 22,
            maxWidth: 1000,
            fontFamily: "Headline",
            fontSize: big ? 76 : 92,
            lineHeight: 0.95,
          }}
        >
          {title.toUpperCase()}
        </div>
        <div style={{ display: "flex", marginTop: 18, fontSize: 28, color: "#d6d6d2" }}>{sub}</div>
      </div>
    </div>,
    {
      ...ogSize,
      fonts: [
        { name: "Headline", data: headline, style: "normal", weight: 700 },
        { name: "Mono", data: mono, style: "normal", weight: 400 },
      ],
    },
  );
}

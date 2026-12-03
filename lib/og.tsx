import { readFile } from "node:fs/promises";
import { join } from "node:path";
import { ImageResponse } from "next/og";
import { Suzanne, type Mood } from "@/components/Suzanne";
import type { JodiResult } from "./jodi";
import type { NameResult } from "./names";
import { headline } from "./score";

/**
 * Server-rendered share images: the 1200x630 link preview that WhatsApp shows,
 * and the 1080x1920 Instagram story. Both are drawn from the same data so the
 * preview, the story and the page always agree.
 *
 * These run through Satori, which only understands flexbox and inline styles.
 */

const INK = "#1b1235";
const MARIGOLD = "#ffc21a";
const PINK = "#ff3d7f";
const PAPER = "#fbf1d3";
const TEXT = "#2b2238";
const RED = "#c21f2d";
const GREEN = "#0f7a39";
const BLUE = "#2a3fa0";
const VIOLET = "#6a2c91";

export const CARD = { width: 1200, height: 630 };
export const STORY = { width: 1080, height: 1920 };

const FONT_DIR = join(process.cwd(), "assets/fonts");
let fontsPromise: ReturnType<typeof readFonts> | null = null;

async function readFonts() {
  const [baloo800, baloo700, type, rozha, hand] = await Promise.all([
    readFile(join(FONT_DIR, "baloo-2-latin-800-normal.woff")),
    readFile(join(FONT_DIR, "baloo-2-latin-700-normal.woff")),
    readFile(join(FONT_DIR, "special-elite-latin-400-normal.woff")),
    readFile(join(FONT_DIR, "rozha-one-latin-400-normal.woff")),
    readFile(join(FONT_DIR, "caveat-latin-700-normal.woff")),
  ]);
  return [
    { name: "Baloo", data: baloo800, weight: 800 as const, style: "normal" as const },
    { name: "Baloo", data: baloo700, weight: 700 as const, style: "normal" as const },
    { name: "Type", data: type, weight: 400 as const, style: "normal" as const },
    { name: "Rozha", data: rozha, weight: 400 as const, style: "normal" as const },
    { name: "Hand", data: hand, weight: 700 as const, style: "normal" as const },
  ];
}

function fonts() {
  fontsPromise ??= readFonts();
  return fontsPromise;
}

export type ShareArt = {
  form: string;
  heading: string;
  intro: string;
  name: string;
  /** Big number, already formatted, for example "87". */
  value: string;
  unit: [string, string];
  designation: string;
  lines: string[];
  linesLabel: string;
  closer: string;
  ink: string;
  stamp: [string, string];
  boxStamp: [string, string];
  thirdStamp: [string, string];
  /** Question for the person seeing this in a chat. */
  ask: string;
  cta: string;
  host: string;
  mood: Mood;
};

export function nameArt(result: NameResult, pct: number, host: string): ShareArt {
  const h = headline(pct);
  const red = h.flag === "red";
  const side = red ? result.red : result.green;
  return {
    form: red ? "FORM RF-420" : "FORM GF-001",
    heading: red ? "CERTIFICATE OF RED FLAG" : "CERTIFICATE OF GREEN FLAG",
    intro: "This is to certify that the name",
    name: result.display,
    value: String(h.value),
    unit: [red ? "RED" : "GREEN", "FLAG"],
    designation: side.title,
    lines: side.lines.slice(0, 3),
    linesLabel: "FINDINGS OF THE BUREAU",
    closer: side.closer,
    ink: red ? RED : GREEN,
    stamp: ["CERTIFIED", red ? "RED FLAG" : "GREEN FLAG"],
    boxStamp: ["VERIFIED BY THE", "GIRLS' GROUP CHAT"],
    thirdStamp: red ? ["APPROVED BY HOSTEL", "WHATSAPP GROUP"] : ["CLEARED FOR", "HARD LAUNCH"],
    ask: red ? "Is YOUR name a red flag?" : "Is YOUR name this green?",
    cta: "Check your name",
    host,
    mood: red ? "judging" : "happy",
  };
}

export function jodiArt(result: JodiResult, host: string): ShareArt {
  const bad = result.tier >= 3;
  return {
    form: "FORM JD-143",
    heading: "JODI REPORT",
    intro: "Compatibility disaster rating for",
    name: `${result.a.display} + ${result.b.display}`,
    value: String(result.disaster),
    unit: ["JODI", "DISASTER"],
    designation: result.title,
    lines: result.lines,
    linesLabel: "PREDICTED INCIDENTS",
    closer: result.closer,
    ink: bad ? RED : GREEN,
    stamp: result.tier >= 4 ? ["CERTIFIED", "DISASTER"] : bad ? ["PROCEED", "CAREFULLY"] : ["CLEARED FOR", "HARD LAUNCH"],
    boxStamp: ["BOTH BESTIES", "WERE CONSULTED"],
    thirdStamp: bad ? ["SCREENSHOTS", "ADVISED"] : ["GROUP CHAT", "APPROVED"],
    ask: "How bad is YOUR jodi?",
    cta: "Check your jodi",
    host,
    mood: bad ? "shook" : "happy",
  };
}

export function homeArt(host: string): ShareArt {
  return {
    form: "FORM RF-420",
    heading: "CERTIFICATE OF RED FLAG",
    intro: "This is to certify that the name",
    name: "Your name",
    value: "??",
    unit: ["RED", "FLAG"],
    designation: "To be decided by the public",
    lines: [],
    linesLabel: "",
    closer: "",
    ink: RED,
    stamp: ["CERTIFIED", "RED FLAG"],
    boxStamp: ["VERIFIED BY THE", "GIRLS' GROUP CHAT"],
    thirdStamp: ["APPROVED BY HOSTEL", "WHATSAPP GROUP"],
    ask: "Is YOUR name a red flag?",
    cta: "Check your name",
    host,
    mood: "judging",
  };
}

function sizeFor(name: string, steps: [number, number][]): number {
  for (const [maxLength, size] of steps) if (name.length <= maxLength) return size;
  return steps[steps.length - 1][1];
}

function Stamp({
  lines,
  color,
  rotate,
  size,
  style,
}: {
  lines: [string, string];
  color: string;
  rotate: number;
  size: number;
  style: React.CSSProperties;
}) {
  return (
    <div
      style={{
        position: "absolute",
        display: "flex",
        transform: `rotate(${rotate}deg)`,
        border: `${Math.round(size / 6)}px solid ${color}`,
        borderRadius: size / 2.4,
        padding: Math.round(size / 7),
        opacity: 0.82,
        ...style,
      }}
    >
      <div
        style={{
          display: "flex",
          flexDirection: "column",
          alignItems: "center",
          border: `${Math.max(2, Math.round(size / 14))}px solid ${color}`,
          borderRadius: size / 4,
          padding: `${Math.round(size / 3.2)}px ${Math.round(size / 1.6)}px ${Math.round(size / 8)}px`,
          color,
          fontFamily: "Baloo",
          fontWeight: 800,
          fontSize: size,
          lineHeight: 1,
          letterSpacing: size / 14,
        }}
      >
        <span>{lines[0]}</span>
        <span>{lines[1]}</span>
      </div>
    </div>
  );
}

function Cta({ art, scale }: { art: ShareArt; scale: number }) {
  return (
    <div style={{ display: "flex", flexDirection: "column", alignItems: "center" }}>
      <div
        style={{
          display: "flex",
          background: PINK,
          color: "#fff",
          border: `${5 * scale}px solid ${INK}`,
          borderRadius: 22 * scale,
          boxShadow: `${6 * scale}px ${6 * scale}px 0 ${INK}`,
          padding: `${14 * scale}px ${28 * scale}px ${4 * scale}px`,
          fontSize: 40 * scale,
          fontWeight: 800,
          lineHeight: 1,
          whiteSpace: "nowrap",
        }}
      >
        {art.cta}
      </div>
      <div style={{ display: "flex", marginTop: 16 * scale, fontFamily: "Type", fontSize: 25 * scale, color: INK }}>
        {art.host}
      </div>
    </div>
  );
}

function Card({ art }: { art: ShareArt }) {
  const nameSize = sizeFor(art.name, [
    [6, 104],
    [9, 86],
    [13, 66],
    [18, 52],
    [99, 40],
  ]);
  const unitSize = art.unit[1].length > 5 ? 44 : 62;
  return (
    <div
      style={{
        width: CARD.width,
        height: CARD.height,
        display: "flex",
        position: "relative",
        background: MARIGOLD,
        fontFamily: "Baloo",
        color: INK,
      }}
    >
      <div
        style={{
          position: "absolute",
          left: -260,
          top: -330,
          width: 1300,
          height: 1300,
          borderRadius: 650,
          background: "#ffb300",
          display: "flex",
        }}
      />
      <div
        style={{
          position: "absolute",
          left: 0,
          top: 0,
          width: CARD.width,
          height: CARD.height,
          border: `14px solid ${INK}`,
          display: "flex",
        }}
      />

      <div
        style={{
          position: "absolute",
          left: 56,
          top: 50,
          width: 700,
          height: 524,
          display: "flex",
          flexDirection: "column",
          padding: "34px 40px 30px",
          background: PAPER,
          border: `4px solid ${INK}`,
          boxShadow: `12px 12px 0 ${INK}`,
          transform: "rotate(-2.4deg)",
          color: TEXT,
        }}
      >
        <div
          style={{
            position: "absolute",
            left: 12,
            top: 12,
            width: 668,
            height: 492,
            border: `3px solid ${art.ink}`,
            display: "flex",
          }}
        />
        <div style={{ display: "flex", fontFamily: "Rozha", fontSize: 29, color: art.ink, lineHeight: 1.1 }}>
          AKHIL BHARATIYA RED FLAG BUREAU
        </div>
        <div
          style={{
            display: "flex",
            justifyContent: "space-between",
            marginTop: 6,
            paddingBottom: 6,
            borderBottom: `3px solid ${art.ink}`,
            fontFamily: "Type",
            fontSize: 17,
          }}
        >
          <span>{art.form}</span>
          <span>A PARODY. NOT A GOVT OFFICE.</span>
        </div>
        <div style={{ display: "flex", marginTop: 16, fontFamily: "Type", fontSize: 21 }}>{art.intro}</div>
        <div
          style={{
            display: "flex",
            marginTop: 8,
            fontSize: nameSize,
            fontWeight: 800,
            lineHeight: 1,
            textTransform: "uppercase",
            color: INK,
          }}
        >
          {art.name}
        </div>
        <div style={{ display: "flex", alignItems: "center", marginTop: 6, color: art.ink }}>
          <div style={{ display: "flex", fontSize: 178, fontWeight: 800, lineHeight: 1, letterSpacing: -5 }}>
            {art.value}%
          </div>
          <div
            style={{
              display: "flex",
              flexDirection: "column",
              marginLeft: 18,
              marginTop: -14,
              fontSize: unitSize,
              fontWeight: 800,
              lineHeight: 0.95,
            }}
          >
            <span>{art.unit[0]}</span>
            <span>{art.unit[1]}</span>
          </div>
        </div>
        <div
          style={{
            display: "flex",
            marginTop: "auto",
            paddingTop: 8,
            borderTop: `2px dashed ${TEXT}`,
            fontFamily: "Type",
            fontSize: 24,
          }}
        >
          {art.designation}
        </div>
      </div>

      <Stamp lines={art.boxStamp} color={BLUE} rotate={9} size={21} style={{ left: 470, top: 204 }} />
      <Stamp lines={art.stamp} color={art.ink} rotate={-10} size={25} style={{ left: 552, top: 438 }} />

      <div
        style={{
          position: "absolute",
          left: 806,
          top: 46,
          width: 346,
          height: 538,
          display: "flex",
          flexDirection: "column",
          alignItems: "center",
          justifyContent: "space-between",
        }}
      >
        <Suzanne size={168} mood={art.mood} />
        <div
          style={{
            display: "flex",
            textAlign: "center",
            justifyContent: "center",
            fontSize: 52,
            fontWeight: 800,
            lineHeight: 1,
          }}
        >
          {art.ask}
        </div>
        <Cta art={art} scale={0.86} />
      </div>
    </div>
  );
}

function Signature() {
  return (
    <div style={{ display: "flex", flexDirection: "column" }}>
      <span style={{ fontFamily: "Hand", fontSize: 66, lineHeight: 0.8, color: "#23307e" }}>Suzanne</span>
      <span style={{ fontFamily: "Type", fontSize: 20, letterSpacing: 2, borderTop: `2px solid ${TEXT}`, paddingTop: 6 }}>
        CHIEF BESTIE OFFICER
      </span>
    </div>
  );
}

function Label({ children, color }: { children: string; color: string }) {
  return (
    <div style={{ display: "flex", marginTop: 18, fontFamily: "Type", fontSize: 22, letterSpacing: 3, color }}>
      {children}
    </div>
  );
}

function Story({ art }: { art: ShareArt }) {
  const nameSize = sizeFor(art.name, [
    [6, 128],
    [9, 104],
    [13, 80],
    [18, 62],
    [99, 48],
  ]);
  const unitSize = art.unit[1].length > 5 ? 58 : 84;
  return (
    <div
      style={{
        width: STORY.width,
        height: STORY.height,
        display: "flex",
        flexDirection: "column",
        alignItems: "center",
        position: "relative",
        background: MARIGOLD,
        fontFamily: "Baloo",
        color: INK,
      }}
    >
      <div
        style={{
          position: "absolute",
          left: -410,
          top: -200,
          width: 1900,
          height: 1900,
          borderRadius: 950,
          background: "#ffb300",
          display: "flex",
        }}
      />
      <div
        style={{
          display: "flex",
          marginTop: 138,
          background: INK,
          color: MARIGOLD,
          padding: "12px 34px 4px",
          fontSize: 34,
          fontWeight: 800,
          letterSpacing: 9,
          transform: "rotate(-2deg)",
        }}
      >
        WHO&apos;S YOUR
      </div>
      <div
        style={{
          display: "flex",
          marginTop: 4,
          fontSize: 106,
          fontWeight: 800,
          lineHeight: 1,
          color: "#fff6df",
          textShadow: `5px 5px 0 ${INK}, -3px -3px 0 ${INK}, 3px -3px 0 ${INK}, -3px 3px 0 ${INK}, 9px 9px 0 ${PINK}`,
        }}
      >
        RED FLAG?
      </div>

      <div
        style={{
          width: 930,
          display: "flex",
          flexDirection: "column",
          marginTop: 20,
          padding: "42px 58px 36px",
          background: PAPER,
          border: `4px solid ${INK}`,
          boxShadow: `14px 14px 0 ${INK}`,
          transform: "rotate(-1.4deg)",
          color: TEXT,
          position: "relative",
        }}
      >
        <div
          style={{
            position: "absolute",
            left: 14,
            top: 14,
            right: 14,
            bottom: 14,
            border: `4px solid ${art.ink}`,
            display: "flex",
          }}
        />
        <div
          style={{
            display: "flex",
            justifyContent: "space-between",
            paddingBottom: 8,
            borderBottom: `3px solid ${art.ink}`,
            fontFamily: "Type",
            fontSize: 22,
          }}
        >
          <span>{art.form}</span>
          <span>A PARODY. NOT A GOVT OFFICE.</span>
        </div>
        <div
          style={{
            display: "flex",
            justifyContent: "center",
            marginTop: 18,
            fontFamily: "Type",
            fontSize: 21,
            letterSpacing: 3,
          }}
        >
          AKHIL BHARATIYA RED FLAG BUREAU
        </div>
        <div
          style={{
            display: "flex",
            justifyContent: "center",
            marginTop: 8,
            fontFamily: "Rozha",
            fontSize: 50,
            lineHeight: 1,
            color: art.ink,
          }}
        >
          {art.heading}
        </div>
        <div style={{ display: "flex", justifyContent: "center", marginTop: 18, fontFamily: "Type", fontSize: 27 }}>
          {art.intro}
        </div>
        <div
          style={{
            display: "flex",
            justifyContent: "center",
            textAlign: "center",
            marginTop: 10,
            fontSize: nameSize,
            fontWeight: 800,
            lineHeight: 1,
            textTransform: "uppercase",
            color: INK,
          }}
        >
          {art.name}
        </div>
        <div style={{ display: "flex", alignItems: "center", justifyContent: "center", marginTop: 4, color: art.ink }}>
          <div style={{ display: "flex", fontSize: 196, fontWeight: 800, lineHeight: 1, letterSpacing: -6 }}>
            {art.value}%
          </div>
          <div
            style={{
              display: "flex",
              flexDirection: "column",
              marginLeft: 22,
              marginTop: -20,
              fontSize: unitSize,
              fontWeight: 800,
              lineHeight: 0.95,
            }}
          >
            <span>{art.unit[0]}</span>
            <span>{art.unit[1]}</span>
          </div>
        </div>

        <div style={{ display: "flex", flexDirection: "column", position: "relative" }}>
          <Label color={art.ink}>OFFICIAL DESIGNATION</Label>
          <div
            style={{
              display: "flex",
              paddingBottom: 4,
              borderBottom: `2px dashed ${TEXT}`,
              fontFamily: "Type",
              fontSize: 36,
            }}
          >
            {art.designation}
          </div>
          <Stamp lines={art.boxStamp} color={BLUE} rotate={7} size={18} style={{ right: -14, top: -34 }} />
        </div>

        {art.lines.length > 0 && <Label color={art.ink}>{art.linesLabel}</Label>}
        {art.lines.map((line, i) => (
          <div
            key={line}
            style={{
              display: "flex",
              padding: "8px 0 6px",
              borderBottom: `2px dashed ${TEXT}`,
              fontFamily: "Type",
              fontSize: 29,
              lineHeight: 1.25,
            }}
          >
            <span style={{ width: 44, color: art.ink }}>{i + 1}.</span>
            <span style={{ display: "flex", flex: 1 }}>{line}</span>
          </div>
        ))}

        {art.closer && <Label color={art.ink}>REMARKS OF THE CHIEF BESTIE OFFICER</Label>}
        {art.closer && (
          <div
            style={{
              display: "flex",
              fontFamily: "Hand",
              fontSize: 52,
              lineHeight: 1.05,
              color: "#23307e",
              transform: "rotate(-1deg)",
            }}
          >
            &quot;{art.closer}&quot;
          </div>
        )}
        <div style={{ display: "flex", alignItems: "flex-end", marginTop: 22 }}>
          <Signature />
        </div>

        <Stamp lines={art.stamp} color={art.ink} rotate={-12} size={30} style={{ right: 26, bottom: 30 }} />
        <Stamp lines={art.thirdStamp} color={VIOLET} rotate={-7} size={17} style={{ left: 370, bottom: 40 }} />
      </div>

      <div style={{ display: "flex", alignItems: "center", marginTop: 34 }}>
        <Suzanne size={136} mood={art.mood} />
        <div style={{ display: "flex", flexDirection: "column", alignItems: "center", marginLeft: 30 }}>
          <div style={{ display: "flex", fontSize: 40, fontWeight: 800, lineHeight: 1, marginBottom: 12 }}>{art.ask}</div>
          <Cta art={art} scale={1.1} />
        </div>
      </div>
    </div>
  );
}

/** Link previews are cached for 10 minutes at the CDN, then refreshed in the background. */
const CACHE = "public, max-age=300, s-maxage=600, stale-while-revalidate=86400";

export async function renderShareImage(art: ShareArt, format: "card" | "story"): Promise<ImageResponse> {
  const size = format === "story" ? STORY : CARD;
  return new ImageResponse(format === "story" ? <Story art={art} /> : <Card art={art} />, {
    ...size,
    fonts: await fonts(),
    headers: { "Cache-Control": CACHE },
  });
}

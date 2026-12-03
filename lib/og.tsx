import { readFile } from "node:fs/promises";
import { join } from "node:path";
import { ImageResponse } from "next/og";
import { Suzanne, type Mood } from "@/components/Suzanne";
import { verdictOf } from "./hearing";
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
  /** Printed straight after the number. Defaults to "%". */
  suffix?: string;
  unit: [string, string];
  designation: string;
  lines: string[];
  linesLabel: string;
  closer: string;
  ink: string;
  stamp: [string, string];
  boxStamp: [string, string];
  thirdStamp: [string, string];
  /**
   * The link-preview headline, set like a news channel's lower third. It is the
   * one line that has to read when the image is a thumbnail in a chat.
   */
  flash: { tag: string; headline: string; color: string };
  /** What Suzanne says in her speech bubble on the link preview. */
  bubble: string;
  /** Short line under the headline. Keep it under about 50 characters. */
  ticker: string;
  /** Question for the person seeing this in a chat. */
  ask: string;
  cta: string;
  host: string;
  mood: Mood;
};

const ALERT_RED = "#e0202e";
const OBJECT: Record<string, string> = { m: "him", f: "her", n: "them" };

/** Which link the preview is for: the certificate, the "vote to save" link, or the courtroom. */
export type NameCardKind = "name" | "save" | "court";

export function nameArt(result: NameResult, pct: number, host: string, kind: NameCardKind = "name"): ShareArt {
  const h = headline(pct);
  const red = h.flag === "red";
  const side = red ? result.red : result.green;
  const who = result.display;
  const them = OBJECT[result.pronoun] ?? "them";

  const hook =
    kind === "save"
      ? red
        ? {
            flash: { tag: "SOS", headline: `${who} is at ${h.value}% red flag`, color: ALERT_RED },
            bubble: "Ek vote. Bas ek vote. Izzat ka sawaal hai.",
            ticker: `Vote to save ${them}. Or make it worse.`,
          }
        : {
            flash: { tag: "ALERT", headline: `Defend ${who}: ${h.value}% green flag`, color: GREEN },
            bubble: "Haters vote kar rahe hain. Tu bhi aa ja.",
            ticker: `Vote to keep ${them} green.`,
          }
      : kind === "court"
        ? {
            flash: { tag: "COURT", headline: `The People vs. ${who}`, color: VIOLET },
            bubble: "Order, order. Gawahi dene aa ja.",
            ticker: "Prosecute or defend. Anonymous allowed.",
          }
        : {
            flash: red
              ? { tag: "BREAKING", headline: `${who} declared ${h.value}% red flag`, color: ALERT_RED }
              : { tag: "GOOD NEWS", headline: `${who} certified ${h.value}% green flag`, color: GREEN },
            bubble: side.closer,
            ticker: `Official title: ${side.title}`,
          };

  return {
    form: red ? "FORM RF-420" : "FORM GF-001",
    heading: red ? "CERTIFICATE OF RED FLAG" : "CERTIFICATE OF GREEN FLAG",
    intro: "This is to certify that the name",
    name: who,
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
    ...hook,
    ask: red ? "Is YOUR name a red flag?" : "Is YOUR name this green?",
    cta: "Check your name",
    host,
    mood: kind === "save" ? "shook" : red ? "judging" : "happy",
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
    flash: {
      tag: bad ? "BREAKING" : "GOOD NEWS",
      headline: `${result.a.display} + ${result.b.display}: ${result.disaster}% disaster`,
      color: bad ? ALERT_RED : GREEN,
    },
    bubble: result.closer,
    ticker: `Forecast: ${result.title}`,
    ask: "How bad is YOUR jodi?",
    cta: "Check your jodi",
    host,
    mood: bad ? "shook" : "happy",
  };
}

/** The verdict of a voice hearing, in the same certificate style. */
export function hearingArt(display: string, result: { red: number; green: number }, host: string): ShareArt {
  const verdict = verdictOf(result);
  const red = verdict === "red";
  const green = verdict === "green";
  return {
    form: "FORM VH-007",
    heading: "VERDICT OF THE COURT",
    intro: "In the matter of The People versus",
    name: display,
    // Winner's votes first, so the number always reads as the winning margin.
    value: green ? `${result.green}-${result.red}` : `${result.red}-${result.green}`,
    suffix: "",
    unit: red ? ["GUILTY", "RED FLAG"] : green ? ["NOT", "GUILTY"] : ["HUNG", "JURY"],
    designation: red
      ? "Red flag, by vote of the room"
      : green
        ? "Green flag, by vote of the room"
        : "No verdict. Back to the group chat",
    lines: [
      `Votes for red flag: ${result.red}`,
      `Votes for green flag: ${result.green}`,
      "Argued out loud in a private voice hearing.",
    ],
    linesLabel: "RECORD OF THE HEARING",
    closer: red
      ? "Jury ne bol diya. Ab appeal mat karna."
      : green
        ? "Baizzat bari. Court ko bhi yakeen nahi ho raha."
        : "Jury confuse hai. Group chat mein phir se lado.",
    ink: red ? RED : green ? GREEN : BLUE,
    stamp: red ? ["GUILTY", "RED FLAG"] : green ? ["NOT", "GUILTY"] : ["HUNG", "JURY"],
    boxStamp: ["HEARD BY THE", "GROUP CHAT"],
    thirdStamp: ["CASE", "CLOSED"],
    flash: {
      tag: "VERDICT",
      headline: red
        ? `${display}: guilty, ${result.red}-${result.green}`
        : green
          ? `${display}: not guilty, ${result.green}-${result.red}`
          : `${display}: hung jury, ${result.red}-${result.green}`,
      color: red ? ALERT_RED : green ? GREEN : VIOLET,
    },
    bubble: red
      ? "Jury ne bol diya. Ab appeal mat karna."
      : green
        ? "Baizzat bari. Court ko bhi yakeen nahi ho raha."
        : "Jury confuse hai. Group chat mein phir se lado.",
    ticker: "Decided by vote in a voice hearing.",
    ask: "Put YOUR name on trial",
    cta: "Check your name",
    host,
    mood: red ? "judging" : green ? "happy" : "shook",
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
    flash: { tag: "BREAKING", headline: "Is your name a red flag?", color: ALERT_RED },
    bubble: "Naam bol. Tea main spill karungi.",
    ticker: "Type a first name. Get the certificate.",
    ask: "Is YOUR name a red flag?",
    cta: "Check your name",
    host,
    mood: "judging",
  };
}

/** Invitation to a voice hearing that has not reached a verdict yet. */
export function summonsArt(display: string, host: string): ShareArt {
  return {
    ...homeArt(host),
    form: "FORM VH-007",
    heading: "SUMMONS",
    intro: "You are called to the hearing of",
    name: display,
    value: "ON",
    suffix: "",
    unit: ["TRIAL", "NOW"],
    designation: "Private voice hearing",
    stamp: ["YOU ARE", "SUMMONED"],
    flash: { tag: "LIVE", headline: `You are summoned: ${display} on trial`, color: ALERT_RED },
    bubble: "Mic on kar. Court shuru hone wala hai.",
    ticker: "Voice hearing. Pick a side and join.",
    ask: "Pick a side and join",
    cta: "Join the hearing",
    mood: "shook",
  };
}

/** The leaderboard: whoever tops the red flag list right now. */
export function leaderboardArt(top: { display: string; pct: number } | null, host: string): ShareArt {
  if (!top) return homeArt(host);
  return {
    ...homeArt(host),
    form: "LIST MW-001",
    heading: "MOST WANTED",
    intro: "Top of the red flag list right now",
    name: top.display,
    value: String(top.pct),
    designation: "Number one on the red flag list",
    stamp: ["MOST", "WANTED"],
    flash: { tag: "MOST WANTED", headline: `#1 red flag today: ${top.display}`, color: ALERT_RED },
    bubble: "Top 10 mein tera naam toh nahi?",
    ticker: "Live rankings. Votes change them.",
    ask: "Is YOUR name on the list?",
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

/**
 * The link preview. Laid out like a news channel breaking a story, because the
 * image is usually seen as a small thumbnail in a chat: one loud headline in a
 * lower third, the certificate as evidence, and Suzanne reacting. Everything
 * that matters is set large; the small type is only texture.
 */
function Card({ art }: { art: ShareArt }) {
  const nameSize = sizeFor(art.name, [
    [6, 96],
    [9, 78],
    [13, 58],
    [18, 46],
    [99, 36],
  ]);
  const unitSize = art.unit[1].length > 5 ? 38 : 50;
  // As large as the headline can be and still fit beside its tag on one line.
  const tagWidth = art.flash.tag.length * 27 + 60;
  const headRoom = CARD.width - tagWidth - 60;
  const headSize = Math.max(30, Math.min(66, Math.floor(headRoom / (art.flash.headline.length * 0.56))));
  const bubbleSize = sizeFor(art.bubble, [
    [28, 46],
    [44, 39],
    [62, 33],
    [999, 28],
  ]);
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

      {/* Channel bar */}
      <div
        style={{
          position: "absolute",
          left: 0,
          top: 0,
          width: CARD.width,
          height: 74,
          background: INK,
          display: "flex",
          alignItems: "center",
          justifyContent: "space-between",
          padding: "0 40px",
        }}
      >
        <div style={{ display: "flex", alignItems: "center" }}>
          <div
            style={{
              display: "flex",
              alignItems: "center",
              background: ALERT_RED,
              color: "#fff",
              borderRadius: 10,
              padding: "9px 16px 1px",
              fontSize: 28,
              fontWeight: 800,
              letterSpacing: 2,
            }}
          >
            <div style={{ display: "flex", width: 15, height: 15, borderRadius: 8, background: "#fff", margin: "-8px 10px 0 0" }} />
            LIVE
          </div>
          <div style={{ display: "flex", marginLeft: 20, paddingTop: 7, color: MARIGOLD, fontSize: 33, fontWeight: 800, letterSpacing: 5 }}>
            RED FLAG NEWS
          </div>
        </div>
        <div style={{ display: "flex", fontFamily: "Type", fontSize: 20, color: "#fff6df" }}>A PARODY. JUST FOR FUN.</div>
      </div>

      {/* The certificate, as evidence */}
      <div
        style={{
          position: "absolute",
          left: 50,
          top: 106,
          width: 596,
          height: 322,
          display: "flex",
          flexDirection: "column",
          padding: "24px 30px 16px",
          background: PAPER,
          border: `4px solid ${INK}`,
          boxShadow: `10px 10px 0 ${INK}`,
          transform: "rotate(-2.6deg)",
          color: TEXT,
        }}
      >
        <div
          style={{
            position: "absolute",
            left: 10,
            top: 10,
            width: 568,
            height: 294,
            border: `3px solid ${art.ink}`,
            display: "flex",
          }}
        />
        <div
          style={{
            display: "flex",
            alignItems: "flex-end",
            justifyContent: "space-between",
            paddingBottom: 4,
            borderBottom: `3px solid ${art.ink}`,
            fontFamily: "Type",
            fontSize: 15,
          }}
        >
          <span style={{ fontFamily: "Rozha", fontSize: 21, color: art.ink }}>AKHIL BHARATIYA RED FLAG BUREAU</span>
          <span>{art.form}</span>
        </div>
        <div
          style={{
            display: "flex",
            marginTop: 12,
            fontSize: nameSize,
            fontWeight: 800,
            lineHeight: 1,
            textTransform: "uppercase",
            color: INK,
            whiteSpace: "nowrap",
          }}
        >
          {art.name}
        </div>
        <div style={{ display: "flex", alignItems: "center", marginTop: "auto", color: art.ink }}>
          <div style={{ display: "flex", fontSize: 148, fontWeight: 800, lineHeight: 1, letterSpacing: -4 }}>
            {art.value}
            {art.suffix ?? "%"}
          </div>
          <div
            style={{
              display: "flex",
              flexDirection: "column",
              marginLeft: 16,
              marginTop: -12,
              fontSize: unitSize,
              fontWeight: 800,
              lineHeight: 0.95,
            }}
          >
            <span>{art.unit[0]}</span>
            <span>{art.unit[1]}</span>
          </div>
        </div>
      </div>
      {/* Stamped across the top corner, where it can never cover the name or the number. */}
      <Stamp lines={art.stamp} color={art.ink} rotate={7} size={21} style={{ left: 478, top: 86 }} />

      {/* Suzanne reporting */}
      <div
        style={{
          position: "absolute",
          left: 694,
          top: 98,
          width: 462,
          height: 350,
          display: "flex",
          flexDirection: "column",
          alignItems: "flex-end",
          justifyContent: "space-between",
        }}
      >
        <div
          style={{
            display: "flex",
            width: 462,
            background: "#fff",
            border: `5px solid ${INK}`,
            borderRadius: 30,
            boxShadow: `7px 7px 0 ${INK}`,
            padding: "20px 26px 10px",
            fontSize: bubbleSize,
            fontWeight: 800,
            lineHeight: 1.12,
          }}
        >
          {art.bubble}
        </div>
        <div style={{ display: "flex", alignItems: "center" }}>
          <div style={{ display: "flex", flexDirection: "column", alignItems: "flex-end", marginRight: 16, fontFamily: "Type" }}>
            <span style={{ fontSize: 22, letterSpacing: 2 }}>SUZANNE</span>
            <span style={{ fontSize: 17 }}>Chief Bestie Officer</span>
            <span style={{ fontSize: 17 }}>reporting live</span>
          </div>
          <Suzanne size={148} mood={art.mood} />
        </div>
      </div>

      {/* Lower third: the headline */}
      <div
        style={{
          position: "absolute",
          left: 0,
          top: 462,
          width: CARD.width,
          height: 104,
          background: INK,
          display: "flex",
          alignItems: "center",
        }}
      >
        <div
          style={{
            display: "flex",
            alignItems: "center",
            height: 104,
            padding: "10px 28px 0",
            background: art.flash.color,
            color: "#fff",
            fontSize: 40,
            fontWeight: 800,
            letterSpacing: 2,
            whiteSpace: "nowrap",
          }}
        >
          {art.flash.tag}
        </div>
        <div
          style={{
            display: "flex",
            flex: 1,
            padding: "10px 0 0 28px",
            color: "#fff",
            fontSize: headSize,
            fontWeight: 800,
            lineHeight: 1,
            textTransform: "uppercase",
            whiteSpace: "nowrap",
          }}
        >
          {art.flash.headline}
        </div>
      </div>
      <div
        style={{
          position: "absolute",
          left: 0,
          top: 566,
          width: CARD.width,
          height: 64,
          background: "#fff6df",
          display: "flex",
          alignItems: "center",
          justifyContent: "space-between",
          padding: "0 36px",
        }}
      >
        <div style={{ display: "flex", paddingTop: 7, fontSize: 29, fontWeight: 800, whiteSpace: "nowrap" }}>{art.ticker}</div>
        <div
          style={{
            display: "flex",
            background: PINK,
            color: "#fff",
            borderRadius: 12,
            padding: "9px 18px 2px",
            fontSize: 26,
            fontWeight: 800,
            whiteSpace: "nowrap",
          }}
        >
          {art.host}
        </div>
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
            {art.value}
            {art.suffix ?? "%"}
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

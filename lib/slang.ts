/**
 * Big slang words that slam across the screen at the same moments as the big
 * sounds: "COOKED", "FAAAAAH", "SLAY". Purely decoration. Anything a person
 * needs to know is also on the page in ordinary text.
 *
 * Call slang() from anywhere in the browser; <SlangLayer /> in the layout
 * draws it. Like the sounds, each moment has several words and never shows
 * the same one twice running.
 */
export type SlangTone = "red" | "green" | "ink" | "gold";
/** How the word moves. */
export type SlangMove = "slam" | "stretch" | "wobble" | "rise" | "zoom" | "drop";

export type SlangShout = {
  text: string;
  tone: SlangTone;
  move: SlangMove;
  /** Tilt in degrees. */
  tilt: number;
  /** Distance from the top of the screen, in percent. */
  top: number;
};

export const SLANG_EVENT = "rfb:slang";

type Options = { tone?: SlangTone; move?: SlangMove; delay?: number; top?: number };

const MOVES: SlangMove[] = ["slam", "wobble", "rise", "zoom", "drop"];
let lastMove: SlangMove | null = null;
let lastText: string | null = null;

/** Show one word. `delay` is in seconds, to line it up with a sound. */
export function slang(text: string, options: Options = {}): void {
  if (typeof window === "undefined") return;
  const choices = MOVES.filter((move) => move !== lastMove);
  const move = options.move ?? choices[Math.floor(Math.random() * choices.length)];
  lastMove = move;
  const shout: SlangShout = {
    text,
    tone: options.tone ?? "ink",
    move,
    tilt: Math.round((Math.random() * 2 - 1) * 9),
    top: options.top ?? 34 + Math.random() * 16,
  };
  const fire = () => window.dispatchEvent(new CustomEvent<SlangShout>(SLANG_EVENT, { detail: shout }));
  if (options.delay) setTimeout(fire, options.delay * 1000);
  else fire();
}

/** Show one of several words, never the same one twice running. */
export function slangAny(texts: readonly string[], options: Options = {}): void {
  const choices = texts.length > 1 ? texts.filter((text) => text !== lastText) : texts;
  const text = choices[Math.floor(Math.random() * choices.length)];
  if (!text) return;
  lastText = text;
  slang(text, options);
}

// The words. Dating-file humour only, same rules as every other line on the site.
export const SLANG = {
  red: ["COOKED 💀", "RUN.", "NAAAH", "RED FLAG 🚩", "TOXIC ERA", "BRO… NO", "IT'S GIVING ICK", "YIKES", "BLOCK ✋"],
  veryRed: ["FINAL BOSS 🚩", "EMERGENCY 🚨", "MEGA COOKED 💀", "WALKING ICK"],
  green: ["SLAY ✨", "ATE 💅", "W", "GREEN FLAG 🟢", "RARE PIECE", "KEEPER", "NO NOTES"],
  veryGreen: ["CERTIFIED W 👑", "TOO GOOD?? 🤨", "MAIN CHARACTER ✨"],
  wrong: ["FAAAAAAH", "L", "DELULU", "SKILL ISSUE", "NAHIIII"],
  right: ["CLOCKED 🎯", "KNEW IT", "RIZZ DETECTIVE"],
  reject: ["AAYEIN?", "HAIN?", "BRUH", "NICE TRY", "KYA?"],
  voteRed: ["🚩 FLAGGED", "EXPOSED", "ICK +1"],
  voteGreen: ["W +1", "SAVED 🟢", "DEFENDED"],
  already: ["ONE VOTE, BESTIE"],
  objection: ["OBJECTION!", "TEA SPILLED ☕", "EXPOSED"],
  defence: ["DEFENDED 🛡️", "LET THEM COOK", "INNOCENT??"],
  guilty: ["GUILTY 🔨", "COOKED 💀"],
  notGuilty: ["NOT GUILTY 🟢", "FREE THEM"],
  hung: ["HUNG JURY 🤷", "MID."],
  topRank: ["FAMOUS 💀", "HALL OF SHAME", "ICON BEHAVIOUR"],
  topGreen: ["HALL OF FAME 👑", "ICON"],
  chaos: ["CHAOS 🔥", "DISASTER", "SITUATIONSHIP"],
  cute: ["CUTE 🥹", "SHIP IT 🚢", "ENDGAME"],
} as const;

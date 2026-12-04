import type { ReactNode } from "react";

/**
 * The cartoon figure both mini games are played on: a round-headed training
 * dummy with the name on its chest. It is drawn the same for every name,
 * in emoji yellow, because a name tells us nothing about a person.
 */
export type BuddyMood =
  // The Ring of Closure, from full ego to none
  | "smug"
  | "gaslight"
  | "bargain"
  | "cry"
  | "broken"
  | "ko"
  // The Bare Minimum Awards, from unbothered to melted
  | "shy"
  | "blush"
  | "hearts"
  | "melt";

const INK = "#1b1235";

const x = (cx: number, cy: number, r = 8) => (
  <g stroke={INK} strokeWidth={5} strokeLinecap="round">
    <line x1={cx - r} y1={cy - r} x2={cx + r} y2={cy + r} />
    <line x1={cx - r} y1={cy + r} x2={cx + r} y2={cy - r} />
  </g>
);

const tear = (cx: number, delay: number) => (
  <ellipse className="buddy-tear" style={{ animationDelay: `${delay}s` }} cx={cx} cy={92} rx={5} ry={8} fill="#4cc9f0" stroke={INK} strokeWidth={2} />
);

function face(mood: BuddyMood): ReactNode {
  const line = { stroke: INK, strokeWidth: 5, strokeLinecap: "round" as const, fill: "none" };
  switch (mood) {
    case "smug":
      return (
        <>
          <path d="M70 72 h22" {...line} />
          <path d="M108 72 h22" {...line} />
          <path d="M72 62 l20 -5" {...line} strokeWidth={4} />
          <path d="M128 62 l-20 -5" {...line} strokeWidth={4} />
          <path d="M84 100 q22 12 34 -6" {...line} />
        </>
      );
    case "gaslight":
      return (
        <>
          <circle cx={80} cy={72} r={10} fill="#fff" stroke={INK} strokeWidth={4} />
          <circle cx={120} cy={72} r={10} fill="#fff" stroke={INK} strokeWidth={4} />
          <circle cx={82} cy={73} r={4} fill={INK} />
          <circle cx={122} cy={73} r={4} fill={INK} />
          <ellipse cx={100} cy={103} rx={9} ry={11} fill={INK} />
        </>
      );
    case "bargain":
      return (
        <>
          {x(80, 72)}
          <circle cx={120} cy={72} r={10} fill="#fff" stroke={INK} strokeWidth={4} />
          <circle cx={120} cy={74} r={4} fill={INK} />
          <path d="M80 104 q7 -9 13 0 q7 9 13 0 q7 -9 14 0" {...line} />
          <text x={140} y={48} fontSize={22}>💫</text>
        </>
      );
    case "cry":
      return (
        <>
          <path d="M70 76 q10 -12 20 0" {...line} />
          <path d="M110 76 q10 -12 20 0" {...line} />
          {tear(78, 0)}
          {tear(122, 0.35)}
          <path d="M80 110 q20 -22 40 0 q-20 12 -40 0 z" fill={INK} stroke={INK} strokeWidth={4} />
        </>
      );
    case "broken":
      return (
        <>
          <circle cx={80} cy={74} r={13} fill="#fff" stroke={INK} strokeWidth={4} />
          <circle cx={120} cy={74} r={13} fill="#fff" stroke={INK} strokeWidth={4} />
          <circle cx={80} cy={76} r={7} fill={INK} />
          <circle cx={120} cy={76} r={7} fill={INK} />
          <circle cx={83} cy={72} r={3} fill="#fff" />
          <circle cx={123} cy={72} r={3} fill="#fff" />
          {tear(72, 0.1)}
          {tear(128, 0.5)}
          <path d="M88 108 q6 -6 12 0 q6 6 12 0" {...line} />
        </>
      );
    case "ko":
      return (
        <>
          {x(80, 72, 9)}
          {x(120, 72, 9)}
          <path d="M84 102 h32" {...line} />
          <path d="M100 102 q10 0 10 12 q-5 6 -10 0 z" fill="#ff5a8a" stroke={INK} strokeWidth={3} />
        </>
      );
    case "shy":
      return (
        <>
          <circle cx={84} cy={74} r={5} fill={INK} />
          <circle cx={124} cy={74} r={5} fill={INK} />
          <path d="M90 102 q10 8 20 0" {...line} />
        </>
      );
    case "blush":
      return (
        <>
          <path d="M70 76 q10 -12 20 0" {...line} />
          <path d="M110 76 q10 -12 20 0" {...line} />
          <path d="M84 100 q16 16 32 0" {...line} />
        </>
      );
    case "hearts":
      return (
        <>
          <text x={67} y={84} fontSize={26}>❤️</text>
          <text x={107} y={84} fontSize={26}>❤️</text>
          <path d="M82 98 q18 22 36 0 z" fill={INK} stroke={INK} strokeWidth={4} strokeLinejoin="round" />
        </>
      );
    case "melt":
      return (
        <>
          <path d="M68 74 q5 -7 10 0 q5 7 10 0" {...line} />
          <path d="M112 74 q5 -7 10 0 q5 7 10 0" {...line} />
          <path d="M78 98 q22 26 44 0 z" fill={INK} stroke={INK} strokeWidth={4} strokeLinejoin="round" />
          <text className="buddy-steam" x={52} y={30} fontSize={20}>♨️</text>
          <text className="buddy-steam" style={{ animationDelay: "0.4s" }} x={128} y={30} fontSize={20}>♨️</text>
        </>
      );
  }
}

export function GameBuddy({
  name,
  mood,
  blush = 0,
  bumps = 0,
  tone,
}: {
  name: string;
  mood: BuddyMood;
  /** 0 to 1: how red the cheeks are. */
  blush?: number;
  /** Cartoon lumps on the head, 0 to 3. */
  bumps?: number;
  tone: "red" | "green";
}) {
  const shirt = tone === "red" ? "#ff3d7f" : "#00a19b";
  const label = name.toUpperCase();
  const size = Math.min(22, 150 / Math.max(label.length, 4));
  return (
    <svg viewBox="0 0 200 270" className="buddy-svg" role="img" aria-label={`A cartoon training dummy labelled ${name}`}>
      {/* stand */}
      <ellipse cx={100} cy={256} rx={62} ry={11} fill={INK} opacity={0.25} />
      <rect x={92} y={222} width={16} height={30} rx={5} fill={INK} />
      <rect x={66} y={246} width={68} height={12} rx={6} fill={INK} />
      {/* body: a stuffed pillow with the name pinned on */}
      <rect x={38} y={118} width={124} height={112} rx={44} fill={shirt} stroke={INK} strokeWidth={6} />
      <path d="M52 150 q-6 26 2 52" stroke={INK} strokeWidth={3} strokeDasharray="5 6" fill="none" opacity={0.5} />
      <path d="M148 150 q6 26 -2 52" stroke={INK} strokeWidth={3} strokeDasharray="5 6" fill="none" opacity={0.5} />
      <g transform="rotate(-4 100 172)">
        <rect x={54} y={154} width={92} height={38} rx={6} fill="#fff6df" stroke={INK} strokeWidth={4} />
        <circle cx={100} cy={154} r={4} fill="#d2212e" stroke={INK} strokeWidth={2} />
        <text x={100} y={172 + size * 0.36} textAnchor="middle" fontSize={size} fontWeight={800} fill={INK} fontFamily="var(--font-baloo), system-ui, sans-serif">
          {label}
        </text>
      </g>
      {/* head */}
      {bumps >= 1 && <circle cx={132} cy={34} r={12} fill="#ff8fa3" stroke={INK} strokeWidth={4} />}
      {bumps >= 2 && <circle cx={72} cy={30} r={11} fill="#ff8fa3" stroke={INK} strokeWidth={4} />}
      {bumps >= 3 && <circle cx={102} cy={20} r={10} fill="#ff8fa3" stroke={INK} strokeWidth={4} />}
      <circle cx={100} cy={78} r={54} fill="#ffd54a" stroke={INK} strokeWidth={6} />
      <path d="M78 28 q10 -16 22 -2 q8 -14 22 0" stroke={INK} strokeWidth={5} strokeLinecap="round" fill="none" />
      {bumps >= 2 && <text x={56} y={44} fontSize={18}>🩹</text>}
      {/* cheeks */}
      <ellipse cx={64} cy={96} rx={13} ry={8} fill="#ff4d6d" opacity={Math.min(1, 0.12 + blush * 0.88)} />
      <ellipse cx={136} cy={96} rx={13} ry={8} fill="#ff4d6d" opacity={Math.min(1, 0.12 + blush * 0.88)} />
      {face(mood)}
    </svg>
  );
}

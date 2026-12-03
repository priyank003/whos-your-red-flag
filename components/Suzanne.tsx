/**
 * Suzanne, Chief Bestie Officer. Drawn with plain SVG shapes and inline
 * attributes only, so the same component works on the site and inside the
 * server-rendered share images.
 */
export type Mood = "judging" | "happy" | "shook";

const INK = "#1b1235";
const SKIN = "#e3a57a";

export function Suzanne({
  size = 96,
  mood = "judging",
  bg = "#ff3d7f",
  title = "Suzanne, Chief Bestie Officer",
}: {
  size?: number;
  mood?: Mood;
  bg?: string;
  title?: string;
}) {
  return (
    <svg
      width={size}
      height={size}
      viewBox="0 0 120 120"
      role="img"
      aria-label={title}
      xmlns="http://www.w3.org/2000/svg"
    >
      <circle cx="60" cy="60" r="57" fill={bg} stroke={INK} strokeWidth="5" />
      {/* messy bun with a claw clip */}
      <circle cx="62" cy="22" r="14" fill={INK} />
      <path d="M72 12 l9 -6 M76 20 l10 -1" stroke={INK} strokeWidth="3" strokeLinecap="round" />
      {/* hair */}
      <path
        d="M27 70 C22 40 40 27 60 27 C80 27 98 40 93 70 C95 88 91 100 86 106 L34 106 C29 100 25 88 27 70 Z"
        fill={INK}
      />
      {/* hoodie */}
      <path
        d="M24 117 C27 99 44 95 60 95 C76 95 93 99 96 117 Z"
        fill="#00a19b"
        stroke={INK}
        strokeWidth="3"
        strokeLinejoin="round"
      />
      <path d="M54 97 l2 10 M66 97 l-2 10" stroke="#fff6df" strokeWidth="2.5" strokeLinecap="round" />
      {/* neck and face */}
      <rect x="53" y="84" width="14" height="14" rx="5" fill="#cf9166" />
      <ellipse cx="60" cy="65" rx="25" ry="27" fill={SKIN} stroke={INK} strokeWidth="3" />
      {/* curtain bangs */}
      <path d="M34 62 C32 42 46 34 61 37 C51 45 44 54 34 62 Z" fill={INK} />
      <path d="M86 62 C88 42 74 34 59 37 C69 45 76 54 86 62 Z" fill={INK} />
      {/* claw clip */}
      <path
        d="M50 31 Q62 21 74 31 L71 36 Q62 29 53 36 Z"
        fill="#ffc21a"
        stroke={INK}
        strokeWidth="2"
        strokeLinejoin="round"
      />
      {/* hoops */}
      <circle cx="35" cy="77" r="5" fill="none" stroke="#ffc21a" strokeWidth="2.5" />
      <circle cx="85" cy="77" r="5" fill="none" stroke="#ffc21a" strokeWidth="2.5" />
      {/* blush */}
      <circle cx="44" cy="74" r="4.5" fill="#ff3d7f" opacity="0.45" />
      <circle cx="76" cy="74" r="4.5" fill="#ff3d7f" opacity="0.45" />

      {mood === "judging" && (
        <g>
          {/* side-eye, half-lidded */}
          <ellipse cx="50" cy="66" rx="6.2" ry="4.6" fill="#fff" stroke={INK} strokeWidth="2" />
          <ellipse cx="71" cy="66" rx="6.2" ry="4.6" fill="#fff" stroke={INK} strokeWidth="2" />
          <circle cx="53.4" cy="66.6" r="2.8" fill={INK} />
          <circle cx="74.4" cy="66.6" r="2.8" fill={INK} />
          <path d="M43.4 64.4 Q50 61 56.6 64.4" stroke={INK} strokeWidth="3.2" fill="none" strokeLinecap="round" />
          <path d="M64.4 64.4 Q71 61 77.6 64.4" stroke={INK} strokeWidth="3.2" fill="none" strokeLinecap="round" />
          {/* one flat brow, one raised */}
          <path d="M43 58.5 L56 59.5" stroke={INK} strokeWidth="3" strokeLinecap="round" />
          <path d="M65 55.5 Q71 50 79 54" stroke={INK} strokeWidth="3" fill="none" strokeLinecap="round" />
          {/* smirk */}
          <path d="M52 80 Q60 83.5 67.5 77" stroke={INK} strokeWidth="3" fill="none" strokeLinecap="round" />
        </g>
      )}

      {mood === "happy" && (
        <g>
          <path d="M44 67 Q50 60 56 67" stroke={INK} strokeWidth="3.2" fill="none" strokeLinecap="round" />
          <path d="M65 67 Q71 60 77 67" stroke={INK} strokeWidth="3.2" fill="none" strokeLinecap="round" />
          <path d="M43 57 Q50 53 56 56" stroke={INK} strokeWidth="3" fill="none" strokeLinecap="round" />
          <path d="M65 56 Q71 53 78 57" stroke={INK} strokeWidth="3" fill="none" strokeLinecap="round" />
          <path
            d="M50 76 Q60 88 70 76 Z"
            fill="#fff6df"
            stroke={INK}
            strokeWidth="3"
            strokeLinejoin="round"
          />
        </g>
      )}

      {mood === "shook" && (
        <g>
          <circle cx="50" cy="66" r="6" fill="#fff" stroke={INK} strokeWidth="2" />
          <circle cx="71" cy="66" r="6" fill="#fff" stroke={INK} strokeWidth="2" />
          <circle cx="50" cy="66" r="2.6" fill={INK} />
          <circle cx="71" cy="66" r="2.6" fill={INK} />
          <path d="M43 55 Q50 50 56 54" stroke={INK} strokeWidth="3" fill="none" strokeLinecap="round" />
          <path d="M65 54 Q71 50 78 55" stroke={INK} strokeWidth="3" fill="none" strokeLinecap="round" />
          <ellipse cx="60" cy="81" rx="4.5" ry="5.5" fill={INK} />
        </g>
      )}
    </svg>
  );
}

/** The bureau's parody seal: a flag in a ring. Deliberately nothing like a state emblem. */
export function BureauSeal({ size = 44, color = INK }: { size?: number; color?: string }) {
  return (
    <svg width={size} height={size} viewBox="0 0 60 60" aria-hidden="true" xmlns="http://www.w3.org/2000/svg">
      <circle cx="30" cy="30" r="27" fill="none" stroke={color} strokeWidth="3" />
      <circle cx="30" cy="30" r="21.5" fill="none" stroke={color} strokeWidth="1.2" strokeDasharray="2 2.4" />
      <path d="M24 15 V46" stroke={color} strokeWidth="3" strokeLinecap="round" />
      <path d="M25.5 16 C31 13 35 20 42 17 V30 C35 33 31 26 25.5 29 Z" fill={color} />
      <path d="M18 46 H31" stroke={color} strokeWidth="3" strokeLinecap="round" />
    </svg>
  );
}

/** Flag icon for places where an emoji would render differently per phone. */
export function FlagIcon({ color, size = 24 }: { color: string; size?: number }) {
  return (
    <svg width={size} height={size} viewBox="0 0 24 24" aria-hidden="true" xmlns="http://www.w3.org/2000/svg">
      <path d="M6 3 V22" stroke={INK} strokeWidth="2.6" strokeLinecap="round" />
      <path d="M7.5 4 C11 2 14 6.5 19 4.5 V13.5 C14 15.5 11 11 7.5 13 Z" fill={color} stroke={INK} strokeWidth="1.6" strokeLinejoin="round" />
    </svg>
  );
}

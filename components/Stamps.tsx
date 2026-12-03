import type { CSSProperties, ReactNode } from "react";

/**
 * Rubber stamps. The rough ink comes from one SVG filter (InkFilter) that has
 * to be on the page once; each stamp slams in with a CSS animation.
 */

export function InkFilter() {
  return (
    <svg width="0" height="0" style={{ position: "absolute" }} aria-hidden="true">
      <defs>
        <filter id="rfb-ink" x="-6%" y="-6%" width="112%" height="112%">
          <feTurbulence type="fractalNoise" baseFrequency="0.55" numOctaves="3" seed="7" result="noise" />
          <feColorMatrix
            in="noise"
            type="matrix"
            values="0 0 0 0 0  0 0 0 0 0  0 0 0 0 0  -2.4 0 0 0 2.05"
            result="mask"
          />
          <feComposite in="SourceGraphic" in2="mask" operator="in" />
        </filter>
      </defs>
    </svg>
  );
}

type StampProps = {
  color: string;
  /** Rotation in degrees. Stamps are never straight. */
  rotate: number;
  /** Seconds before the stamp lands. */
  delay: number;
  className?: string;
  style?: CSSProperties;
};

function stampStyle({ color, rotate, delay, style }: StampProps): CSSProperties {
  return { color, "--r": `${rotate}deg`, "--d": `${delay}s`, ...style } as CSSProperties;
}

/** Round stamp: text around the ring, two bold lines in the middle. */
export function RoundStamp({
  top,
  bottom,
  center,
  size = 124,
  id,
  ...rest
}: StampProps & { top: string; bottom: string; center: [string, string]; size?: number; id: string }) {
  return (
    <div className={`stamp ${rest.className ?? ""}`} style={stampStyle(rest)} aria-hidden="true">
      <svg width={size} height={size} viewBox="0 0 200 200" xmlns="http://www.w3.org/2000/svg">
        <defs>
          <path id={`${id}-t`} d="M 28 100 A 72 72 0 0 1 172 100" />
          <path id={`${id}-b`} d="M 16 100 A 84 84 0 0 0 184 100" />
        </defs>
        <g fill="none" stroke="currentColor">
          <circle cx="100" cy="100" r="95" strokeWidth="6" />
          <circle cx="100" cy="100" r="86" strokeWidth="2" />
          <circle cx="100" cy="100" r="56" strokeWidth="2.5" />
        </g>
        <g fill="currentColor" fontFamily="var(--font-baloo), sans-serif" fontWeight="800" textAnchor="middle">
          <text fontSize="16.5" letterSpacing="2.2">
            <textPath href={`#${id}-t`} startOffset="50%">
              {top}
            </textPath>
          </text>
          <text fontSize="15" letterSpacing="2.5">
            <textPath href={`#${id}-b`} startOffset="50%">
              {bottom}
            </textPath>
          </text>
          <text x="100" y="95" fontSize="23" letterSpacing="0.5">
            {center[0]}
          </text>
          <text x="100" y="122" fontSize="27" letterSpacing="0.5">
            {center[1]}
          </text>
        </g>
      </svg>
    </div>
  );
}

/** Rectangular stamp with a double border. */
export function BoxStamp({ children, ...rest }: StampProps & { children: ReactNode }) {
  return (
    <div className={`stamp stamp-box ${rest.className ?? ""}`} style={stampStyle(rest)} aria-hidden="true">
      {children}
    </div>
  );
}

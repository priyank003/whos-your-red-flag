"use client";

import { useState } from "react";
import type { JodiResult } from "@/lib/jodi";
import type { NameResult } from "@/lib/names";
import { headline } from "@/lib/score";
import { BureauSeal } from "./Suzanne";
import { BoxStamp, InkFilter, RoundStamp } from "./Stamps";

const RED_INK = "#c21f2d";
const GREEN_INK = "#0f7a39";
const BLUE_INK = "#2a3fa0";
const VIOLET_INK = "#6a2c91";

function nameSize(name: string): string {
  const n = name.length;
  if (n <= 6) return "2.9rem";
  if (n <= 9) return "2.35rem";
  if (n <= 12) return "1.85rem";
  return "1.5rem";
}

function CertHead({ ink }: { ink: string }) {
  return (
    <header className="cert-head">
      <BureauSeal size={46} color={ink} />
      <div>
        <p className="cert-bureau">
          Akhil Bharatiya
          <br />
          Red Flag Bureau
        </p>
        <p className="cert-office">Office of the Chief Bestie Officer</p>
      </div>
    </header>
  );
}

function CertFoot({
  host,
  validUntil,
  dateStamp,
  sealStamp,
}: {
  host: string;
  validUntil: string;
  /** Stamp that lands over the date lines. */
  dateStamp: React.ReactNode;
  /** Stamp that lands on the "place seal here" circle. */
  sealStamp: React.ReactNode;
}) {
  return (
    <>
      <div className="cert-dates">
        <b>Date of issue:</b> today, obviously
        <br />
        <b>Valid until:</b> {validUntil}
        {dateStamp}
      </div>
      <footer className="cert-foot">
        <div className="cert-signature">
          <span className="cert-sig">Suzanne</span>
          Chief Bestie Officer
        </div>
        <div className="cert-seal">
          Place
          <br />
          seal here
          {sealStamp}
        </div>
      </footer>
      <p className="cert-fine">
        Satire, just for fun. Made from votes and vibes, not from any real person. Check your name at {host}
      </p>
    </>
  );
}

function Rosette() {
  const points = Array.from({ length: 16 }, (_, i) => {
    const a = (i * Math.PI) / 8;
    const r = i % 2 === 0 ? 34 : 27;
    return `${(40 + r * Math.cos(a)).toFixed(1)},${(40 + r * Math.sin(a)).toFixed(1)}`;
  }).join(" ");
  return (
    <svg className="rosette" width="76" height="96" viewBox="0 0 80 100" aria-hidden="true">
      <path d="M26 58 L18 98 L32 88 L40 98 L40 58 Z" fill="#12863f" stroke="#1b1235" strokeWidth="2.5" />
      <path d="M54 58 L62 98 L48 88 L40 98 L40 58 Z" fill="#0f7a39" stroke="#1b1235" strokeWidth="2.5" />
      <polygon points={points} fill="#ffc21a" stroke="#1b1235" strokeWidth="2.5" strokeLinejoin="round" />
      <circle cx="40" cy="40" r="20" fill="#fff6df" stroke="#1b1235" strokeWidth="2" />
      <text
        x="40"
        y="38"
        textAnchor="middle"
        fontFamily="var(--font-baloo), sans-serif"
        fontWeight="800"
        fontSize="10.5"
        fill="#0f7a39"
      >
        ZERO
      </text>
      <text
        x="40"
        y="50"
        textAnchor="middle"
        fontFamily="var(--font-baloo), sans-serif"
        fontWeight="800"
        fontSize="13"
        fill="#0f7a39"
      >
        ICK
      </text>
    </svg>
  );
}

/** The name certificate. `pct` is the current red-flag percentage. */
export function NameCertificate({
  result,
  pct,
  shown,
  host,
  bump = 0,
}: {
  result: NameResult;
  /** Current red-flag percentage, used for the verdict and the meter. */
  pct: number;
  /** Number to print, which may be mid count-up. */
  shown?: number;
  host: string;
  /** Goes up by one each time a vote lands, to make the number jump. */
  bump?: number;
}) {
  const [declassified, setDeclassified] = useState(false);
  const h = headline(pct);
  const red = h.flag === "red";
  const side = red ? result.red : result.green;
  const ink = red ? RED_INK : GREEN_INK;
  const printed = shown === undefined ? h.value : red ? shown : 100 - shown;
  const extra = side.lines[3];

  return (
    <article
      className={`cert cert-thud ${red ? "cert-red" : "cert-green"}`}
      aria-label={`Certificate: ${result.display} is ${h.label}`}
    >
      <InkFilter />
      {!red && <Rosette />}
      <CertHead ink={ink} />
      <div className="cert-meta">
        <span>Form {red ? "RF-420" : "GF-001"}</span>
        <span>Sr. No. {result.serial}</span>
      </div>
      <p className="cert-parody">(A parody. Not a government office. Obviously.)</p>

      <h2 className="cert-title">Certificate of {red ? "Red Flag" : "Green Flag"}</h2>
      <p className="cert-line">This is to certify that the name</p>
      <p className="cert-name" style={{ fontSize: nameSize(result.display) }}>
        {result.display}
      </p>
      <p className="cert-line">has been examined by the girls&apos; group chat and found to be</p>
      <div className="cert-pct">
        {/* Two names for one animation, so each new vote replays it. */}
        <span className={`cert-pct-num ${bump === 0 ? "" : bump % 2 ? "bump-a" : "bump-b"}`}>{printed}%</span>
        <span className="cert-pct-label">
          {red ? "Red" : "Green"}
          <br />
          Flag
        </span>
      </div>
      <div className="cert-meter" aria-hidden="true">
        <i style={{ left: `${Math.min(97, Math.max(3, pct))}%` }} />
      </div>
      <div className="cert-meter-ends" aria-hidden="true">
        <span>Green flag</span>
        <span>Red flag</span>
      </div>

      <div className="cert-anchor">
        <p className="cert-label">Official designation</p>
        <p className="cert-designation">{side.title}</p>
        <BoxStamp color={BLUE_INK} rotate={7} delay={0.95} style={{ right: -8, top: -12 }}>
          Verified by the
          <br />
          girls&apos; group chat
        </BoxStamp>
      </div>

      <p className="cert-label">Findings of the bureau</p>
      <ol className="cert-findings">
        {side.lines.slice(0, 3).map((line) => (
          <li key={line}>{line}</li>
        ))}
        {extra && (
          <li>
            {declassified ? (
              <span className="declassified">{extra}</span>
            ) : (
              <button type="button" data-sfx="rip" className="cert-secret" onClick={() => setDeclassified(true)}>
                <span className="redacted" aria-hidden="true" />
                <small>Classified. Tap to declassify.</small>
              </button>
            )}
          </li>
        )}
      </ol>

      <p className="cert-label">Remarks of the Chief Bestie Officer</p>
      <p className="cert-closer">&ldquo;{side.closer}&rdquo;</p>

      <CertFoot
        host={host}
        validUntil={red ? "the next situationship" : "forever, hopefully"}
        dateStamp={
          <BoxStamp color={VIOLET_INK} rotate={-6} delay={1.35} style={{ right: -6, top: -46 }}>
            {red ? (
              <>
                Approved by hostel
                <br />
                WhatsApp group
              </>
            ) : (
              <>
                Cleared for
                <br />
                hard launch
              </>
            )}
          </BoxStamp>
        }
        sealStamp={
          <RoundStamp
            id={`s-${result.slug}`}
            color={ink}
            rotate={-13}
            delay={0.55}
            top="RED FLAG BUREAU"
            bottom={red ? "FORM RF-420" : "FORM GF-001"}
            center={["CERTIFIED", red ? "RED FLAG" : "GREEN FLAG"]}
            size={126}
            style={{ right: -20, top: -22 }}
          />
        }
      />
    </article>
  );
}

/** The Jodi Report certificate. */
export function JodiCertificate({ result, host }: { result: JodiResult; host: string }) {
  const bad = result.tier >= 3;
  const ink = bad ? RED_INK : GREEN_INK;
  const names = `${result.a.display} + ${result.b.display}`;
  const stamps: { center: [string, string]; box: [string, string] } =
    result.tier >= 4
      ? { center: ["CERTIFIED", "DISASTER"], box: ["Evacuate the", "group chat"] }
      : result.tier === 3
        ? { center: ["PROCEED", "CAREFULLY"], box: ["Screenshots", "advised"] }
        : { center: ["CLEARED FOR", "LAUNCH"], box: ["Group chat", "approved"] };

  return (
    <article
      className={`cert cert-thud ${bad ? "cert-red" : "cert-green"}`}
      aria-label={`Jodi report: ${names} is a ${result.disaster}% compatibility disaster`}
    >
      <InkFilter />
      {!bad && <Rosette />}
      <CertHead ink={ink} />
      <div className="cert-meta">
        <span>Form JD-143</span>
        <span>Sr. No. {result.serial}</span>
      </div>
      <p className="cert-parody">(A parody. Not a government office. Obviously.)</p>

      <h2 className="cert-title">Jodi Report</h2>
      <p className="cert-line">The bureau has examined the proposed jodi of</p>
      <p className="cert-name" style={{ fontSize: nameSize(names) }}>
        {result.a.display} <span style={{ color: ink }}>+</span> {result.b.display}
      </p>
      <p className="cert-line">and rates the compatibility disaster at</p>
      <div className="cert-pct">
        <span className="cert-pct-num">{result.disaster}%</span>
        <span className="cert-pct-label" style={{ fontSize: "1.2rem" }}>
          Jodi
          <br />
          Disaster
        </span>
      </div>
      <div className="cert-meter" aria-hidden="true">
        <i style={{ left: `${Math.min(97, Math.max(3, result.disaster))}%` }} />
      </div>
      <div className="cert-meter-ends" aria-hidden="true">
        <span>Hard launch</span>
        <span>Run</span>
      </div>

      <div className="cert-anchor">
        <p className="cert-label">Official forecast</p>
        <p className="cert-designation">{result.title}</p>
        <BoxStamp color={BLUE_INK} rotate={7} delay={0.95} style={{ right: -8, top: -12 }}>
          {stamps.box[0]}
          <br />
          {stamps.box[1]}
        </BoxStamp>
      </div>

      <p className="cert-label">Predicted incidents</p>
      <ol className="cert-findings">
        {result.lines.map((line) => (
          <li key={line}>{line}</li>
        ))}
      </ol>

      <p className="cert-label">Remarks of the Chief Bestie Officer</p>
      <p className="cert-closer">&ldquo;{result.closer}&rdquo;</p>

      <CertFoot
        host={host}
        validUntil={bad ? "the first fight" : "the hard launch"}
        dateStamp={
          <BoxStamp color={VIOLET_INK} rotate={-6} delay={1.35} style={{ right: -6, top: -46 }}>
            Both besties
            <br />
            were consulted
          </BoxStamp>
        }
        sealStamp={
          <RoundStamp
            id={`j-${result.a.slug}-${result.b.slug}`}
            color={ink}
            rotate={-13}
            delay={0.55}
            top="RED FLAG BUREAU"
            bottom="FORM JD-143"
            center={stamps.center}
            size={126}
            style={{ right: -20, top: -22 }}
          />
        }
      />
    </article>
  );
}

import { headline } from "./score";

export type Pronoun = "m" | "f" | "n";

const OBJECT: Record<Pronoun, string> = { m: "him", f: "her", n: "them" };

export function whatsappLink(text: string): string {
  return `https://wa.me/?text=${encodeURIComponent(text)}`;
}

export function nameShareText(display: string, pct: number, url: string): string {
  const h = headline(pct);
  const flag = h.flag === "red" ? "🚩" : "🟢";
  return `${flag} ${display} is officially ${h.label}, certified by the Akhil Bharatiya Red Flag Bureau.\n\nWho's your red flag? Check a name 👉 ${url}`;
}

export function defendLine(display: string, pct: number, pronoun: Pronoun): string {
  const h = headline(pct);
  return h.flag === "red"
    ? `${display} is at ${h.label}, vote to save ${OBJECT[pronoun]}`
    : `${display} is at ${h.label}, vote to keep ${OBJECT[pronoun]} there`;
}

export function defendShareText(display: string, pct: number, pronoun: Pronoun, url: string): string {
  const h = headline(pct);
  const flag = h.flag === "red" ? "🚩" : "🟢";
  return `${flag} ${defendLine(display, pct, pronoun)} 👉 ${url}`;
}

export function jodiShareText(a: string, b: string, disaster: number, url: string): string {
  return `💥 ${a} + ${b} = ${disaster}% compatibility disaster, as per the Akhil Bharatiya Red Flag Bureau.\n\nCheck your jodi 👉 ${url}`;
}

export function courtShareText(display: string, pct: number, url: string): string {
  const h = headline(pct);
  return `⚖️ The People vs. ${display}. Jury says ${h.label} so far. Prosecute or defend 👉 ${url}`;
}

export function hearingInviteText(display: string, url: string): string {
  return `⚖️ You are summoned. The People vs. ${display}: a voice hearing is open on Who's Your Red Flag? Pick a side and join 👉 ${url}`;
}

export function hearingVerdictText(
  display: string,
  verdict: "red" | "green" | "hung",
  result: { red: number; green: number },
  url: string,
): string {
  const line =
    verdict === "red"
      ? `GUILTY. ${display} is a certified red flag, ${result.red}-${result.green}.`
      : verdict === "green"
        ? `NOT GUILTY. ${display} is a certified green flag, ${result.green}-${result.red}.`
        : `HUNG JURY on ${display}, ${result.red}-${result.green}. The case goes back to the group chat.`;
  return `⚖️ Verdict from our voice hearing: ${line}\n\nWho's your red flag? 👉 ${url}`;
}

/** The message without its trailing link, for platforms that take the link separately. */
export function withoutLink(text: string, url: string): string {
  return text.replace(url, "").replace(/\s*👉\s*$/u, "").trim();
}

export function xLink(line: string, url: string): string {
  return `https://twitter.com/intent/tweet?text=${encodeURIComponent(line)}&url=${encodeURIComponent(url)}`;
}

/** Facebook and LinkedIn only take a link; they build the post from the page's preview. */
export function facebookLink(url: string): string {
  return `https://www.facebook.com/sharer/sharer.php?u=${encodeURIComponent(url)}`;
}

export function linkedinLink(url: string): string {
  return `https://www.linkedin.com/sharing/share-offsite/?url=${encodeURIComponent(url)}`;
}

export function rankShareText(display: string, rank: number, flag: "red" | "green", pct: number, url: string): string {
  const value = flag === "red" ? pct : 100 - pct;
  const emoji = flag === "red" ? "🚩" : "🟢";
  return `${emoji} ${display} is the #${rank} ${flag} flag name in India right now (${value}% ${flag} flag).\n\nWhere does your name rank? 👉 ${url}`;
}

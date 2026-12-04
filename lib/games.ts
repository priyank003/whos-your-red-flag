/**
 * Words for the two mini games on a name's page. Same rules as every other
 * line on the site: dating and texting behaviour only, nothing about who a
 * person is, and no gendered grammar, because a name does not tell us that.
 *
 * The Ring of Closure: you box a training dummy with the name pinned on it.
 * It is a pillow with attitude; the joke is the excuses it makes.
 *
 * The Bare Minimum Awards: you shower the name with gifts for doing things
 * that should not need a prize.
 */

export const BOX_SECONDS = 30;
export const LOVE_SECONDS = 30;

/** What each punch is for. Shown on every fifth hit. */
export const GRIEVANCES = [
  "FOR THE 'K.'",
  "FOR 'SEEN 2:14 AM'",
  "FOR 'WYD' AT 1 AM",
  "FOR 'YOU'RE OVERTHINKING'",
  "FOR THE DRY TEXTS",
  "FOR 'LET'S GO WITH THE FLOW'",
  "FOR 'MY PHONE DIED'",
  "FOR 'I'M NOT READY' (SOFT-LAUNCHED IN 2 WEEKS)",
  "FOR LIKING THE EX'S STORY",
  "FOR 'GOOD MORNING' AT 4 PM",
  "FOR RUINING THE SPOTIFY BLEND",
  "FOR 'WE'RE JUST VIBING'",
  "FOR THE 3-DAY REPLY",
  "FOR 'I'M BAD AT TEXTING' (ONLINE 24/7)",
  "FOR 'YOU DESERVE BETTER'",
  "FOR THE BREADCRUMBS",
  "FOR 'HAHA' TO A PARAGRAPH",
  "FOR THE CLOSE FRIENDS LIST I WAS NOT ON",
];

/** Comic-book noises for the punches in between. */
export const HIT_WORDS = ["DHISHOOM", "POW", "BAM", "THAPPAD", "OOF", "DHAD", "WHAM", "TADAAK", "BONK"];

/** What the dummy says, from smug at full ego to broken at none. */
export const EXCUSES: Record<"smug" | "gaslight" | "bargain" | "cry" | "broken", string[]> = {
  smug: [
    "Itna gussa? Chill.",
    "Missed me, na?",
    "It's not that deep.",
    "I was going to reply. Eventually.",
    "Arre, phone silent pe tha.",
  ],
  gaslight: [
    "You're overreacting.",
    "I never said that. Screenshot? Edited.",
    "We never defined it, technically.",
    "You're remembering it wrong.",
    "Ouch. Okay, rude.",
  ],
  bargain: [
    "Okay okay! Good morning texts, daily!",
    "Reply within 5 minutes, promise!",
    "Ex ko unfollow kar diya! Dekh lo!",
    "Story pe tag, har weekend!",
    "Ghosting band! Pakka! Likh ke le lo!",
  ],
  cry: [
    "Maaf kar do! Mummyyyy!",
    "Sorry sorry sorry sorry!",
    "Bas karo, emotional damage ho raha hai!",
    "Therapy jaana hai mujhe!",
    "Not the face! Photos aati hain achhi!",
  ],
  broken: [
    "I AM the red flag. Laminate kar lo.",
    "Main hi problem hoon. It's me.",
    "Block kar do. I deserve it.",
    "Closure chahiye? Le lo. Sab le lo.",
  ],
};

/** The trap: hit during this and you have fallen for it again. */
export const CHANGED_SIGNS = ["I've changed 🥺", "This time is different", "I miss us", "I was just scared", "Can we talk?"];

export const FELL_LINES = ["YOU FELL FOR IT", "AGAIN?!", "DELULU", "BESTIE, NO"];

export type BoxStats = { punches: number; best: number; fell: number; chappals: number; excuses: number; ko: boolean; ego: number };

/** The title on the closure receipt. */
export function boxTitle(s: BoxStats): string {
  if (s.fell >= 3) return "Still Texting Them Tonight, Aren't You";
  if (!s.ko && s.punches < 12) return "Conflict Avoidant (Sent 'It's Fine' Instead)";
  if (!s.ko) return "Almost Closure. Needs One More Voice Note";
  if (s.fell === 0 && s.best >= 15) return "Undisputed Heavyweight of Moving On";
  if (s.chappals >= 2) return "Trained by Mummy. Chappal Black Belt";
  if (s.fell === 0) return "Certified Closure, No Relapse";
  return "Closure Achieved, With One Small Relapse";
}

/** Awards for doing the bare minimum. One is read out with every third gift. */
export const CITATIONS = [
  "FOR REPLYING THE SAME DAY",
  "FOR TEXTING 'REACHED HOME'",
  "FOR ASKING 'KHANA KHAYA?'",
  "FOR POSTING YOU ON MAIN",
  "FOR REMEMBERING THE BIRTHDAY (CALENDAR DID IT)",
  "FOR SHARING THE FRIES",
  "FOR LISTENING. JUST LISTENING.",
  "FOR NOT SAYING 'WYD' AT 1 AM",
  "FOR HAVING NO 'JUST A FRIEND'",
  "FOR A GOOD MORNING BEFORE NOON",
  "FOR LAUGHING AT THE BAD JOKE",
  "FOR CHARGING THE PHONE LIKE AN ADULT",
  "FOR SAYING SORRY WITHOUT A 'BUT'",
  "FOR PLANNING ONE (1) DATE",
  "FOR CALLING INSTEAD OF 'HMM'",
  "FOR INTRODUCING YOU TO THE FRIENDS",
];

/** What the name says as the blush rises. */
export const BLUSH_LINES: Record<"shy" | "blush" | "hearts" | "melt", string[]> = {
  shy: ["For me? Sach mein?", "Arre, kya zaroorat thi.", "I only said good morning...", "Okay, this is nice."],
  blush: ["Stop it 🙈", "Bas bas, blush ho raha hai.", "Log dekh rahe hain!", "Itna pyaar? Suspicious."],
  hearts: ["Mummy ko photo bhejni padegi.", "Hall book kar loon?", "Dil garden garden ho gaya.", "Pookie rights: secured."],
  melt: ["System overload. Too loved.", "Pighal gaye hum. Officially.", "Bare minimum never paid this well."],
};

export const GIFTS = ["💐", "🍫", "🧸", "☕", "💌"] as const;
export type Gift = (typeof GIFTS)[number];

/** Messages from the past that try to ruin the moment. Tap to block. */
export const EX_TEXTS = ["u up?", "I miss us", "saw your story 👀", "hbd (3 weeks late)", "wyd", "new number, who dis", "we should catch up"];

export type LoveStats = { gifts: number; perfect: number; blocked: number; missed: number; melted: boolean; blush: number };

export function loveTitle(s: LoveStats): string {
  if (s.missed >= 2) return "Sweet, but the Ex Still Has Network";
  if (!s.melted && s.gifts < 10) return "Emotionally Stingy. One Flower? Really?";
  if (!s.melted) return "Simp in Training";
  if (s.perfect >= 8 && s.missed === 0) return "Love Language: Fluent in All Five";
  if (s.blocked >= 3) return "Gold Medal Simp, With Security Detail";
  return "Bare Minimum Awards: Chief Sponsor";
}

export function blushLevel(blush: number): string {
  if (blush >= 100) return "tomato";
  if (blush >= 70) return "strawberry";
  if (blush >= 40) return "peach";
  return "pale and unloved";
}

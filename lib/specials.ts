/**
 * Easter eggs. These bypass the normal rules (some contain spaces) and get a
 * fixed verdict that voting cannot change.
 *
 * Keys are the input lowercased with everything except a-z removed, so
 * "Sharma ji ka beta" and "sharmajikabeta" both land on the same entry.
 */
export type Special = {
  display: string;
  /** Fixed red-flag percentage, 0 to 100. */
  pct: number;
  title: string;
  lines: string[];
  closer: string;
};

const SHARMA: Special = {
  display: "Sharma ji ka beta",
  pct: 0,
  title: "National Benchmark, Undefeated",
  lines: [
    "Replies in 4 seconds. With full stops.",
    "Cleared the talking stage in one attempt.",
    "Your parents follow this account. Willingly.",
  ],
  closer: "Bestie, yeh insaan nahi, syllabus hai. Compare mat kar.",
};

const EX: Special = {
  display: "My Ex",
  pct: 100,
  title: "Case Closed, Chat Archived",
  lines: [
    "Name not required. The bureau already knows.",
    "Still watches your stories from a second account.",
    "Will text 'hey stranger' in 3 to 5 business months.",
  ],
  closer: "Wapas mat jaana. Yeh certificate laminate karke rakh.",
};

const CRUSH: Special = {
  display: "Crush",
  pct: 50,
  title: "Delulu Under Review",
  lines: [
    "Liked your story once. You have planned the wedding.",
    "Replied 'haha'. You heard 'I love you'.",
    "Evidence collected so far: vibes.",
  ],
  closer: "Asli naam daal, bestie. 'Crush' ka certificate nahi banta.",
};

const MUMMY: Special = {
  display: "Mummy",
  pct: 0,
  title: "File Classified",
  lines: [
    "Knows your screen time. Says nothing. Yet.",
    "Calls exactly when the date gets interesting.",
    "Already knows who 'just a friend' is.",
  ],
  closer: "Bureau mummy ki investigation nahi karta. Bureau ko ghar jaana hai.",
};

const PAPA: Special = {
  display: "Papa",
  pct: 0,
  title: "Jurisdiction Denied",
  lines: [
    "Replies 'ok' to everything. Allowed.",
    "Reads the message. Calls instead.",
    "Asked 'who is this friend?' once. Remembers the name forever.",
  ],
  closer: "Yeh file meri clearance se upar hai.",
};

const BIGG_BOSS: Special = {
  display: "Bigg Boss",
  pct: 50,
  title: "Chahte Hain",
  lines: [
    "Bigg Boss chahte hain ki aap ek asli naam daalein.",
    "Sees everything. Saves it for the weekend.",
    "A voice cannot be nominated. The bureau checked.",
  ],
  closer: "Awaaz ka certificate nahi banta. Naam daal, bestie.",
};

const SPLITSVILLA: Special = {
  display: "Splitsvilla",
  pct: 100,
  title: "Connection Pending",
  lines: [
    "Not a name. A villa full of situationships.",
    "Everyone has a connection. Nobody has a label.",
    "The oracle has been asked. The oracle is tired.",
  ],
  closer: "Villa ka certificate nahi banta. Connection ka naam daal.",
};

const ME: Special = {
  display: "Me",
  pct: 50,
  title: "Self-Assessment Rejected",
  lines: [
    "Suspect is investigating the suspect.",
    "Claims to be 'low maintenance'. Sources disagree.",
    "Enter your actual name and face the group chat.",
  ],
  closer: "Apna naam daal. Darr mat. Thoda darr.",
};

export const SPECIALS: Record<string, Special> = {
  sharmajikabeta: SHARMA,
  sharmajikabeti: { ...SHARMA, display: "Sharma ji ki beti" },
  sharmajikibeti: { ...SHARMA, display: "Sharma ji ki beti" },
  suzanne: {
    display: "Suzanne",
    pct: 0,
    title: "Chief Bestie Officer",
    lines: [
      "Investigated herself. Found nothing.",
      "Conflict of interest noted, then ignored.",
      "Has receipts on everyone. Including you.",
    ],
    closer: "Apna certificate khud sign kiya hai. Koi problem?",
  },
  ex: { ...EX, display: "Ex" },
  myex: EX,
  crush: CRUSH,
  mycrush: { ...CRUSH, display: "My Crush" },
  bestie: {
    display: "Bestie",
    pct: 0,
    title: "Certified Ride Or Die",
    lines: [
      "Hates your ex more than you do.",
      "Replies to the 2am paragraph with a 2am paragraph.",
      "Has the screenshots. Will never leak them.",
    ],
    closer: "Yeh green flag nahi, poora green signal hai.",
  },
  mummy: MUMMY,
  mumma: { ...MUMMY, display: "Mumma" },
  mom: { ...MUMMY, display: "Mom" },
  papa: PAPA,
  dad: { ...PAPA, display: "Dad" },
  redflag: {
    display: "Red Flag",
    pct: 100,
    title: "That Is The Charge",
    lines: [
      "That is the charge, not the accused.",
      "Please enter the name of the suspect.",
      "The bureau cannot arrest a concept.",
    ],
    closer: "Naam daal, bestie. Kiska red flag hai, woh bata.",
  },
  delulu: {
    display: "Delulu",
    pct: 0,
    title: "Is The Solulu",
    lines: [
      "Not a name. A lifestyle.",
      "Sees 'seen 2:14am' and calls it a sign.",
      "Has named the kids. Has not been asked out.",
    ],
    closer: "Delulu is the solulu. Par naam toh daal.",
  },
  biggboss: BIGG_BOSS,
  splitsvilla: SPLITSVILLA,
  bigboss: BIGG_BOSS,
  me: ME,
  myself: { ...ME, display: "Myself" },
  situationship: {
    display: "Situationship",
    pct: 100,
    title: "Relationship, But Confusing",
    lines: [
      "Not official. Not over. Not okay.",
      "'Let's not label it' for 14 months now.",
      "Meets the friends. Never the feed.",
    ],
    closer: "Label laga ya nikal ja. Bureau ka final order.",
  },
};

export function specialKey(raw: string): string | null {
  if (!/^[a-zA-Z\s.'-]+$/.test(raw)) return null;
  const key = raw.toLowerCase().replace(/[^a-z]/g, "");
  return key in SPECIALS ? key : null;
}

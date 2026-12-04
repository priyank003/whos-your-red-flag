# Who's Your Red Flag?

A parody website for an Indian Gen Z audience. The site is called "Who's Your
Red Flag?". Type a first name and the made-up "Akhil Bharatiya Red Flag
Bureau" issues an over-stamped certificate saying how
big a red flag or green flag that name is in dating. People vote, the
percentage moves, and the certificate gets sent to the group chat.

The bureau is run by Suzanne, Chief Bestie Officer: a Gen Z girl who has
survived three situationships and runs the girls' group chat investigations.
Buttons and labels are in plain English; Suzanne's remarks are in Hinglish.

It is satire. It does not use any state emblem or real department name, and
every certificate and shared image says it is a parody.

## What is in it

| Feature | Where |
|---|---|
| Name check with certificate | `/` and `/n/[name]` |
| 🚩 / 🟢 voting, one vote per device per name | on every name page |
| Vote-to-save link that opens straight on the vote | `/save/[name]` |
| Jodi Report for two names | `/jodi` and `/jodi/[a]/[b]` |
| Live leaderboard and most fought-over name today | `/leaderboard` |
| Courtroom: public statements for and against a name | on every name page, `/court/[name]` |
| Most argued case today | `/leaderboard` |
| Private voice hearings (optional, needs LiveKit) | opened from a name's courtroom, `/hearing/[name]/[id]` |
| Sharing: WhatsApp, Instagram story image, copy link, X, Facebook, LinkedIn, and the phone's share menu | on every result and hearing verdict |
| Link previews for every kind of link | see "Link previews" below |
| Report a roast | `/report` |
| Easter eggs | try "Sharma ji ka beta", "my ex", "crush", "Suzanne", "bestie", "delulu", "Bigg Boss", "Splitsvilla" |

## Run it locally

You need Node 20 or newer.

```bash
npm install
npm run dev
```

Open http://localhost:3000. No setup is needed: without Redis credentials the
site keeps votes in memory, which is fine for development and resets when the
server restarts.

Other commands:

```bash
npm run build          # production build
npm start              # serve the production build
npm run lint
npm run typecheck
npm run check:content  # check the roasts against the content rules
```

## Environment variables

Copy `.env.example` to `.env.local` for local use, or set these in Vercel.

| Variable | Needed | What it does |
|---|---|---|
| `UPSTASH_REDIS_REST_URL` | In production | Upstash Redis REST URL. Without it votes live in memory and are lost on every restart. |
| `UPSTASH_REDIS_REST_TOKEN` | In production | Upstash Redis REST token. |
| `NEXT_PUBLIC_SITE_URL` | Recommended | Your public address, for example `https://whosyourredflag.in`. It is printed on shared images and used in share links and link previews. |
| `COURT_CLOSED` | No | Set to `1` to switch the courtroom off: no statements are shown or accepted, and no voice hearings can be opened. |
| `LIVEKIT_URL` | For voice | Your LiveKit project address, starting `wss://`. Voice hearings appear only when all three LiveKit values are set. |
| `LIVEKIT_API_KEY` | For voice | LiveKit API key. |
| `LIVEKIT_API_SECRET` | For voice | LiveKit API secret. Keep it private. |
| `HEARINGS_PER_DAY` | No | Most voice hearings that can be opened in one day (India time). Default 8. `0` stops new hearings. |
| `VOICE_MINUTES_PER_MONTH` | No | Voice minutes the site may use in a calendar month before it stops opening hearings. Default 4500, a little under the 5,000 on LiveKit's free plan. `0` stops new hearings. |
| `STATS_KEY` | No | A long password of your own (12 characters or more) that opens the private numbers page at `/bureau`. Without it that page shows nothing. |

If you add Upstash through the Vercel Marketplace it creates `KV_REST_API_URL`
and `KV_REST_API_TOKEN` instead; the site accepts those names too.

If `NEXT_PUBLIC_SITE_URL` is not set, the site falls back to the production
domain Vercel assigns. The address is baked into pages when the site is built,
so redeploy after changing it.

## Deploy to Vercel

1. Push this folder to a GitHub repository.
2. At [upstash.com](https://upstash.com), create a Redis database. Pick a
   region close to India (Mumbai, if offered). Copy the REST URL and REST
   token from the database page.
3. At [vercel.com](https://vercel.com), import the repository. The framework is
   detected as Next.js; leave the build settings alone.
4. Add the three environment variables above, then deploy.
5. After adding a custom domain, set `NEXT_PUBLIC_SITE_URL` to it and redeploy.
6. Paste a link such as `https://your-domain/n/aryan` into a WhatsApp chat
   with yourself and check that the preview image appears.

Vercel's free Hobby plan is for personal, non-commercial projects. If you put
ads or sponsorships on the site, check their terms; you may need a paid plan.

## Sounds, animations and the guess

- **Sounds.** The big moments use short recordings in `public/sfx`, cut hard
  and played loud: a heartbeat while a name loads, then a bass boom, metal
  pipe, glass smash or piano sting for a red certificate (the worst get a
  slowed-down boom and a scream), an angel choir and a "yay" for a green one,
  a cash register for a correct guess, and a clown horn, goat, quack or slide
  whistle for a wrong one. All are public domain (CC0); sources are in
  `public/sfx/CREDITS.txt`. To add or swap one, put an `.m4a` or `.mp3` in
  `public/sfx` and name it in `public/sfx/manifest.json`; several files for
  one name are played in rotation. Recorded voice lines work the same way
  (the script is in `docs/suzanne-voice-script.md`). Small sounds (button
  taps, typing, stamp thuds, the gavel) are generated in the browser
  (`lib/sfx.ts`) and kept very quiet, so the big ones have silence to land
  in. Every recorded sound has a generated stand-in for the moment before
  the files load. Every button makes a soft tap by default. A button can pick another
  sound with `data-sfx="pop"` or stay silent with `data-sfx="none"` when its
  own code plays one that depends on the result, such as a vote landing or a
  form being rejected. Each play is pitched slightly differently so repeats do
  not sound identical. The speaker button in the header switches all sound
  off, and the choice is remembered. A phone on silent stays silent.
- **Slang words.** At the same moments as the big sounds, a word slams
  across the screen: "COOKED", "TOXIC ERA", "SLAY", "AAYEIN?", and a
  stretched "FAAAAAAH" that slides off the screen after a wrong guess. The
  words are in `lib/slang.ts`, grouped by moment, and never repeat twice
  running; six movements (slam, stretch, wobble, rise, zoom, drop) are in
  `app/globals.css`. Call `slang("WORD", { tone: "red" })` from any browser
  code. They are decoration only, hidden from screen readers, and become a
  plain fade for people who have asked their device for less motion.
- **Mini games.** Every name's page has two 30-second games
  (`components/MiniGames.tsx`, words in `lib/games.ts`). The one that matches
  the visitor's vote (or the certificate, before voting) is offered first, and
  the other is one tap away.
  - *The Ring of Closure* (red): box a training dummy with the name pinned
    on it. Every fifth punch names a grievance ("FOR 'SEEN 2:14 AM'"), the
    dummy runs through its excuses as its ego drops, and every few seconds it
    holds up "I've changed"; hit it then and the ego recovers. A combo of 8
    unlocks the chappal. At zero ego, press BLOCK. It ends with a closure
    receipt to share.
  - *The Bare Minimum Awards* (green): hand over gifts, each with an award
    for basic decency ("FOR REPLYING THE SAME DAY"), match what they
    secretly want for a bigger blush, and block texts from the ex before
    they land. It ends with a certificate to share.

  Both are slapstick with a cartoon dummy drawn the same for every name: no
  blood, no injury detail, no gendered wording. Sealed easter-egg names have
  no games. Nothing is sent to the server except a count of games played.
- **Rank search.** The leaderboard page has a "Where does your name rank?"
  box. It shows the name's place among red or green flag names
  (`/api/rank/[name]`, `getRank` in `lib/store.ts`), in the same order the
  board uses. A name that is not on the board yet is shown the place it would
  take and how many votes it still needs. "Send the rank" shares a link such
  as `/leaderboard?name=kabir`, which opens with that rank already showing.
- **The guess.** While a typed name loads, the visitor can guess "red flag or
  green flag?" (for a jodi, "cute or chaos?"). The certificate then opens with
  stamp thuds and a sting, and a sticker says "Clocked it" or "Not clocked"
  with one of the lines in `lib/copy.ts`. Guessing is optional.
- **Shared links stay quiet.** A page opened from a link plays nothing until
  the visitor taps something. Browsers require that, and it would be rude
  otherwise.
- **Animations** are short and tied to one event each: the form shakes when a
  name is rejected, the percentage jumps when a vote lands, the classified
  line is uncovered, lists arrive row by row. They are switched off for
  visitors whose device asks for reduced motion.

## Logs and numbers

- **Visitors and pages.** Vercel Web Analytics (`@vercel/analytics`, in
  `app/layout.tsx`) counts visitors, page views, referrers, countries and
  devices without cookies. Switch it on once in the Vercel project under
  Analytics, then read it there.
- **What people did.** The site keeps its own daily counters in Redis
  (`lib/stats.ts`): visits, visitors, names checked, Jodi Reports, guesses
  right and wrong, votes, shares, rank searches, court statements, hearings
  opened and reports. Days follow Indian time. Nothing identifies a person:
  visitors are counted from a hash of the network address, and events carry
  only their name. Read them at `/bureau` after setting `STATS_KEY`.
- **Errors.** Server errors are written to the Vercel log as one line each,
  tagged `[server]`, `[vote]`, `[court]`, `[hearing]` and so on
  (`instrumentation.ts` and the API routes). Errors in a visitor's browser
  are sent to `/api/log` and tagged `[client]` (`instrumentation-client.ts`).
  Both kinds are also kept in Redis, the last 200, and listed on `/bureau`,
  because Vercel's free plan keeps its own logs only briefly. A page that
  crashes shows a "File dropped" screen with a retry button (`app/error.tsx`).

## Link previews

Every link that gets shared has its own preview image and headline, because
the preview is what decides whether someone taps. The image is laid out like a
news channel breaking a story: one loud headline, the certificate as evidence,
and Suzanne reacting. It is designed to read as a small thumbnail in a chat.

| Link | Headline on the image | Image |
|---|---|---|
| `/n/[name]` | "SHREYA DECLARED 74% RED FLAG" | `/og/n/[name]` |
| `/save/[name]` | "SOS: SHREYA IS AT 74% RED FLAG" | `/og/n/[name]?kind=save` |
| `/court/[name]` | "THE PEOPLE VS. SHREYA" | `/og/n/[name]?kind=court` |
| `/jodi/[a]/[b]` | "RAHUL + PRIYA: 72% DISASTER" | `/og/jodi/[a]/[b]` |
| a hearing link, before the verdict | "YOU ARE SUMMONED: KABIR ON TRIAL" | `/og/hearing/[id]` |
| a hearing link, after the verdict | "ARYAN: GUILTY, 2-0" | `/og/hearing/[id]?v=verdict` |
| `/leaderboard` | "#1 RED FLAG TODAY: PULKIT" | `/og/leaderboard` |
| everything else | "IS YOUR NAME A RED FLAG?" | `/og/home` |

The three name addresses show the same page opened on a different part of it;
they exist so each can have its own preview. The older `?vote=1` and `?court=1`
links still work.

The tags are the standard ones (Open Graph plus the large-image card for X),
built in one place, `lib/meta.ts`. That covers WhatsApp, Instagram, Facebook,
LinkedIn, X, iMessage, Telegram, Slack and Discord. The images and their
headlines are built in `lib/og.tsx`; add `?fmt=story` to a name, jodi or
hearing image for the 1080x1920 Instagram story version.

Chat apps cache previews. After changing a preview, an old link may keep
showing the old image for a while; a link that has never been shared shows the
new one straight away.

## The courtroom

Every name page has a "Court of the Group Chat". The name is the defendant,
Suzanne is the judge, and everyone who voted is the jury. Anyone can file a
statement for the prosecution (why the name is a red flag) or the defence
(why it is a green flag), signed with a first name or left anonymous. Other
visitors press "Sustained" to agree, and the most sustained statements rise to
the top. Each side opens with one line from the bureau, so the room is never
empty. The leaderboard page shows the most argued case of the day.

Statements are the only words on the site that you did not write, so they are
checked before they are saved (`lib/court.ts`):

- 8 to 140 characters, English letters, punctuation and emoji only.
- No phone numbers, years or other long numbers; no handles, links or IDs.
- No abuse (the same word lists as the name box).
- Nothing about religion, caste, community, region, looks, body or money, and
  no place names, which are the easiest way to point at one real person.
- A signed name must pass the same rules as a name typed into the name box.

Filters catch words, not intent. Someone can still write something unkind
about a person they know using only clean words, so read the next section.

### Moderating statements

- **Reports.** Every statement has a Report link. The first report of a
  statement is added to the same `reports` list as roast reports, with the full
  statement. Once 3 different devices report a statement it is hidden from
  everyone automatically.
- **Remove one statement.** Find its `id` in the report, then in the Upstash
  CLI run `SADD cx:thename theid` (name in lowercase). `SREM` brings it back.
- **Read everything filed on a name.** `LRANGE ct:thename 0 -1`.
- **Clear a name's courtroom.** `DEL ct:thename cu:thename cx:thename`.
- **Close the court everywhere, at once, without a deploy.** `SET court:closed 1`
  in the Upstash CLI. Statements disappear from every page and nothing new is
  accepted. `DEL court:closed` reopens it. Setting the environment variable
  `COURT_CLOSED=1` does the same but needs a redeploy.

Limits per network address: 8 statements every 10 minutes, 4 an hour on any
one name, 60 "Sustained" taps a minute and 10 statement reports an hour. Each
device can sustain or report a statement once. The limits are constants at
the top of `lib/courtStore.ts`. Each name keeps its newest 300 statements.

Hosting what other people write is a responsibility the rest of the site does
not carry. Check the `reports` list regularly once the site is public, and use
the switch above if it gets out of hand.

## Voice hearings

A voice hearing is a private voice room for a friend group. Someone opens one
from a name's courtroom and shares the link on WhatsApp. Each person picks a
seat and joins from their phone's browser; nothing is installed.

- **Seats:** up to 8 people. One defendant, up to 3 for the prosecution, up to
  3 for the defence, and the rest are jury. The jury listens, reacts and votes
  but has no mic.
- **Timing:** a waiting room (20 minutes at most), 8 minutes of arguments, 1
  minute to vote, 1 minute to see the verdict, then the room closes itself.
  Whoever opened the hearing can call for the verdict early.
- **Verdict:** everyone except the defendant votes Guilty (red flag) or Not
  guilty (green flag). A tie is a hung jury. The result can be sent to
  WhatsApp. It does not change the name's public percentage.
- **Extras:** emoji reactions, an "Order!" gavel that everyone hears, and a
  ring around whoever is speaking.

### What keeps it safe and cheap

- Rooms are link-only. They are never listed anywhere and are hidden from
  search engines.
- Nothing is recorded, and the site never touches the audio. People can only
  publish a microphone, never a camera or screen.
- Whoever opened the hearing can remove a person, who then cannot rejoin.
- A room cannot outlive its timer: passes expire and the room is deleted when
  the hearing ends.
- **A monthly voice budget.** LiveKit's free plan gives 5,000 participant
  minutes a month (one person connected for one minute) and then refuses
  connections until the 1st. The site keeps its own count and stops opening
  hearings before that, with the message "The court has used up its voice
  minutes for this month. Hearings are back on the 1st." Opening a hearing
  sets aside the most it could use (8 seats for 30 minutes, 240 minutes);
  when it ends, that is swapped for what it really used, counted from when
  each person took a seat. The running total is on `/bureau`. Change the
  limit with `VOICE_MINUTES_PER_MONTH`. The count is the site's own estimate;
  LiveKit's dashboard has the real figure.
- No more than `HEARINGS_PER_DAY` hearings open per day, and one network can
  open 3 an hour.
- Live voice cannot be filtered the way written statements are. That is why
  rooms are private and small. Do not add a public list of rooms.

### Switching it on

Voice runs on [LiveKit](https://livekit.io). Its free Build plan needs no
card. When the free minutes run out it refuses new rooms instead of charging,
and the site then tells people the court is in recess.

1. Create a project at [cloud.livekit.io](https://cloud.livekit.io).
2. In the project's settings, create an API key. Copy the project URL
   (`wss://...`), the key and the secret.
3. Add `LIVEKIT_URL`, `LIVEKIT_API_KEY` and `LIVEKIT_API_SECRET` to Vercel and
   redeploy. The "Open a voice hearing" button appears in every courtroom.

To switch voice off again, remove those variables and redeploy.

A full hearing (8 people for the whole 10 minutes) uses about 80 of LiveKit's
participant-minutes; most use far fewer. Check LiveKit's pricing page for the
current free allowance and rates before a big push.

### Running it locally

```bash
brew install livekit      # once
livekit-server --dev      # leave running in its own terminal
```

Then put the test server's fixed credentials in `.env.local`:

```
LIVEKIT_URL=ws://localhost:7880
LIVEKIT_API_KEY=devkey
LIVEKIT_API_SECRET=secret
```

Open the same hearing link in two browser windows to talk to yourself. If the
test server is not running, opening a hearing says the court is in recess.

## Why Upstash Redis

- The leaderboards are sorted sets, which is exactly what Redis has. No
  queries to write.
- A vote is one atomic script: rate limit, one-vote check, counters and both
  leaderboards update together in a single request.
- It speaks HTTP, so it works from serverless functions with no connection
  pool to manage.
- Supabase's free tier pauses a project after a week without activity, which
  would take the site down in a quiet week.

## How the percentage works

Every name has an opening verdict from 0 to 100. For names without a fixed
one, it comes from a hash of the letters, so the same name always gets the
same result and nothing about the name's origin can influence it.

Votes then move it:

```
percentage = (opening × 25 + red votes × 100) / (25 + all votes)
```

The opening verdict counts as 25 phantom votes. Real votes show up
immediately, but one person cannot flip a name alone. 50 and above shows the
red certificate; below 50 shows the green one. The constant is `PRIOR` in
`lib/score.ts`.

## What keeps it cheap when it spikes

- No AI calls at runtime. Every line is in the repository.
- The 300 curated name pages are built ahead of time. Any other name is built
  on first visit and cached.
- Vote counts are cached at the CDN for 8 seconds and the leaderboard for 30,
  so a name going viral costs a few Redis reads a minute, not one per visitor.
- Share images are cached at the CDN for 10 minutes.
- A vote costs one Redis command.
- The courtroom is read with one Redis command per name, cached at the CDN for
  10 seconds. Filing, sustaining or reporting a statement is one command each.

Check Upstash's and Vercel's current free limits before a big push; both
publish them on their pricing pages.

## Voting rules and abuse limits

- One vote per device per name. The server remembers a device with an
  httpOnly cookie; the browser also remembers so the buttons stay locked.
- Per network address: 40 votes a minute overall and 30 an hour on any one
  name. Addresses are stored only as a short hash, for the length of the
  limit. The limits are constants at the top of `lib/store.ts`; they are
  loose on purpose because a whole hostel often shares one address.
- Votes posted from other websites are refused.
- Names outside the curated 300 join the leaderboard only after 10 votes.

A determined person can still clear cookies and vote again up to the network
limit. That is acceptable for a joke site; it is not an election.

## Moderation

- **Statements in the courtroom**: see "Moderating statements" above.
- **Voice hearings**: set `HEARINGS_PER_DAY=0` (or `COURT_CLOSED=1`) and redeploy to stop new ones.
- **Reports** from `/report` are saved to a Redis list called `reports`. Read
  them in the Upstash console's data browser, or run `LRANGE reports 0 -1` in
  its CLI. Without Redis they are printed to the server log.
- **Hide a name from the leaderboard** without a deploy: run
  `SADD hidden thename` (lowercase) in the Upstash CLI. `SREM hidden thename`
  brings it back.
- **Block a word from being entered at all**: add it to `EXACT` or `CONTAINS`
  in `lib/validate.ts` and redeploy.
- **Change or remove a roast**: edit `data/names.json` and redeploy.

## Editing the content

- `data/names.json`: the 300 curated names. Each has a pronoun (`p`: m, f or
  n, used in "vote to save her"), a red title and lines (`rt`, `r`), a green
  title and lines (`gt`, `g`), and an optional fixed opening verdict (`base`).
- `data/pools.json`: lines, titles and Suzanne's remarks for every other name,
  plus all the Jodi Report content. Its `shows` section holds the Bigg Boss
  and Splitsvilla jokes. They are about the show formats (nominations, Weekend
  Ka Vaar, dome sessions) and never name a contestant.
- `lib/pools.ts`: mixes the show jokes into the ordinary pools, except for the
  first names of people in current show storylines (`NO_SHOW_LINES`). Lines are
  picked by a hash, so without that list a show joke could land on a
  contestant's name by chance and read as a jab at a real person. Add a name
  there when a new storyline blows up.
- `lib/specials.ts`: easter eggs.
- `lib/copy.ts`: loading messages, ticker announcements, Suzanne's catchphrases.

The content rules: jokes are about dating and texting behaviour only. Nothing
about religion, caste, region, language, skin colour, body or income, and no
roast may depend on which community a name sounds like. Roast lines avoid
he/she so they work for anyone.

Run `npm run check:content` after editing. It flags duplicates, lines that are
too long, gendered pronouns, and words that suggest a line has left those
rules. It is a prompt to reread a line, not a substitute for reading it.

If you change opening verdicts after launch, bump `SEED_VERSION` in
`lib/store.ts` so the leaderboard is reseeded.

## Project layout

```
app/                 pages, API routes and share-image routes
  n/[name]/          name certificate page
  jodi/              Jodi Report form and result
  api/               vote, votes, leaderboard, report, court, hearing
  hearing/           private voice hearing page
  og/                server-rendered share images
components/          certificate, stamps, Suzanne, forms, leaderboard, courtroom, hearing room
lib/                 validation, scoring, name results, vote store, courtroom, hearings, share images
data/                names.json and pools.json
assets/fonts/        fonts for the site and the share images
scripts/             content checker
```

Built with Next.js 16 (App Router, Cache Components), TypeScript and
Tailwind CSS 4.

## What has and has not been tested

Tested on a phone-sized screen (390 px wide) in Chrome: the name check, input
rejection, voting, the one-vote rule, the defend link, the Jodi Report, the
leaderboard, the report form, the 404 page, both share images and the
courtroom (filing, the filters, Sustained, report-to-hide). The vote script,
leaderboard, reports and the whole courtroom were also run against a real
Redis server through an Upstash-compatible bridge.

Voice hearings were tested with three and four headless browsers using fake
microphones against a local LiveKit server: joining each seat, live audio
between them, the listen-only jury, reactions, "Order!", muting, starting,
calling the verdict, voting, the verdict screen, removing a person, and the
room being deleted at the end. The paperwork was also run against a real Redis
server.

Not yet tested, because they need a public address and a real phone:

- the link preview inside WhatsApp itself
- the Instagram story button on a real iPhone and Android phone (it hands the
  image to the phone's share sheet where supported, and downloads it otherwise)
- a real Upstash database
- voice hearings on real phones and on LiveKit Cloud, in particular iPhone
  Safari and the browsers inside WhatsApp and Instagram, which have their own
  microphone rules

Check those after the first deploy.

## Fonts

Baloo 2, Rozha One and Caveat are under the SIL Open Font License; Special
Elite is under the Apache License 2.0. The files were copied from the
Fontsource packages into `assets/fonts`, and each font's licence text is in
`assets/fonts/licenses`.

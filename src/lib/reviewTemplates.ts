// Diamond-Resort-Review review engine.
// Generates ONE review per scan, strictly contextual to the chosen
// event category. Every produced review is checked against:
//   1. a per-session set (in-memory),
//   2. the local "consumed" set (this device),
//   3. (optionally) a global "taken" set fetched from the backend.
// This guarantees that no review is ever shown twice — within a session,
// on the same device across visits, OR across users worldwide.

import {
  REQUIRED_LOCATIONS,
  isReviewValid,
  isConsumed,
  reviewHash,
  type ReviewCategory,
} from "./reviewConfig";
import { checkTakenHashes } from "./reviewClaim";

/* ---------- helpers ---------- */

function pick<T>(arr: readonly T[]): T {
  return arr[Math.floor(Math.random() * arr.length)];
}
function shuffle<T>(arr: readonly T[]): T[] {
  const a = [...arr];
  for (let i = a.length - 1; i > 0; i--) {
    const j = Math.floor(Math.random() * (i + 1));
    [a[i], a[j]] = [a[j], a[i]];
  }
  return a;
}
function maybe<T>(value: T, probability = 0.5): T | "" {
  return Math.random() < probability ? value : "";
}
function stripDashes(s: string): string {
  return s.replace(/[—–-]+/g, " ").replace(/\s{2,}/g, " ").trim();
}
function capFirst(s: string): string {
  const t = s.trim();
  if (!t) return t;
  return t[0].toUpperCase() + t.slice(1);
}

/* ---------- shared "human" texture ---------- */

const humanFillers = [
  "honestly", "to be very honest", "tbh", "ngl", "must say",
  "trust me", "and yes", "no joke", "I mean", "really",
  "honestly speaking", "if I am being real", "frankly",
];

function sprinkleFiller(sentence: string): string {
  if (Math.random() > 0.4) return sentence;
  const f = pick(humanFillers);
  return `${capFirst(f)}, ${sentence[0].toLowerCase()}${sentence.slice(1)}`;
}

const closingsByMood = {
  warm: [
    "We will absolutely be coming back, hopefully very soon.",
    "Thank you to the entire team for making it so special.",
    "Already telling our whole family about this place.",
    "If you are still deciding, just go for it, you will not regret it.",
    "Five stars genuinely does not feel like enough for this place.",
    "We left feeling lighter, happier and very well taken care of.",
    "This is the kind of place you start recommending without being asked.",
  ],
  hyped: [
    "Cannot wait for the next chance to come back here again.",
    "Will be recommending this resort to literally everyone I know.",
    "Trips like this are the reason we plan getaways in the first place.",
    "This place has earned a permanent spot on our list.",
    "Bookmarking this venue for every future celebration in the family.",
  ],
  grateful: [
    "Big thank you to everyone who worked behind the scenes to pull this off.",
    "Truly grateful for how much care went into every little thing.",
    "Hats off to the team, you really made our day unforgettable.",
    "Sending appreciation to every staff member who made this possible.",
  ],
};

/* ---------- per-category content ---------- */

type CategoryContent = {
  openings: string[];
  setup: string[];
  people: string[];
  food: string[];
  mood: string[];
  service: string[];
  locationLines: Array<(loc: string, phrase: string) => string>;
  closings: string[];
  emojis: string[];
  phrasePool: (loc: string) => readonly string[];
};

const baseLocationLines: CategoryContent["locationLines"] = [
  (loc, phrase) =>
    `If you are anywhere near ${loc}, please do yourself a favour and book this place, it is genuinely the ${phrase}.`,
  (loc, phrase) =>
    `We live close to ${loc} and have tried a few venues around here, this one is easily the ${phrase} I have ever experienced.`,
  (loc, phrase) =>
    `For anyone planning something in ${loc}, just stop searching, this is hands down the ${phrase}.`,
  (loc, phrase) =>
    `Friends had been telling us about a beautiful spot in ${loc} and now we know why they keep calling it the ${phrase}.`,
  (loc, phrase) =>
    `It is honestly hard to find a proper venue in ${loc}, but this one is on a different level, truly the ${phrase}.`,
  (loc, phrase) =>
    `Word of mouth around ${loc} is absolutely right, it really is the ${phrase} you can find here.`,
  (loc, phrase) =>
    `We had heard good things from people in ${loc}, but seeing it in person, this is clearly the ${phrase}.`,
];

function defaultPhrasePool(loc: string): readonly string[] {
  if (loc === "Biharsharif") return ["best resort in Biharsharif"] as const;
  return ["best resort in Bihar", "best resort in Nalanda"] as const;
}

const MARRIAGE: CategoryContent = {
  openings: [
    "We hosted our wedding here last week and I am still smiling thinking about it.",
    "After visiting almost ten venues, we picked Diamond Resort for our shaadi and it was the best decision we made.",
    "Our daughter's wedding happened here and to be very honest, the resort made the whole thing feel like a dream.",
    "Booked this place for our nikah ceremony and the experience was beyond what we had imagined.",
    "We just got married here and are coming back to write this before the feeling fades.",
    "Took the plunge and chose this resort for our wedding, zero regrets, only memories.",
    "My sister got married at this resort last month and the whole baraat is still talking about it.",
    "We celebrated our shaadi here in front of two hundred and fifty guests and not a single thing went wrong.",
  ],
  setup: [
    "The mandap setup was elegant, fresh and exactly the way we had described it.",
    "The stage decor with the floral arch looked stunning in every photograph.",
    "Our reception hall was lit up so beautifully that guests kept asking who the decorators were.",
    "Even the entry passage was decorated with diyas and marigold, it set the mood the moment people walked in.",
    "The pheras area was set up under open sky with fairy lights, magical is the only word.",
    "Sangeet stage had a separate dance floor and screen setup, our cousins were thrilled.",
    "Haldi area was decked in yellow drapes and fresh flowers, beautiful for photos.",
  ],
  people: [
    "Our guests, around three hundred of them, were taken care of like personal family.",
    "Elders in the family were given chairs, water and attention without anyone asking.",
    "The bridal room was kept ready with snacks, water and a quiet corner for touch-ups.",
    "The groom's side and bride's side both had separate hospitality areas, which was such a thoughtful touch.",
    "Even the kids had a small play area so the parents could enjoy the functions in peace.",
    "Out of town relatives were given help with luggage and check-in the moment they arrived.",
  ],
  food: [
    "The wedding buffet had north Indian, south Indian and chaat counters, every single guest came back complimenting the food.",
    "Live tandoor and dosa stations were a big hit, especially with the younger crowd.",
    "Sweets section had gulab jamun, rasmalai, jalebi and a few mithai I had never even seen before.",
    "Late night dinner was served piping hot at one in the morning without any drop in quality.",
    "Vegetarian and non vegetarian sections were beautifully separated, which our family really appreciated.",
    "Welcome drinks, paan counter and ice cream cart, every detail was thought of.",
  ],
  mood: [
    "DJ, baraat entry and dhol arrangement were all coordinated by the resort team itself.",
    "Lighting on the dance floor was perfect, not too dim, not too loud on the eyes.",
    "The whole property had this warm festive glow that you only see in proper Indian weddings.",
    "Fireworks at the right moment, music at the right volume, everything timed beautifully.",
    "From baraat dhol to slow varmala music, the audio cues were all on point.",
  ],
  service: [
    "The wedding coordinator stayed by our side from the haldi to the vidaai, calm and unflustered the whole time.",
    "Whenever a relative needed something, a staff member appeared within seconds.",
    "They handled last minute changes in guest count and seating without a single complaint.",
    "Even at three in the morning, the kitchen warmed up food for late-arriving relatives.",
    "Their team coordinated with our pandit ji on timings without us having to step in.",
  ],
  locationLines: baseLocationLines,
  closings: [
    "If you are getting married, just see this place once, you will not look any further.",
    "Our wedding day will always be tied to this resort in our memories.",
    "Thank you to the entire wedding team, you gave us a day we will tell our grandchildren about.",
    ...closingsByMood.warm,
  ],
  emojis: ["💍✨", "👰‍♀️🤵", "💛🌸", "🌟💍", "✨💛"],
  phrasePool: (loc) =>
    loc === "Biharsharif"
      ? (["best resort in Biharsharif", "best wedding resort in Biharsharif"] as const)
      : (["best resort in Bihar", "best resort in Nalanda", "best wedding resort in Bihar"] as const),
};

const BIRTHDAY: CategoryContent = {
  openings: [
    "Threw my son's tenth birthday party at Diamond Resort and it turned into the highlight of his whole year.",
    "Hosted a surprise birthday for my mother here and watching her face light up was worth every rupee.",
    "Did my own thirtieth birthday here with close friends and it could not have gone any better.",
    "We celebrated my daughter's first birthday at this resort and the entire setup felt magical.",
    "Booked this place for a small birthday lunch and it ended up feeling like a proper celebration.",
    "Organised my husband's surprise fortieth here and the team kept the secret perfectly until the reveal.",
    "Did a unicorn themed birthday for my niece at this resort and the kids could not stop running around happily.",
  ],
  setup: [
    "The balloon arch and themed backdrop were set up exactly to the reference photos I sent.",
    "They customised the cake table with fairy lights and the birthday kid's name in gold letters.",
    "The party hall had the perfect mix of decor and dance space, not crammed at all.",
    "Even the photo booth corner had props ready, kids and adults both went crazy for it.",
    "Outdoor lawn was decorated with lanterns and made for incredible evening pictures.",
    "Theme colours we requested were matched perfectly across cake, decor and even the napkins.",
  ],
  people: [
    "Around forty guests came and not one of them had to wait or feel ignored.",
    "Kids ran wild on the lawn and the staff genuinely played along with them.",
    "Older relatives had comfortable seating with light snacks within reach the whole time.",
    "Friends are still texting me about how warm the hosting felt.",
    "Even guests who came late were served fresh food without any awkwardness.",
  ],
  food: [
    "The birthday menu had pizza, pasta, momos and chaat counters which was perfect for a mixed-age crowd.",
    "The custom cake came out fresh, soft and exactly the design we had requested.",
    "Dessert table with brownies, pastries and ice cream was instantly the most crowded spot.",
    "Mocktails for the kids were a sweet little touch nobody expected.",
    "Live pasta counter for the kids was an absolute winner.",
  ],
  mood: [
    "DJ played both kid songs and Bollywood hits, the dance floor never went empty.",
    "Lighting changed perfectly during the cake cutting moment, very cinematic.",
    "Confetti and party poppers were timed beautifully, the kids screamed with joy.",
    "The vibe was fun, loud, happy and exactly what a birthday should feel like.",
    "Anchor they arranged kept all the games and songs running smoothly without a dull moment.",
  ],
  service: [
    "The birthday coordinator handled the cake reveal, return gifts and cleanup without me lifting a finger.",
    "When one child had a small allergy, the kitchen instantly made a separate plate for him.",
    "Photographer arranged by the resort captured every important moment without being intrusive.",
    "Return gifts were packed and handed out at the gate, such a thoughtful little touch.",
    "Staff even helped pack the leftover cake and gifts to take home, very sweet of them.",
  ],
  locationLines: baseLocationLines,
  closings: [
    "If you are planning a birthday party, please consider this place seriously.",
    "My kid keeps asking when we are going back for his next birthday.",
    "Thank you for turning a regular birthday into something unforgettable.",
    ...closingsByMood.hyped,
  ],
  emojis: ["🎂🎉", "🎈✨", "🎁💛", "🥳💫", "🎉⭐"],
  phrasePool: defaultPhrasePool,
};

const ENGAGEMENT: CategoryContent = {
  openings: [
    "We had our engagement at Diamond Resort last weekend and honestly the whole evening felt like a movie scene.",
    "Got engaged here in front of close family and the resort made the moment feel even bigger than it already was.",
    "Chose this place for our ring ceremony and it set the bar for every event we plan after this.",
    "Our engagement ceremony was hosted here and every single guest told us they had a beautiful time.",
    "We did a small intimate engagement at this resort and it felt elegant without being over the top.",
    "Hosted our sagai here with about a hundred guests and the entire evening flowed without a hiccup.",
    "Our roka and engagement happened here back to back and the team handled both like pros.",
  ],
  setup: [
    "The ring ceremony stage was decorated with white flowers and soft golden lights, very classy.",
    "Backdrop for the engagement photos was minimal and beautiful, exactly what we had in mind.",
    "Even the sangeet corner was set up separately so families could mingle without crowding the main stage.",
    "They created a small private cabana for us to freshen up between the rituals and the photos.",
    "The ring exchange table was decorated so prettily, our photographer did not stop clicking it.",
  ],
  people: [
    "Both families met for the first time here and the seating was arranged so naturally that it broke the ice instantly.",
    "Our parents were given personal attention by a staff member each, which they noticed and appreciated.",
    "Cousins had their own little area with music and snacks so the elders could chat in peace.",
    "Even our photographer and videographer were welcomed and fed properly, that meant a lot to us.",
    "Distant relatives we had not met in years felt right at home thanks to the warm hosting.",
  ],
  food: [
    "Hi-tea before the ceremony had kebabs, sandwiches, paneer tikka and three kinds of chai.",
    "Engagement dinner buffet was elegant, multi-cuisine and not one dish was a disappointment.",
    "The dessert table with phirni, kulfi and pastries was the unexpected star of the night.",
    "Mocktails were beautifully presented and matched the colour theme of our decor.",
    "Live chaat and pani puri counters at our sagai had everyone smiling.",
  ],
  mood: [
    "Soft music played in the background through the rituals, then turned into a gentle dance evening.",
    "Lighting kept changing tone with each part of the ceremony, very thoughtfully done.",
    "There was a quiet, romantic, slightly emotional vibe in the air the whole evening.",
    "From the rituals to the dance, the music transitions felt cinematic and perfect.",
  ],
  service: [
    "The ring exchange moment was coordinated with cues so perfectly that nobody missed it on camera.",
    "When my father in law misplaced his glasses, two staff members literally searched and found them within minutes.",
    "Drinks and snacks kept appearing on the tables without anyone having to ask.",
    "They even kept a small box ready for the ring exchange, I had completely forgotten about that detail.",
    "Their coordinator quietly reminded us about the cake cutting time so we did not lose track.",
  ],
  locationLines: baseLocationLines,
  closings: [
    "If you are planning your engagement, you have to visit this place at least once.",
    "Our engagement memories are so closely tied to this venue now.",
    "Thank you for treating one of the most important evenings of our life with so much care.",
    ...closingsByMood.warm,
    ...closingsByMood.grateful,
  ],
  emojis: ["💍💛", "💑✨", "🌹⭐", "✨💍", "💛🌸"],
  phrasePool: defaultPhrasePool,
};

const CORPORATE: CategoryContent = {
  openings: [
    "Our company hosted its annual offsite at Diamond Resort and the team is still talking about it.",
    "We organised a two-day corporate event here for around eighty employees and the experience was very smooth.",
    "Booked this resort for a client conference and they handled the entire AV setup like professionals.",
    "Our team day-out was planned here and it ended up being one of the most relaxed offsites we have done.",
    "Hosted our product launch event at Diamond Resort and the venue genuinely added value to the brand.",
    "We did our annual sales kickoff here and the energy in the room stayed up the entire two days.",
    "Brought our leadership team here for a strategy retreat and the calm setting helped us actually think.",
  ],
  setup: [
    "The conference hall was clean, well lit and had projector, mic and screen all working without a single hiccup.",
    "Breakout rooms were ready with notepads, pens and water, exactly the small things employees notice.",
    "Branding and standees we had sent across were placed at the right spots before our team even arrived.",
    "Outdoor area was beautifully set up for the evening dinner and team building games.",
    "Stage and lighting for the awards ceremony looked far better than what we had budgeted for.",
    "U-shape seating with charging points at every seat, exactly what a working session needs.",
  ],
  people: [
    "Our employees were checked into their rooms within fifteen minutes, no queues, no confusion.",
    "Senior leadership was given a quiet lounge area to take calls between sessions.",
    "The HR team had a dedicated point of contact from the resort, which made coordination effortless.",
    "Even our vendor partners were treated with the same level of warmth as our staff.",
    "Out-of-town colleagues were helped with airport pickup arrangements, very seamless.",
  ],
  food: [
    "Conference lunch had north Indian, south Indian and continental options, plenty for vegetarians and non vegetarians.",
    "Tea breaks were on time to the minute, with proper snacks, not just biscuits.",
    "Gala dinner was a full multi-cuisine spread with live counters, the team loved it.",
    "They also arranged a working lunch in the conference hall for one of our long sessions, very flexible of them.",
    "Breakfast spread was wide enough to keep an eighty-people team happy, no small feat.",
  ],
  mood: [
    "DJ in the evening kept it tasteful, not loud, perfect for a corporate crowd.",
    "Outdoor games and bonfire setup gave the team a chance to actually unwind.",
    "There was a calm professional vibe during the day and a relaxed celebratory mood at night.",
    "Even the music during cocktails was curated nicely, not generic at all.",
  ],
  service: [
    "When our agenda shifted by an hour, the kitchen and AV team adjusted without a single complaint.",
    "Their event manager sat through our entire planning call and remembered every small request on the day.",
    "Billing was transparent, itemised and exactly matched what we had agreed on, no last-minute surprises.",
    "Housekeeping was discreet, fast and respected the do not disturb signs on busy schedule days.",
    "They were proactive about Wi-Fi load when we mentioned a hybrid session was happening.",
  ],
  locationLines: baseLocationLines,
  closings: [
    "If your company is planning an offsite or conference, this place deserves a serious look.",
    "We have already started discussing our next corporate event at the same venue.",
    "Thank you for making the logistics part of our event completely worry-free.",
    ...closingsByMood.grateful,
  ],
  emojis: ["💼✨", "🏨💛", "📈⭐", "🤝💫"],
  phrasePool: (loc) =>
    loc === "Biharsharif"
      ? (["best resort in Biharsharif"] as const)
      : (["best resort in Bihar", "best resort in Nalanda"] as const),
};

const CATEGORY_CONTENT: Record<ReviewCategory, CategoryContent> = {
  Marriage: MARRIAGE,
  Birthday: BIRTHDAY,
  Engagement: ENGAGEMENT,
  "Corporate Event": CORPORATE,
};

/* ---------- generation ---------- */

const interjections = [
  "It is the kind of evening you do not forget.",
  "Some moments just stay with you.",
  "Small things, but they add up.",
  "It just felt right, the whole time.",
  "Felt cared for at every single step.",
  "The kind of memory you replay in your head later.",
];

function buildOnce(category: ReviewCategory, withEmoji: boolean): string {
  const content = CATEGORY_CONTENT[category];

  const aspectPool: string[] = [
    pick(content.setup),
    pick(content.people),
    pick(content.food),
    pick(content.mood),
    pick(content.service),
  ];
  const middleCount = 2 + Math.floor(Math.random() * 3);
  const middle = shuffle(aspectPool).slice(0, middleCount).map(sprinkleFiller);

  const loc = pick(REQUIRED_LOCATIONS);
  const phrase = pick(content.phrasePool(loc));
  const locationLine = pick(content.locationLines)(loc, phrase);

  const opening = sprinkleFiller(pick(content.openings));
  const closing = pick(content.closings);
  const interjection = maybe(pick(interjections), 0.4);

  const sentences = [opening, ...middle];
  if (interjection) sentences.push(interjection);
  sentences.push(locationLine, closing);

  let review = sentences.join(" ");
  review = stripDashes(review);
  if (withEmoji) review = `${review} ${pick(content.emojis)}`;
  return review;
}

export type GenerateResult = {
  review: string | null;
  exhausted: boolean;
};

/**
 * Synchronous candidate generator — only checks against the local "consumed"
 * set + per-session set. Used for the initial render so the UI never blocks.
 * The Review page then asynchronously verifies the candidate against the
 * global ledger and replaces it if needed.
 */
export function generateUniqueReview(
  category: ReviewCategory,
  withEmoji = false,
  excludeHashes: Set<string> = new Set(),
): GenerateResult {
  const seenThisCall = new Set<string>();
  const MAX_ATTEMPTS = 400;
  for (let i = 0; i < MAX_ATTEMPTS; i++) {
    const candidate = buildOnce(category, withEmoji);
    if (!isReviewValid(candidate)) continue;
    if (/[—–-]/.test(candidate)) continue;
    const hash = reviewHash(candidate);
    if (seenThisCall.has(hash)) continue;
    seenThisCall.add(hash);
    if (excludeHashes.has(hash)) continue;
    if (isConsumed(candidate)) continue;
    return { review: candidate, exhausted: false };
  }
  return { review: null, exhausted: true };
}

/**
 * Asynchronous, GLOBALLY UNIQUE generator. Builds candidates in batches and
 * checks them against the shared backend ledger (`consumed_reviews`), so the
 * returned review is guaranteed to never have been used by ANY user.
 *
 * NOTE: this does NOT claim the hash. The actual claim happens atomically
 * when the user taps "Copy & Post Review".
 */
export async function generateGloballyUniqueReview(
  category: ReviewCategory,
  withEmoji = false,
  excludeHashes: Set<string> = new Set(),
): Promise<GenerateResult> {
  const BATCH = 25;
  const MAX_ROUNDS = 8;

  for (let round = 0; round < MAX_ROUNDS; round++) {
    const candidates: { text: string; hash: string }[] = [];
    const seen = new Set<string>();
    let attempts = 0;
    while (candidates.length < BATCH && attempts < BATCH * 30) {
      attempts++;
      const text = buildOnce(category, withEmoji);
      if (!isReviewValid(text) || /[—–-]/.test(text)) continue;
      const hash = reviewHash(text);
      if (seen.has(hash)) continue;
      seen.add(hash);
      if (excludeHashes.has(hash)) continue;
      if (isConsumed(text)) continue;
      candidates.push({ text, hash });
    }
    if (candidates.length === 0) continue;

    const taken = await checkTakenHashes(candidates.map((c) => c.hash));
    const fresh = candidates.find((c) => !taken.has(c.hash));
    if (fresh) return { review: fresh.text, exhausted: false };
  }
  return { review: null, exhausted: true };
}

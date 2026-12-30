import type { StoryScene } from '../data/schema';
import { LEVEL_NAMES } from './labels';

/** Sentences, in order. Splits on whitespace after . ! or ? (and a closing quote or bracket), so "2.5" stays whole. */
export function splitSentences(text: string): string[] {
  return text
    .split(/(?<=[.!?]["')\]]?)\s+/)
    .map((x) => x.trim())
    .filter(Boolean);
}

/** What is read aloud for a scene: "<year>, <place>." then the narration, one sentence per chunk (Chrome cuts long ones off). */
export function sceneSpeech(scene: Pick<StoryScene, 'year' | 'level' | 'narration'>): string[] {
  return [`${scene.year}, ${LEVEL_NAMES[scene.level]}.`, ...splitSentences(scene.narration)];
}

const lang = (v: { lang: string }) => v.lang.replace('_', '-').toLowerCase(); // Android reports "en_GB"

/**
 * Novelty and effect voices (macOS and iOS ship these) are never offered or picked. "espeak" rarely matches in practice,
 * because Linux eSpeak voices are named like "English (Great Britain)"; it is kept for the browsers that do name it.
 */
const NOVELTY =
  /\b(albert|bad news|bahh|bells|boing|bubbles|cellos|good news|jester|organ|superstar|trinoids|whisper|wobble|zarvox|fred|junior|ralph|kathy)\b|espeak/i;
/**
 * Words that mark a natural-sounding voice. Apple puts "enhanced" and "premium" only in the voiceURI
 * ("com.apple.voice.enhanced.en-GB.Daniel"), Edge puts "Online (Natural)" in the name, so both are searched.
 */
const NATURAL = /natural|neural|premium|enhanced|online/i;
/** Apple's small basic voices, and its old Eloquence ones (named by person, they sound the most robotic): ranked last, not dropped. */
const COMPACT = /compact/i;
const ELOQUENCE = /eloquence|^(eddy|flo|grandma|grandpa|reed|rocko|sandy|shelley)\b/i;

type V = Pick<SpeechSynthesisVoice, 'lang' | 'name'> & Partial<Pick<SpeechSynthesisVoice, 'voiceURI' | 'localService'>>;

const tier = (v: V) => {
  const uri = v.voiceURI ?? '';
  if (ELOQUENCE.test(uri) || ELOQUENCE.test(v.name)) return 4;
  if (NATURAL.test(`${v.name} ${uri}`)) return 0;
  if (COMPACT.test(uri)) return 3;
  return /google/i.test(v.name) || v.localService === false ? 1 : 2;
};

/** The English voices, best first: natural ones, then network and Google ones, then the rest, compact, Eloquence; en-GB first inside each. */
export function rankVoices<T extends V>(voices: readonly T[]): T[] {
  return voices
    .filter((v) => lang(v).startsWith('en') && !NOVELTY.test(v.name))
    .map((v, i) => ({ v, i, key: tier(v) * 2 + (lang(v) === 'en-gb' ? 0 : 1) }))
    .sort((a, b) => a.key - b.key || a.i - b.i)
    .map((x) => x.v);
}

export const voiceId = (v: V) => v.voiceURI || v.name;

/** The remembered voice if it is still there, else the best English voice, else none (the default voice is used). */
export function pickVoice<T extends V>(voices: readonly T[], preferredUri?: string): T | undefined {
  const ranked = rankVoices(voices);
  return (preferredUri ? ranked.find((v) => voiceId(v) === preferredUri) : undefined) ?? ranked[0];
}

/**
 * The voice the game reads a life with. Only one that works on the device, unless a voice that works online was picked in the
 * game itself: its maker would get the text of the life. `chosen` is what was picked here ('' for automatic), `inherited` what
 * Story mode remembers. Undefined: nothing may be read.
 */
export function pickLifeVoice<T extends V>(voices: readonly T[], chosen: string | undefined, inherited: string | undefined, deviceOnly: boolean): T | undefined {
  const ranked = rankVoices(voices);
  const device = ranked.filter((v) => v.localService === true);
  const of = (list: T[], uri: string | undefined) => list.find((v) => voiceId(v) === uri);
  const wanted = chosen === undefined ? of(device, inherited) : of(deviceOnly ? device : ranked, chosen);
  return wanted ?? device[0];
}

const REGIONS: Record<string, string> = {
  gb: 'UK', us: 'US', ie: 'Ireland', au: 'Australia', nz: 'New Zealand', za: 'South Africa', in: 'India', ca: 'Canada',
};
/** The name already says where the voice is from. */
const SAYS_REGION =
  /\b(UK|US|United Kingdom|United States|Great Britain|England|Ireland|Australia|New Zealand|South Africa|India|Canada)\b|English \(/i;

/**
 * A short name for the picker: "Microsoft " and a trailing " - English (…)" or Apple's "(English (UK))" dropped,
 * " Online (Natural)" turned into a "natural" note, and the region added unless the name already says it.
 * `extra` adds notes such as "Enhanced" to tell apart voices that would look the same.
 */
export function voiceLabel(v: V, extra: string[] = [], tail: string[] = []): string {
  let name = v.name.replace(/^Microsoft /, '').replace(/ - English \([^)]*\)$/, '').replace(/\s*\(English \([^)]*\)\)$/, '');
  const notes: string[] = [];
  const natural = / Online \(Natural\)/i;
  if (natural.test(name)) {
    name = name.replace(natural, '');
    notes.push('natural');
  } else if (/ Online\b/i.test(name)) {
    name = name.replace(/ Online\b/i, '');
    notes.push('online');
  }
  const quality = /\s*\((Premium|Enhanced)\)$/i.exec(name); // "Serena (Premium)" becomes "Serena (Premium, UK)"
  if (quality) {
    name = name.slice(0, quality.index);
    notes.push(quality[1]);
  }
  notes.push(...extra);
  const region = REGIONS[lang(v).split('-')[1] ?? ''];
  if (region && !SAYS_REGION.test(name)) notes.push(region);
  notes.push(...tail);
  return notes.length ? `${name} (${notes.join(', ')})` : name;
}

const quality = (v: V) => {
  const uri = v.voiceURI ?? '';
  return /premium/i.test(uri) ? 'Premium' : /enhanced/i.test(uri) ? 'Enhanced' : /compact/i.test(uri) ? 'Compact' : '';
};

/** Labels for a whole list, never two the same: duplicates get Apple's quality from the voiceURI, then a number. */
export function voiceLabels(voices: readonly V[]): string[] {
  const labels = voices.map((v) => voiceLabel(v));
  return labels.map((label, i) => {
    if (labels.indexOf(label) === labels.lastIndexOf(label)) return label;
    return quality(voices[i]) ? voiceLabel(voices[i], [quality(voices[i])]) : label;
  }).map((label, i, all) => {
    if (all.indexOf(label) === all.lastIndexOf(label)) return label;
    return voiceLabel(voices[i], quality(voices[i]) ? [quality(voices[i])] : [], [String(all.slice(0, i + 1).filter((x) => x === label).length)]);
  });
}

const VOICE_KEY = 'simulations.voice';

/** The voice the reader chose, if the browser lets us remember it. Storage can be blocked (private mode), so never throw. */
export function getStoredVoice(): string | undefined {
  try {
    return localStorage.getItem(VOICE_KEY) ?? undefined;
  } catch {
    return undefined;
  }
}

export function setStoredVoice(uri: string | undefined): void {
  try {
    if (uri) localStorage.setItem(VOICE_KEY, uri);
    else localStorage.removeItem(VOICE_KEY);
  } catch {
    /* blocked storage: the choice just lasts until the page is closed */
  }
}

const LIFE_VOICE_KEY = 'simulations.voice.life';

/** The game's own choice of voice, apart from Story mode's: '' once automatic was picked, undefined if nothing ever was. */
export function getLifeVoice(): string | undefined {
  try {
    return localStorage.getItem(LIFE_VOICE_KEY) ?? undefined;
  } catch {
    return undefined;
  }
}

export function setLifeVoice(uri: string | undefined): void {
  try {
    localStorage.setItem(LIFE_VOICE_KEY, uri ?? '');
  } catch {
    /* blocked storage: the choice just lasts until the page is closed */
  }
}

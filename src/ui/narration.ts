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

/** Novelty and effect voices (macOS and iOS ship these) and robotic eSpeak voices: never offered, never picked. */
const NOVELTY =
  /\b(albert|bad news|bahh|bells|boing|bubbles|cellos|good news|jester|organ|superstar|trinoids|whisper|wobble|zarvox|fred|junior|ralph|kathy)\b|espeak/i;
/** Names that mark a natural-sounding voice on iOS, macOS, Edge, Chrome and Android. */
const NATURAL = /natural|neural|premium|enhanced|siri|wavenet|studio|online/i;

type V = Pick<SpeechSynthesisVoice, 'lang' | 'name'> & Partial<Pick<SpeechSynthesisVoice, 'voiceURI' | 'localService'>>;

const tier = (v: V) => (NATURAL.test(v.name) ? 0 : /google/i.test(v.name) || v.localService === false ? 1 : 2);

/** The English voices, best first: natural ones, then network and Google ones, then the rest; en-GB first inside each. */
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

const REGIONS: Record<string, string> = {
  gb: 'UK', us: 'US', ie: 'Ireland', au: 'Australia', nz: 'New Zealand', za: 'South Africa', in: 'India', ca: 'Canada',
};

/** A short name for the picker: a leading "Microsoft " and a trailing " - English (…)" dropped, the region in brackets. */
export function voiceLabel(v: V): string {
  const name = v.name.replace(/^Microsoft /, '').replace(/ - English \([^)]*\)$/, '');
  const region = REGIONS[lang(v).split('-')[1] ?? ''];
  return region && !name.includes(region) ? `${name} (${region})` : name;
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

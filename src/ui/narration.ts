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

/* A fake speechSynthesis: it records what is spoken and lets a test start, end or fail an utterance. */
import { act } from '@testing-library/react';
import { vi } from 'vitest';

export class FakeUtterance {
  lang = '';
  rate = 1;
  voice: FakeVoice | null = null;
  onstart: (() => void) | null = null;
  onend: (() => void) | null = null;
  onerror: ((e: { error: string }) => void) | null = null;
  constructor(public text: string) {}
}
export type FakeVoice = { lang: string; name: string; voiceURI?: string; localService?: boolean };

export const DEVICE: FakeVoice = { lang: 'en-GB', name: 'Daniel', voiceURI: 'daniel', localService: true };
export const DEVICE_2: FakeVoice = { lang: 'en-US', name: 'Samantha', voiceURI: 'samantha', localService: true };
export const ONLINE: FakeVoice = { lang: 'en-GB', name: 'Google UK English Female', voiceURI: 'google-uk', localService: false };

export function installSpeech(voices: FakeVoice[] = [DEVICE]) {
  const log = { spoken: [] as FakeUtterance[], cancels: 0, queue: [] as FakeUtterance[], listeners: {} as Record<string, () => void> };
  const synth = {
    speak: vi.fn((u: FakeUtterance) => {
      log.spoken.push(u);
      log.queue.push(u);
    }),
    // Like Chrome: cancel reports every unfinished utterance as an error, a moment later.
    cancel: vi.fn(() => {
      log.cancels++;
      const dropped = log.queue;
      log.queue = [];
      setTimeout(() => dropped.forEach((u) => u.onerror?.({ error: 'interrupted' })), 0);
    }),
    resume: vi.fn(),
    getVoices: () => voices,
    addEventListener: (n: string, f: () => void) => (log.listeners[n] = f),
    removeEventListener: (n: string) => delete log.listeners[n],
  };
  vi.stubGlobal('speechSynthesis', synth);
  vi.stubGlobal('SpeechSynthesisUtterance', FakeUtterance);
  /** What is waiting to be said. */
  const queued = () => log.queue.map((u) => u.text);
  const start = (i: number) => act(() => log.queue[i].onstart?.());
  /** End every queued utterance, in order. */
  const finishAll = () => act(() => {
    const q = log.queue;
    log.queue = [];
    q.forEach((u) => u.onend?.());
  });
  return { log, synth, queued, start, finishAll };
}

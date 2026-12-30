/*
 * The speaking part of read aloud, for Story mode and for the game: the voices of this browser, the one in use, and one run of
 * speech at a time, an utterance for each chunk. What is read and when is the caller's.
 */
import { useEffect, useRef, useState } from 'react';
import { rankVoices, voiceId } from './narration';

/** The browser can read text aloud (feature-detected when the caller renders; nothing is stored). */
export const canSpeak = () =>
  typeof window !== 'undefined' && 'speechSynthesis' in window && typeof SpeechSynthesisUtterance !== 'undefined';

/** With `stallCap`: the time an engine gets before the first chunk, plus this much for each letter still to be read. */
export const STALL_MS = 5_000;
export const STALL_MS_PER_LETTER = 100;

export type ReadAloudOptions = {
  /** Read now. A hidden tab silences it whatever this says. */
  active: boolean;
  /** One run of speech: another key stops the old one and starts again. */
  runKey: string;
  chunks: readonly string[];
  /** The voice to use, of those the browser lists. `deviceOnly` once a voice that works online has failed. */
  pick: (voices: SpeechSynthesisVoice[], chosen: string | undefined, deviceOnly: boolean) => SpeechSynthesisVoice | undefined;
  /** The voice to start from, as remembered. */
  remembered: () => string | undefined;
  remember: (uri: string | undefined) => void;
  /** Never speak with the browser's default voice, which may work online: with nothing picked, say nothing. */
  needsVoice?: boolean;
  /** Give up on an engine that says nothing. Story mode caps the wait with its own clock. */
  stallCap?: boolean;
  onStart?: () => void;
  onDone: () => void;
};

export function useReadAloud(options: ReadAloudOptions) {
  const { active, runKey, chunks, needsVoice, stallCap } = options;
  const supported = canSpeak();
  // The latest callbacks, so that a new function never restarts the speech.
  const latest = useRef(options);
  latest.current = options;
  const [tabHidden, setTabHidden] = useState(() => typeof document !== 'undefined' && document.hidden);
  useEffect(() => {
    const onVisibility = () => setTabHidden(document.hidden);
    document.addEventListener('visibilitychange', onVisibility);
    return () => document.removeEventListener('visibilitychange', onVisibility);
  }, []);

  // Voices can arrive after the page loads (Chrome fills the list late), so they are kept in a ref and refreshed.
  // The ranked English voices are state, so the picker fills in when they arrive. The speech effect reads them through a ref.
  const listed = () => (supported ? (window.speechSynthesis.getVoices?.() ?? []) : []);
  const [ranked, setRanked] = useState<SpeechSynthesisVoice[]>(() => rankVoices(listed()));
  const voices = useRef<SpeechSynthesisVoice[]>([]);
  // The voice the reader chose (the voiceURI), remembered in this browser only.
  const [chosen, setChosen] = useState<string | undefined>(options.remembered);
  const chosenRef = useRef(chosen);
  // Counts voice changes that really change the voice in effect; the speech effect restarts on it (never on late voices).
  const [voiceRun, setVoiceRun] = useState(0);
  // The voice the live run speaks with (undefined: the browser's default), so a new choice is compared with what is heard.
  const speakingVoice = useRef<SpeechSynthesisVoice | undefined>(undefined);
  // A network voice failed (offline): until voices change or the network is back, go straight to a local voice.
  const [failed, setFailedState] = useState(false);
  const networkFailed = useRef(false);
  const setFailed = (value: boolean) => {
    networkFailed.current = value;
    setFailedState(value);
  };
  const voiceFor = (uri: string | undefined) => latest.current.pick(voices.current, uri, networkFailed.current);
  useEffect(() => {
    if (!supported) return;
    const synth = window.speechSynthesis;
    const load = () => {
      setFailed(false);
      voices.current = synth.getVoices?.() ?? [];
      setRanked(rankVoices(voices.current));
    };
    load();
    const online = () => setFailed(false);
    synth.addEventListener?.('voiceschanged', load);
    window.addEventListener('online', online);
    return () => {
      synth.removeEventListener?.('voiceschanged', load);
      window.removeEventListener('online', online);
    };
  }, [supported]);

  // Speech runs only while it is wanted and the tab is showing; every other case ends the effect, and its cleanup cancels the
  // speech. `live` ignores events from an utterance we cancelled ourselves (Chrome reports those as errors).
  // Only asked for where it matters: Story mode renders on every tick of its clock.
  const voice = needsVoice ? latest.current.pick(ranked, chosen, failed) : undefined;
  const speakNow = active && supported && !tabHidden && (!needsVoice || !!voice);
  // Turning it on is a user gesture, and iOS only speaks inside one: that first speak is synchronous. Every other run waits
  // one task, so the cancel of the previous text settles before the new queue starts. If it is turned on while nothing may
  // be spoken the flag waits: the next run (Play, Watch again, closing a sheet) then speaks synchronously, which is fine
  // because each of those is a click too.
  const fromGesture = useRef(false);
  // The chunk being spoken, from its utterance's start event. Undefined when nothing is spoken, or when the browser never
  // reports a start. It carries the run it was started in: a new run renders once before the cleanup below clears it.
  const [speaking, setSpeaking] = useState<{ chunk: number; key: string }>();
  useEffect(() => {
    if (!speakNow) return;
    const synth = window.speechSynthesis;
    let live = true;
    let attempt = 0; // a new attempt (the local-voice retry) makes events from the old one stale
    const timers: ReturnType<typeof setTimeout>[] = [];
    let stall: ReturnType<typeof setTimeout> | undefined;
    // Held here so the browser cannot garbage-collect an utterance mid-speech and lose its events.
    const held: SpeechSynthesisUtterance[] = [];
    const run = (voice: SpeechSynthesisVoice | undefined, canRetry: boolean) => {
      const mine = ++attempt;
      const alive = () => live && mine === attempt;
      const done = () => {
        if (!alive()) return;
        clearTimeout(stall);
        setSpeaking(undefined);
        latest.current.onDone();
      };
      /** Every sign of life from the engine gives it the time the rest should take. */
      const wait = (from: number) => {
        if (!stallCap) return;
        clearTimeout(stall);
        const letters = chunks.slice(from).join('').length;
        stall = setTimeout(() => {
          done();
          attempt++; // what the cancel reports is nothing new
          synth.cancel();
        }, STALL_MS + letters * STALL_MS_PER_LETTER);
      };
      held.length = 0;
      speakingVoice.current = voice;
      chunks.forEach((text, i) => {
        const u = new SpeechSynthesisUtterance(text);
        u.lang = voice ? voice.lang.replace('_', '-') : 'en-GB';
        u.rate = 1;
        if (voice) u.voice = voice;
        u.onstart = () => {
          if (!alive()) return;
          wait(i);
          setSpeaking({ chunk: i, key: runKey });
        };
        u.onerror = (e) => {
          if (!alive()) return;
          // A network voice that fails (offline): try once more with the best voice on the device.
          if (canRetry && voice?.localService === false && (e.error === 'network' || e.error === 'synthesis-failed')) {
            attempt++;
            clearTimeout(stall);
            setSpeaking(undefined);
            setFailed(true);
            synth.cancel();
            const local = voiceFor(chosenRef.current);
            if (needsVoice && !local) return; // nothing left that may be used
            timers.push(setTimeout(() => live && run(local, false), 0));
            return;
          }
          done(); // "not-allowed", "synthesis-failed": never stall
        };
        if (i === chunks.length - 1) u.onend = done;
        else if (stallCap) u.onend = () => alive() && wait(i + 1);
        held.push(u);
      });
      latest.current.onStart?.();
      synth.resume?.(); // Chrome can be stuck paused
      held.forEach((u) => synth.speak(u));
      wait(0);
    };
    const start = () => {
      if (!needsVoice) return run(voiceFor(chosenRef.current), true);
      // The text was prepared for the voice of this render, and names in it may be meant for a voice of this device only. The network or
      // the list of voices can have changed since: then nothing is said with it, and it is prepared again for the voice of now.
      const list = rankVoices(voices.current);
      const now = latest.current.pick(list, chosenRef.current, networkFailed.current);
      if (now && voice && voiceId(now) === voiceId(voice) && now.localService === voice.localService) return run(now, true);
      setRanked(list);
      setChosen(chosenRef.current);
      setFailedState(networkFailed.current);
      setVoiceRun((n) => n + 1);
    };
    if (fromGesture.current) {
      fromGesture.current = false;
      start();
    } else {
      timers.push(setTimeout(start, 0));
    }
    return () => {
      live = false;
      timers.forEach(clearTimeout);
      clearTimeout(stall);
      held.length = 0;
      setSpeaking(undefined);
      synth.cancel();
    };
  }, [speakNow, runKey, chunks, voiceRun]);

  return {
    supported,
    /** The English voices of this browser, best first. */
    voices: ranked,
    chosen,
    /** With `needsVoice`: the voice a run would use now, undefined when there is none it may use. */
    voice,
    failed,
    speakingChunk: speaking?.key === runKey ? speaking.chunk : undefined,
    choose(uri: string | undefined) {
      const before = voiceFor(chosenRef.current);
      const after = voiceFor(uri);
      latest.current.remember(uri);
      chosenRef.current = uri;
      setChosen(uri);
      // Picking the voice already in use changes nothing. Otherwise the text is read again with the new one, through the
      // normal path (one task after the cancel). No gesture flag is touched here: speech is already unlocked while it is
      // live, and a flag waiting for Play must stay.
      if (speakNow ? after !== speakingVoice.current : before !== after) setVoiceRun((n) => n + 1);
    },
    /** Called from the click that turns reading on or off. */
    fromClick(on: boolean) {
      fromGesture.current = on;
    },
    /** The reader asks again after a voice that works online failed. */
    retry: () => setFailed(false),
  };
}

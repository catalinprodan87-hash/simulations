/*
 * Read aloud in the game: the year, then what happened in it, one utterance a sentence. It reads with a voice on the device; a
 * voice that works online would get the text of a life, so it is used only when picked here.
 */
import { useEffect, useMemo, useRef, useState } from 'react';
import { useSheetOpen } from '../Sheet';
import { StoryCaption } from '../StoryCaption';
import { getLifeVoice, getStoredVoice, pickLifeVoice, setLifeVoice, voiceId, voiceLabels } from '../narration';
import { useReadAloud } from '../useReadAloud';
import './ReadAloud.css';

/** Whether the reader has turned it on; kept by the game, so it goes on from year to year. */
export type Aloud = [wanted: boolean, set: (wanted: boolean) => void];

const ONLINE_SAYS = 'Works online: the text of your life goes to the browser’s maker';

/**
 * `linesFor` gives what is read of the year on show, the year first; `local` says whether the voice works on this device, and only
 * then may what the reader typed (names, own words) be among the words. `paused` while something else has the page.
 */
export function useLifeReading(linesFor: (local: boolean) => string[], [wanted, setWanted]: Aloud, paused = false) {
  const sheet = useSheetOpen();
  /** Not until the voice is known to be of this device. */
  const [local, setLocal] = useState(false);
  const lines = linesFor(local);
  const key = lines.join('\n');
  // The same words are the same text to read, however often the page renders.
  const chunks = useMemo(() => lines, [key]);
  /** The text that has been read to its end. Another one forgets it, so coming back reads it again. */
  const [read, setRead] = useState<string>();
  if (read !== undefined && read !== key) setRead(undefined);
  const speech = useReadAloud({
    active: wanted && !paused && !sheet && read !== key,
    runKey: key,
    chunks,
    pick: (voices, chosen, deviceOnly) => pickLifeVoice(voices, chosen, getStoredVoice(), deviceOnly),
    remembered: getLifeVoice,
    remember: setLifeVoice,
    needsVoice: true,
    stallCap: true,
    onDone: () => setRead(key),
  });
  // Set while rendering, so that nothing is ever spoken with words meant for another voice.
  if ((speech.voice?.localService === true) !== local) setLocal(!local);
  const on = wanted && !!speech.voice;
  /** The year on show is not read to its end yet: Play waits. */
  const busy = useRef(false);
  busy.current = on && read !== key;

  // A browser can go on talking after its page is closed or reloaded.
  useEffect(() => {
    if (!speech.supported) return;
    const quiet = () => window.speechSynthesis.cancel();
    window.addEventListener('pagehide', quiet);
    return () => window.removeEventListener('pagehide', quiet);
  }, [speech.supported]);

  return {
    speech,
    local,
    wanted,
    on,
    busy,
    /** The line being read, without the year. */
    speaking: speech.speakingChunk === undefined ? undefined : speech.speakingChunk - 1,
    toggle() {
      speech.fromClick(!wanted);
      if (!wanted) speech.retry();
      setRead(undefined);
      setWanted(!wanted);
    },
  };
}

/** Text of the page with the marks of read aloud; plain while nothing of it is being read. */
export const Told = ({ text, speaking }: { text: string; speaking?: number }) =>
  speaking === undefined ? text : <StoryCaption text={text} speaking={speaking} />;

export function ReadAloud({ reading }: { reading: ReturnType<typeof useLifeReading> }) {
  const { speech, wanted, on, toggle } = reading;
  const { voices, voice, chosen, failed } = speech;
  const labels = useMemo(() => voiceLabels(voices), [voices]);
  if (!speech.supported) return null;
  const device = voices.filter((v) => v.localService === true);
  const online = voices.filter((v) => v.localService !== true);
  // What the picker shows: the choice made here, or the device voice carried over from Story mode.
  const carried = chosen === undefined ? voice && getStoredVoice() === voiceId(voice) : false;
  const value = carried ? voiceId(voice!) : voices.some((v) => voiceId(v) === chosen) ? chosen! : '';
  const options = (list: SpeechSynthesisVoice[]) =>
    list.map((v) => {
      const i = voices.indexOf(v);
      return <option key={`${i} ${voiceId(v)}`} value={voiceId(v)}>{labels[i]}</option>;
    });
  const why = voices.length === 0
    ? 'No English voice has been found in this browser, so nothing is read.'
    : failed
      ? 'The online voice could not be reached, and there is no voice on this device, so nothing is read.'
      : 'The English voices this browser offers all work online, so nothing is read until you pick one.';
  return (
    <div className="aloud">
      <button type="button" className="aloud__toggle" aria-pressed={on} onClick={toggle}>
        <span aria-hidden="true">{on ? '🔊 ' : '🔈 '}</span>Read aloud
      </button>
      {wanted && !voice && <p className="game__small" role="status">{why}</p>}
      {wanted && (online.length > 0 || device.length > 1) && (
        // Folded away once a voice reads, so that the sentences stay in view; open while one has to be picked.
        <details className="aloud__voice" key={voice ? 'reads' : 'pick'} open={!voice || undefined}>
          <summary>Voice</summary>
          <select aria-label="Voice" value={value} onChange={(e) => {
            speech.retry(); // a pick is another try
            speech.choose(e.target.value || undefined);
          }}>
            <option value="">{device.length ? 'Automatic (best on this device)' : 'Choose a voice'}</option>
            {device.length > 0 && <optgroup label="On this device">{options(device)}</optgroup>}
            {online.length > 0 && <optgroup label={ONLINE_SAYS}>{options(online)}</optgroup>}
          </select>
          {/* A closed list shows one name, so the warning stands under it too. */}
          {online.length > 0 && <p className="game__small">{ONLINE_SAYS}.</p>}
        </details>
      )}
      {/* In view whenever an online voice does the reading, the list open or not. */}
      {on && voice!.localService !== true && <p className="game__small">{ONLINE_SAYS}.</p>}
    </div>
  );
}

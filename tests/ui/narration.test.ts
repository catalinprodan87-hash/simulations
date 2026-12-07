import { afterEach, describe, expect, it, vi } from 'vitest';
import { getStoredVoice, pickVoice, rankVoices, sceneSpeech, setStoredVoice, splitSentences, voiceLabel } from '../../src/ui/narration';

describe('splitSentences', () => {
  it('splits on sentence ends and keeps the punctuation', () => {
    expect(splitSentences('One. Two! Three? Four.')).toEqual(['One.', 'Two!', 'Three?', 'Four.']);
  });
  it('does not split inside numbers or without a following space', () => {
    expect(splitSentences('Growth was 2.5 percent. Fine.')).toEqual(['Growth was 2.5 percent.', 'Fine.']);
  });
  it('keeps a closing quote with its sentence and a trailing fragment', () => {
    expect(splitSentences('She said "go." Then left')).toEqual(['She said "go."', 'Then left']);
  });
  it('returns nothing for blank text', () => {
    expect(splitSentences('  ')).toEqual([]);
  });
});

describe('sceneSpeech', () => {
  it('opens with the year and place, as a chunk of its own', () => {
    expect(sceneSpeech({ year: 2030, level: 'romania', narration: 'A. B.' } as any)).toEqual(['2030, Romania.', 'A.', 'B.']);
  });
});


const v = (name: string, lang: string, extra: Partial<SpeechSynthesisVoice> = {}) =>
  ({ name, lang, voiceURI: name, localService: true, default: false, ...extra }) as SpeechSynthesisVoice;
const names = (list: SpeechSynthesisVoice[]) => rankVoices(list).map((x) => x.name);

describe('rankVoices', () => {
  it('iPhone: premium and enhanced voices beat the basic one, novelty voices are dropped', () => {
    const list = [
      v('Albert', 'en-US'), v('Daniel', 'en-GB'), v('Daniel (Enhanced)', 'en-GB'), v('Samantha', 'en-US'),
      v('Serena (Premium)', 'en-GB'), v('Zarvox', 'en-US'), v('Amelie', 'fr-CA'), v('Fred', 'en-US'),
    ];
    expect(names(list)).toEqual(['Daniel (Enhanced)', 'Serena (Premium)', 'Daniel', 'Samantha']);
  });

  it('Edge desktop: Natural online voices come first, en-GB before en-US inside the same quality', () => {
    const list = [
      v('Microsoft Hazel - English (United Kingdom)', 'en-GB'),
      v('Microsoft Aria Online (Natural) - English (United States)', 'en-US', { localService: false }),
      v('Microsoft Sonia Online (Natural) - English (United Kingdom)', 'en-GB', { localService: false }),
    ];
    expect(names(list)).toEqual([
      'Microsoft Sonia Online (Natural) - English (United Kingdom)',
      'Microsoft Aria Online (Natural) - English (United States)',
      'Microsoft Hazel - English (United Kingdom)',
    ]);
  });

  it('Chrome desktop: Google and network voices beat local ones; the device order is kept otherwise', () => {
    const list = [
      v('Microsoft David', 'en-US'),
      v('Alex', 'en-US'),
      v('Google US English', 'en-US', { localService: false }),
      v('Google UK English Female', 'en-GB', { localService: false }),
      v('Some Network Voice', 'en-AU', { localService: false }),
    ];
    expect(names(list)).toEqual(['Google UK English Female', 'Google US English', 'Some Network Voice', 'Microsoft David', 'Alex']);
  });

  it('Android: en_GB entries count as English and en-GB', () => {
    const list = [v('English United States', 'en_US'), v('English United Kingdom', 'en_GB'), v('Deutsch', 'de_DE')];
    expect(names(list)).toEqual(['English United Kingdom', 'English United States']);
  });

  it('drops eSpeak-style robotic voices', () => {
    expect(names([v('eSpeak English', 'en-GB'), v('Daniel', 'en-GB')])).toEqual(['Daniel']);
  });

  it('is empty without English voices, and does not change the input', () => {
    expect(rankVoices([v('Amelie', 'fr-FR')])).toEqual([]);
    const list = [v('B', 'en-US'), v('A', 'en-GB')];
    rankVoices(list);
    expect(list.map((x) => x.name)).toEqual(['B', 'A']);
  });
});

describe('pickVoice', () => {
  it('takes the best ranked voice', () => {
    expect(pickVoice([v('Daniel', 'en-GB'), v('Serena (Premium)', 'en-GB')])?.name).toBe('Serena (Premium)');
    expect(pickVoice([v('Amelie', 'fr-FR')])).toBeUndefined();
    expect(pickVoice([])).toBeUndefined();
  });
  it('honours a preferred voiceURI while it is available, else falls back to the best', () => {
    const list = [v('Daniel', 'en-GB'), v('Serena (Premium)', 'en-GB')];
    expect(pickVoice(list, 'Daniel')?.name).toBe('Daniel');
    expect(pickVoice(list, 'gone')?.name).toBe('Serena (Premium)');
  });
  it('understands Android underscores', () => {
    expect(pickVoice([v('x', 'en_US'), v('y', 'en_GB')])?.name).toBe('y');
  });
});

describe('voiceLabel', () => {
  it('cleans Microsoft names and adds the region', () => {
    expect(voiceLabel(v('Microsoft Sonia Online (Natural) - English (United Kingdom)', 'en-GB'))).toBe('Sonia Online (Natural) (UK)');
    expect(voiceLabel(v('Microsoft Aria Online (Natural) - English (United States)', 'en-US'))).toBe('Aria Online (Natural) (US)');
  });
  it('does not repeat a region the name already has', () => {
    expect(voiceLabel(v('Google UK English Female', 'en-GB'))).toBe('Google UK English Female');
  });
  it('adds the region in plain words, and nothing for an unknown one', () => {
    expect(voiceLabel(v('Moira', 'en-IE'))).toBe('Moira (Ireland)');
    expect(voiceLabel(v('Karen', 'en_AU'))).toBe('Karen (Australia)');
    expect(voiceLabel(v('Voice', 'en'))).toBe('Voice');
  });
});

describe('the remembered voice', () => {
  afterEach(() => localStorage.clear());
  it('is stored under simulations.voice and cleared with undefined', () => {
    setStoredVoice('abc');
    expect(localStorage.getItem('simulations.voice')).toBe('abc');
    expect(getStoredVoice()).toBe('abc');
    setStoredVoice(undefined);
    expect(getStoredVoice()).toBeUndefined();
  });
  it('never throws when storage does', () => {
    vi.spyOn(Storage.prototype, 'getItem').mockImplementation(() => { throw new Error('blocked'); });
    vi.spyOn(Storage.prototype, 'setItem').mockImplementation(() => { throw new Error('blocked'); });
    vi.spyOn(Storage.prototype, 'removeItem').mockImplementation(() => { throw new Error('blocked'); });
    expect(getStoredVoice()).toBeUndefined();
    expect(() => setStoredVoice('abc')).not.toThrow();
    expect(() => setStoredVoice(undefined)).not.toThrow();
  });
});

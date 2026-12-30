import { afterEach, describe, expect, it, vi } from 'vitest';
import { getStoredVoice, pickVoice, rankVoices, sceneSpeech, setStoredVoice, splitSentences, voiceLabel, voiceLabels , pickLifeVoice } from '../../src/ui/narration';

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

  it('drops voices named eSpeak (a synthetic case: Linux eSpeak voices are usually named "English (Great Britain)")', () => {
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
  it('turns Microsoft online natural voices into a short note', () => {
    expect(voiceLabel(v('Microsoft Sonia Online (Natural) - English (United Kingdom)', 'en-GB'))).toBe('Sonia (natural, UK)');
    expect(voiceLabel(v('Microsoft Aria Online (Natural) - English (United States)', 'en-US'))).toBe('Aria (natural, US)');
  });
  it('does not repeat a region the name already says', () => {
    expect(voiceLabel(v('Google UK English Female', 'en-GB'))).toBe('Google UK English Female');
    expect(voiceLabel(v('English United Kingdom', 'en_GB'))).toBe('English United Kingdom');
    expect(voiceLabel(v('English (Great Britain)', 'en-GB'))).toBe('English (Great Britain)');
  });
  it('turns the Apple "Eddy (English (UK))" into "Eddy (UK)"', () => {
    expect(voiceLabel(v('Eddy (English (UK))', 'en-GB'))).toBe('Eddy (UK)');
  });
  it('adds the region in plain words, and nothing for an unknown one', () => {
    expect(voiceLabel(v('Moira', 'en-IE'))).toBe('Moira (Ireland)');
    expect(voiceLabel(v('Karen', 'en_AU'))).toBe('Karen (Australia)');
    expect(voiceLabel(v('Voice', 'en'))).toBe('Voice');
  });
  it('folds a trailing Premium or Enhanced into the notes, and keeps other brackets without nesting', () => {
    expect(voiceLabel(v('Serena (Premium)', 'en-GB'))).toBe('Serena (Premium, UK)');
    expect(voiceLabel(v('Daniel (Enhanced)', 'en-GB'))).toBe('Daniel (Enhanced, UK)');
    expect(voiceLabel(v('Voice (Beta)', 'en-GB'))).toBe('Voice (Beta) (UK)');
  });
});

describe('Safari-shaped voices (the quality marker lives in the voiceURI)', () => {
  const safari = [
    v('Daniel', 'en-GB', { voiceURI: 'com.apple.voice.compact.en-GB.Daniel' }),
    v('Eddy (English (UK))', 'en-GB', { voiceURI: 'com.apple.eloquence.en-GB.Eddy' }),
    v('Daniel', 'en-GB', { voiceURI: 'com.apple.voice.enhanced.en-GB.Daniel' }),
    v('Samantha', 'en-US', { voiceURI: 'com.apple.voice.compact.en-US.Samantha' }),
    v('Serena', 'en-GB', { voiceURI: 'com.apple.voice.premium.en-GB.Serena' }),
    v('Alex', 'en-US', { voiceURI: 'com.apple.speech.synthesis.voice.Alex' }),
  ];
  it('ranks Premium and Enhanced first, compact after the rest, Eloquence last', () => {
    expect(rankVoices(safari).map((x) => x.voiceURI)).toEqual([
      'com.apple.voice.enhanced.en-GB.Daniel',
      'com.apple.voice.premium.en-GB.Serena',
      'com.apple.speech.synthesis.voice.Alex',
      'com.apple.voice.compact.en-GB.Daniel',
      'com.apple.voice.compact.en-US.Samantha',
      'com.apple.eloquence.en-GB.Eddy',
    ]);
  });
  it('Firefox on macOS wraps the same URIs and ranks the same way', () => {
    const ff = [
      v('Daniel', 'en-GB', { voiceURI: 'urn:moz-tts:osx:com.apple.voice.compact.en-GB.Daniel' }),
      v('Daniel', 'en-GB', { voiceURI: 'urn:moz-tts:osx:com.apple.voice.enhanced.en-GB.Daniel' }),
    ];
    expect(rankVoices(ff)[0].voiceURI).toContain('enhanced');
  });
  it('demotes the Eloquence names even without a telling URI, and never drops them', () => {
    expect(names([v('Grandma', 'en-US'), v('Samantha', 'en-US')])).toEqual(['Samantha', 'Grandma']);
  });
  it('never shows two identical labels', () => {
    const labels = voiceLabels(rankVoices(safari));
    expect(new Set(labels).size).toBe(labels.length);
    expect(labels).toContain('Daniel (Enhanced, UK)');
    expect(labels).toContain('Daniel (Compact, UK)');
    expect(labels).toContain('Serena (UK)');
  });
  it('numbers voices that still look the same', () => {
    const labels = voiceLabels([v('Same', 'en-GB'), v('Same', 'en-GB')]);
    expect(labels).toEqual(['Same (UK, 1)', 'Same (UK, 2)']);
    expect(voiceLabels([v('X', 'en'), v('X', 'en')])).toEqual(['X (1)', 'X (2)']);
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

describe('pickLifeVoice', () => {
  const daniel = { lang: 'en-GB', name: 'Daniel', voiceURI: 'daniel', localService: true };
  const sam = { lang: 'en-US', name: 'Samantha', voiceURI: 'sam', localService: true };
  const online = { lang: 'en-GB', name: 'Sonia Online (Natural)', voiceURI: 'sonia', localService: false };
  const unsaid = { lang: 'en-GB', name: 'Unsaid', voiceURI: 'unsaid' };
  const all = [online, unsaid, sam, daniel];

  it('takes the best voice on the device, and never an online one on its own', () => {
    expect(pickLifeVoice(all, undefined, undefined, false)).toBe(daniel);
    expect(pickLifeVoice([online, unsaid], undefined, undefined, false)).toBeUndefined();
  });

  it('takes over a device voice remembered from Story mode, not an online one', () => {
    expect(pickLifeVoice(all, undefined, 'sam', false)).toBe(sam);
    expect(pickLifeVoice(all, undefined, 'sonia', false)).toBe(daniel);
  });

  it('uses an online voice when picked here, until only the device will do', () => {
    expect(pickLifeVoice(all, 'sonia', 'sam', false)).toBe(online);
    expect(pickLifeVoice(all, 'sonia', 'sam', true)).toBe(daniel);
    expect(pickLifeVoice([online], 'sonia', undefined, true)).toBeUndefined();
  });

  it('automatic, picked here, is the best voice on the device whatever Story mode remembers', () => {
    expect(pickLifeVoice(all, '', 'sam', false)).toBe(daniel);
  });
});

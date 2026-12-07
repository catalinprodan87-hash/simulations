import { describe, expect, it } from 'vitest';
import { sceneSpeech, splitSentences } from '../../src/ui/narration';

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

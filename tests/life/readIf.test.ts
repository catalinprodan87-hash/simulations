import { describe, expect, it } from 'vitest';
import { readIf, readWish, soundsLikeHarm } from '../../src/life/readWish';
import type { IfEvent } from '../../src/life/types';

const asked: Record<IfEvent, string[]> = {
  loseJob: ['what if I lose my job', 'What if I lost my job?', 'what happens if I get fired', 'and if I am laid off', "what if I'm made redundant", 'ce ar fi dacă îmi pierd jobul', 'ce-ar fi daca raman fara serviciu', 'și dacă mă concediază?', 'ce se întâmplă dacă îmi pierd locul de muncă'],
  partnerLosesJob: ['what if my partner loses their job', 'what if my wife loses her job', 'what if my husband gets laid off', 'ce ar fi dacă partenerul meu își pierde jobul', 'ce daca sotia mea isi pierde slujba', 'dar daca iubitul isi pierde serviciul'],
  ill: ['what if I fall ill', 'what if I get seriously sick', 'what would happen if I become ill for a long time', 'ce ar fi dacă mă îmbolnăvesc', 'ce se intampla daca ma imbolnavesc grav'],
  partnerIll: ['what if my partner falls ill', 'what if my husband gets sick', 'ce ar fi daca partenera mea se imbolnaveste', 'si daca sotul meu se imbolnaveste grav'],
  parentNeedsHelp: ['what if my mother needs daily help', 'what if my dad needs care', 'what if my parents need help every day', 'ce ar fi daca mama are nevoie de ajutor', 'ce ar fi daca tata are nevoie de ingrijire zilnica', 'daca parintii mei au nevoie de ajutor, ce ar fi'],
  separate: ['what if we separate', 'what if we get divorced', 'what if I get divorced', 'what if my partner leaves me', 'what if my wife and I split up', 'ce ar fi daca ne despartim', 'ce ar fi dacă divorțez', 'si daca ma paraseste sotul'],
  meetPartner: ['what if I meet someone', 'what if I meet someone and we move in together', 'what if I find a new partner', 'ce ar fi daca intalnesc pe cineva', 'ce ar fi daca cunosc pe cineva si ne mutam impreuna', 'daca imi gasesc un iubit, ce ar fi'],
  partnerDies: ['what if my partner dies', 'what if my husband passes away', 'ce ar fi daca imi moare sotia', 'ce ar fi daca partenerul meu moare'],
};

describe('"what if" words', () => {
  for (const [event, phrases] of Object.entries(asked)) {
    it.each(phrases)(`${event}: %s`, (text) => {
      expect(soundsLikeHarm(text)).toBe(false);
      expect(readIf(text, 2027)).toEqual({ event });
    });
  }

  it.each([
    ['what if I lose my job in 2030', 2030],
    ['In 2031, what if I lose my job?', 2031],
    ['what if I lose my job next year', 2028],
    ['ce ar fi daca imi pierd jobul in 2033', 2033],
    ['ce ar fi daca la anul imi pierd jobul', 2028],
    ['ce ar fi daca imi pierd jobul anul viitor', 2028],
  ])('with a year: %s', (text, year) => expect(readIf(text, 2027)).toEqual({ event: 'loseJob', year }));

  it.each([
    // Not asked as "what if".
    'I lose my job', 'I want to meet someone', 'vreau sa divortez', 'divorce', 'imi pierd jobul', 'move to Berceni', 'find a new partner',
    // No, someone else, or another thing.
    "what if I don't lose my job", 'what if I never fall ill', 'ce ar fi daca nu imi pierd jobul', 'what if my sister loses her job', 'what if my boss falls ill', 'what if my friend dies', 'what if I lose my keys', 'what if I lose my flat',
    'what if I get sick of my job', 'what if I lose my job or fall ill', 'what if I lose my job and move to Germany', 'what if I lose my job in 2030 or 2031', 'what if my mother dies', 'what if I meet my old boss', 'what if we separate the rubbish',
    'ce ar fi daca imi pierd cheile', 'ce ar fi daca fratele meu isi pierde jobul', 'what if', 'and if?', '',
  ])('not one of them: %s', (text) => expect(readIf(text, 2027)).toBeNull());

  it('words that only wish for something keep their meaning', () => {
    expect(readWish('what if I move to Berceni')).toBe('move-berceni');
    expect(readIf('what if I move to Berceni', 2027)).toBeNull();
    expect(readWish('what if I lose my job')).toBeNull();
    expect(readWish('change my career')).toBe('switch');
  });
});

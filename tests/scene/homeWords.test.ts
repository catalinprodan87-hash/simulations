// @vitest-environment node
// What the map says about the yellow home is true in every tenure and after every kind of change.
import { expect, it } from 'vitest';
import { FUTURE_IDS } from '../../src/data/schema';
import { liveTo } from '../../src/life/engine';
import { luck } from '../../src/life/luck';
import { PLACE_IDS, moveId } from '../../src/life/numbers';
import { TENURES, type Choices, type LifeView } from '../../src/life/types';
import { describeMap } from '../../src/scene/describe';
import { person, testContext } from '../life/testNumbers';
import { anInput, thePlace } from './helpers';

const places = Object.fromEntries(PLACE_IDS.map((p) => [p, thePlace(p)]));
const said = (view: LifeView) => /Your home is yellow: ([^.]+)\./.exec(describeMap(places[view.home.place], anInput({ view })))?.[1];
const MOVES = ['buy', 'sell', 'smaller', 'moveOut', 'abroad', 'back'] as const;

it('names a tenant’s new flat, a cheaper one, a bought one and the parents’ home for what they are', () => {
  const years = (c: Parameters<typeof person>[0], choices: Choices) => liveTo({ character: person({ pay: 4000, savings: 90_000, ...c }), seed: 'x' }, testContext('managed'), choices, 2030).map((r) => said(r.view));
  expect(years({}, { 2026: 'move-obor', 2028: 'move-titan' })).toEqual(['the flat you started in', ...Array(4).fill('a flat you rent')]);
  expect(years({}, { 2026: 'smaller', 2027: 'move-obor', 2028: 'buy' }).slice(0, 4)).toEqual(['the flat you started in', 'a cheaper flat', 'a cheaper flat', 'the flat you bought']);
  expect(years({ home: 'own' }, { 2026: 'move-obor', 2027: 'sell' }).slice(0, 3)).toEqual(['the flat you started in', 'the flat you bought', 'a flat you rent']);
  expect(years({ home: 'parents' }, { 2026: 'moveOut' }).slice(0, 2)).toEqual(["your parents' home", 'a flat you rent']);
});

it('says that the home was the parents’ when neither of them lives', () => {
  const [{ view }] = liveTo({ character: person({ home: 'parents', parents: {} }), seed: 'x' }, testContext('managed'), {}, 2026);
  expect(said(view)).toBe("the home that was your parents'");
});

it('over whole lives: "started in" only until the first change of home, and never where it would hide one', () => {
  const heard = new Set<string>();
  for (const future of FUTURE_IDS) {
    const ctx = testContext(future);
    for (let k = 0; k < 120; k++) {
      const pick = <T,>(list: readonly T[], key: string, y: number) => list[Math.floor(luck(`w${k}`, key, y) * list.length)];
      const choices: Choices = {};
      for (let y = 2026; y < 2040; y += 2) choices[y] = luck(`w${k}`, 'which', y) < 0.4 ? moveId(pick(PLACE_IDS, 'place', y)) : pick(MOVES, 'move', y);
      const home = TENURES[k % 4];
      const years = liveTo({ character: person({ home, place: PLACE_IDS[k % 6], pay: 2500, savings: 60_000, partner: k % 3 === 0, partnerPay: k % 3 ? 0 : 1000 }), seed: `w${k}` }, ctx, choices, 2040);
      let first = true;
      years.forEach(({ view, action }, i) => {
        const before = years[i - 1]?.view;
        const owned = (v: LifeView) => v.home.tenure === 'own' || v.home.tenure === 'loan';
        const other = before && (before.home.place !== view.home.place || owned(before) !== owned(view) || (before.home.tenure === 'parents') !== (view.home.tenure === 'parents')
          || (action?.id === 'smaller' && action.result === 'worked') || (before.abroad && !view.abroad && !owned(view)));
        if (other) first = false;
        const words = said(view);
        if (view.abroad) return expect(words).toBeUndefined();
        heard.add(words!);
        const where = `${future} w${k} ${view.year}: ${words}`;
        expect(words === 'the flat you started in' || words === "your parents' home", where).toBe(first);
        expect(words === "your parents' home", where).toBe(view.home.tenure === 'parents');
        if (words === 'the flat you bought') expect(owned(view), where).toBe(true);
        if (words === 'a flat you rent' || words === 'a cheaper flat') expect(view.home.tenure, where).toBe('rent');
        // The map draws the start building only for the flat they started in, so it never shows another flat as that one.
        expect(view.home.spot === 'start', where).toBe(first);
      });
    }
  }
  expect([...heard].sort()).toEqual(["a cheaper flat", 'a flat you rent', 'the flat you bought', 'the flat you started in', "your parents' home"]);
});

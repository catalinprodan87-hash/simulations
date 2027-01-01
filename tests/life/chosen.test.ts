// @vitest-environment node
// Several changes in one year: each is judged after the ones chosen before it.
import { describe, expect, it } from 'vitest';
import { actionCosts, actionTitle, optionsIn, yearSoFar } from '../../src/life/actions';
import { chosenIn } from '../../src/life/choices';
import { liveTo } from '../../src/life/engine';
import { luck } from '../../src/life/luck';
import type { ActionId } from '../../src/life/numbers';
import { shortCosts } from '../../src/life/shortCosts';
import type { Character, Life } from '../../src/life/types';
import type { Year } from '../../src/data/years';
import { anyone, contexts } from './randomLives';
import { CALM, flatContext, person } from './testNumbers';

const calm = flatContext({ ...CALM, 'act.check.cost': 300, 'act.hobby.cost': 400, 'act.hobby.hours': 3, 'act.club.hours': 3, 'act.sport.hours': 3, 'wedding.cost': 4000 });
const life = (over: Partial<Character> = {}): Life => ({ seed: 'several', character: person({ savings: 50_000, ...over }) });
const couple = (over: Partial<Character> = {}) => life({ partner: true, partnerAge: 40, partnerPay: 1000, ...over });
const after = (l: Life, ids: ActionId[], ctx = calm) => liveTo(l, ctx, { 2026: ids }, 2027)[1];
const asked = (l: Life, ids: ActionId[], id: ActionId, ctx = calm) => optionsIn(l, ctx, { 2026: ids }, 2026).find((o) => o.id === id)!;

describe('several changes in a year', () => {
  it('are all made, in the order in which they were chosen', () => {
    const y = after(life(), ['check', 'save', 'hobby']);
    expect(y.action).toEqual({ id: 'check', result: 'worked' });
    expect(y.also).toEqual([{ id: 'save', result: 'worked' }, { id: 'hobby', result: 'worked' }]);
    const none = after(life(), []);
    expect(none).not.toHaveProperty('action');
    expect(none).not.toHaveProperty('also');
    expect(after(life(), ['check'])).not.toHaveProperty('also');
    // Both are paid for.
    const cost = (ids: ActionId[]) => none.view.money.savings - after(life(), ids).view.money.savings;
    expect(cost(['check', 'hobby'])).toBeCloseTo(cost(['check']) + cost(['hobby']), 6);
  });

  it('one is the same as a list of one', () => {
    expect(liveTo(life(), calm, { 2026: ['check'] }, 2028)).toEqual(liveTo(life(), calm, { 2026: 'check' }, 2028));
  });

  it('share the money: what an earlier one costs is not there for the next, and the reason names it', () => {
    // Enough for either of the two, not for both.
    const poor = life({ savings: 500, pay: 0, work: 'looking', lastWork: 'office' });
    const both: ActionId[] = ['check', 'hobby'];
    for (const [first, then] of [both, [...both].reverse()] as [ActionId, ActionId][]) {
      expect(asked(poor, [], then)).toMatchObject({ possible: true });
      const no = asked(poor, [first], then);
      expect(no.possible).toBe(false);
      expect(no.reason).toMatch(first === 'check' ? /^In the same year you chose to get a full health check\. After that, / : /^In the same year you chose to take a hobby course\. After that, /);
      expect(yearSoFar(poor, calm, { 2026: first }, 2026).left.money).toBeLessThan(yearSoFar(poor, calm, {}, 2026).left.money);
    }
    const y = after(poor, both);
    expect(y.also).toEqual([{ id: 'hobby', result: 'notPossible' }]);
    expect(y.events.find((e) => e.text.includes('not possible'))!.text).toMatch(/^You also chose in 2026 to take a hobby course\. That was not possible: in the same year you chose to get a full health check\. After that, /);
  });

  it('share the free hours', () => {
    const ids: ActionId[] = ['club', 'sport', 'hobby'];
    const ctx = flatContext({ ...CALM, 'act.club.hours': 3, 'act.sport.hours': 3, 'act.hobby.hours': 3 });
    const { left } = yearSoFar(life(), ctx, {}, 2026);
    const one = yearSoFar(life(), ctx, { 2026: 'club' }, 2026).left;
    expect(left.hours - one.hours).toBeCloseTo(3, 6);
    const tight = flatContext({ ...CALM, 'act.club.hours': left.hours / 2, 'act.sport.hours': left.hours / 2, 'act.hobby.hours': left.hours / 2 });
    expect(after(life(), ids, tight).also!.map((d) => d.result)).toEqual([expect.stringMatching(/worked|failed/), 'notPossible']);
    expect(asked(life(), ['club', 'sport'], 'hobby', tight).reason).toMatch(/^In the same year you chose to join a neighbourhood club and to run or exercise twice a week\. After that, /);
  });

  it('say by name what does not go together, in both orders', () => {
    const pairs: [Life, ActionId, ActionId, RegExp][] = [
      [life(), 'switch', 'raise', /one new job/],
      [life(), 'raise', 'remote', /five days a week on site/],
      [life(), 'abroad', 'raise', /stay behind/],
      [couple(), 'separate', 'marry', /do not go together/],
      [couple(), 'separate', 'child', /needs a partner/],
      [couple(), 'separate', 'abroad', /whole household/],
      [couple({ home: 'rent', place: 'titan' }), 'move-berceni', 'move-obor', /one change of home/],
    ];
    for (const [l, a, b, why] of pairs)
      for (const [first, then] of [[a, b], [b, a]] as const) {
        const title = actionTitle(first, yearSoFar(l, calm, {}, 2026).view);
        expect(asked(l, [], then), `${then} alone`).toMatchObject({ possible: true });
        const { reason } = asked(l, [first], then);
        expect(reason, `${first}, ${then}`).toMatch(why);
        expect(reason).toContain(`${title.charAt(0).toLowerCase()}${title.slice(1)}`);
      }
  });

  it('give a reason of its own where the earlier ones have nothing to do with it', () => {
    const alone = asked(life(), [], 'separate').reason;
    expect(alone).toBeDefined();
    expect(asked(life(), ['check'], 'separate').reason).toBe(alone);
  });

  it('are marked as chosen and judged in their own place', () => {
    const options = optionsIn(life(), calm, { 2026: ['check', 'save'] }, 2026);
    expect(options.filter((o) => o.chosen).map((o) => o.id).sort()).toEqual(['check', 'save']);
    expect(options.filter((o) => o.chosen && !o.possible)).toEqual([]);
    expect(optionsIn(life(), calm, {}, 2026).some((o) => o.chosen)).toBe(false);
  });

  it('change what the cards of the others say', () => {
    const l = couple({ home: 'own' });
    const before = yearSoFar(l, calm, {}, 2026).view;
    const sold = yearSoFar(l, calm, { 2026: 'sell' }, 2026).view;
    expect(before.home.tenure).toBe('own');
    expect(sold.home.tenure).toBe('rent');
    expect(actionCosts('separate', before, calm).text).toContain('their half of the flat');
    expect(actionCosts('separate', sold, calm).text).not.toContain('their half of the flat');
  });

  it('that were offered one after another all turn out possible, in random lives', () => {
    const wrong: string[] = [];
    for (let k = 0; k < 250; k++) {
      const l: Life = { seed: `s${k}`, character: anyone(`set${k}`) };
      const ctx = contexts.managed;
      const year = (2026 + (k % 6)) as Year;
      if (liveTo(l, ctx, {}, year).at(-1)!.view.year !== year) continue;
      const set: ActionId[] = [];
      for (let m = 0; m < 5; m++) {
        const can = optionsIn(l, ctx, { [year]: [...set] }, year).filter((o) => o.possible && !o.chosen);
        if (can.length > 0) set.push(can[Math.floor(luck(`pick${m}`, 'set', k) * can.length)].id);
      }
      const y = liveTo(l, ctx, { [year]: set }, (year + 1) as Year).at(-1)!;
      if (y.view.year === year) continue;
      const done = [...(y.action ? [y.action] : []), ...(y.also ?? [])];
      if (done.map((d) => d.id).join() !== set.join() || done.some((d) => d.result === 'notPossible')) wrong.push(`${k}: ${JSON.stringify(done)}`);
    }
    expect(wrong).toEqual([]);
  });

  it('asking about them shows nothing of this life that had not shown itself', () => {
    const l = couple();
    const plain = liveTo(l, calm, {}, 2030);
    optionsIn(l, calm, { 2026: ['check', 'marry', 'hobby'] }, 2026);
    expect(liveTo(l, calm, {}, 2030)).toEqual(plain);
    expect(chosenIn({ 2026: 'check' }, 2026)).toEqual(['check']);
  });
});

describe('marrying and separating', () => {
  it('a wedding costs what it costs once, and the couple is married', () => {
    const y = after(couple(), ['marry']);
    expect(y.action).toEqual({ id: 'marry', result: 'worked' });
    expect(y.events.find((e) => e.text.includes('marry'))!.text).toBe('You and your partner marry, for about €4,000 after what the guests give.');
    expect(asked(life(), [], 'marry').possible).toBe(false);
    const free = flatContext({ ...CALM, 'wedding.cost': 0 });
    expect(after(couple(), ['marry'], free).events.find((e) => e.text.includes('marry'))!.text).toBe('You and your partner marry.');
    expect(actionCosts('marry', yearSoFar(couple(), free, {}, 2026).view, free).text).not.toContain('€0');
  });

  it('who cannot pay for the usual wedding can marry at the town hall, and the card, the short words and the year say so', () => {
    const poor = couple({ savings: 0, pay: 300, partnerPay: 0, partnerAge: 40 });
    expect(asked(poor, [], 'marry').possible).toBe(true);
    const { view } = yearSoFar(poor, calm, {}, 2026);
    expect(view.wedding).toBe('townHall');
    expect(actionCosts('marry', view, calm).text).toBe('About €1,000 for a small wedding at the town hall. The usual one, about €4,000 after what the guests give, is more than you can pay. What you cannot pay of it is owed.');
    expect(shortCosts('marry', view, calm)).toBe('€1,000 for a small wedding at the town hall');
    const y = after(poor, ['marry']);
    expect([y.action, y.flow!.oneOff]).toEqual([{ id: 'marry', result: 'worked' }, 1000]);
    expect(y.events.find((e) => e.text.includes('marry'))!.text).toBe('You and your partner marry at the town hall, for about €1,000.');
    expect(yearSoFar(couple(), calm, {}, 2026).view).not.toHaveProperty('wedding');
    // What an earlier change of the year takes counts here too.
    const between = couple({ savings: 4100, pay: 0, work: 'looking', lastWork: 'office', partnerPay: 0 });
    expect(after(between, ['marry']).flow!.oneOff).toBe(4000);
    expect(after(between, ['hobby', 'marry']).flow!.oneOff).toBe(1400);
  });

  it('a chosen separation is no luck: it always happens, has no "Why?", and shares as any other does', () => {
    const l = couple({ children: [8], home: 'own' });
    const y = after(l, ['separate']);
    expect(y.action).toEqual({ id: 'separate', result: 'worked' });
    expect(y.view.household.partner).toBe(false);
    const told = y.events.filter((e) => e.kind === 'separated');
    expect(told[0].text).toMatch(/^You separate from your partner; /);
    for (const e of told) expect(e).not.toHaveProperty('why');
    // How often couples part is no source of it; what stands with that number about sharing is one of the home and the money.
    expect(JSON.stringify(told[0].refs)).not.toMatch(/separation\.(under|over)40/);
    expect(JSON.stringify(told[1].refs)).toMatch(/separation\.(under|over)40/);
    // The same year where luck separates them: the same money, home and children.
    const luckless = flatContext({ ...CALM, 'act.check.cost': 300, 'act.hobby.cost': 400, 'act.hobby.hours': 3, 'act.club.hours': 3, 'act.sport.hours': 3, 'wedding.cost': 4000, 'separation.over40': 100, 'separation.under40': 100 });
    const byLuck = after(l, [], luckless);
    expect(byLuck.view.money).toEqual(y.view.money);
    expect(byLuck.view.home).toEqual(y.view.home);
    expect(byLuck.view.people.filter((p) => p.role === 'child')).toEqual(y.view.people.filter((p) => p.role === 'child'));
  });

  it('their cards say what applies to this person, and call nothing right', () => {
    const view = (l: Life) => yearSoFar(l, calm, {}, 2026).view;
    const rich = actionCosts('separate', view(couple({ children: [8] })), calm).text;
    expect(rich).toContain('a month no longer comes in');
    expect(rich).toContain('Children you have together');
    const poor = actionCosts('separate', view(couple({ partnerPay: 0, children: [] })), calm).text;
    expect(poor).not.toMatch(/comes in|Children/);
    expect(shortCosts('separate', view(couple()), calm)).toMatch(/^half of what you have together, and your partner's €[\d,]+ a month$/);
    for (const text of [rich, poor]) expect(text).not.toMatch(/\b(should|sadly|unfortunately|only|right|wrong)\b/i);
  });
});

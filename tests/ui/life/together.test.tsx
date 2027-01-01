/*
 * Where the parts of Your people meet, on random lives with the numbers of the app: names, own words and changes, saved and opened
 * again, read aloud, and on the map.
 */
import { render } from '@testing-library/react';
import { beforeEach, describe, expect, it } from 'vitest';
import { FUTURE_IDS, YEARS, type Year } from '../../../src/data/years';
import { liveTo } from '../../../src/life/engine';
import { readSaved, rememberNumbers, type Saved } from '../../../src/life/saved';
import { beginLife, clearSession, getSession, keepLife, openSaved, updateSession } from '../../../src/life/session';
import type { Life, Names, YearRecord } from '../../../src/life/types';
import { describeMap } from '../../../src/scene/describe';
import { labelItems } from '../../../src/scene/items';
import { Events, happenedLines } from '../../../src/ui/life/Events';
import { randomCharacter } from '../../../src/ui/life/randomCharacter';
import { toCharacter } from '../../../src/ui/life/questions';
import { anyone, choicesOf, contexts } from '../../life/randomLives';
import { anInput, thePlace } from '../../scene/helpers';

const LIVES = 90;
const ID = 'mankind-2040';

/** A life with changes, own words in some years, and a name for everyone who is ever part of it. */
function named(k: number) {
  const life: Life = { character: anyone(`together${k}`), seed: `together${k}` };
  const future = FUTURE_IDS[k % 3];
  const ctx = contexts[future];
  const choices = choicesOf(life, ctx);
  const records = liveTo(life, ctx, choices, 2040);
  const ids = [...new Set(records.flatMap((r) => r.view.people.map((p) => p.id)))];
  const names: Names = Object.fromEntries(ids.map((id) => [id, `Q-${id}`]));
  const notes = Object.fromEntries(YEARS.filter((y) => y < 2040 && (y + k) % 4 === 0).map((y) => [y, `adopt a cat. Or two in ${y}`])) as Partial<Record<Year, string>>;
  return { life, future, ctx, choices, records, names, notes };
}
const lives = Array.from({ length: LIVES }, (_, k) => named(k));

beforeEach(() => {
  localStorage.clear();
  clearSession(ID);
  rememberNumbers(ID, contexts);
});

it('the lives have what is asked about here: people who come and go, care, changes', () => {
  const events = new Set(lives.flatMap((l) => l.records.flatMap((r) => r.events.map((e) => e.kind))));
  for (const kind of ['parentNeedsHelp', 'parentDied', 'separated', 'metPartner', 'childLeaves', 'partnerIll'] as const) expect(events).toContain(kind);
  const helped = new Set(lives.flatMap((l) => l.records.flatMap((r) => r.view.people.map((p) => p.needsHelp))));
  expect(helped).toContain('you');
  expect(helped).toContain('paid');
});

it('a saved life opens as the same life: the same years, names, words and changes', () => {
  lives.forEach(({ life, future, ctx, choices, records, names, notes }, k) => {
    const year = (2026 + (k % 15)) as Year;
    beginLife(ID, life, future);
    updateSession(ID, { year, stage: year === 2040 ? 'end' : 'year', choices, notes, names });
    keepLife(ID);
    expect(getSession(ID).saveFailed, life.seed).toBe(false);
    clearSession(ID);
    const saved = readSaved(ID);
    expect(saved, life.seed).not.toBe('broken');
    openSaved(ID, saved as Saved);
    const s = getSession(ID);
    expect(s).toMatchObject({ life, future, year, choices, notes, names, namesDropped: false });
    expect(liveTo(s.life!, ctx, s.choices, 2040), life.seed).toEqual(records);
  });
});

it('everyone "Surprise me" can make is saved and opened again', () => {
  for (let k = 0; k < 300; k++) {
    const life: Life = { character: toCharacter(randomCharacter(contexts.managed))!, seed: 's' };
    beginLife(ID, life, 'managed');
    keepLife(ID);
    expect(getSession(ID).saveFailed, JSON.stringify(life.character)).toBe(false);
    expect((readSaved(ID) as Saved).life).toEqual(life);
  }
});

describe('read aloud', () => {
  const lit = (r: YearRecord, before: YearRecord | undefined, note: string | undefined, names: Names, typedAloud: boolean, speaking: number) => {
    const { container, unmount } = render(<Events record={r} before={before} note={note} names={names} typedAloud={typedAloud} speaking={speaking} onWhere={() => {}} />);
    const on = [...container.querySelectorAll('.sentence--lit')].map((e) => e.textContent);
    unmount();
    return on;
  };

  it.each([true, false])('lights each sentence as it is said, what the reader typed said too: %s', (typed) => {
    // Every third life: each sentence is drawn once.
    for (const { life, records, names, notes } of lives.filter((_, k) => k % 3 === 0)) {
      records.forEach((r, i) => {
        if (r.events.length === 0) return;
        const [before, note] = [records[i - 1], notes[(r.view.year - 1) as Year]];
        const lines = happenedLines({ record: r, before, note: typed ? note : undefined, names: typed ? names : {} });
        lines.forEach((line, k) => {
          const [on, ...more] = lit(r, before, note, names, typed, k);
          expect(more).toEqual([]);
          // A name is said with a stop after it, which the page does not show.
          expect(`${on}`.replace(/(?<![.!?])$/, '.'), `${life.seed} ${r.view.year}`).toBe(line);
        });
      });
    }
  });

  it('says nothing the reader typed where it may not be said', () => {
    for (const { records } of lives)
      records.forEach((r, i) => {
        const said = happenedLines({ record: r, before: records[i - 1], names: {} }).join(' ');
        expect(said).not.toMatch(/Q-|adopt a cat/);
        // The names stand beside the sentences and never inside them, so the sentences alone say none.
        expect(r.events.map((e) => e.text).join(' ')).not.toMatch(/Q-/);
      });
  });
});

it('on the map: whoever lives with the reader has a name in the words and a button, and nobody else has', () => {
  const places = new Map<string, ReturnType<typeof thePlace>>();
  for (const { life, records, names } of lives)
    for (const { view } of records) {
      const place = places.get(view.home.place) ?? thePlace(view.home.place);
      places.set(view.home.place, place);
      const input = anInput({ year: view.year, view, names });
      const home = view.abroad ? [] : view.people.filter((p) => p.lives === 'withYou').map((p) => names[p.id]!).sort();
      const words = describeMap(place, input);
      const at = `${life.seed} ${view.year}`;
      expect([...words.matchAll(/Q-\w+/g)].map((m) => m[0]).sort(), at).toEqual(home);
      expect(labelItems(input, place.stop).filter((x) => x.kind === 'person').map((x) => x.text).sort(), at).toEqual(home);
    }
});

import { readFileSync } from 'node:fs';
import { fireEvent, render, screen, within } from '@testing-library/react';
import { assumedWords, doesWords, goneFrom, goneWords, happenedTo, helpWords, livesWords, namesOf } from '../../../src/life/peopleWords';
import { clearSession, getSession } from '../../../src/life/session';
import type { Person, PersonId, YearRecord } from '../../../src/life/types';
import { People } from '../../../src/ui/life/People';
import { PersonCard } from '../../../src/ui/life/PersonCard';
import { Events, happenedLines } from '../../../src/ui/life/Events';

const ID = 'mankind-2040';
beforeEach(() => clearSession(ID));

it('the card about a person shares no class with the buttons of the story, which look like something to press', () => {
  const css = readFileSync('src/ui/Panel.css', 'utf8');
  render(<PersonCard simId={ID} id="mother" records={records.slice(0, 1)} names={{}} />);
  const used = [...document.querySelectorAll('[class]')].flatMap((e) => [...e.classList]);
  expect(used.length).toBeGreaterThan(2);
  for (const c of new Set(used)) expect(css, c).not.toMatch(new RegExp(`\\.${c}\\b`));
});

const partner: Person = { id: 'partner1', role: 'partner', age: 36, lives: 'withYou', pay: 1000, does: 'working', assumed: ['age'] };
const child: Person = { id: 'child1', role: 'child', age: 12, lives: 'withYou', does: 'school' };
const mother: Person = { id: 'mother', role: 'mother', age: 70, lives: 'own', does: 'retired', needsHelp: 'none', assumed: ['needsHelp'] };
const year = (y: number, people: Person[], events: YearRecord['events'] = []) => ({ view: { year: y, people }, events }) as unknown as YearRecord;
const event = (kind: YearRecord['events'][number]['kind'], text: string, ...who: PersonId[]) => ({ kind, text, turning: false, refs: [], who });

const records = [
  year(2026, [partner, child, mother]),
  year(2027, [partner, child, mother], [event('schoolStage', 'Your child reaches the age of high school.', 'child1')]),
  year(2028, [child, mother], [event('separated', 'You and your partner separate.', 'partner1', 'child1')]),
  year(2029, [child], [event('parentDied', 'Your mother dies.', 'mother')]),
];

describe('words about people', () => {
  it('says where they live and what they do, and never he or she', () => {
    expect(livesWords(mother)).toBe('Does not live with you');
    expect(livesWords({ ...child, lives: 'own' })).toBe('Has a home of their own');
    expect(livesWords({ ...child, lives: 'otherParent' })).toBe('Lives with their other parent');
    expect(doesWords(child)).toBe('Goes to school');
    expect(doesWords({ ...mother, does: undefined })).toBeUndefined();
    expect(helpWords({ ...mother, needsHelp: 'paid' })).toBe('Needs help every day. It is paid for.');
    for (const p of [partner, child, mother]) expect(`${livesWords(p)} ${doesWords(p)} ${assumedWords(p)}`).not.toMatch(/\b(he|she|his|her)\b/i);
  });

  it('says what was filled in', () => {
    expect(assumedWords(partner)).toBe('The app filled this in: their age, as usual for the partner of someone your age.');
    expect(assumedWords(mother)).toMatch(/already needed daily help in 2026/);
    expect(assumedWords(child)).toBeUndefined();
  });

  it('joins the names that were given', () => {
    expect(namesOf(['partner1', 'child1'], { partner1: ' Ana ', child1: 'Radu' })).toBe('Ana and Radu');
    expect(namesOf(['partner1', 'child1'], { child1: 'Radu' })).toBe('Radu');
    expect(namesOf(undefined, {})).toBe('');
  });

  it('knows who has died or left, and in which year', () => {
    expect(goneFrom(records).map((g) => `${g.person.id}: ${goneWords(g)}`)).toEqual(['partner1: You separated in 2028', 'mother: Died in 2029']);
    expect(goneFrom(records.slice(0, 2))).toEqual([]);
    expect(happenedTo('child1', records).map((e) => e.year)).toEqual([2027, 2028]);
  });
});

describe('"Your people"', () => {
  it('lists everyone, those who are gone with the year, and opens each', () => {
    const open = vi.fn();
    render(<People records={records.slice(0, 3)} names={{ child1: 'Radu' }} onPerson={open} />);
    const list = screen.getByRole('region', { name: 'Your people' });
    const buttons = within(list).getAllByRole('button');
    expect(buttons.map((b) => b.textContent)).toEqual([
      'RaduYour child, 12 · Lives with you · Goes to school',
      'Your mother70 · Does not live with you · Is retired',
      'Your partnerYou separated in 2028',
    ]);
    fireEvent.click(buttons[0]);
    expect(open).toHaveBeenCalledWith('child1');
  });

  it('says in one sentence that there is nobody', () => {
    render(<People records={[year(2026, [])]} names={{}} onPerson={() => {}} />);
    expect(screen.getByRole('region', { name: 'Your people' })).toHaveTextContent(/^Your peopleNobody else is part of this life\.$/);
    expect(screen.queryByRole('button')).toBeNull();
  });
});

describe('the card of one of them', () => {
  const card = (id: PersonId, upTo = 3, names = {}) => render(<PersonCard simId={ID} id={id} records={records.slice(0, upTo)} names={names} />);

  it('tells who, age, home, work, help, what happened and what was filled in', () => {
    const { container } = card('mother');
    expect(container).toHaveTextContent('Your mother, aged 70.');
    expect(container).toHaveTextContent('Does not live with you.');
    expect(container).toHaveTextContent('Needs help every day. You neither give it nor pay for it.');
    expect(container).toHaveTextContent('The app filled this in');
    expect(container).toHaveTextContent('Nothing has happened to them since 2026.');
  });

  it('of someone who is gone says so, with what had happened', () => {
    const { container } = card('partner1', 4);
    expect(container).toHaveTextContent('You separated in 2028.');
    expect(screen.getByRole('listitem')).toHaveTextContent('2028: You and your partner separate.');
    expect(container).not.toHaveTextContent('Lives with you');
  });

  it('of a grown child without work and with a home of their own says that nothing is counted for them', () => {
    const line = 'No figure says who pays for them, so it is not counted here.';
    const shown = (over: Partial<Person>) => {
      const { container, unmount } = render(<PersonCard simId={ID} id="child1" records={[year(2026, [{ ...child, age: 24, ...over }])]} names={{}} />);
      const text = container.textContent!;
      unmount();
      return text;
    };
    expect(shown({ lives: 'own', does: 'out' })).toContain(line);
    expect(shown({ lives: 'abroad', does: 'out' })).toContain(line);
    for (const over of [{ lives: 'withYou', does: 'out' }, { lives: 'own', does: 'working' }, { lives: 'own', does: 'student' }] as const) expect(shown(over)).not.toContain(line);
  });

  it('takes a name of at most 24 characters, kept in the session, and says where it stays', () => {
    card('child1');
    const field = screen.getByLabelText('Name');
    expect(field).toHaveAttribute('maxlength', '24');
    expect(field).toHaveAccessibleDescription(/never changes a number.*not sent anywhere.*only while this page is open/s);
    fireEvent.change(field, { target: { value: 'Radu' } });
    expect(getSession(ID).names).toEqual({ child1: 'Radu' });
    fireEvent.change(field, { target: { value: '  ' } });
    expect(getSession(ID).names).toEqual({});
  });
});

describe('a name beside the sentence', () => {
  const record = year(2028, [], [event('childStudies', 'Your child of 19 goes on to study.', 'child1'), event('separated', 'You and your partner separate.', 'partner1', 'child1')]);
  const names = { child1: 'Ana' };

  it('stands there when the reader gave one, and read aloud keeps the order of the page', () => {
    expect(happenedLines({ record, names })).toEqual(['Ana.', 'Your child of 19 goes on to study.', 'Ana.', 'You and your partner separate.']);
    expect(happenedLines({ record })).toEqual(['Your child of 19 goes on to study.', 'You and your partner separate.']);
    const { container } = render(<Events record={record} onWhere={() => {}} names={names} />);
    expect([...container.querySelectorAll('.event p')].map((p) => p.textContent)).toEqual(['Ana Your child of 19 goes on to study.', 'Ana You and your partner separate.']);
  });

  it.each([true, false])('lights what is being read, with the name read: %s', (typedAloud) => {
      const lines = happenedLines({ record, names: typedAloud ? names : {} });
      for (let i = 0; i < lines.length; i++) {
        const { container, unmount } = render(<Events record={record} onWhere={() => {}} names={names} typedAloud={typedAloud} speaking={i} />);
        const on = [...container.querySelectorAll('.sentence--lit')].map((e) => e.textContent);
        expect(on).toEqual([lines[i].replace(/^Ana\.$/, 'Ana')]);
        unmount();
      }
    });
});

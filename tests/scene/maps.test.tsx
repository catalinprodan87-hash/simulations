import { fireEvent, render, screen, within } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { vi } from 'vitest';
import { describeMap } from '../../src/scene/describe';
import { FlatMap } from '../../src/scene/FlatMap';
import LifeMap from '../../src/scene/LifeMap';
import { PLACE_IDS } from '../../src/life/numbers';
import { aChild, aHousehold, aParent, aPartner, aThing, anInput, aView, homeIn, thePlace, titan } from './helpers';

const place = titan();
const insets = { top: 0, right: 0, bottom: 0, left: 0 };
const props = (over: Parameters<typeof anInput>[0] = {}) => ({ place, input: anInput(over), insets, onThing: vi.fn(), onHome: vi.fn(), onPerson: vi.fn() });
const three = ['cooling', 'club', 'nursery'].map((kind, i) => aThing(kind, { kind: kind as 'club', isNew: i === 0, label: `The ${kind}` }));

describe('FlatMap', () => {
  it('has a button for the home and for every object, new ones in words', async () => {
    const p = props({ things: three });
    render(<FlatMap {...p} />);
    const map = screen.getByRole('group', { name: 'Map of Titan' });
    await userEvent.click(within(map).getByRole('button', { name: 'Home' }));
    expect(p.onHome).toHaveBeenCalledOnce();
    await userEvent.click(within(map).getByRole('button', { name: 'New: The cooling' }));
    expect(p.onThing).toHaveBeenCalledWith(three[0]);
  });

  it('has a button for you and for the way to work where they open something, and plain words elsewhere', async () => {
    const p = props();
    const { rerender } = render(<FlatMap {...p} />);
    expect(screen.queryByRole('button', { name: /^You, \d+$|to work/ })).toBeNull();
    const onArea = vi.fn();
    rerender(<FlatMap {...p} onArea={onArea} />);
    await userEvent.click(screen.getByRole('button', { name: /^You, \d+$/ }));
    expect(onArea).toHaveBeenLastCalledWith('you');
    screen.getByRole('button', { name: /to work/ }).focus();
    await userEvent.keyboard('{Enter}');
    expect(onArea).toHaveBeenLastCalledWith('work');
    expect(onArea).toHaveBeenCalledTimes(2);
  });

  it('offers the map alone only where that is wanted', async () => {
    const p = props();
    const { rerender } = render(<FlatMap {...p} />);
    expect(screen.queryByRole('button', { name: 'Map only' })).toBeNull();
    const onMapOnly = vi.fn();
    rerender(<FlatMap {...p} onMapOnly={onMapOnly} />);
    await userEvent.click(screen.getByRole('button', { name: 'Map only' }));
    expect(onMapOnly).toHaveBeenCalledOnce();
  });

  it('offers the objects without room in a list that the keyboard can open and close', async () => {
    const many = Array.from({ length: 30 }, (_, i) => aThing(`t${i}`, { kind: (['cooling', 'club', 'nursery', 'school', 'food'] as const)[i % 5], headline: { title: '', blurb: '', year: 2029 } }));
    const p = props({ things: many });
    render(<FlatMap {...p} />);
    const more = screen.getByRole('button', { name: /^\+\d+ more$/ });
    more.focus();
    await userEvent.keyboard('{Enter}');
    const list = screen.getByRole('group', { name: 'More on the map' });
    const rows = within(list).getAllByRole('button');
    expect(rows).toHaveLength(Number(/\d+/.exec(more.textContent!)![0]) + 1);
    expect(rows[0]).toHaveFocus();
    await userEvent.keyboard('{Escape}');
    expect(screen.queryByRole('group', { name: 'More on the map' })).toBeNull();
    expect(more).toHaveFocus();
    // On the map or in the list: every object can be reached.
    const onMap = screen.getAllByRole('button').filter((b) => b.textContent?.startsWith('Label')).length;
    expect(onMap + rows.length - 1).toBe(30);
  });

  it('shows where the map data comes from', () => {
    render(<FlatMap {...props()} />);
    expect(screen.getByRole('link', { name: '© OpenStreetMap contributors, OpenFreeMap' })).toHaveAttribute('href', 'https://www.openstreetmap.org/copyright');
  });

  it('hides the picture from screen readers and says the year in words', () => {
    const { container } = render(<FlatMap {...props()} />);
    expect(container.querySelector('svg')!.closest('[aria-hidden="true"]')).not.toBeNull();
    expect(screen.getByText(/^A map of Titan in 2030\./)).toBeInTheDocument();
  });
});

describe('the people at home', () => {
  const family = { view: aView({ people: [aPartner, aChild(1, 17), aChild(2, 9), aParent('mother', { lives: 'own' })] }), names: { child2: 'Ana' } };

  it('each have a button, also with the keyboard, that opens their card; those who live elsewhere have none', async () => {
    const p = props(family);
    render(<FlatMap {...p} />);
    await userEvent.click(screen.getByRole('button', { name: 'Your child, 17' }));
    expect(p.onPerson).toHaveBeenLastCalledWith('child1');
    screen.getByRole('button', { name: 'Ana' }).focus();
    await userEvent.keyboard('{Enter}');
    expect(p.onPerson).toHaveBeenLastCalledWith('child2');
    expect(screen.getByRole('button', { name: 'Your partner' })).toBeInTheDocument();
    expect(screen.queryByRole('button', { name: /mother/ })).toBeNull();
    expect(p.onHome).not.toHaveBeenCalled();
  });

  it('are drawn as dots beside yours, and a tap on one opens the same card', () => {
    const p = props(family);
    const { container } = render(<FlatMap {...p} />);
    const dots = [...container.querySelectorAll('[data-figure]')];
    expect(dots.map((d) => d.getAttribute('data-figure'))).toEqual(['you', 'person-partner1', 'person-child1', 'person-child2']);
    const size = (i: number) => Number(dots[i].getAttribute('r'));
    expect(size(1)).toBeGreaterThan(size(3));
    // The picture is 390 by 600 where a page has no layout, and drawn in metres.
    const [left, top, width] = container.querySelector('svg')!.getAttribute('viewBox')!.split(' ').map(Number);
    const at = (d: Element) => ({ clientX: ((Number(d.getAttribute('cx')) - left) * 390) / width, clientY: ((Number(d.getAttribute('cy')) - top) * 390) / width });
    fireEvent.click(container.querySelector('.lifemap__picture')!, at(dots[3]));
    expect(p.onPerson).toHaveBeenLastCalledWith('child2');
    fireEvent.click(container.querySelector('.lifemap__picture')!, at(dots[0]));
    expect(p.onPerson).toHaveBeenCalledOnce();
  });

  it('without room on the map are in the list with the rest, and open from there', async () => {
    const p = props({ view: aView({ people: aHousehold(8) }), things: Array.from({ length: 12 }, (_, i) => aThing(`t${i}`, { isNew: true })) });
    render(<FlatMap {...p} />);
    await userEvent.click(screen.getByRole('button', { name: /^\+\d+ more$/ }));
    const row = within(screen.getByRole('group', { name: 'More on the map' })).getByRole('button', { name: 'Your father' });
    await userEvent.click(row);
    expect(p.onPerson).toHaveBeenCalledWith('father');
  });

  it('more of them than the map has room to draw can all be reached', async () => {
    const p = props({ view: aView({ people: [...aHousehold(8), aChild(6, 0), aChild(7, 0)] }) });
    const { container } = render(<FlatMap {...p} />);
    expect(container.querySelectorAll('[data-figure]')).toHaveLength(9);
    await userEvent.click(screen.getByRole('button', { name: /^\+\d+ more$/ }));
    const all = screen.getAllByRole('button').filter((b) => /^Your (partner|child|mother|father)/.test(b.textContent!) && b.closest<HTMLElement>('.maplabel')?.style.visibility !== 'hidden');
    expect(all).toHaveLength(10);
  });

  it('are not on the map of a home left for another country', () => {
    const { container } = render(<FlatMap {...props({ view: aView({ abroad: true }) })} />);
    expect(container.querySelector('[data-figure]')).toBeNull();
    expect(screen.queryByRole('button', { name: /partner|child/ })).toBeNull();
  });
});

describe('LifeMap without 3D', () => {
  it('shows the flat map with the same buttons', async () => {
    const p = props({ things: three });
    const { container } = render(<LifeMap {...p} />);
    expect(container.querySelector('.lifemap--flat')).not.toBeNull();
    await userEvent.click(screen.getByRole('button', { name: 'Home' }));
    expect(p.onHome).toHaveBeenCalledOnce();
  });

  it('falls back when the browser knows 3D but refuses to give it', () => {
    vi.stubGlobal('WebGL2RenderingContext', class {});
    vi.spyOn(HTMLCanvasElement.prototype, 'getContext').mockReturnValue(null);
    vi.spyOn(console, 'error').mockImplementation(() => {});
    const warn = vi.spyOn(console, 'warn').mockImplementation(() => {});
    const { container } = render(<LifeMap {...props()} />);
    expect(container.querySelector('.lifemap--flat')).not.toBeNull();
    expect(container.querySelector('canvas')).toBeNull();
    expect(warn).toHaveBeenCalled();
    vi.unstubAllGlobals();
  });
});

describe('the map in words', () => {
  it('says who lives where, how they get to work and what is new', () => {
    const text = describeMap(place, anInput({ things: three }));
    expect(text).toContain('You live with your partner and your children (9 and 4).');
    expect(text).toContain('by metro');
    expect(text).toContain('The cooling (new this year), The club (since 2029)');
  });
  it.each<[string, Partial<Parameters<typeof aView>[0] & object>, object, string]>([
    ['nobody', { people: [] }, {}, 'You are the only one in your home on the map.'],
    ['one person', { people: [aPartner] }, {}, 'You live with your partner.'],
    ['one child', { people: [aChild(1, 0)] }, {}, 'You live with your child (0).'],
    ['a parent, and another who lives elsewhere', { people: [aParent('mother'), aParent('father', { lives: 'own' })] }, {}, 'You live with your mother.'],
    ['names', { people: [aPartner, aChild(1, 9), aChild(2, 4), aParent('father')] }, { partner1: 'Ana', child2: 'Mihai' }, 'You live with Ana, Mihai, your child (9) and your father.'],
    ['children who live elsewhere', { people: [aChild(1, 20, { lives: 'own' }), aChild(2, 12, { lives: 'otherParent' }), aChild(3, 25, { lives: 'abroad' })] }, {}, 'You are the only one in your home on the map.'],
    ['eight', { people: aHousehold(8) }, {}, 'You live with your partner, your children (17, 9, 1, 5 and 0), your mother and your father.'],
  ])('says who lives with you in one sentence: %s', (_, view, names, sentence) => {
    expect(describeMap(place, anInput({ view: aView(view), names }))).toContain(` ${sentence} `);
  });
  it('living abroad keeps the map on the home left behind', () => {
    const text = describeMap(place, anInput({ view: aView({ abroad: true }), without: aView() }));
    expect(text).toContain('You live abroad. The map shows the home you left, with its windows dark.');
    expect(text).toContain('dashed outline');
    expect(text).not.toContain('partner');
  });
  it('names no way to work for someone out of work or working from home', () => {
    const work = aView().work;
    expect(describeMap(place, anInput({ view: aView({ work: { ...work, status: 'out' } }) }))).not.toContain('metro');
    expect(describeMap(place, anInput({ view: aView({ work: { ...work, remote: true } }) }))).toContain('You work from home part of the week.');
  });
});

describe('another neighbourhood', () => {
  const rahova = thePlace('rahova');
  const there = (over: Parameters<typeof anInput>[0] = {}) => anInput({ view: aView({ home: homeIn('rahova') }), ...over });
  it('Rahova has a tram, and the word metro is nowhere', () => {
    expect(describeMap(rahova, there())).toContain('A yellow line shows your way to work, by tram.');
    const { container } = render(<FlatMap {...props()} place={rahova} input={there()} />);
    expect(screen.getByText('Tram to work')).toBeInTheDocument();
    expect(container.textContent).not.toMatch(/metro/i);
  });
  it.each(PLACE_IDS)('%s is named after itself', (id) => {
    const place = thePlace(id);
    render(<FlatMap {...props()} place={place} input={anInput({ view: aView({ home: homeIn(id) }) })} />);
    expect(screen.getByRole('group', { name: `Map of ${place.name}` })).toBeInTheDocument();
  });
  it('says in words when the home without changes is in another one', () => {
    expect(describeMap(rahova, there({ withoutPlace: 'titan' }))).toContain('Without your changes you would live in another neighbourhood, Titan. It is not on this map.');
  });
});

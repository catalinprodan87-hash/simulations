import { render, screen, within } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { vi } from 'vitest';
import { describeMap } from '../../src/scene/describe';
import { FlatMap } from '../../src/scene/FlatMap';
import LifeMap from '../../src/scene/LifeMap';
import { PLACE_IDS } from '../../src/life/numbers';
import { aThing, anInput, aView, homeIn, thePlace, titan } from './helpers';

const place = titan();
const insets = { top: 0, right: 0, bottom: 0, left: 0 };
const props = (over: Parameters<typeof anInput>[0] = {}) => ({ place, input: anInput(over), insets, onThing: vi.fn(), onHome: vi.fn() });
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
    expect(text).toContain('You live with your partner and 2 children.');
    expect(text).toContain('by metro');
    expect(text).toContain('The cooling (new this year), The club (since 2029)');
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

import { render, screen, within } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { vi } from 'vitest';
import { FUTURE_IDS, YEARS, type FutureId, type Year } from '../../src/data/schema';
import { PLACE_IDS, PLACE_NAMES } from '../../src/life/numbers';
import { CityMap } from '../../src/scene/CityMap';
import { alongTrack, dotsOf, placeNames, placeSigns } from '../../src/scene/cityLabels';
import { beside, drawn, frameOf, lineFacts, openSections, shifts } from '../../src/scene/cityLines';
import type { Rect } from '../../src/scene/labels';
import { LOOKS } from '../../src/scene/palette';
import { distance, type P } from '../../src/scene/plan';
import type { CityMapProps } from '../../src/scene/props';
import { checkCity } from '../../scripts/validate-life';
import { cityText, headlinesOf, theCity, thePlace } from './helpers';

const city = theCity();
const open = (future: FutureId, year: Year) => openSections(city, future, year).map((s) => s.line.id);
const facts = (future: FutureId, year: Year, name: string) => lineFacts(city, future, year).find((l) => l.name === name);
const today = ['m1', 'm2', 'm3', 'm4', 'm5'];

describe('city.json', () => {
  it('passes the data check and stays small', () => {
    const errors: string[] = [];
    checkCity(city, { 'ai-boom': headlinesOf('ai-boom'), fractured: headlinesOf('fractured'), managed: headlinesOf('managed') }, PLACE_IDS.map(thePlace), errors);
    expect(errors).toEqual([]);
    expect(cityText().length).toBeLessThan(60 * 1024);
    expect(city.attribution).toBe('© OpenStreetMap contributors, OpenFreeMap');
  });
  it("has today's 64 stations, five lines and nothing planned among them", () => {
    const now = city.lines.filter((l) => !l.opens);
    expect(now.map((l) => l.id)).toEqual(today);
    expect(now.map((l) => l.stations.length)).toEqual([22, 15, 15, 8, 10]);
    expect(now.some((l) => l.approximate)).toBe(false);
    for (const l of city.lines) if (l.opens) expect(l.approximate, l.id).toBe(true);
  });
  it('puts every station on its line, and new sections where a line of today goes on', () => {
    const near = (p: P, path: P[]) => Math.min(...path.slice(1).map((q, i) => {
      const a = path[i];
      const l = distance(a, q) || 1;
      const t = Math.max(0, Math.min(1, ((p[0] - a[0]) * (q[0] - a[0]) + (p[1] - a[1]) * (q[1] - a[1])) / l ** 2));
      return distance(p, [a[0] + (q[0] - a[0]) * t, a[1] + (q[1] - a[1]) * t]);
    }));
    for (const l of city.lines) for (const s of l.stations) expect(Math.min(...l.paths.map((p) => near(s.at, p))), `${l.id} ${s.name}`).toBeLessThan(60);
    const stops = new Set(city.lines.flatMap((l) => l.stations.map((s) => s.at.join())));
    expect(stops.size).toBeGreaterThan(80);
    for (const l of city.lines.filter((x) => x.opens)) expect(city.lines.some((o) => o !== l && o.stations.some((s) => s.at.join() === l.stations[0].at.join())), l.id).toBe(true);
  });
  it('has the river and the neighbourhoods in their places', () => {
    expect(city.river.length).toBeGreaterThan(0);
    const at = Object.fromEntries(city.places.map((p) => [p.id, p.at]));
    expect(at.aviatiei[1]).toBeGreaterThan(at.obor[1]);
    expect(at.berceni[1]).toBeLessThan(at.titan[1]);
    expect(at['drumul-taberei'][0]).toBeLessThan(at.rahova[0]);
  });
});

describe('the lines of a year', () => {
  it('are the same five in every future until something opens', () => {
    for (const f of FUTURE_IDS) for (const y of YEARS.filter((x) => x < 2033)) expect(open(f, y)).toEqual(today);
  });
  it('open section by section, in the year of each future', () => {
    const later = (f: FutureId) => YEARS.flatMap((y) => openSections(city, f, y).filter((s) => s.isNew).map((s) => `${y} ${s.line.id}`));
    expect(later('ai-boom')).toEqual(['2033 m6-south', '2033 m6-airport', '2037 m4-south', '2038 m5-east']);
    expect(later('managed')).toEqual(['2033 m6-south', '2033 m6-airport', '2036 m5-east', '2036 m4-south', '2037 m2-north', '2038 m4-progresul']);
    expect(later('fractured')).toEqual(['2034 m6-south', '2037 m6-airport']);
  });
  it('read as whole lines', () => {
    expect(facts('managed', 2026, 'M1')).toMatchObject({ ends: 'Dristor to Pantelimon', stations: 22, isNew: false, fresh: [] });
    expect(facts('managed', 2026, 'M5')!.ends).toBe('Râul Doamnei and Valea Ialomiței to Eroilor');
    expect(facts('managed', 2026, 'M6')).toBeUndefined();
    expect(facts('managed', 2033, 'M6')).toMatchObject({ ends: '1 Mai to Aeroport Otopeni', stations: 13, isNew: true, since: 2033, approximate: true });
    expect(facts('fractured', 2034, 'M6')!.ends).toBe('1 Mai to Tokyo');
    expect(facts('fractured', 2037, 'M6')).toMatchObject({ ends: '1 Mai to Aeroport Otopeni', isNew: false, fresh: ['Tokyo to Aeroport Otopeni'], since: 2034 });
    expect(facts('managed', 2036, 'M5')).toMatchObject({ ends: 'Râul Doamnei and Valea Ialomiței to Piața Iancului', fresh: ['Eroilor to Piața Iancului'] });
    expect(facts('managed', 2038, 'M4')).toMatchObject({ ends: 'Străulești to Gara Progresul', fresh: ['Eroii Revoluției to Gara Progresul'] });
  });
  it('mark only the new end of a line that grows', () => {
    expect(facts('managed', 2036, 'M4')!.at.map((e) => e.isNew)).toEqual([false, true]);
  });
  it('never change the picture they stand in', () => {
    const f = frameOf(city);
    for (const l of city.lines) for (const [x, y] of l.paths.flat()) expect(x > f.west && x < f.east && y > f.south && y < f.north).toBe(true);
  });
  it('run side by side where M1 and M3 share the track', () => {
    const moved = [...shifts(openSections(city, 'managed', 2026)).values()].filter(Boolean);
    expect(moved).toEqual([-0.5, 0.5]);
    expect(beside([[0, 0], [10, 0]], 2)).toEqual([[0, 2], [10, 2]]);
  });
});

describe('line colours', () => {
  const light = (hex: string) => [0.2126, 0.7152, 0.0722].reduce((s, k, i) => {
    const c = parseInt(hex.slice(1 + 2 * i, 3 + 2 * i), 16) / 255;
    return s + k * (c <= 0.04045 ? c / 12.92 : ((c + 0.055) / 1.055) ** 2.4);
  }, 0);
  const contrast = (a: string, b: string) => {
    const [x, y] = [light(a), light(b)].sort((p, q) => q - p);
    return (x + 0.05) / (y + 0.05);
  };
  const colours = [...new Set(city.lines.map((l) => l.colour))];
  it.each(colours)('%s stands out from the ground by day and by night, and carries white letters', (c) => {
    for (const tone of [1, 2, 3] as const) {
      expect(contrast(c, LOOKS[tone].day.ground)).toBeGreaterThan(3);
      expect(contrast(drawn(c, true), LOOKS[tone].night.ground)).toBeGreaterThan(3);
    }
    expect(contrast(c, '#ffffff')).toBeGreaterThan(4.5);
  });
  it('none is the yellow that means you', () => {
    expect(colours).toHaveLength(6);
    for (const c of colours) {
      const [r, g, b] = [1, 3, 5].map((i) => parseInt(c.slice(i, i + 2), 16));
      expect(r > 200 && g > 130 && b < 90).toBe(false);
    }
  });
});

describe('names and signs on the map', () => {
  it('sees a track at even distances, also across its bends', () => {
    expect(alongTrack([{ x: 0, y: 0 }, { x: 18, y: 0 }, { x: 18, y: 18 }])).toEqual([{ x: 12, y: 0 }, { x: 18, y: 6 }, { x: 18, y: 18 }]);
  });

  it('puts a name on the side where it covers no track', () => {
    const area = { left: 0, top: 0, right: 400, bottom: 400 };
    const above = alongTrack([{ x: 100, y: 160 }, { x: 300, y: 160 }]);
    const name = [{ id: 'a', x: 200, y: 200, w: 100, h: 40 }];
    expect(placeNames(name, area, []).get('a')!.bottom).toBeLessThan(200);
    expect(placeNames(name, area, [], above).get('a')!.top).toBeGreaterThan(200);
  });

  const crosses = (a: Rect, b: Rect) => a.left < b.right && b.left < a.right && a.top < b.bottom && b.top < a.bottom;
  const f = frameOf(city);
  // Problems are collected in a list: one check at the end is much quicker than thousands.
  it.each([288, 358, 432])('never lie over each other on a map %i px wide, whichever home', (width) => {
    const scale = width / (f.east - f.west);
    const px = ([x, y]: P) => ({ x: (x - f.west) * scale, y: (f.north - y) * scale });
    const area = { left: 2, top: 2, right: width - 2, bottom: (f.north - f.south) * scale - 2 };
    const dots = dotsOf(city.places.map((p) => px(p.at)));
    const problems: string[] = [];
    for (const future of ['managed', 'fractured'] as const) {
      const lines = lineFacts(city, future, 2036);
      const stations = lines.flatMap((l) => l.along.map(px));
      const track = openSections(city, future, 2036).flatMap(({ line }) => line.paths.flatMap((p) => alongTrack(p.map(px))));
      for (const home of PLACE_IDS)
        for (const without of PLACE_IDS.filter((p) => p !== home)) {
          const wide = (id: (typeof PLACE_IDS)[number]) => (id === without ? (width < 400 ? 92 : 138) : Math.max(id === home ? 76 : 44, PLACE_NAMES[id].length * 8 + 19));
          const names = placeNames(city.places.map((p) => ({ id: p.id, ...px(p.at), w: wide(p.id), h: p.id === without && width < 400 ? 58 : 44 })), area, stations, track);
          const signs = placeSigns(lines.flatMap((l) => l.at.map((e, i) => ({ id: `${l.name}-${i}`, line: l.name, w: e.isNew ? 62 : 27, h: 19, at: [e.at, ...l.along].map(px) }))), area, [...names.values(), ...dots], stations);
          const say = (what: string) => problems.push(`${future}, home ${home}, without ${without}: ${what}`);
          const all = [...names, ...signs];
          for (const [i, [a, box]] of all.entries()) {
            for (const [b, other] of all.slice(i + 1)) if (crosses(box, other)) say(`${a} over ${b}`);
            if (box.left < 0 || box.right > width || box.top < 0 || box.bottom > area.bottom + 2) say(`${a} outside`);
          }
          for (const l of lines) if (![...signs.keys()].some((k) => k.startsWith(l.name))) say(`${l.name} has no sign`);
          // A name stands beside its own dot, not beside another one.
          for (const [i, p] of city.places.entries()) {
            const r = names.get(p.id)!;
            const gap = (d: Rect) => Math.hypot(Math.max(0, r.left - d.right, d.left - r.right), Math.max(0, r.top - d.bottom, d.top - r.bottom));
            if (dots.some((d, j) => j !== i && gap(dots[i]) > gap(d) + 1)) say(`${p.id} beside another dot`);
          }
        }
    }
    expect(problems).toEqual([]);
  });
});

describe('CityMap', () => {
  const show = (over: Partial<CityMapProps> = {}) => {
    const props: CityMapProps = { city, year: 2036, future: 'managed', tone: 3, home: 'obor', onPlace: vi.fn(), ...over };
    return { props, ...render(<CityMap {...props} />) };
  };
  it('has a button for each neighbourhood that says which one is home', async () => {
    const { props } = show({ without: 'rahova' });
    const map = screen.getByRole('group', { name: 'Map of Bucharest in 2036' });
    expect(within(map).getAllByRole('button').map((b) => b.textContent)).toEqual(['Aviației', 'Obor your home', 'Titan', 'Berceni', 'Rahova without your changes', 'Drumul Taberei']);
    await userEvent.tab();
    await userEvent.keyboard('{Enter}');
    expect(props.onPlace).toHaveBeenCalledWith('aviatiei');
    await userEvent.click(screen.getByRole('button', { name: /^Rahova/ }));
    expect(props.onPlace).toHaveBeenLastCalledWith('rahova');
  });
  it('lists the lines and what is new', () => {
    show();
    const lines = within(screen.getByRole('list', { name: 'Metro lines in 2036' })).getAllByRole('listitem').map((l) => l.textContent);
    expect(lines).toHaveLength(6);
    expect(lines[4]).toBe('M5 Râul Doamnei and Valea Ialomiței to Piața Iancului, 16 stations. New this year: Eroilor to Piața Iancului.');
    expect(lines[5]).toBe('M6 1 Mai to Aeroport Otopeni, 13 stations, open since 2033.');
    expect(screen.getByText(/their course is approximate/)).toBeInTheDocument();
  });
  it('names the news behind every opening until this year', () => {
    show({ year: 2037 });
    const news = within(screen.getByRole('list', { name: 'Opened since 2026, as in the news of this future' })).getAllByRole('listitem').map((l) => l.textContent);
    expect(news).toEqual([
      '2033 M6 metro line to Otopeni airport opens',
      '2036 M5 metro reaches Piața Iancului and M4 reaches Eroii Revoluției',
      '2037 M2 metro reaches Petricani, and self-driving shuttles start in two districts',
    ]);
  });
  it('shows no line before it opens', () => {
    const { container } = show({ year: 2032 });
    expect([...container.querySelectorAll('[data-line]')].map((p) => p.getAttribute('data-line'))).toEqual(today);
    expect(container.textContent).not.toMatch(/M6|New|approximate|Opened since/);
  });
  it('marks new sections in the picture and in words', () => {
    const { container } = show({ year: 2033 });
    expect([...container.querySelectorAll('[data-line][data-new]')].map((p) => p.getAttribute('data-line'))).toEqual(['m6-south', 'm6-airport']);
    expect(container).toHaveTextContent('1 Mai to Aeroport Otopeni, 13 stations. New this year.');
  });
  it('lists the neighbourhoods with their stop, and Rahova without a metro', () => {
    show({ home: 'rahova', without: 'rahova', abroad: true });
    const rows = within(screen.getByRole('list', { name: 'Neighbourhoods' })).getAllByRole('listitem').map((l) => l.textContent);
    expect(rows[1]).toBe('Obor, sector 2: metro Obor.');
    expect(rows[4]).toBe('Rahova, sector 5: tram stop Piața Rahova, no metro. The home you left.');
    expect(screen.queryByText(/without your changes/i)).toBeNull();
  });
  it('shows where the map data comes from, and keeps the picture from screen readers', () => {
    const { container } = show();
    expect(screen.getByRole('link', { name: city.attribution })).toHaveAttribute('href', 'https://www.openstreetmap.org/copyright');
    expect(container.querySelector('svg')).toHaveAttribute('aria-hidden', 'true');
  });
});

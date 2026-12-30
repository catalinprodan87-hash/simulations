import { useEffect, useRef, useState } from 'react';
import type { LinePoint } from '../../twoLives/life';
import { LAST_AGE, PLACES, type PlaceKey } from '../../twoLives/schema';
import { PLACE_NAMES, PLACE_TONES } from './shared';

type Lines = Record<PlaceKey, LinePoint[]>;

/** The scale is never less than this high, so a small difference looks small. */
const LEAST_HEIGHT = 10;
/** Below this many points apart all life long, the lines cannot be told apart. */
const APART = 1;
const AVERAGE = 50;
const AGES = [0, 20, 40, 60, LAST_AGE];

const toHalf = (n: number) => Math.round(n * 2) / 2;
const last = (line: LinePoint[]) => line[line.length - 1].value;
/** Where the line stands at each age, once the moment of that age has happened. */
const byAge = (line: LinePoint[]) => new Map(line.map((p) => [p.age, p.value]));

export function chartRange(values: number[]): [number, number] {
  const [low, high] = [Math.min(...values) - 1, Math.max(...values) + 1];
  const missing = Math.max(0, LEAST_HEIGHT - (high - low)) / 2;
  return [low - missing, high + missing];
}

/** The width of the chart's box and the reader's text size, both in pixels. */
function useSize() {
  const box = useRef<HTMLDivElement>(null);
  const [size, setSize] = useState({ width: 340, rem: 16 });
  useEffect(() => {
    const measure = () => {
      const width = box.current?.clientWidth;
      if (width) setSize({ width, rem: parseFloat(getComputedStyle(document.documentElement).fontSize) || 16 });
    };
    measure();
    if (typeof ResizeObserver === 'undefined' || !box.current) return;
    const watch = new ResizeObserver(measure);
    watch.observe(box.current);
    return () => watch.disconnect();
  }, []);
  return { box, ...size };
}

/** Both lives as lines from birth to 80. `first`: the life lived before the wished one, thin and dashed. */
export function LifeChart({ lines, first }: { lines: Lines; first?: Lines }) {
  const { box, width, rem } = useSize();
  const height = 9 * rem + 90;
  const [left, right, top, bottom] = [6, 6.4 * rem, 14, 1.9 * rem];
  const all = [lines, ...(first ? [first] : [])].flatMap((l) => PLACES.flatMap((p) => l[p].map((point) => point.value)));
  const [low, high] = chartRange(all);
  const x = (age: number) => left + (age / LAST_AGE) * (width - left - right);
  const y = (value: number) => top + ((high - value) / (high - low)) * (height - top - bottom);
  const path = (line: LinePoint[]) => line.map((p, i) => `${i ? 'L' : 'M'}${x(p.age).toFixed(1)} ${y(p.value).toFixed(1)}`).join('');

  // The names stand at the ends of their lines, at least one line of text apart.
  const names = Object.fromEntries(PLACES.map((p) => [p, y(last(lines[p]))])) as Record<PlaceKey, number>;
  const gap = 1.2 * rem;
  if (Math.abs(names.village - names.bucharest) < gap) {
    const middle = (names.village + names.bucharest) / 2;
    const up = names.village <= names.bucharest ? 1 : -1;
    names.village = middle - (up * gap) / 2;
    names.bucharest = middle + (up * gap) / 2;
  }

  const [village, bucharest] = [byAge(lines.village), byAge(lines.bucharest)];
  const ages = [...village.keys()];
  const together = ages.every((age) => Math.abs(village.get(age)! - bucharest.get(age)!) < APART);

  return (
    <div ref={box} className="two__chart">
      <svg
        width={width}
        height={height}
        role="img"
        aria-label={`Line chart from birth to 80. At 80 the village stands at ${toHalf(last(lines.village))} and Bucharest at ${toHalf(last(lines.bucharest))}. ${AVERAGE} is the average adult in Romania.`}
      >
        {AGES.map((age) => (
          <g key={age}>
            <path className="two__grid" d={`M${x(age)} ${top}V${height - bottom}`} />
            <text x={x(age)} y={height - 0.4 * rem} textAnchor={age ? 'middle' : 'start'}>{age}</text>
          </g>
        ))}
        {AVERAGE > low && AVERAGE < high && <path className="two__average" d={`M${x(0)} ${y(AVERAGE)}H${x(LAST_AGE)}`} />}
        {first && PLACES.map((p) => <path key={p} data-tone={PLACE_TONES[p]} className="two__line two__line--first" d={path(first[p])} />)}
        {/* Bucharest is drawn wide and below, so that it still shows where the village lies on top of it. */}
        <path data-tone={PLACE_TONES.bucharest} className="two__line two__line--wide" d={path(lines.bucharest)} />
        <path data-tone={PLACE_TONES.village} className="two__line" d={path(lines.village)} />
        {PLACES.map((p) => (
          <g key={p}>
            <path data-tone={PLACE_TONES[p]} className={`two__line${p === 'bucharest' ? ' two__line--wide' : ''}`} d={`M${x(LAST_AGE) + 8} ${names[p]}h12`} />
            <text data-name={p} className="two__name" x={x(LAST_AGE) + 25} y={names[p] + 0.3 * rem}>{PLACE_NAMES[p].replace('The v', 'V')}</text>
          </g>
        ))}
      </svg>
      <p className="two__key">
        {AVERAGE > low && AVERAGE < high ? 'The dotted line is the average adult in Romania. ' : ''}
        {first && 'Dashed: the life you lived first. '}
      </p>
      {together && <p className="two__key">The two lines lie almost on top of each other: in this life, the place made little difference.</p>}
      <details className="two__numbers">
        <summary>The numbers</summary>
        <table>
          <thead>
            <tr><th scope="col">Age</th><th scope="col">Village</th><th scope="col">Bucharest</th></tr>
          </thead>
          <tbody>
            {ages.map((age) => (
              <tr key={age}><th scope="row">{age}</th><td>{toHalf(village.get(age)!)}</td><td>{toHalf(bucharest.get(age)!)}</td></tr>
            ))}
          </tbody>
        </table>
      </details>
    </div>
  );
}

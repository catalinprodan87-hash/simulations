/*
 * The middle life with an event and without it, year by year: two lines, the one with it full and the one without it dashed, so
 * that they read apart without colour and both show where they run together. The same numbers stand in a table below.
 */
import { useId } from 'react';
import { MATTER_LABELS, LEVEL_WORDS } from '../../life/meters';
import type { IfResult, Matter } from '../../life/types';
import { eur, isShort, percent, plain } from '../../life/words';
import { TIME_OUT_OF_WORK } from './lifeWords';

type Point = NonNullable<IfResult['middle'][Matter]>[number];

const TITLES: Partial<Record<Matter, string>> = {
  money: 'Money left each month',
  work: 'Work: chance of having work a year on',
  time: 'Free hours a week',
  home: 'Share of your home that is yours',
};

type Level = 'family' | 'friends' | 'learning' | 'safety';
const isLevel = (m: Matter): m is Level => m in LEVEL_WORDS;
/** The five words of the meters. */
const step = (value: number) => Math.max(0, Math.min(4, Math.floor(value / 20)));

/** A value as it is said, and as far up as it is drawn: what is drawn is what is said. */
function said(matter: Matter, value: number | null): string {
  if (value === null) return 'Does not apply';
  if (isLevel(matter)) return LEVEL_WORDS[matter][step(value)];
  switch (matter) {
    case 'money':
      return isShort(value) ? `${eur(value)} short` : eur(value);
    case 'time':
      return `${plain(value)} hours`;
    case 'health':
      return value >= 100 ? 'No long illness' : value <= 0 ? 'A long illness' : 'Half with, half without';
    default:
      return percent(value);
  }
}

/** The lowest and highest that the picture holds, and what stands at its two ends. */
function frame(matter: Matter, values: number[]): { low: number; high: number; ends: [string, string] } {
  if (isLevel(matter)) return { low: 0, high: 4, ends: [LEVEL_WORDS[matter][0], LEVEL_WORDS[matter][4]] };
  if (matter === 'health') return { low: 0, high: 100, ends: ['A long illness', 'No long illness'] };
  // From zero, so that a small difference does not look like a large one.
  const low = Math.min(0, ...values);
  let high = Math.max(0, ...values);
  if (matter === 'work' || matter === 'home') high = 100;
  if (high === low) high = low + 1;
  return { low, high, ends: [said(matter, low), said(matter, high)] };
}

const WIDE = 300;
const TALL = 90;

export const MiddleKey = () => (
  <p className="middle__key">
    <span><i className="middle__line is-with" aria-hidden="true" />With it</span> <span><i className="middle__line is-without" aria-hidden="true" />Without it (dashed)</span>
  </p>
);

export function MiddleChart({ matter, points }: { matter: Matter; points: Point[] }) {
  const id = useId();
  const title = TITLES[matter] ?? MATTER_LABELS[matter];
  const drawn = (v: number) => (isLevel(matter) ? step(v) : v);
  const values = points.flatMap((p) => [p.with, p.without]).filter((v): v is number => v !== null);
  if (values.length === 0) {
    return (
      <div className="middle">
        <h6 className="middle__title">{title}</h6>
        <p className="andif__small">Does not apply in any of these lives.</p>
      </div>
    );
  }
  const { low, high, ends } = frame(matter, values.map(drawn));
  const x = (i: number) => (points.length === 1 ? WIDE / 2 : 4 + (i * (WIDE - 8)) / (points.length - 1));
  const y = (v: number) => TALL - 4 - ((drawn(v) - low) / (high - low)) * (TALL - 8);
  /** The line breaks where the matter means nothing; a year by itself is a dot. */
  const line = (key: 'with' | 'without') => {
    let path = '';
    let on = false;
    points.forEach((p, i) => {
      const v = p[key];
      if (v === null) return void (on = false);
      const alone = !on && (points[i + 1]?.[key] ?? null) === null;
      path += `${on ? 'L' : 'M'}${x(i)} ${y(v)}${alone ? 'h0.1' : ''}`;
      on = true;
    });
    return <path className={`middle__path is-${key}`} d={path} vectorEffect="non-scaling-stroke" />;
  };
  const same = points.every((p) => said(matter, p.with) === said(matter, p.without));
  return (
    <div className="middle">
      <h6 className="middle__title" id={id}>{title}</h6>
      <div className="middle__picture" aria-hidden="true">
        <span className="middle__end">{ends[1]}</span>
        <svg viewBox={`0 0 ${WIDE} ${TALL}`} preserveAspectRatio="none" aria-hidden="true" focusable="false">
          {low < 0 && <line className="middle__zero" x1="0" x2={WIDE} y1={y(0)} y2={y(0)} vectorEffect="non-scaling-stroke" />}
          {line('with')}
          {line('without')}
          {points.map((p, i) => (
            <rect key={p.year} x={x(i) - WIDE / points.length / 2} y="0" width={WIDE / points.length} height={TALL} fill="transparent">
              <title>{`${p.year}: with it ${said(matter, p.with)}, without it ${said(matter, p.without)}`}</title>
            </rect>
          ))}
        </svg>
        <span className="middle__end">{ends[0]}</span>
        <span className="middle__years"><span>{points[0].year}</span>{points.length > 1 && <span>{points[points.length - 1].year}</span>}</span>
      </div>
      {matter === 'time' && <p className="andif__small">{TIME_OUT_OF_WORK}</p>}
      {same && <p className="andif__small">The same with it and without it, every year.</p>}
      <details>
        <summary>The numbers by year<span className="visually-hidden">: {title}</span></summary>
        <table>
          <caption className="visually-hidden">{title}: the middle life with it and without it</caption>
          <thead>
            <tr>
              <th scope="col">Year</th>
              <th scope="col">With it</th>
              <th scope="col">Without it</th>
            </tr>
          </thead>
          <tbody>
            {points.map((p) => (
              <tr key={p.year}>
                <th scope="row">{p.year}</th>
                <td>{said(matter, p.with)}</td>
                <td>{said(matter, p.without)}</td>
              </tr>
            ))}
          </tbody>
        </table>
      </details>
    </div>
  );
}

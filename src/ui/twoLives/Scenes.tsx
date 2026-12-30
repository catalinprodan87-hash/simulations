/* The two places above every moment: a village under mountains and a street of blocks in Bucharest. The sky goes from dawn at birth
 * to night in old age, and the better you belong, the more people stand around you. A picture only: the bars say the same in numbers. */
import { memo } from 'react';
import { SCALE, type PlaceKey } from '../../twoLives/schema';

const MOST_PEOPLE = 7;
/** How many people stand around you; the same for both places. */
export const peopleAround = (belonging: number) => Math.round(((belonging - SCALE.min) / (SCALE.max - SCALE.min)) * MOST_PEOPLE);

const YOU = '#ffb21a';
const OLD = 68;
/** From this age on: the top and bottom of the sky, and how low the sun (at night the moon) stands. */
const SKY: [age: number, high: string, low: string, sun: number][] = [
  [0, '#8ec9f0', '#ffe2b0', 104], [7, '#7cc4f2', '#e4f4fb', 92], [16, '#74bdee', '#dff1fa', 88], [26, '#6bb6ec', '#e6f3f5', 86],
  [29, '#6bb0e6', '#f4f0dc', 86], [33, '#78aee0', '#fbe7c2', 88], [40, '#8aa6d6', '#fcd9a4', 92], [47, '#8b93c9', '#fbbf86', 98],
  [51, '#6e6fb2', '#f59a76', 106], [OLD, '#2b2a63', '#8c6aa6', 90], [80, '#1a1844', '#4b4287', 88],
];
const skyAt = (age: number) => SKY.filter(([from]) => age >= from).at(-1) ?? SKY[0];
const heightAt = (age: number) => (age < 3 ? 10 : age < 12 ? 17 : age < 18 ? 25 : 30);

/** Scattered but always the same, from 0 to 1. */
const scatter = (n: number) => {
  const x = Math.sin(n * 91.7) * 4375.5;
  return x - Math.floor(x);
};

const FIRS = Array.from({ length: 20 }, (_, i) => {
  const height = 15 + scatter(i + 40) * 10;
  const y = 160 + scatter(i + 9) * 6;
  return { d: `M${i * 11 - 6 + scatter(i) * 7} ${y - height}l${height * 0.3} ${height}h${-height * 0.6}z`, fill: i % 2 ? '#1f6350' : '#2a7459' };
});
const HOUSES = [[18, 180, 22], [50, 175, 17], [134, 176, 18], [162, 181, 24]];
const FAR_BLOCKS = [[4, 118, 20], [30, 104, 16], [84, 122, 24], [128, 108, 18], [172, 116, 26]];
const BLOCKS: [x: number, y: number, width: number, front: string, side: string][] = [
  [-6, 106, 42, '#d8d3dc', '#b9b2c4'], [40, 130, 34, '#e8c9b0', '#cba68b'], [126, 124, 32, '#cfd6e8', '#aab4d0'], [160, 96, 46, '#e2ddd2', '#c0b9aa'],
];
/** Every window with the share of the evening at which its light goes on. */
const WINDOWS = BLOCKS.flatMap(([x, y, width], k) => {
  const out: { x: number; y: number; light: number }[] = [];
  for (let wy = y + 5, row = 0; wy < 168; wy += 9, row++)
    for (let wx = x + 4, col = 0; wx < x + width * 0.74; wx += 8, col++) out.push({ x: wx, y: wy, light: scatter(k * 50 + row * 7 + col) });
  return out;
});
const LIT = '#ffd772';
const DARK = '#5b6388';

const PLACES_TO_STAND = [[-19, 0], [20, 1], [-33, -2], [34, -1], [-46, 2], [47, 1], [-26, -5]];
const CLOTHES: Record<PlaceKey, string[]> = { village: ['#a8551b', '#e6e0cf', '#2f6f8f'], bucharest: ['#7a7fb5', '#5d6399', '#9094c2'] };

function Person({ x, y, height: h, colour, old }: { x: number; y: number; height: number; colour: string; old: boolean }) {
  return (
    <g data-person="" transform={`translate(${x} ${y})`}>
      <ellipse rx={h * 0.24} ry="1.4" fill="#1a1844" opacity=".22" />
      <path d={`M${-h * 0.17} 0L${-h * 0.12} ${-h * 0.62}Q0 ${-h * 0.82} ${h * 0.12} ${-h * 0.62}L${h * 0.17} 0z`} fill={colour} />
      <circle cy={-h * 0.85} r={h * 0.15} fill="#f1c9a5" />
      <path d={`M${-h * 0.155} ${-h * 0.86}a${h * 0.155} ${h * 0.16} 0 0 1 ${h * 0.31} 0q${-h * 0.15} ${-h * 0.09} ${-h * 0.31} 0z`} fill={old ? '#e9e9f2' : '#4a2f27'} />
      {old && <path d={`M${h * 0.26} 0V${-h * 0.45}`} stroke="#4a2f27" strokeWidth="1.3" />}
    </g>
  );
}

/** You in the middle, the others around you, the ones further back drawn first. */
function People({ place, age, belonging }: { place: PlaceKey; age: number; belonging: number }) {
  const others = PLACES_TO_STAND.slice(0, peopleAround(belonging)).map(([dx, dy], i) => (
    <Person key={i} x={100 + dx} y={190 + dy} height={i % 3 === 2 ? 18 : 28} colour={CLOTHES[place][i % 3]} old={i % 4 === 1} />
  ));
  return (
    <g>
      {others.reverse()}
      <Person x={100} y={193} height={heightAt(age)} colour={YOU} old={age > 60} />
    </g>
  );
}

function Sky({ id, age, sunAt }: { id: string; age: number; sunAt: number }) {
  const [, high, low, sun] = skyAt(age);
  return (
    <>
      <defs>
        <linearGradient id={id} x1="0" y1="0" x2="0" y2="1">
          <stop offset="0" stopColor={high} />
          <stop offset=".8" stopColor={low} />
        </linearGradient>
      </defs>
      <rect width="200" height="200" fill={`url(#${id})`} />
      <circle cx={sunAt} cy={sun} r="11" fill={age >= OLD ? '#e9e9f8' : '#fff3c4'} />
    </>
  );
}

const Village = memo(function Village({ night }: { night: boolean }) {
  return (
    <>
      <path d="M-10 160 C10 128 22 112 38 100 C48 92 54 98 62 108 C76 96 88 82 100 86 C116 92 124 112 136 110 C152 104 164 92 210 130 V200 H-10Z" fill="#7fa3b8" />
      <path d="M88 91 C92 85 97 84 101 86 C107 89 111 94 114 99 L106 97 L101 102 L95 95Z" fill="#fff" />
      <path d="M100 86 C116 92 124 112 136 110 C152 104 164 92 210 130 V200 H112Z" fill="#668a9f" />
      <path d="M-10 160 C30 130 60 136 92 146 C130 156 160 132 210 140 V200 H-10Z" fill="#3f8a6b" />
      {FIRS.map((fir) => <path key={fir.d} {...fir} />)}
      <path d="M-10 172 C50 158 140 160 210 170 V200 H-10Z" fill="#6fb35d" />
      {HOUSES.map(([x, y, w]) => (
        <g key={x}>
          <path d={`M${x} ${y}v${-w * 0.5}h${w}v${w * 0.5}z`} fill="#f3e3c3" />
          <path d={`M${x + w * 0.6} ${y}v${-w * 0.5}h${w * 0.4}v${w * 0.5}z`} fill="#d9c39b" />
          <path d={`M${x - 3} ${y - w * 0.48}l${w * 0.5 + 3} ${-w * 0.62}l${w * 0.5 + 3} ${w * 0.62}z`} fill="#8a4b32" />
          <path d={`M${x + w * 0.5} ${y - w * 1.1}l${w * 0.5 + 3} ${w * 0.62}h${-w * 0.5}z`} fill="#6d3825" />
          <rect x={x + w * 0.18} y={y - w * 0.36} width={w * 0.2} height={w * 0.2} fill={night ? LIT : DARK} />
        </g>
      ))}
      <path d="M-10 186 C60 180 140 182 210 187 V200 H-10Z" fill="#5a9f4c" />
    </>
  );
});

const Bucharest = memo(function Bucharest({ night }: { night: boolean }) {
  return (
    <>
      {FAR_BLOCKS.map(([x, y, width]) => <rect key={x} x={x} y={y} width={width} height="70" fill="#9fb0cf" />)}
      {BLOCKS.map(([x, y, width, front, side]) => (
        <g key={x}>
          <rect x={x} y={y} width={width} height={178 - y} fill={front} />
          <rect x={x + width * 0.8} y={y} width={width * 0.2} height={178 - y} fill={side} />
        </g>
      ))}
      {WINDOWS.map(({ x, y, light }) => <rect key={`${x} ${y}`} x={x} y={y} width="4.6" height="5" fill={light < (night ? 0.6 : 0.12) ? LIT : DARK} />)}
      <rect y="176" width="200" height="24" fill="#6d6f8e" />
      <rect y="176" width="200" height="8" fill="#a3a5bf" />
      <path d="M0 193H200" stroke="#e6e7f2" strokeWidth="1.6" strokeDasharray="12 9" />
    </>
  );
});

export function Scenes({ age, belonging }: { age: number; belonging: Record<PlaceKey, number> }) {
  const view = { viewBox: '0 0 200 200', preserveAspectRatio: 'xMidYMax slice' };
  return (
    <div className="two__scenes" aria-hidden="true">
      <svg {...view}>
        <Sky id="two-sky-village" age={age} sunAt={150} />
        <Village night={age >= OLD} />
        <People place="village" age={age} belonging={belonging.village} />
      </svg>
      <svg {...view}>
        <Sky id="two-sky-bucharest" age={age} sunAt={112} />
        <Bucharest night={age >= OLD} />
        <People place="bucharest" age={age} belonging={belonging.bucharest} />
      </svg>
      <span data-tone="3">The village</span>
      <span data-tone="1">Bucharest</span>
    </div>
  );
}

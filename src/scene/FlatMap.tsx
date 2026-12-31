import { useEffect, useLayoutEffect, useMemo, useRef, useState, type MouseEvent } from 'react';
import type { Place } from '../data/schema';
import { freeArea, type Size } from './camera';
import { commute, describeMap } from './describe';
import { figures } from './household';
import { labelItems, press, thingLabelId } from './items';
import { MapLabels, type LabelsHandle } from './MapLabels';
import { LOOKS, YOU } from './palette';
import { distance, inside, layOut, readTown, type P } from './plan';
import type { LifeMapProps } from './props';
import { tapped } from './tap';
import { useDark } from './media';
import './LifeMap.css';

const path = (ring: P[]) => `M${ring.map(([x, y]) => `${x} ${-y}`).join('L')}`;

/** The town as a few long paths: they never change, only their colours do. */
function townPaths(place: Place) {
  const widths = [...new Set(place.roads.map((r) => r.width))];
  const homes = new Set<number>(Object.values(place.homes));
  const rest = place.buildings.filter((_, i) => !homes.has(i));
  const closed = (rings: P[][]) => rings.map((r) => `${path(r)}Z`).join('');
  return {
    parks: closed(place.parks),
    water: closed(place.water),
    roads: widths.map((width) => ({ width, d: place.roads.filter((r) => r.width === width).map((r) => path(r.line)).join('') })),
    low: closed(rest.filter((b) => b.height < 15).map((b) => b.ring)),
    tall: closed(rest.filter((b) => b.height >= 15).map((b) => b.ring)),
  };
}

/** The neighbourhood from above, for devices without 3D: the same place, the same objects, the same buttons. */
export function FlatMap({ place, input, insets, focus, onThing, onHome, onPerson, onArea, onMapOnly }: LifeMapProps) {
  const host = useRef<HTMLDivElement>(null);
  const labels = useRef<LabelsHandle>(null);
  const [size, setSize] = useState<Size>({ width: 390, height: 600 });
  const dark = useDark();
  const town = useMemo(() => readTown(place), [place]);
  const paths = useMemo(() => townPaths(place), [place]);
  const items = useMemo(() => labelItems(input, place.stop), [input, place]);
  const { view, without, mood } = input;
  const layout = useMemo(() => layOut(town, view.home.spot, input.things), [town, view.home.spot, input.things]);
  const look = LOOKS[input.tone][dark || mood.blackout ? 'night' : 'day'];

  useEffect(() => {
    const el = host.current;
    if (!el) return;
    const read = () => el.clientWidth && el.clientHeight && setSize({ width: el.clientWidth, height: el.clientHeight });
    read();
    if (typeof ResizeObserver === 'undefined') return;
    const watch = new ResizeObserver(read);
    watch.observe(el);
    return () => watch.disconnect();
  }, []);

  // The middle and the scale: as much of the place as the 3D map shows, in the part nothing covers.
  const free = freeArea(size, insets);
  const spot = typeof focus === 'object' ? layout.things.get(focus.thing) : undefined;
  const at: P = spot ? spot.at : [(layout.home.at[0] + layout.people[0]) / 2, (layout.home.at[1] + layout.people[1]) / 2];
  const across = focus === 'area' ? 520 : spot ? 90 : 110;
  const scale = Math.min(free.right - free.left, free.bottom - free.top) / (2 * across);
  const mid = [(free.left + free.right) / 2, (free.top + free.bottom) / 2];
  const toPixels = ([x, y]: P) => ({ x: mid[0] + (x - at[0]) * scale, y: mid[1] - (y - at[1]) * scale });
  const box = `${at[0] - mid[0] / scale} ${-at[1] - mid[1] / scale} ${size.width / scale} ${size.height / scale}`;

  const folk = useMemo(() => figures(view, layout.people).map((f) => ({ ...f, r: 1.1 * (1 + f.size) })), [view, layout]);
  const reach = Math.max(6, ...folk.map((f) => distance(f.at, layout.people) + f.r + 2));
  const anchors = new Map([['home', toPixels(layout.home.at)], ['work', toPixels(place.stop.at)], ['abroad', toPixels([layout.home.at[0] + 60, layout.home.at[1] + 60])]]);
  for (const f of folk) anchors.set(f.id, toPixels([f.at[0], f.at[1] + f.r]));
  if (without && !without.abroad) anchors.set('without', toPixels(town.homes[without.home.spot].mid));
  for (const [id, t] of layout.things) anchors.set(thingLabelId(id), toPixels([t.at[0], t.at[1] + 6]));
  useLayoutEffect(() => {
    const dots = folk.map((f) => ({ ...toPixels(f.at), r: f.r * scale }));
    const crowd = dots.length ? { left: Math.min(...dots.map((d) => d.x - d.r)), right: Math.max(...dots.map((d) => d.x + d.r)), top: Math.min(...dots.map((d) => d.y - d.r)), bottom: Math.max(...dots.map((d) => d.y + d.r)) } : null;
    labels.current?.place({ size, insets, anchors: new Map([...anchors].map(([id, p]) => [id, { ...p, ahead: true }])), people: crowd });
  });
  // A tap on the picture works like a tap on the label; the keyboard has the labels.
  const onTap = (e: MouseEvent) => {
    const { left, top } = e.currentTarget.getBoundingClientRect();
    const id = tapped({ x: e.clientX - left, y: e.clientY - top }, { anchors, figures: folk.map((f) => ({ id: f.id, foot: toPixels(f.at), head: toPixels(f.at), half: f.r * scale })), onHome: inside([e.clientX - left, e.clientY - top], layout.home.ring.map((p): P => [toPixels(p).x, toPixels(p).y])) });
    const item = items.find((i) => i.id === id);
    if (item) press(item, { onThing, onHome, onPerson, onArea });
  };

  const home = `${path(layout.home.ring)}Z`;
  return (
    <div className="lifemap lifemap--flat" ref={host} role="group" aria-label={`Map of ${place.name}`} data-tone={input.tone}>
      <p className="visually-hidden">{describeMap(place, input)}</p>
      <div className="lifemap__picture" aria-hidden="true" onClick={onTap}>
        <svg viewBox={box} preserveAspectRatio="none" focusable="false">
          <rect x="-4000" y="-4000" width="8000" height="8000" fill={look.ground} />
          <path d={paths.parks} fill={look.green} />
          <path d={paths.water} fill={look.water} />
          {paths.roads.map((r) => <path key={r.width} d={r.d} fill="none" stroke={look.road} strokeWidth={r.width} strokeLinecap="round" strokeLinejoin="round" />)}
          <path d={paths.low} fill={look.wall} stroke={look.pane} strokeWidth="0.8" />
          <path d={paths.tall} fill={look.roof} stroke={look.pane} strokeWidth="0.8" />
          {Object.entries(place.homes).filter(([k]) => k !== view.home.spot).map(([k, i]) => <path key={k} d={`${path(place.buildings[i].ring)}Z`} fill={look.roof} stroke={look.pane} strokeWidth="0.8" />)}
          {input.things.flatMap((t) => layout.things.get(t.id)?.buildings ?? []).map((i) => <path key={`sun-${i}`} d={`${path(place.buildings[i].ring)}Z`} fill={look.outline} fillOpacity="0.55" />)}
          {input.things.flatMap((t) => layout.things.get(t.id)?.many ?? []).map(([x, y], i) => <circle key={`tree-${i}`} cx={x} cy={-y} r="4.5" fill={look.tree} />)}
          <rect x="-4000" y="-4000" width="8000" height="8000" fill={look.sky} fillOpacity={mood.haze * 0.5} />
          {commute(input, place.stop.kind) && <line x1={layout.home.at[0]} y1={-layout.home.at[1]} x2={place.stop.at[0]} y2={-place.stop.at[1]} stroke={YOU} strokeWidth="3" />}
          <path d={home} fill={YOU} fillOpacity={view.abroad ? 0.35 : 1} stroke={look.outline} strokeWidth="1.4" />
          {without && !without.abroad && <path d={`${path(town.homes[without.home.spot].ring)}Z`} fill="none" stroke={look.outline} strokeWidth="2.4" strokeDasharray="6 4" />}
          {folk.length > 0 && <circle cx={layout.people[0]} cy={-layout.people[1]} r={reach} fill="none" stroke={YOU} strokeWidth="1.8" />}
          {folk.map((f) => <circle key={f.id} data-figure={f.id} cx={f.at[0]} cy={-f.at[1]} r={f.r} fill={f.id === 'you' ? YOU : look.figure} stroke={look.outline} strokeWidth="0.6" />)}
          <g transform={`translate(${place.stop.at[0]} ${-place.stop.at[1]})`}>
            {place.stop.kind === 'metro' ? (
              <>
                <rect x="-6" y="-6" width="12" height="12" rx="2" fill={look.strong} />
                <path d="M-3 3.2V-3.2L0 0.6L3 -3.2V3.2" fill="none" stroke="#fff" strokeWidth="1.5" />
              </>
            ) : (
              <>
                <circle r="6.6" fill="#fff" stroke={look.strong} strokeWidth="1.4" />
                <path d="M-2.6 -2.6H2.6V2.4H-2.6ZM-2.6 -0.2H2.6M-1.6 -4.4H1.6M0 -4.4V-2.6M-3.4 4.2H3.4" fill="none" stroke={look.strong} strokeWidth="1.1" />
              </>
            )}
          </g>
          {input.things.map((t) => {
            const p = layout.things.get(t.id);
            return p && !p.buildings ? <circle key={t.id} cx={p.at[0]} cy={-p.at[1]} r="5" fill={look.strong} stroke="#fff" strokeWidth="1.6" /> : null;
          })}
        </svg>
      </div>
      <MapLabels ref={labels} items={items} attribution={place.attribution} onThing={onThing} onHome={onHome} onPerson={onPerson} onArea={onArea} onMapOnly={onMapOnly} />
    </div>
  );
}

export default FlatMap;

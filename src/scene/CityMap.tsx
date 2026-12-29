import { useEffect, useId, useLayoutEffect, useMemo, useRef, useState } from 'react';
import { PLACE_NAMES, type PlaceId } from '../life/numbers';
import type { Size } from './camera';
import { alongTrack, dotsOf, inAll, placeNames, placeSigns, type Spots } from './cityLabels';
import { beside, drawn, frameOf, lighter, lineFacts, openingNews, openSections, shifts } from './cityLines';
import { useDark } from './media';
import { INK, LOOKS, YOU } from './palette';
import type { P } from './plan';
import type { CityMapProps } from './props';
import './CityMap.css';

const LINE = 4;
/** Before the first look at the page, and where a page has no layout (tests). */
const WIDTH = 358;

/** The city from above: the metro of this year, the water, and the six neighbourhoods as buttons. */
export function CityMap({ city, year, future, tone, home, abroad = false, without, onPlace }: CityMapProps) {
  const host = useRef<HTMLDivElement>(null);
  const els = useRef(new Map<string, HTMLElement>());
  const [width, setWidth] = useState(WIDTH);
  const [spots, setSpots] = useState<Spots>(new Map());
  const [fonts, setFonts] = useState(0);
  const id = useId();
  const dark = useDark();
  const look = LOOKS[tone][dark ? 'night' : 'day'];
  // The town has walls and windows to show it by night; here the rivers have to stand out from the bare ground.
  const water = dark ? lighter(look.water, 0.22) : look.water;

  const frame = useMemo(() => frameOf(city), [city]);
  const lines = useMemo(() => lineFacts(city, future, year), [city, future, year]);
  const news = useMemo(() => openingNews(city, future, year), [city, future, year]);
  const scale = width / (frame.east - frame.west);
  const size: Size = { width, height: Math.round((frame.north - frame.south) * scale) };
  const picture = useMemo(() => {
    const px = ([x, y]: P): P => [(x - frame.west) * scale, (frame.north - y) * scale];
    const path = (points: P[]) => `M${points.map(([x, y]) => `${x.toFixed(1)} ${y.toFixed(1)}`).join('L')}`;
    const sections = openSections(city, future, year);
    const side = shifts(sections);
    return {
      px,
      water: city.water.map((r) => `${path(r.map(px))}Z`).join(''),
      river: city.river.map((r) => path(r.map(px))).join(''),
      sections: sections.map(({ line, isNew }) => ({ id: line.id, colour: line.colour, isNew, d: line.paths.map((p) => path(beside(p.map(px), side.get(p)! * (LINE + 0.6)))).join('') })),
      stations: sections.flatMap(({ line }) => line.stations.map((s) => ({ at: px(s.at), colour: line.colour }))),
      track: sections.flatMap(({ line }) => line.paths.flatMap((p) => alongTrack(p.map((at) => { const [x, y] = px(at); return { x, y }; })))),
    };
  }, [city, frame, scale, future, year]);

  const other = without !== undefined && without !== home ? without : undefined;
  /** One sign at each end of a line. */
  const signs = lines.flatMap((l) => l.at.map(({ at, isNew }, i) => ({ id: `${l.name}-${i}`, line: l.name, colour: l.colour, isNew, at: [at, ...l.along] })));

  useEffect(() => {
    const el = host.current;
    if (!el) return;
    const read = () => el.clientWidth && setWidth(el.clientWidth);
    read();
    let live = true;
    // The web font and another text size change how much room the names take.
    const again = () => live && setFonts((n) => n + 1);
    void document.fonts?.ready?.then(again);
    window.addEventListener('resize', again);
    const watch = typeof ResizeObserver === 'undefined' ? undefined : new ResizeObserver(read);
    watch?.observe(el);
    return () => {
      live = false;
      window.removeEventListener('resize', again);
      watch?.disconnect();
    };
  }, []);

  useLayoutEffect(() => {
    const measure = (key: string) => ({ w: els.current.get(key)?.offsetWidth || 70, h: els.current.get(key)?.offsetHeight || 44 });
    const point = (p: P) => {
      const [x, y] = picture.px(p);
      return { x, y };
    };
    const area = { left: 2, top: 2, right: size.width - 2, bottom: size.height - 2 };
    const stations = picture.stations.map(({ at: [x, y] }) => ({ x, y }));
    const names = placeNames(city.places.map((p) => ({ id: p.id, ...point(p.at), ...measure(p.id) })), area, stations, picture.track);
    const taken = [...names.values(), ...dotsOf(city.places.map((p) => point(p.at)))];
    const next = inAll(names, placeSigns(signs.map((s) => ({ id: s.id, line: s.line, ...measure(s.id), at: s.at.map(point) })), area, taken, stations));
    setSpots((old) => (old.size === next.size && [...next].every(([k, v]) => old.get(k)?.left === v.left && old.get(k)?.top === v.top) ? old : next));
    // The names and signs follow from these.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [picture, city, home, other, abroad, size.width, size.height, fonts]);

  const keep = (key: string) => (el: HTMLElement | null) => {
    if (el) els.current.set(key, el);
    else els.current.delete(key);
  };
  const put = (key: string) => {
    const at = spots.get(key);
    // A sign without room is left out; its line has another one.
    return at ? { transform: `translate(${Math.round(at.left)}px, ${Math.round(at.top)}px)` } : { visibility: 'hidden' as const };
  };
  const role = (place: PlaceId) => (place === home ? (abroad ? 'the home you left' : 'your home') : place === other ? 'without your changes' : undefined);

  return (
    <div className="citymap" role="group" aria-label={`Map of Bucharest in ${year}`} data-tone={tone}>
      <div className="citymap__columns">
        <div className="citymap__frame">
          <div className="citymap__map" ref={host} style={{ height: size.height }}>
            <svg viewBox={`0 0 ${size.width} ${size.height}`} width={size.width} height={size.height} aria-hidden="true" focusable="false">
              <rect width={size.width} height={size.height} fill={look.ground} />
              <path d={picture.water} fill={water} />
              <path d={picture.river} fill="none" stroke={water} strokeWidth="2.5" strokeLinejoin="round" />
              {picture.sections.filter((s) => s.isNew).map((s) => <path key={s.id} d={s.d} fill="none" stroke={look.outline} strokeWidth={LINE + 7} strokeLinecap="round" strokeLinejoin="round" />)}
              {picture.sections.map((s) => <path key={s.id} d={s.d} fill="none" stroke={look.road} strokeWidth={LINE + 2.4} strokeLinecap="round" strokeLinejoin="round" />)}
              {picture.sections.map((s) => <path key={s.id} data-line={s.id} data-new={s.isNew || undefined} d={s.d} fill="none" stroke={drawn(s.colour, dark)} strokeWidth={LINE} strokeLinecap="round" strokeLinejoin="round" />)}
              {picture.stations.map(({ at: [x, y], colour }, i) => <circle key={i} cx={x} cy={y} r="1.9" fill="#fff" stroke={drawn(colour, dark)} strokeWidth="1" />)}
              {city.places.map((p) => {
                const [x, y] = picture.px(p.at);
                return (
                  <g key={p.id}>
                    {p.id === other && <circle cx={x} cy={y} r="9" fill="none" stroke={look.outline} strokeWidth="2" strokeDasharray="4 3" />}
                    <circle cx={x} cy={y} r={p.id === home ? 7 : 5} fill={p.id === home ? YOU : '#fff'} stroke={INK} strokeWidth="2" />
                  </g>
                );
              })}
            </svg>
            <ul className="citymap__places" role="list" aria-label="Neighbourhoods on the map">
              {city.places.map((p) => (
                <li key={p.id} ref={keep(p.id)} className="citymap__spot" style={put(p.id)} data-role={p.id === home ? 'home' : p.id === other ? 'without' : undefined}>
                  <button type="button" onClick={() => onPlace(p.id)}>
                    <span className="citymap__pill">
                      <b>{PLACE_NAMES[p.id]}</b>
                      {role(p.id) && <>{' '}<small>{role(p.id)}</small></>}
                    </span>
                  </button>
                </li>
              ))}
            </ul>
            <div aria-hidden="true">
              {signs.map((s) => (
                <span key={s.id} ref={keep(s.id)} className="citymap__spot citymap__sign" data-new={s.isNew || undefined} style={{ ...put(s.id), backgroundColor: s.colour }}>
                  {s.isNew ? `New: ${s.line}` : s.line}
                </span>
              ))}
            </div>
          </div>
          <p className="citymap__credit">
            <span>Map:</span>{' '}
            <a href="https://www.openstreetmap.org/copyright" target="_blank" rel="noreferrer">{city.attribution}</a>
          </p>
        </div>

        <div className="citymap__facts">
          <p className="citymap__head" id={`${id}-lines`}>Metro lines in {year}</p>
          <ul role="list" aria-labelledby={`${id}-lines`}>
            {lines.map((l) => (
              <li key={l.name}>
                <span className="citymap__sign" style={{ backgroundColor: l.colour }}>{l.name}</span>{' '}
                <span>
                  {l.ends}, {l.stations} stations{l.since !== undefined && l.since < year ? `, open since ${l.since}` : ''}.
                  {(l.isNew || l.fresh.length > 0) && <>{' '}<strong>New this year{l.fresh.length > 0 && `: ${l.fresh.join('; ')}`}.</strong></>}
                </span>
              </li>
            ))}
          </ul>
          {news.length > 0 && (
            <>
              <p className="citymap__head" id={`${id}-news`}>Opened since 2026, as in the news of this future</p>
              <ul role="list" aria-labelledby={`${id}-news`}>
                {news.map((n) => <li key={n.headline}><b>{n.year}</b>{' '}<span>{n.headline}</span></li>)}
              </ul>
            </>
          )}
          <p className="citymap__head" id={`${id}-places`}>Neighbourhoods</p>
          <ul role="list" aria-labelledby={`${id}-places`}>
            {city.places.map((p) => {
              const its = role(p.id);
              return (
                <li key={p.id}>
                  <span>
                    <b>{p.name}</b>, sector {p.sector}: {p.stop.kind === 'metro' ? `metro ${p.stop.name}` : `tram stop ${p.stop.name}, no metro`}.
                    {its && <>{' '}<strong>{p.id === home ? (abroad ? 'The home you left.' : 'Your home.') : 'Your home without your changes.'}</strong></>}
                  </span>
                </li>
              );
            })}
          </ul>
          <p className="citymap__note">
            {lines.some((l) => l.approximate) && 'Lines that open after 2026 follow published lists of stations; their course is approximate. '}
            On its signs M1 is yellow; here yellow is only ever you.
          </p>
        </div>
      </div>
    </div>
  );
}

export default CityMap;

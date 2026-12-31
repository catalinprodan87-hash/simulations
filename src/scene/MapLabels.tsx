import { forwardRef, useCallback, useEffect, useImperativeHandle, useLayoutEffect, useRef, useState, type CSSProperties } from 'react';
import { freeArea, type Size } from './camera';
import { lineStart, placeLabels, type LabelBox, type PlacedLabel, type Rect } from './labels';
import { press, type LabelItem } from './items';
import type { Insets, LifeMapProps } from './props';

export type LabelFrame = { size: Size; insets: Insets; anchors: Map<string, { x: number; y: number; ahead?: boolean }>; people: Rect | null };
export type LabelsHandle = { place(frame: LabelFrame): void };

type Props = {
  items: LabelItem[];
  attribution: string;
  /** Closer, further, turn: only where the map can move. */
  tools?: { closer(): void; further(): void; turn(): void };
} & Pick<LifeMapProps, 'onThing' | 'onHome' | 'onPerson' | 'onArea' | 'onMapOnly'>;

/** The buttons for moving the map only show where there is room; with the keyboard they can always be reached. */
const ROOM_FOR_TOOLS = { width: 560, height: 380 };

const rectOf = (el: HTMLElement | null, origin: DOMRect): Rect | null => {
  if (!el || !el.offsetWidth) return null;
  const r = el.getBoundingClientRect();
  return { left: r.left - origin.left, top: r.top - origin.top, right: r.right - origin.left, bottom: r.bottom - origin.top };
};
/** What has no other way to it than its label: without room on the map it goes to the list. */
const isListed = ({ kind }: LabelItem) => kind === 'thing' || kind === 'person';
const textOf = (item: LabelItem) => (item.thing?.isNew ? `New: ${item.text}` : item.text);

/**
 * The labels on the map, as ordinary buttons and words in the page. The map tells where each one belongs (place);
 * those without room are listed behind the "+n more" button, so every one can be reached.
 */
export const MapLabels = forwardRef<LabelsHandle, Props>(function MapLabels({ items, attribution, tools, onThing, onHome, onPerson, onArea, onMapOnly }, ref) {
  const root = useRef<HTMLDivElement>(null);
  const credit = useRef<HTMLParagraphElement>(null);
  const more = useRef<HTMLButtonElement>(null);
  const list = useRef<HTMLDivElement>(null);
  const toolbox = useRef<HTMLDivElement>(null);
  const only = useRef<HTMLButtonElement>(null);
  const els = useRef(new Map<string, HTMLElement>());
  const sizes = useRef(new Map<string, { w: number; h: number }>());
  const last = useRef<Map<string, PlacedLabel>>(new Map());
  const frame = useRef<LabelFrame | null>(null);
  const [hidden, setHidden] = useState<string[]>([]);
  const [open, setOpen] = useState(false);
  const [free, setFree] = useState<CSSProperties>({});
  const [tucked, setTucked] = useState(true);

  const place = useCallback((next: LabelFrame, again = false): void => {
    let grew = false;
    frame.current = next;
    const box = root.current;
    if (!box) return;
    const area = freeArea(next.size, next.insets);
    const css: CSSProperties = { left: area.left, top: area.top, width: area.right - area.left, height: area.bottom - area.top };
    setFree((old) => (old.left === css.left && old.top === css.top && old.width === css.width && old.height === css.height ? old : css));
    setTucked(area.right - area.left < ROOM_FOR_TOOLS.width || area.bottom - area.top < ROOM_FOR_TOOLS.height);

    const origin = box.getBoundingClientRect();
    const boxes: LabelBox[] = [];
    for (const item of items) {
      const el = els.current.get(item.id);
      const at = next.anchors.get(item.id);
      if (el && !at) el.style.visibility = 'hidden';
      if (!el || !at) continue;
      let size = sizes.current.get(item.id);
      if (!size) {
        // Where a page has no layout (tests), a label is as wide as its text would be.
        size = { w: el.offsetWidth || textOf(item).length * 8 + 24, h: el.offsetHeight || 44 };
        sizes.current.set(item.id, size);
      }
      // The label that has the keyboard focus stays where it can be seen.
      const focused = el.contains(document.activeElement);
      boxes.push({ id: item.id, x: at.x, y: at.y, ahead: at.ahead, ...size, rank: focused ? 99 : item.rank, keep: item.keep || focused, yields: item.kind === 'work', ...(item.kind === 'person' && next.people ? { group: next.people } : {}) });
    }
    const taken = [credit.current, more.current, only.current, toolbox.current?.dataset.tucked === 'true' ? null : toolbox.current].flatMap((el) => rectOf(el, origin) ?? []);
    const inner = { left: area.left + 6, top: area.top + 6, right: area.right - 6, bottom: area.bottom - 6 };
    const result = placeLabels(boxes, inner, { taken, avoid: next.people ? [next.people] : [], last: last.current });
    last.current = result.shown;
    for (const b of boxes) {
      const el = els.current.get(b.id)!;
      const at = result.shown.get(b.id);
      if (!at) {
        el.style.visibility = 'hidden';
        continue;
      }
      // Not 'visible': that would show it on a map that is itself hidden.
      el.style.visibility = 'inherit';
      el.style.transform = `translate(${Math.round(at.left)}px, ${Math.round(at.top)}px)`;
      // A thin line down to the object when the label sits higher than its usual place.
      const line = b.group && at.towards === undefined;
      el.toggleAttribute('data-line', !!line);
      if (line) {
        const from = lineStart({ left: at.left, top: at.top, right: at.left + b.w, bottom: at.top + b.h }, b.x, b.y);
        const [dx, dy] = [b.x - from.x, b.y - from.y];
        el.style.setProperty('--line-x', `${Math.round(from.x - at.left)}px`);
        el.style.setProperty('--line-y', `${Math.round(from.y - at.top)}px`);
        el.style.setProperty('--line-long', `${Math.round(Math.hypot(dx, dy))}px`);
        el.style.setProperty('--line-turn', `${Math.round((Math.atan2(dy, dx) * 180) / Math.PI)}deg`);
      }
      const over = !line && at.towards === undefined && b.x > at.left + 8 && b.x < at.left + b.w - 8 && b.y >= at.top + b.h - 2;
      const stem = over ? Math.max(0, b.y - (at.top + b.h)) : 0;
      el.toggleAttribute('data-over', over);
      el.style.setProperty('--stem', `${Math.round(stem)}px`);
      el.style.setProperty('--stem-x', `${Math.round(b.x - at.left)}px`);
      const away = at.towards !== undefined;
      if (away) el.style.setProperty('--towards', `${Math.round(at.towards!)}deg`);
      if (away === 'away' in el.dataset) continue;
      // The arrow makes the label wider: measure it again and place everything once more.
      if (away) el.dataset.away = '';
      else delete el.dataset.away;
      sizes.current.delete(b.id);
      grew = true;
    }
    if (grew && !again) return place(next, true);
    // Whoever has no figure on the map is in the list too.
    const buttons = items.filter((i) => isListed(i) && !result.shown.has(i.id)).map((i) => i.id);
    setHidden((old) => (old.length === buttons.length && old.every((id, i) => id === buttons[i]) ? old : buttons));
  }, [items]);

  useImperativeHandle(ref, () => ({ place: (f) => place(f) }), [place]);

  // New words, another text size or the web font change the width of the labels.
  useLayoutEffect(() => {
    sizes.current.clear();
    if (frame.current) place(frame.current);
  }, [place]);
  const alone = !onMapOnly;
  // The credit, the list button and the map buttons moved: the labels keep clear of where they are now.
  useLayoutEffect(() => {
    if (frame.current) place(frame.current);
  }, [place, tucked, free, hidden.length, alone]);
  useEffect(() => {
    const again = () => {
      sizes.current.clear();
      if (frame.current) place(frame.current);
    };
    let live = true;
    void document.fonts?.ready?.then(() => live && again());
    window.addEventListener('resize', again);
    return () => {
      live = false;
      window.removeEventListener('resize', again);
    };
  }, [place]);

  // The list closes when there is nothing left in it, on Escape, and when the reader goes elsewhere.
  const listed = items.filter((i) => hidden.includes(i.id));
  const showing = open && listed.length > 0;
  useEffect(() => {
    if (!showing) return;
    list.current?.querySelector('button')?.focus({ preventScroll: true });
    const away = (e: PointerEvent) => {
      if (!list.current?.contains(e.target as Node) && !more.current?.contains(e.target as Node)) setOpen(false);
    };
    document.addEventListener('pointerdown', away);
    return () => document.removeEventListener('pointerdown', away);
  }, [showing]);
  useEffect(() => {
    if (!listed.length) setOpen(false);
  }, [listed.length]);
  const close = () => {
    setOpen(false);
    more.current?.focus({ preventScroll: true });
  };

  const keep = (id: string) => (el: HTMLElement | null) => {
    if (el) els.current.set(id, el);
    else els.current.delete(id);
  };
  const on = { onThing, onHome, onPerson, onArea };
  const isButton = (i: LabelItem) => i.kind === 'home' || isListed(i) || (!!onArea && (i.kind === 'you' || i.kind === 'work'));
  const buttons = items.filter(isButton);
  const words = items.filter((i) => !isButton(i));

  return (
    <div className="maplabels" ref={root}>
      <ul className="maplabels__list" aria-label="On the map" role="list">
        {buttons.map((item) => (
          <li key={item.id} ref={keep(item.id)} className="maplabel" data-kind={item.kind} data-new={item.thing?.isNew || undefined}>
            <button type="button" className="maplabel__hit" onClick={() => press(item, on)}>
              <span className="maplabel__pill">
                {item.thing?.isNew && <b>New:</b>}{item.thing?.isNew && ' '}
                <span>{item.text}</span>
              </span>
            </button>
          </li>
        ))}
      </ul>
      {/* Plain words: the description of the map says the same, so a screen reader does not hear them twice. */}
      <div aria-hidden="true">
        {words.map((item) => (
          <div key={item.id} ref={keep(item.id)} className="maplabel maplabel--words" data-kind={item.kind}>
            <span className="maplabel__pill">{item.text}</span>
          </div>
        ))}
      </div>
      <div className="maplabels__free" style={free}>
        <div className="maplabels__corner">
          {onMapOnly && (
            <button type="button" className="maplabels__only" ref={only} onClick={onMapOnly}>
              <svg viewBox="0 0 16 16" width="16" height="16" aria-hidden="true" focusable="false"><path d="M1.5 6V1.5H6M10 1.5h4.5V6M14.5 10v4.5H10M6 14.5H1.5V10" fill="none" stroke="currentColor" strokeWidth="2.2" /></svg>
              <span>Map only</span>
            </button>
          )}
          {tools && (
            <div className="maplabels__tools" ref={toolbox} data-tucked={tucked} role="group" aria-label="Move the map">
              <button type="button" onClick={tools.closer} aria-label="Closer">+</button>
              <button type="button" onClick={tools.further} aria-label="Further away">−</button>
              <button type="button" onClick={tools.turn} aria-label="Turn the map">↻</button>
            </div>
          )}
        </div>
        <div className="maplabels__foot">
          <button type="button" ref={more} className="maplabels__more" aria-expanded={showing} data-empty={!listed.length || undefined} disabled={!listed.length} onClick={() => setOpen(!showing)}>
            <span className="maplabel__pill">+{Math.max(1, listed.length)} more</span>
          </button>
          <p className="maplabels__credit" ref={credit}>
            <span>Map:</span>{' '}
            <a href="https://www.openstreetmap.org/copyright" target="_blank" rel="noreferrer"><span>{attribution}</span></a>
          </p>
        </div>
        {showing && (
          <div className="maplabels__rest" ref={list} role="group" aria-label="More on the map" onKeyDown={(e) => {
            if (e.key !== 'Escape') return;
            e.stopPropagation();
            close();
          }}>
            {listed.map((item) => (
              <button key={item.id} type="button" onClick={() => {
                close();
                press(item, on);
              }}>
                {textOf(item)}
              </button>
            ))}
            <button type="button" className="maplabels__close" onClick={close}>Close</button>
          </div>
        )}
      </div>
    </div>
  );
});

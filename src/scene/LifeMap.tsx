import { Component, useCallback, useEffect, useMemo, useRef, useState, type ReactNode } from 'react';
import { describeMap } from './describe';
import { FlatMap } from './FlatMap';
import { labelItems, thingLabelId } from './items';
import { MapLabels, type LabelsHandle } from './MapLabels';
import { useDark, useStill } from './media';
import type { LifeMapProps } from './props';
import { createScene, type Frame, type LifeScene } from './scene';
import './LifeMap.css';

export type { LifeMapProps } from './props';

/** How often a lost 3D picture is built again before the flat map takes over, and how long the browser gets to give it back. */
const TRIES = 3;
const PATIENCE = 2500;
/** A touch that moved less than this many pixels is a tap. */
const TAP = 7;
const NEAR = 32;

/** Anything that goes wrong while the 3D map is shown ends at the flat map, not at an empty screen. */
class Safe extends Component<{ instead: ReactNode; children: ReactNode }, { failed: boolean }> {
  state = { failed: false };
  static getDerivedStateFromError = () => ({ failed: true });
  render() {
    return this.state.failed ? this.props.instead : this.props.children;
  }
}

/**
 * The neighbourhood in 3D with this year of this life on it. Load it with React.lazy: three.js comes only with this
 * file. If that load fails, show FlatMap (src/scene/FlatMap.tsx), which takes the same props and needs no 3D.
 */
export default function LifeMap(props: LifeMapProps) {
  const [flat, setFlat] = useState(() => typeof WebGL2RenderingContext === 'undefined');
  const [round, setRound] = useState(0);
  const lost = useRef(0);
  const again = useCallback(() => {
    lost.current += 1;
    if (lost.current >= TRIES) setFlat(true);
    else setRound((r) => r + 1);
  }, []);
  const giveUp = useCallback((e: unknown) => {
    console.warn('The 3D map cannot be shown, so the flat one is used.', e);
    setFlat(true);
  }, []);
  const instead = <FlatMap {...props} />;
  if (flat) return instead;
  return (
    <Safe instead={instead}>
      <SceneMap key={round} {...props} onLost={again} onFail={giveUp} />
    </Safe>
  );
}

function SceneMap({ place, input, insets, focus, onThing, onHome, onLost, onFail }: LifeMapProps & { onLost: () => void; onFail: (e: unknown) => void }) {
  const host = useRef<HTMLDivElement>(null);
  const labels = useRef<LabelsHandle>(null);
  const scene = useRef<LifeScene | null>(null);
  const frame = useRef<Frame | null>(null);
  const dark = useDark();
  const still = useStill();

  // A screen may hand over a fresh but equal object on every render: the town is only redrawn when the year differs.
  const same = JSON.stringify(input);
  const year = useMemo(() => input, [same]);
  const items = useMemo(() => labelItems(year), [year]);
  const aim = JSON.stringify(focus);

  const now = useRef({ onThing, onHome, onLost, onFail, things: year.things });
  now.current = { onThing, onHome, onLost, onFail, things: year.things };
  const first = useRef({ dark, still });

  useEffect(() => {
    const box = host.current!;
    const canvas = document.createElement('canvas');
    box.append(canvas);
    let made: LifeScene | null = null;
    try {
      made = createScene(canvas, place, {
        ...first.current,
        onFrame: (f) => {
          frame.current = f;
          labels.current?.place(f);
        },
        onError: (e) => now.current.onFail(e),
      });
    } catch (e) {
      canvas.remove();
      now.current.onFail(e);
      return;
    }
    const s = made;
    scene.current = s;
    s.resize();
    const watch = typeof ResizeObserver === 'undefined' ? null : new ResizeObserver(() => {
      s.resize();
      shareTouch(canvas);
    });
    watch?.observe(canvas);
    watch?.observe(document.documentElement);

    // The browser may take the 3D picture away (many tabs, a sleeping phone). It is built again when it is given
    // back or after a short wait; a page in the background waits until it is looked at.
    let timer = 0;
    const retry = () => {
      if (document.hidden) {
        document.addEventListener('visibilitychange', retry, { once: true });
        return;
      }
      now.current.onLost();
    };
    const onContextLost = (e: Event) => {
      e.preventDefault();
      timer = window.setTimeout(retry, PATIENCE);
    };
    const onContextBack = () => {
      window.clearTimeout(timer);
      now.current.onLost();
    };
    canvas.addEventListener('webglcontextlost', onContextLost);
    canvas.addEventListener('webglcontextrestored', onContextBack);
    const stopGestures = gestures(canvas, s, (x, y) => {
      // A tap on an object works like a tap on its label.
      let best: { d: number; id: string } | null = null;
      for (const [id, a] of frame.current?.anchors ?? []) {
        const d = Math.hypot(a.x - x, a.y - y);
        if (a.ahead && d < NEAR && (!best || d < best.d)) best = { d, id };
      }
      if (!best) return;
      const { id } = best;
      const thing = now.current.things.find((t) => thingLabelId(t.id) === id);
      if (thing) now.current.onThing(thing);
      else if (id === 'home') now.current.onHome();
    });
    return () => {
      window.clearTimeout(timer);
      document.removeEventListener('visibilitychange', retry);
      canvas.removeEventListener('webglcontextlost', onContextLost);
      canvas.removeEventListener('webglcontextrestored', onContextBack);
      stopGestures();
      watch?.disconnect();
      s.dispose();
      canvas.remove();
      scene.current = null;
    };
  }, [place]);

  useEffect(() => scene.current?.setStill(still), [still, place]);
  useEffect(() => scene.current?.setDark(dark), [dark, place]);
  const { top, right, bottom, left } = insets;
  useEffect(() => scene.current?.setInsets({ top, right, bottom, left }), [top, right, bottom, left, place]);
  useEffect(() => {
    try {
      scene.current?.draw(year, focus);
    } catch (e) {
      now.current.onFail(e);
    }
  }, [year, aim, place]);

  const tools = useMemo(() => ({
    closer: () => scene.current?.zoomBy(1.35, true),
    further: () => scene.current?.zoomBy(1 / 1.35, true),
    turn: () => scene.current?.turnAround(),
  }), []);

  return (
    <div className="lifemap" role="group" aria-label={`Map of ${place.name}`} data-tone={input.tone}>
      <p className="visually-hidden">{describeMap(place, year)}</p>
      <div className="lifemap__picture" ref={host} aria-hidden="true" />
      <MapLabels ref={labels} items={items} attribution={place.attribution} tools={tools} onThing={onThing} onHome={onHome} />
    </div>
  );
}

/** Whether there is a page to scroll. Then one finger up or down, and the wheel, belong to the page. */
const pageScrolls = () => document.documentElement.scrollHeight > document.documentElement.clientHeight + 1;
const shareTouch = (canvas: HTMLCanvasElement) => {
  canvas.style.touchAction = pageScrolls() ? 'pan-y' : 'none';
};

/**
 * Drag to turn and tilt, two fingers (or shift, or the right button) to move and come closer, wheel to come closer.
 * On a page that scrolls, the page keeps up-and-down dragging and the plain wheel; ctrl and the wheel still zooms.
 */
function gestures(canvas: HTMLCanvasElement, scene: LifeScene, onTap: (x: number, y: number) => void): () => void {
  const down = new Map<number, { x: number; y: number }>();
  let start: { x: number; y: number } | null = null;
  const at = (e: PointerEvent) => ({ x: e.clientX, y: e.clientY });
  const spread = () => {
    const [a, b] = [...down.values()];
    return { x: (a.x + b.x) / 2, y: (a.y + b.y) / 2, d: Math.hypot(a.x - b.x, a.y - b.y) };
  };
  shareTouch(canvas);

  const press = (e: PointerEvent) => {
    down.set(e.pointerId, at(e));
    start = down.size === 1 ? at(e) : null;
    canvas.setPointerCapture?.(e.pointerId);
  };
  const drag = (e: PointerEvent) => {
    const from = down.get(e.pointerId);
    if (!from) return;
    const to = at(e);
    if (down.size === 1) {
      if (start && Math.hypot(to.x - start.x, to.y - start.y) < TAP) return;
      start = null;
      down.set(e.pointerId, to);
      const [dx, dy] = [to.x - from.x, to.y - from.y];
      if (e.shiftKey || e.buttons === 2) scene.moveBy(dx, dy);
      else scene.turnBy(dx, dy);
      return;
    }
    if (down.size !== 2) return;
    const before = spread();
    down.set(e.pointerId, to);
    const after = spread();
    scene.moveBy(after.x - before.x, after.y - before.y);
    if (before.d > 10 && after.d > 10) scene.zoomBy(after.d / before.d);
  };
  const lift = (e: PointerEvent) => {
    if (!down.delete(e.pointerId)) return;
    if (start && e.type === 'pointerup' && e.button === 0) {
      const r = canvas.getBoundingClientRect();
      onTap(e.clientX - r.left, e.clientY - r.top);
    }
    start = null;
  };
  const wheel = (e: WheelEvent) => {
    if (!e.ctrlKey && pageScrolls()) return;
    e.preventDefault();
    scene.zoomBy(Math.exp(-Math.max(-60, Math.min(60, e.deltaY)) * (e.ctrlKey ? 0.01 : 0.0025)));
  };
  const menu = (e: Event) => e.preventDefault();

  canvas.addEventListener('pointerdown', press);
  canvas.addEventListener('pointermove', drag);
  canvas.addEventListener('pointerup', lift);
  canvas.addEventListener('pointercancel', lift);
  canvas.addEventListener('wheel', wheel, { passive: false });
  canvas.addEventListener('contextmenu', menu);
  return () => {
    canvas.removeEventListener('pointerdown', press);
    canvas.removeEventListener('pointermove', drag);
    canvas.removeEventListener('pointerup', lift);
    canvas.removeEventListener('pointercancel', lift);
    canvas.removeEventListener('wheel', wheel);
    canvas.removeEventListener('contextmenu', menu);
  };
}

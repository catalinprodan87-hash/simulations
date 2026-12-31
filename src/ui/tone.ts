/** Which of the three future colours an element wears; styles.css turns `data-tone` into the colours. */
export type Tone = 1 | 2 | 3;
/** The colours of a life: those of its future, or 0, a grey, in a drawn world. That is none of the three, whatever it is near to this year. */
export type LifeTone = 0 | Tone;

/** A future's colour goes by its place in the manifest, not by its id, and cycles after three. An unknown id gets the first. */
export function futureTone(futures: readonly { id: string }[], id: string): Tone {
  const at = Math.max(0, futures.findIndex((f) => f.id === id));
  return ((at % 3) + 1) as Tone;
}

/** The same for the world of a life. */
export const worldTone = (futures: readonly { id: string }[], id: string): LifeTone => (id === 'drawn' ? 0 : futureTone(futures, id));

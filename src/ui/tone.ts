/** Which of the three future colours an element wears; styles.css turns `data-tone` into the colours. */
export type Tone = 1 | 2 | 3;

/** A future's colour goes by its place in the manifest, not by its id, and cycles after three. An unknown id gets the first. */
export function futureTone(futures: readonly { id: string }[], id: string): Tone {
  const at = Math.max(0, futures.findIndex((f) => f.id === id));
  return ((at % 3) + 1) as Tone;
}

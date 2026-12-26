// WCAG contrast helpers for the token tests. 6-digit hex in and out.
function channels(hex: string): [number, number, number] {
  const h = hex.replace('#', '');
  return [0, 2, 4].map((i) => parseInt(h.slice(i, i + 2), 16)) as [number, number, number];
}

function luminance(hex: string): number {
  const [r, g, b] = channels(hex).map((v) => {
    const c = v / 255;
    return c <= 0.03928 ? c / 12.92 : ((c + 0.055) / 1.055) ** 2.4;
  });
  return 0.2126 * r + 0.7152 * g + 0.0722 * b;
}

export function contrast(a: string, b: string): number {
  const [hi, lo] = [luminance(a), luminance(b)].sort((x, y) => y - x);
  return (hi + 0.05) / (lo + 0.05);
}

/** `share` of `a`, the rest `b`, like CSS color-mix(in srgb). */
export function mix(a: string, b: string, share: number): string {
  const ca = channels(a);
  const cb = channels(b);
  return (
    '#' +
    ca
      .map((v, i) => Math.round(v * share + cb[i] * (1 - share)))
      .map((v) => v.toString(16).padStart(2, '0'))
      .join('')
  );
}

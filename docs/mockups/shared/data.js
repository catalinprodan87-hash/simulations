// Real Mankind 2040 values (AI Boom, Romania, 2026–2034) used by the mock-ups.
// c: p = projection, e = estimate, s = speculative.
export const series = {
  aiUsersShare: { label: 'Adults using AI tools', unit: '%', v: [22, 26.5, 31.5, 36.5, 41.5, 46, 50.5, 54.5, 58], c: 'esssssss' },
  unemployment: { label: 'Unemployment', unit: '%', v: [6.5, 6.0, 5.8, 5.8, 5.9, 6.1, 6.3, 6.5, 6.7], c: 'pssssssss' },
  birthsPerWoman: { label: 'Births per woman', unit: '', v: [1.36, 1.35, 1.35, 1.36, 1.36, 1.35, 1.34, 1.34, 1.33], c: 'essssssss' },
  population: { label: 'Population', unit: 'm', v: [19.04, 19.02, 18.99, 18.94, 18.87, 18.8, 18.71, 18.63, 18.54], c: 'essssssss' },
};

/**
 * An SVG sparkline whose stroke changes with the confidence of each step.
 * styles: {p, e, s} -> stroke-dasharray ('' for solid). The step from year i to i+1 uses year i+1's label.
 */
export function spark(s, { w = 96, h = 30, color = 'currentColor', width = 1.8, styles = { p: '', e: '5 3', s: '1.5 3' }, cap = 'round' } = {}) {
  const min = Math.min(...s.v), max = Math.max(...s.v), pad = 3;
  const x = (i) => pad + (i * (w - pad * 2)) / (s.v.length - 1);
  const y = (v) => (max === min ? h / 2 : h - pad - ((v - min) * (h - pad * 2)) / (max - min));
  let out = '';
  for (let i = 0; i < s.v.length - 1; i++) {
    const dash = styles[s.c[i + 1]] ?? '';
    out += `<line x1="${x(i)}" y1="${y(s.v[i])}" x2="${x(i + 1)}" y2="${y(s.v[i + 1])}" stroke="${color}" stroke-width="${width}" stroke-linecap="${cap}" ${dash ? `stroke-dasharray="${dash}"` : ''}/>`;
  }
  const last = s.v.length - 1;
  out += `<circle cx="${x(last)}" cy="${y(s.v[last])}" r="2.6" fill="${color}"/>`;
  return `<svg viewBox="0 0 ${w} ${h}" width="${w}" height="${h}" aria-hidden="true">${out}</svg>`;
}

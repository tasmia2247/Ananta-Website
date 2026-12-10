// Helpers for the per-image colour palettes the API returns (media.palette: ['#rrggbb', …], most common first).

const NAMES = [
  ['Ivory', '#f4efe3'], ['Cream', '#ede3cf'], ['Parchment', '#e3d6bd'], ['Oat', '#d8c8aa'], ['Sand', '#c9b48e'], ['Camel', '#b08a5a'],
  ['Tan', '#a87b50'], ['Cognac', '#8e4b2a'], ['Chestnut', '#6e3a22'], ['Espresso', '#3b2418'], ['Rust', '#a4502f'], ['Terracotta', '#c06a4a'],
  ['Blush', '#e6c4b8'], ['Rose', '#c98a8a'], ['Burgundy', '#6d2335'], ['Oxblood', '#4a1c22'], ['Mustard', '#c9a13b'], ['Buttercup', '#efd27a'],
  ['Olive', '#6f6a3c'], ['Sage', '#a3ad8e'], ['Moss', '#5a6447'], ['Forest', '#2f4a36'], ['Mint', '#c7dccd'], ['Teal', '#2f6466'],
  ['Powder blue', '#c3d3e6'], ['Airy blue', '#9fbad8'], ['Sky', '#8fb3d9'], ['Chambray', '#7f99b9'], ['Denim', '#4f6b8e'], ['Indigo', '#2f4466'],
  ['Navy blazer', '#26304a'], ['Midnight', '#161d2e'], ['Slate', '#6c7684'], ['Stone', '#a9a59c'], ['Dove grey', '#cfcdc8'], ['Charcoal', '#3a3b3f'],
  ['Ink', '#121318'], ['Chalk', '#f6f6f2'], ['Pearl', '#dfe0e3'], ['Silver', '#bcbfc5'], ['Lavender', '#b8b0cf'], ['Plum', '#5b3550'],
];
const rgb = (h) => [1, 3, 5].map((i) => parseInt(h.slice(i, i + 2), 16));
const hex = (c) => `#${c.map((v) => Math.round(Math.max(0, Math.min(255, v))).toString(16).padStart(2, '0')).join('')}`;
export const lum = (h) => { const [r, g, b] = rgb(h); return 0.2126 * r + 0.7152 * g + 0.0722 * b; };

/** Nearest vintage colour name for a hex value. */
export function colourName(h) {
  const c = rgb(h); let best = NAMES[0][0]; let bd = Infinity;
  for (const [n, v] of NAMES) { const d = rgb(v).reduce((s, x, i) => s + (x - c[i]) ** 2, 0); if (d < bd) { bd = d; best = n; } }
  return best;
}

/** Mix a colour toward cream; amount 0 = colour, 1 = cream. */
export function soften(h, amount = 0.6, base = '#f7f3eb') {
  const a = rgb(h); const b = rgb(base);
  return hex(a.map((v, i) => v + (b[i] - v) * amount));
}

/** Up to n swatches, ordered dark → light, with names; duplicate names dropped. */
export function swatches(palette, n = 4) {
  if (!palette?.length) return [];
  const seen = new Set();
  return palette.slice(0, 6).map((h) => ({ hex: h, name: colourName(h) }))
    .filter((s) => (seen.has(s.name) ? false : seen.add(s.name)))
    .slice(0, n).sort((a, b) => lum(a.hex) - lum(b.hex));
}

/** A soft backdrop tint drawn from the palette's most colourful mid tone. */
export function backdrop(palette, amount = 0.72) {
  if (!palette?.length) return null;
  const sat = (h) => { const c = rgb(h); return Math.max(...c) - Math.min(...c); };
  const pick = [...palette].filter((h) => lum(h) > 40 && lum(h) < 235).sort((a, b) => sat(b) - sat(a))[0] || palette[0];
  return soften(pick, amount);
}

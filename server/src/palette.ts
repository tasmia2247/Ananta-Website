import sharp from 'sharp';

type RGB = [number, number, number];

/**
 * Extract a small colour palette (up to 5 hex colours, most common first) from an image.
 * k-means on a 48×48 thumbnail; near-identical colours are merged. Used for the product
 * "colour story" swatches and tinted backdrops on the website.
 */
export async function extractPalette(input: Buffer | string): Promise<string[]> {
  const { data, info } = await sharp(input).rotate().resize(48, 48, { fit: 'cover' }).removeAlpha().raw().toBuffer({ resolveWithObject: true });
  const px: RGB[] = [];
  for (let i = 0; i < data.length; i += info.channels) px.push([data[i], data[i + 1], data[i + 2]]);
  const lum = (c: RGB): number => 0.2126 * c[0] + 0.7152 * c[1] + 0.0722 * c[2];
  const sorted = [...px].sort((a, b) => lum(a) - lum(b));
  const K = 7;
  let cent: RGB[] = Array.from({ length: K }, (_, k) => [...sorted[Math.floor(((k + 0.5) / K) * sorted.length)]] as RGB);
  let assign: number[] = new Array(px.length).fill(0);
  for (let it = 0; it < 12; it++) {
    const sum = Array.from({ length: K }, () => [0, 0, 0, 0]);
    px.forEach((p, i) => {
      let best = 0; let bd = Infinity;
      cent.forEach((c, k) => { const d = (p[0] - c[0]) ** 2 + (p[1] - c[1]) ** 2 + (p[2] - c[2]) ** 2; if (d < bd) { bd = d; best = k; } });
      assign[i] = best; const s = sum[best]; s[0] += p[0]; s[1] += p[1]; s[2] += p[2]; s[3] += 1;
    });
    cent = cent.map((c, k): RGB => (sum[k][3] ? [sum[k][0] / sum[k][3], sum[k][1] / sum[k][3], sum[k][2] / sum[k][3]] : c));
  }
  const count: number[] = new Array(K).fill(0); assign.forEach((k) => { count[k] += 1; });
  const clusters = cent.map((c, k) => ({ c, n: count[k] })).filter((x) => x.n > 0).sort((a, b) => b.n - a.n);
  const out: { c: RGB; n: number }[] = [];
  for (const cl of clusters) {
    const dup = out.find((o) => Math.hypot(o.c[0] - cl.c[0], o.c[1] - cl.c[1], o.c[2] - cl.c[2]) < 30);
    if (dup) { dup.n += cl.n; continue; }
    out.push({ ...cl });
  }
  const hex = (c: RGB): string => `#${c.map((v) => Math.round(v).toString(16).padStart(2, '0')).join('')}`;
  return out.slice(0, 5).map((o) => hex(o.c));
}

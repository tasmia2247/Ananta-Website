import type { CSSProperties } from 'react';
import { swatches } from '@/lib/palette';

/**
 * Colour chips drawn from an image's palette.
 * variant "dots": small round chips (cards). variant "cards": Pantone-style cards with name and hex (product page).
 */
export interface SwatchesProps {
  palette?: string[] | null;
  n?: number;
  variant?: 'dots' | 'cards';
  label?: string;
}

export default function Swatches({ palette, n = 4, variant = 'dots', label }: SwatchesProps) {
  const list = swatches(palette, n);
  if (!list.length) return null;
  if (variant === 'cards') {
    return (
      <div className="sw-cards" aria-label={label || 'Colour story'}>
        {list.map((s, i) => (
          <figure key={s.hex} className="sw-card" style={{ '--sw': s.hex, '--n': i } as CSSProperties}>
            <span className="sw-chip" />
            <figcaption><small>No. {String(i + 1).padStart(2, '0')}</small><b>{s.name}</b><code>{s.hex.toUpperCase()}</code></figcaption>
          </figure>
        ))}
      </div>
    );
  }
  return (
    <span className="sw-dots" aria-label={`Colours: ${list.map((s) => s.name).join(', ')}`} role="img">
      {list.map((s) => <i key={s.hex} style={{ background: s.hex }} title={s.name} />)}
    </span>
  );
}

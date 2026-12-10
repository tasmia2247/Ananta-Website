import Link from 'next/link';
import TiltCard from './TiltCard';
import Img from './Img';
import type { Entry } from '@/lib/types';

export const UNIT_LABEL: Record<string, string> = { rmg: 'Woven apparel', washing: 'Garment washing', leather: 'Leather goods', overseas: 'US marketing office', other: 'Specialist unit' };
const n = (v: unknown) => (v == null ? null : Number(v).toLocaleString('en-US'));

export default function UnitCard({ u }: { u: Entry }) {
  return (
    <TiltCard as={Link} href={`/business-units#${u.slug}`} className="card unit" data-cursor="Visit">
      <div className="card-media">
        {u.cover ? <Img media={u.cover} sizes="(max-width: 640px) 100vw, 33vw" /> : (
          <div aria-hidden="true" style={{ position: 'absolute', inset: 0, display: 'grid', placeItems: 'center', background: 'radial-gradient(90% 70% at 70% 20%, #244B68 0%, #1F2E4D 70%)' }}>
            <span className="display" style={{ fontSize: 'clamp(80px,9vw,140px)', color: 'transparent', opacity: 0.35, WebkitTextStroke: '1.2px #CFE2F0' }}>{u.short_name}</span>
          </div>
        )}
      </div>
      <span className="tag">{u.short_name}</span>
      <div className="card-b tilt-pop">
        <div className="eyebrow" style={{ marginBottom: 12 }}>{UNIT_LABEL[u.unit_type] || 'Business unit'}</div>
        <h3 className="h4" style={{ fontSize: 22 }}>{u.name}</h3>
        <p>{u.tagline}</p>
        {(u.workforce || u.production_lines || u.machines) && (
          <div className="unit-stats">
            {u.workforce ? <div><b>{n(u.workforce)}</b><small>People</small></div> : null}
            {u.production_lines ? <div><b>{n(u.production_lines)}</b><small>Lines</small></div> : null}
            {u.machines ? <div><b>{n(u.machines)}</b><small>Machines</small></div> : null}
          </div>
        )}
      </div>
    </TiltCard>
  );
}

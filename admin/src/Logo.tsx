// Vector redraw of the Ananta Companies logo: perforated "stamp" with a dashed
// wire globe, plus the condensed monoline ANANTA wordmark.
const holes: [number, number][] = [];
for (let i = 2; i <= 38; i += 4) holes.push([i, 0], [i, 40]);
for (let i = 6; i <= 34; i += 4) holes.push([0, i], [40, i]);

export interface MarkProps {
  size?: number;
  /** Globe stroke colour */
  globe?: string;
  /** Stamp fill colour */
  fill?: string;
  /** Unique suffix for the SVG mask id */
  id?: string;
}
export function Mark({ size = 40, globe = '#CFE2F0', fill = '#3A7096', id = 'm' }: MarkProps) {
  return (
    <svg width={size} height={size} viewBox="0 0 40 40" aria-hidden="true">
      <defs>
        <mask id={`perf-${id}`}>
          <rect width="40" height="40" fill="#fff" />
          {holes.map(([x, y]) => <circle key={`${x}-${y}`} cx={x} cy={y} r="1.7" fill="#000" />)}
        </mask>
      </defs>
      <rect width="40" height="40" fill={fill} mask={`url(#perf-${id})`} />
      <g fill="none" stroke={globe} strokeWidth="1.3" strokeDasharray="1.6 1.2">
        <circle cx="20" cy="20" r="12" />
        <ellipse cx="20" cy="20" rx="5.5" ry="12" />
        <path d="M8.5 15.5c7 3 16 3 23 0M8.5 24.5c7-3 16-3 23 0M8 20h24" />
      </g>
    </svg>
  );
}

const arch = (x: number, bar: boolean) => `M${x + 2} 40V9.5a4.5 4.5 0 0 1 9 0V40${bar ? `M${x + 2} 23h9` : ''}`;

export interface WordmarkProps {
  color?: string;
  height?: number;
}
export function Wordmark({ color = '#4A4A4A', height = 22 }: WordmarkProps) {
  const d = [arch(0, true), arch(22, false), arch(44, true), arch(66, false), 'M88 5h13M94.5 5v35', arch(110, true)].join('');
  return (
    <svg height={height} viewBox="0 -1 124 42" aria-hidden="true">
      <path d={d} fill="none" stroke={color} strokeWidth="4" />
    </svg>
  );
}

export interface LogoProps {
  /** Background the logo sits on: 'dark' uses a light wordmark */
  tone?: 'dark' | 'light';
  height?: number;
  showWord?: boolean;
  /** Unique suffix for the SVG mask id */
  id?: string;
}
export default function Logo({ tone = 'dark', height = 30, showWord = true, id = 'logo' }: LogoProps) {
  const word = tone === 'dark' ? '#E9EEF2' : '#4A4A4A';
  return (
    <span className="logo" style={{ display: 'inline-flex', alignItems: 'center', gap: height * 0.32 }} role="img" aria-label="Ananta">
      <Mark size={height} id={id} />
      {showWord && <Wordmark color={word} height={height * 0.78} />}
    </span>
  );
}

import type { ComponentType, SVGProps } from 'react';

export interface IconProps extends SVGProps<SVGSVGElement> {
  size?: number | string;
}
export type Icon = ComponentType<IconProps>;

const P = ({ children, size = 18, ...r }: IconProps) => (
  <svg width={size} height={size} viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.7" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true" {...r}>{children}</svg>
);
export const Arrow = (p: IconProps) => <P {...p}><path d="M5 12h14M13 6l6 6-6 6" /></P>;
export const ArrowUR = (p: IconProps) => <P {...p}><path d="M7 17 17 7M8 7h9v9" /></P>;
export const Search = (p: IconProps) => <P {...p}><circle cx="11" cy="11" r="7" /><path d="m20 20-3.5-3.5" /></P>;
export const Close = (p: IconProps) => <P {...p}><path d="M6 6l12 12M18 6 6 18" /></P>;
export const Play = (p: IconProps) => <P {...p}><path d="M7 5v14l12-7z" fill="currentColor" /></P>;
export const Pause = (p: IconProps) => <P {...p}><path d="M8 5v14M16 5v14" /></P>;
export const Download = (p: IconProps) => <P {...p}><path d="M12 4v11M7 10l5 5 5-5M5 20h14" /></P>;
export const Mail = (p: IconProps) => <P {...p}><rect x="3" y="5" width="18" height="14" rx="2" /><path d="m3 7 9 6 9-6" /></P>;
export const Phone = (p: IconProps) => <P {...p}><path d="M5 4h4l2 5-2.5 1.5a11 11 0 0 0 5 5L15 13l5 2v4a2 2 0 0 1-2 2A16 16 0 0 1 3 6a2 2 0 0 1 2-2" /></P>;
export const Pin = (p: IconProps) => <P {...p}><path d="M12 21s-7-6.2-7-11a7 7 0 0 1 14 0c0 4.8-7 11-7 11z" /><circle cx="12" cy="10" r="2.5" /></P>;
export const Check = (p: IconProps) => <P {...p}><path d="m5 12 5 5 9-10" /></P>;
export const Globe = (p: IconProps) => <P {...p} strokeDasharray="2 1.6"><circle cx="12" cy="12" r="9" /><ellipse cx="12" cy="12" rx="4" ry="9" /><path d="M3.5 9h17M3.5 15h17" /></P>;
export const Facebook = (p: IconProps) => <P {...p}><path d="M14 8h3V4h-3a4 4 0 0 0-4 4v3H7v4h3v6h4v-6h3l1-4h-4V8z" /></P>;
export const LinkedIn = (p: IconProps) => <P {...p}><rect x="3" y="3" width="18" height="18" rx="2" /><path d="M7.5 10v7M7.5 7v.01M11.5 17v-4a2.5 2.5 0 0 1 5 0v4M11.5 10v7" /></P>;
export const YouTube = (p: IconProps) => <P {...p}><rect x="2.5" y="5.5" width="19" height="13" rx="4" /><path d="m10 9 5 3-5 3z" fill="currentColor" /></P>;
export const Instagram = (p: IconProps) => <P {...p}><rect x="3" y="3" width="18" height="18" rx="5" /><circle cx="12" cy="12" r="4" /><path d="M17.5 6.5v.01" /></P>;
export const Leaf = (p: IconProps) => <P {...p}><path d="M5 19c0-9 6-14 15-14 0 9-5 15-14 15M5 19l7-7" /></P>;
export const Shield = (p: IconProps) => <P {...p}><path d="M12 3 4 6v6c0 5 3.5 8 8 9 4.5-1 8-4 8-9V6z" /><path d="m9 12 2 2 4-4" /></P>;
export const Users = (p: IconProps) => <P {...p}><circle cx="9" cy="8" r="3.5" /><path d="M2.5 20a6.5 6.5 0 0 1 13 0M16 4.5a3.5 3.5 0 0 1 0 7M18 14a6 6 0 0 1 3.5 6" /></P>;
export const Heart = (p: IconProps) => <P {...p}><path d="M12 20s-8-4.6-8-11a4.5 4.5 0 0 1 8-2.8A4.5 4.5 0 0 1 20 9c0 6.4-8 11-8 11z" /></P>;
export const Home = (p: IconProps) => <P {...p}><path d="M4 11 12 4l8 7v9H4z" /><path d="M10 20v-5h4v5" /></P>;
export const Spark = (p: IconProps) => <P {...p}><path d="M12 3v4M12 17v4M3 12h4M17 12h4M6 6l2.5 2.5M15.5 15.5 18 18M6 18l2.5-2.5M15.5 8.5 18 6" /></P>;
export const File = (p: IconProps) => <P {...p}><path d="M14 3H6v18h12V7z" /><path d="M14 3v4h4M9 13h6M9 17h6" /></P>;
export const PILLAR_ICON: Record<string, Icon> = { environment: Leaf, safety: Shield, social: Users, welfare: Heart, community: Home };

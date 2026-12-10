// Line icons for production steps (services.icon) and facilities (facilities.icon).
import type { IconProps, Icon } from './Icons';

const P = ({ children, size = 26, ...r }: IconProps) => (
  <svg width={size} height={size} viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.5" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true" {...r}>{children}</svg>
);

export const STEP_ICON: Record<string, Icon> = {
  sample: (p: IconProps) => <P {...p}><path d="M4 20 15.5 8.5M14 5l5 5M12.5 6.5l5 5M4 20l1-4 3 3z" /><path d="M16 3l5 5-2 2-5-5z" /></P>,
  cad: (p: IconProps) => <P {...p}><rect x="3" y="4" width="18" height="12" rx="1.5" /><path d="M8 20h8M12 16v4M7 12l3-4 3 3 4-5" /></P>,
  sourcing: (p: IconProps) => <P {...p} strokeDasharray="2.2 1.6"><circle cx="12" cy="12" r="9" /><ellipse cx="12" cy="12" rx="4" ry="9" /><path d="M3.5 9h17M3.5 15h17" /></P>,
  cutting: (p: IconProps) => <P {...p}><circle cx="6" cy="6" r="3" /><circle cx="6" cy="18" r="3" /><path d="M8.5 7.6 20 17M8.5 16.4 20 7" /></P>,
  fusing: (p: IconProps) => <P {...p}><path d="M4 16h16l-2-7H9a5 5 0 0 0-5 5z" /><path d="M8 9V6h6" /></P>,
  sewing: (p: IconProps) => <P {...p}><path d="M5 19 19 5" /><circle cx="17.5" cy="6.5" r="1" /><path d="M3 12c3-2 5 2 8 0s5 2 8 0" strokeDasharray="1.8 1.8" /></P>,
  embroidery: (p: IconProps) => <P {...p}><circle cx="12" cy="12" r="8" /><circle cx="12" cy="12" r="5" strokeDasharray="1.6 1.6" /><path d="M10 12l1.5 1.5L14.5 10" /></P>,
  washing: (p: IconProps) => <P {...p}><rect x="4" y="3" width="16" height="18" rx="2" /><circle cx="12" cy="13" r="4.5" /><path d="M7 6.5h.01M10 6.5h4M9.5 13.5c1.2-1 2.6 1 5 0" /></P>,
  finishing: (p: IconProps) => <P {...p}><path d="M3 17h15a3 3 0 0 0 3-3V9h-9a6 6 0 0 0-6 6" /><path d="M14 9V6h4" /></P>,
  packing: (p: IconProps) => <P {...p}><path d="M3 7.5 12 3l9 4.5v9L12 21l-9-4.5z" /><path d="M3 7.5 12 12l9-4.5M12 12v9" /></P>,
  lab: (p: IconProps) => <P {...p}><path d="M9 3h6M10 3v6L4.5 19a1.5 1.5 0 0 0 1.3 2h12.4a1.5 1.5 0 0 0 1.3-2L14 9V3" /><path d="M7 15h10" /></P>,
  test: (p: IconProps) => <P {...p}><path d="M9 12l2 2 4-4" /><path d="M12 3 4 6v6c0 4.5 3.4 8 8 9 4.6-1 8-4.5 8-9V6z" /></P>,
  logistics: (p: IconProps) => <P {...p}><path d="M3 15h18l-2.5 5h-13z" /><path d="M6 15V9h9v6M9 9V5h3v4M15 12h3l2 3" /></P>,
};

export const FACILITY_ICON: Record<string, Icon> = {
  power: (p: IconProps) => <P {...p}><path d="M13 2 4 14h7l-1 8 9-12h-7z" /></P>,
  home: (p: IconProps) => <P {...p}><path d="M4 11 12 4l8 7v9H4z" /><path d="M10 20v-6h4v6" /></P>,
  medical: (p: IconProps) => <P {...p}><rect x="3" y="3" width="18" height="18" rx="4" /><path d="M12 8v8M8 12h8" /></P>,
  tools: (p: IconProps) => <P {...p}><path d="M14.5 6.5a4 4 0 0 0 5 5L12 19a2.1 2.1 0 0 1-3-3z" /><path d="M14.5 6.5 17 4l3 3-2.5 2.5" /></P>,
  mosque: (p: IconProps) => <P {...p}><path d="M5 21v-7a7 7 0 0 1 14 0v7z" /><path d="M12 7V3M3 21h18M10 21v-4a2 2 0 0 1 4 0v4" /></P>,
  water: (p: IconProps) => <P {...p}><path d="M12 3s6 6.5 6 11a6 6 0 0 1-12 0c0-4.5 6-11 6-11z" /><path d="M9.5 15a2.5 2.5 0 0 0 2.5 2.5" /></P>,
  shield: (p: IconProps) => <P {...p}><path d="M12 3 4 6v6c0 4.5 3.4 8 8 9 4.6-1 8-4.5 8-9V6z" /></P>,
  leaf: (p: IconProps) => <P {...p}><path d="M5 19c0-9 6-14 15-14 0 9-5 15-14 15M5 19l7-7" /></P>,
  cpu: (p: IconProps) => <P {...p}><rect x="6" y="6" width="12" height="12" rx="1.5" /><rect x="9.5" y="9.5" width="5" height="5" /><path d="M9 3v3M15 3v3M9 18v3M15 18v3M3 9h3M3 15h3M18 9h3M18 15h3" /></P>,
  factory: (p: IconProps) => <P {...p}><path d="M3 21V10l5 3V10l5 3V10l5 3V4h3v17z" /></P>,
};

// Lets inline styles set CSS custom properties, e.g. style={{ '--tint': '#c9b48e' }}.
import 'react';

declare module 'react' {
  interface CSSProperties {
    [key: `--${string}`]: string | number | undefined;
  }
}

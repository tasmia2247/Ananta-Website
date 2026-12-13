'use client';
import { Suspense, useEffect, useRef, useState } from 'react';
import { usePathname, useSearchParams } from 'next/navigation';

/**
 * A thin bar along the top that starts the moment an internal link is clicked and finishes
 * when the new page arrives, so a click never looks ignored while the next page loads.
 */
function Bar() {
  const pathname = usePathname();
  const search = useSearchParams();
  const [state, setState] = useState<'idle' | 'loading' | 'done'>('idle');
  const timers = useRef<number[]>([]);

  const clear = () => { timers.current.forEach(clearTimeout); timers.current = []; };

  // Start on a click that leads to another page of this site.
  useEffect(() => {
    const onClick = (e: MouseEvent) => {
      if (e.button !== 0 || e.metaKey || e.ctrlKey || e.shiftKey || e.altKey) return;
      const a = (e.target as Element).closest?.('a');
      if (!a || !a.href || (a.target && a.target !== '_self') || a.hasAttribute('download')) return;
      const url = new URL(a.href, location.href);
      if (url.origin !== location.origin) return;
      if (url.pathname === location.pathname && url.search === location.search) return; // same page (or just a #hash)
      clear();
      setState('loading');
      document.documentElement.classList.add('is-navigating');
      // give up quietly if the page never changes (an error, or the user went back)
      timers.current.push(window.setTimeout(() => { setState('idle'); document.documentElement.classList.remove('is-navigating'); }, 20000));
    };
    document.addEventListener('click', onClick, true);
    return () => document.removeEventListener('click', onClick, true);
  }, []);

  // The new page is here: run the bar to the end and fade it out.
  useEffect(() => {
    document.documentElement.classList.remove('is-navigating');
    setState((s) => {
      if (s !== 'loading') return s;
      clear();
      timers.current.push(window.setTimeout(() => setState('idle'), 450));
      return 'done';
    });
  }, [pathname, search]);

  return <div className={`nav-prog ${state}`} aria-hidden="true"><i /></div>;
}

export default function NavProgress() {
  return <Suspense fallback={null}><Bar /></Suspense>;
}

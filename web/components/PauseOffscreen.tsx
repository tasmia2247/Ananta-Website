'use client';
import { useEffect } from 'react';
import { usePathname } from 'next/navigation';

/** Looping CSS animations (hero Ken Burns, marquees) keep running off screen; pause them there. */
const SELECTOR = '.ph, .marquee';

export default function PauseOffscreen() {
  const path = usePathname();
  useEffect(() => {
    const io = new IntersectionObserver((ents) => ents.forEach((e) => e.target.classList.toggle('is-off', !e.isIntersecting)), { rootMargin: '120px 0px' });
    document.querySelectorAll(SELECTOR).forEach((el) => io.observe(el));
    return () => io.disconnect();
  }, [path]);
  return null;
}

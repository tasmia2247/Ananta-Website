'use client';

declare global {
  interface Window {
    /** Set once the page-wide pointer listener below has been installed. */
    __ptr?: boolean;
  }
}

// Page-wide pointer position (the 3D canvases react even when the cursor is over text above them).
export const pointer = { x: -1, y: -1, active: false, t: 0 };
if (typeof window !== 'undefined' && !window.__ptr) {
  window.__ptr = true;
  window.addEventListener('pointermove', (e) => { pointer.x = e.clientX; pointer.y = e.clientY; pointer.active = true; pointer.t = performance.now(); }, { passive: true });
  document.addEventListener('pointerleave', () => { pointer.active = false; });
}
/** Pointer in normalized device coords relative to an element's rect, or null when it is outside. */
export function ndcFor(el: Element | null | undefined): { x: number; y: number; inside: boolean } | null {
  if (!pointer.active || !el) return null;
  const r = el.getBoundingClientRect();
  const x = ((pointer.x - r.left) / r.width) * 2 - 1;
  const y = -((pointer.y - r.top) / r.height) * 2 + 1;
  return { x, y, inside: x >= -1 && x <= 1 && y >= -1 && y <= 1 };
}

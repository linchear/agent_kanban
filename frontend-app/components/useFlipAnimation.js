import { useCallback, useEffect, useLayoutEffect, useRef } from 'react';

const useIsoLayoutEffect = typeof window !== 'undefined' ? useLayoutEffect : useEffect;

const MIN_MOVE_MS = 350;
const MAX_MOVE_MS = 800;
const ENTER_MS = 300;

/**
 * FLIP animation for items that move around a board.
 *
 * Mark each item with `data-flip-id` (and its group, e.g. the lane, with `data-flip-group`).
 * Call the returned `snapshot()` right before updating state with new data: it records where every
 * item is now. When `layoutKey` changes, items that ended up somewhere else glide from their old
 * position to the new one, items that changed group are flashed, and new items fade in.
 */
export default function useFlipAnimation(containerRef, layoutKey) {
  const before = useRef(null);

  const snapshot = useCallback(() => {
    const container = containerRef.current;
    if (!container) return;
    const rects = new Map();
    container.querySelectorAll('[data-flip-id]').forEach(el => {
      const r = el.getBoundingClientRect();
      rects.set(el.dataset.flipId, { x: r.left + window.scrollX, y: r.top + window.scrollY, group: el.dataset.flipGroup });
    });
    before.current = rects;
  }, [containerRef]);

  useIsoLayoutEffect(() => {
    const container = containerRef.current;
    const prev = before.current;
    before.current = null;
    if (!container || !prev) return;
    if (window.matchMedia && window.matchMedia('(prefers-reduced-motion: reduce)').matches) return;

    container.querySelectorAll('[data-flip-id]').forEach(el => {
      const old = prev.get(el.dataset.flipId);
      const r = el.getBoundingClientRect();

      if (!old) {
        // A card that did not exist before: fade and scale in
        el.style.transition = 'none';
        el.style.opacity = '0';
        el.style.transform = 'scale(0.92)';
        el.getBoundingClientRect(); // force reflow so the starting style is applied
        requestAnimationFrame(() => {
          el.style.transition = `opacity ${ENTER_MS}ms ease, transform ${ENTER_MS}ms ease`;
          el.style.opacity = '';
          el.style.transform = '';
        });
        setTimeout(() => { el.style.transition = ''; }, ENTER_MS + 50);
        return;
      }

      const dx = old.x - (r.left + window.scrollX);
      const dy = old.y - (r.top + window.scrollY);
      if (Math.abs(dx) < 1 && Math.abs(dy) < 1) return;

      // Longer trips take a little longer so they stay readable
      const moveMs = Math.min(MAX_MOVE_MS, Math.max(MIN_MOVE_MS, 300 + Math.hypot(dx, dy) * 0.25));
      el.style.transition = 'none';
      el.style.transform = `translate(${dx}px, ${dy}px)`;
      el.style.position = 'relative';
      el.style.zIndex = '5'; // travel above the cards it passes
      el.getBoundingClientRect();
      requestAnimationFrame(() => {
        el.style.transition = `transform ${moveMs}ms cubic-bezier(0.2, 0.8, 0.2, 1)`;
        el.style.transform = '';
      });
      setTimeout(() => {
        el.style.transition = '';
        el.style.zIndex = '';
        el.style.position = '';
      }, moveMs + 50);

      if (old.group !== el.dataset.flipGroup) {
        el.classList.add('flash');
        setTimeout(() => el.classList.remove('flash'), 1400);
      }
    });
  }, [layoutKey]); // eslint-disable-line react-hooks/exhaustive-deps

  return snapshot;
}

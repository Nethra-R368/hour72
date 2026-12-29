import { useEffect, useLayoutEffect, useRef, useSyncExternalStore } from 'react';
import type { MouseEvent, RefObject } from 'react';
import { get, moments, set, subscribe } from '../app/store.ts';

export const useApp = () => useSyncExternalStore(subscribe, get);

/** Rows and cards glide to their new place: note where they were, let React move them, then play the difference back to zero. */
export function useGlide(box: RefObject<HTMLElement | null>, stamp: unknown) {
  const was = useRef(new Map<string, DOMRect>());
  useEffect(() => {
    moments.before = () => {
      was.current = new Map();
      for (const el of document.querySelectorAll<HTMLElement>('[data-id]')) {
        const place = el.getBoundingClientRect();
        if (place.bottom > 0 && place.top < innerHeight) was.current.set(el.dataset.id!, place);
      }
    };
    return () => { moments.before = () => {}; };
  }, []);
  useLayoutEffect(() => {
    const before = was.current;
    was.current = new Map();
    const style = getComputedStyle(document.documentElement);
    const duration = parseFloat(style.getPropertyValue('--slow'));
    if (!before.size || !duration) return;
    for (const el of box.current?.querySelectorAll<HTMLElement>('[data-id]') ?? []) {
      const from = before.get(el.dataset.id!);
      const to = el.getBoundingClientRect();
      if (!from || (Math.abs(from.x - to.x) < 1 && Math.abs(from.y - to.y) < 1)) continue;
      el.animate([{ transform: `translate(${from.x - to.x}px, ${from.y - to.y}px)`, zIndex: 1 }, { transform: 'none', zIndex: 1 }], { duration, easing: style.getPropertyValue('--curve') });
    }
  }, [box, stamp]);
}

/** Keeps keyboard focus on the row the cursor is on: also when that row was redrawn somewhere else, or when a panel or dialog closed. */
export function useCursor(stamp: unknown) {
  const { at, open, dialog } = useApp();
  useEffect(() => {
    const active = document.activeElement;
    if (!at || dialog || (active && active !== document.body && !active.closest('.rows'))) return;
    const row = document.getElementById(`row-${at}`);
    row?.focus({ preventScroll: true });
    row?.closest('[data-id]')?.scrollIntoView({ block: 'nearest', inline: 'nearest' });
  }, [at, stamp, open, dialog]);
}

/** Native <dialog>: the browser keeps focus inside. Afterwards it goes back to where it was, if that is still on screen. */
export function useDialog() {
  const ref = useRef<HTMLDialogElement>(null);
  useEffect(() => {
    const before = document.activeElement as HTMLElement | null;
    if (!ref.current?.open) ref.current?.showModal();
    return () => { if (before?.isConnected) before.focus({ preventScroll: true }); };
  }, []);
  const close = () => set({ dialog: null });
  return { ref, onClose: close, onMouseDown: (e: MouseEvent) => { if (e.target === ref.current) close(); } };
}

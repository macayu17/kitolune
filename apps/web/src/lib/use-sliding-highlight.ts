'use client';

import { useLayoutEffect, useRef, type FocusEvent, type PointerEvent } from 'react';

export function useSlidingHighlight<T extends HTMLElement>(
  selector: string,
  activeSelector: string,
  activeKey: string,
) {
  const ref = useRef<T>(null);
  const hovered = useRef<HTMLElement | null>(null);
  const focused = useRef<HTMLElement | null>(null);

  function move(target: HTMLElement | null) {
    const root = ref.current;
    if (!root) return;
    if (!target || !root.contains(target) || !target.getClientRects().length) {
      root.removeAttribute('data-highlight-visible');
      return;
    }
    const bounds = root.getBoundingClientRect();
    const item = target.getBoundingClientRect();
    root.style.setProperty(
      '--highlight-x',
      `${item.left - bounds.left + root.scrollLeft - root.clientLeft}px`,
    );
    root.style.setProperty(
      '--highlight-y',
      `${item.top - bounds.top + root.scrollTop - root.clientTop}px`,
    );
    root.style.setProperty('--highlight-width', `${item.width}px`);
    root.style.setProperty('--highlight-height', `${item.height}px`);
    root.setAttribute('data-highlight-visible', 'true');
  }
  function restore() {
    move(
      (ref.current?.hasAttribute('data-highlight-keyboard') && focused.current) ||
        focused.current?.matches(':focus-visible') ||
        focused.current?.querySelector(':focus-visible')
        ? focused.current
        : (hovered.current ?? ref.current?.querySelector<HTMLElement>(activeSelector) ?? null),
    );
  }
  function item(target: EventTarget | null) {
    const element = target instanceof Element ? target.closest<HTMLElement>(selector) : null;
    return element?.matches(':disabled') ? null : element;
  }
  useLayoutEffect(() => {
    const root = ref.current;
    if (!root) return;
    restore();
    const observer = new ResizeObserver(restore);
    observer.observe(root);
    root.querySelectorAll(selector).forEach((element) => observer.observe(element));
    const frame = requestAnimationFrame(() => root.setAttribute('data-highlight-animate', 'true'));
    return () => {
      observer.disconnect();
      cancelAnimationFrame(frame);
    };
  }, [selector, activeSelector, activeKey]);

  return {
    ref,
    onPointerOver(event: PointerEvent<T>) {
      if (event.pointerType === 'touch') return;
      const target = item(event.target);
      if (!target) return;
      hovered.current = target;
      move(target);
    },
    onPointerLeave() {
      hovered.current = null;
      restore();
    },
    onPointerDownCapture() {
      ref.current?.removeAttribute('data-highlight-keyboard');
      ref.current?.setAttribute('data-highlight-pointer', 'true');
    },
    onKeyDownCapture() {
      ref.current?.setAttribute('data-highlight-keyboard', 'true');
      ref.current?.removeAttribute('data-highlight-pointer');
      restore();
    },
    onFocusCapture(event: FocusEvent<T>) {
      if (event.target.matches(':focus-visible')) {
        ref.current?.setAttribute('data-highlight-keyboard', 'true');
        ref.current?.removeAttribute('data-highlight-pointer');
      }
      focused.current = item(event.target);
      move(focused.current);
    },
    onBlurCapture(event: FocusEvent<T>) {
      if (event.currentTarget.contains(event.relatedTarget as Node | null)) return;
      focused.current = null;
      restore();
    },
    onScrollCapture: restore,
  };
}

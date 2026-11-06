'use client';

import { useEffect, useId, useLayoutEffect, useRef, useState } from 'react';
import { createPortal } from 'react-dom';

const targets = '[data-tooltip],button[aria-label],a[aria-label]';
const triggerFor = (target: EventTarget | null) =>
  target instanceof Element ? target.closest<HTMLElement>(targets) : null;

export function Tooltips() {
  const id = useId();
  const [tip, setTip] = useState<{ anchor: HTMLElement; text: string } | null>(null);
  const bubble = useRef<HTMLDivElement>(null);
  const [position, setPosition] = useState<{ left: number; top: number } | null>(null);
  useEffect(() => {
    let timer: ReturnType<typeof setTimeout> | undefined;
    let hovered: HTMLElement | null = null;
    let focused: HTMLElement | null = null;
    let dismissed: HTMLElement | null = null;
    const hide = () => {
      clearTimeout(timer);
      setTip(null);
    };
    const show = (anchor: HTMLElement | null, delay: number) => {
      clearTimeout(timer);
      if (!anchor || anchor === dismissed) return;
      const text = anchor.dataset.tooltip || anchor.getAttribute('aria-label');
      if (!text?.trim()) return;
      timer = setTimeout(() => {
        if (anchor.isConnected) {
          setPosition(null);
          setTip({ anchor, text });
        }
      }, delay);
    };
    const over = (event: PointerEvent) => {
      if (event.pointerType === 'touch') return;
      if (event.target instanceof Element && event.target.closest('[role="tooltip"]')) {
        clearTimeout(timer);
        return;
      }
      const next = triggerFor(event.target);
      if (next === hovered) return;
      hovered = next;
      if (next) show(next, 350);
      else if (focused) show(focused, 0);
      else hide();
    };
    const out = (event: PointerEvent) => {
      const previous = triggerFor(event.target);
      const fromBubble =
        event.target instanceof Element && event.target.closest('[role="tooltip"]');
      if (!previous && !fromBubble) return;
      const next = event.relatedTarget;
      if (next instanceof Element && next.closest('[role="tooltip"]')) return;
      if (previous && triggerFor(next) === previous) return;
      dismissed = null;
      hovered = null;
      if (focused) show(focused, 0);
      else {
        clearTimeout(timer);
        timer = setTimeout(hide, 120);
      }
    };
    const focus = (event: FocusEvent) => {
      focused = triggerFor(event.target);
      if (focused) show(focused, 0);
      else if (!hovered) hide();
    };
    const blur = () => {
      focused = null;
      dismissed = null;
      if (!hovered) hide();
    };
    const dismiss = () => {
      dismissed = focused || hovered;
      hide();
    };
    const key = (event: KeyboardEvent) => {
      if (event.key === 'Escape') dismiss();
    };
    document.addEventListener('pointerover', over);
    document.addEventListener('pointerout', out);
    document.addEventListener('focusin', focus);
    document.addEventListener('focusout', blur);
    document.addEventListener('pointerdown', dismiss);
    document.addEventListener('keydown', key);
    window.addEventListener('scroll', hide, true);
    window.addEventListener('resize', hide);
    return () => {
      hide();
      document.removeEventListener('pointerover', over);
      document.removeEventListener('pointerout', out);
      document.removeEventListener('focusin', focus);
      document.removeEventListener('focusout', blur);
      document.removeEventListener('pointerdown', dismiss);
      document.removeEventListener('keydown', key);
      window.removeEventListener('scroll', hide, true);
      window.removeEventListener('resize', hide);
    };
  }, []);
  useLayoutEffect(() => {
    if (!tip || !bubble.current) return;
    const anchor = tip.anchor.getBoundingClientRect();
    const bounds = bubble.current.getBoundingClientRect();
    setPosition({
      left: Math.max(
        8,
        Math.min(innerWidth - bounds.width - 8, anchor.left + (anchor.width - bounds.width) / 2),
      ),
      top:
        anchor.bottom + bounds.height + 16 <= innerHeight
          ? anchor.bottom + 8
          : Math.max(8, anchor.top - bounds.height - 8),
    });
    const active = document.activeElement;
    const described =
      active instanceof HTMLElement && tip.anchor.contains(active) ? active : tip.anchor;
    const tokens = (described.getAttribute('aria-describedby') || '').split(/\s+/).filter(Boolean);
    described.setAttribute('aria-describedby', [...new Set([...tokens, id])].join(' '));
    return () => {
      const remaining = (described.getAttribute('aria-describedby') || '')
        .split(/\s+/)
        .filter((t) => t && t !== id);
      if (remaining.length) described.setAttribute('aria-describedby', remaining.join(' '));
      else described.removeAttribute('aria-describedby');
    };
  }, [tip, id]);
  return tip
    ? createPortal(
        <div
          ref={bubble}
          id={id}
          role="tooltip"
          className="tool-hint"
          style={{
            left: position?.left ?? 0,
            top: position?.top ?? 0,
            visibility: position ? 'visible' : 'hidden',
          }}
        >
          {tip.text}
        </div>,
        document.body,
      )
    : null;
}

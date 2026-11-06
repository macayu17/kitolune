'use client';

import { useEffect, useLayoutEffect, useRef, useState, type ReactNode } from 'react';

export type WorkflowMenuItem =
  | { heading: string }
  | {
      label: string;
      icon?: ReactNode;
      hint?: string;
      danger?: boolean;
      disabled?: boolean;
      onSelect: () => void;
    };

export function WorkflowContextMenu({
  x,
  y,
  items,
  onClose,
}: {
  x: number;
  y: number;
  items: WorkflowMenuItem[];
  onClose: () => void;
}) {
  const menu = useRef<HTMLDivElement>(null);
  const [position, setPosition] = useState({ left: x, top: y });

  useLayoutEffect(() => {
    const box = menu.current!.getBoundingClientRect();
    setPosition({
      left: Math.max(8, Math.min(x, innerWidth - box.width - 8)),
      top: Math.max(8, Math.min(y, innerHeight - box.height - 8)),
    });
    menu.current!.querySelector<HTMLElement>('[role=menuitem]:not(:disabled)')?.focus();
  }, [x, y]);

  useEffect(() => {
    const close = (event: Event) => {
      if (!menu.current?.contains(event.target as Node)) onClose();
    };
    document.addEventListener('pointerdown', close, true);
    window.addEventListener('blur', onClose);
    return () => {
      document.removeEventListener('pointerdown', close, true);
      window.removeEventListener('blur', onClose);
    };
  }, [onClose]);

  function onKeyDown(event: React.KeyboardEvent) {
    if (event.key === 'Escape' || event.key === 'Tab') {
      event.preventDefault();
      onClose();
      return;
    }
    if (event.key !== 'ArrowDown' && event.key !== 'ArrowUp') return;
    event.preventDefault();
    const enabled = [
      ...menu.current!.querySelectorAll<HTMLElement>('[role=menuitem]:not(:disabled)'),
    ];
    const index = enabled.indexOf(document.activeElement as HTMLElement);
    const step = event.key === 'ArrowDown' ? 1 : -1;
    enabled[(index + step + enabled.length) % enabled.length]?.focus();
  }

  return (
    <div
      ref={menu}
      className="workflow-menu"
      role="menu"
      aria-label="Workflow actions"
      style={position}
      onKeyDown={onKeyDown}
      onContextMenu={(event) => event.preventDefault()}
    >
      {items.map((item) =>
        'heading' in item ? (
          <p key={item.heading} className="workflow-menu-heading">
            {item.heading}
          </p>
        ) : (
          <button
            key={item.label}
            type="button"
            role="menuitem"
            data-danger={item.danger || undefined}
            disabled={item.disabled}
            onClick={() => {
              onClose();
              item.onSelect();
            }}
          >
            <span aria-hidden="true">{item.icon}</span>
            {item.label}
            {item.hint ? <kbd aria-hidden="true">{item.hint}</kbd> : null}
          </button>
        ),
      )}
    </div>
  );
}

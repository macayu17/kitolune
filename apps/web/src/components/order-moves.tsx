'use client';

import { ArrowDown, ArrowUp } from 'lucide-react';
import { Button } from '@kitolune/ui';

export function OrderMoves({
  upLabel,
  downLabel,
  upDisabled,
  downDisabled,
  disabled,
  onUp,
  onDown,
}: {
  upLabel: string;
  downLabel: string;
  upDisabled?: boolean;
  downDisabled?: boolean;
  disabled?: boolean;
  onUp: () => void;
  onDown: () => void;
}) {
  return (
    <div className="order-moves">
      <Button
        variant="quiet"
        className="order-move"
        aria-label={upLabel}
        disabled={disabled || upDisabled}
        onClick={onUp}
      >
        <ArrowUp size={16} aria-hidden="true" />
      </Button>
      <Button
        variant="quiet"
        className="order-move"
        aria-label={downLabel}
        disabled={disabled || downDisabled}
        onClick={onDown}
      >
        <ArrowDown size={16} aria-hidden="true" />
      </Button>
    </div>
  );
}

import type { ButtonHTMLAttributes } from 'react';

type Variant = 'primary' | 'quiet' | 'danger';

const classes: Record<Variant, string> = {
  primary: 'bg-accent-strong text-on-accent border border-transparent hover:brightness-110',
  quiet: 'bg-surface text-ink border border-line hover:bg-surface-2',
  danger: 'bg-surface text-danger border border-line hover:bg-surface-2',
};

export function Button({
  variant = 'primary',
  className = '',
  type = 'button',
  ...props
}: ButtonHTMLAttributes<HTMLButtonElement> & { variant?: Variant }) {
  return (
    <button
      type={type}
      className={`kit-button inline-flex min-h-11 items-center justify-center gap-2 rounded-control px-4 text-sm font-medium transition disabled:cursor-not-allowed disabled:opacity-50 ${classes[variant]} ${className}`}
      {...props}
    />
  );
}

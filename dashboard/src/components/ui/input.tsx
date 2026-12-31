import * as React from 'react';
import { cn } from '../../lib/utils';

export const Input = React.forwardRef<HTMLInputElement, React.InputHTMLAttributes<HTMLInputElement>>(
  ({ className, ...props }, ref) => (
    <input
      ref={ref}
      className={cn(
        'h-10 w-full rounded-[12px] border border-line-strong bg-surface px-3 text-[14px] text-text shadow-sm outline-none transition-colors placeholder:text-faint hover:border-faint focus-visible:border-copper focus-visible:outline-2 focus-visible:outline-offset-0 focus-visible:outline-copper/40 disabled:opacity-50',
        className,
      )}
      {...props}
    />
  ),
);
Input.displayName = 'Input';

import type { PostState } from '../lib/api';
import { cn } from '../lib/utils';

const MAX_TICKS = 24;

export function ChainRule({
  count,
  state,
  className,
}: {
  count: number;
  state: PostState;
  className?: string;
}) {
  if (count === 0) {
    return (
      <div
        className={cn('flex h-5 items-center', className)}
        title="No recorded revisions"
        aria-label="No recorded revisions"
      >
        <span className="h-px w-12 border-t border-dashed border-line-strong" />
      </div>
    );
  }

  const tickClass =
    state === 'verified'
      ? 'bg-verified'
      : state === 'mismatch' || state === 'tampered'
        ? 'bg-danger'
        : state === 'draft' || state === 'pending' || state === 'private'
          ? 'bg-draft'
          : 'bg-copper';

  const visible = Math.min(count, MAX_TICKS);
  const label = `${count} recorded ${count === 1 ? 'revision' : 'revisions'} in a signed hash chain`;

  return (
    <div
      className={cn('flex h-5 items-center gap-[3px]', className)}
      title={label}
      role="img"
      aria-label={label}
    >
      {Array.from({ length: visible }).map((_, index) => (
        <span
          key={index}
          aria-hidden="true"
          className={cn(
            'block w-[3px] rounded-[1px]',
            index === visible - 1 ? tickClass : 'bg-line-strong',
            index === visible - 1 ? 'h-4' : index % 3 === 1 ? 'h-3' : 'h-3.5',
          )}
        />
      ))}
      {count > MAX_TICKS && (
        <span className="ml-1 text-[11px] font-medium tabular-nums text-muted" aria-hidden="true">
          +{count - MAX_TICKS}
        </span>
      )}
    </div>
  );
}

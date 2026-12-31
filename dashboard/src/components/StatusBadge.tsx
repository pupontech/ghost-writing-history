import {
  Clock3,
  FileClock,
  FileQuestion,
  LockKeyhole,
  ShieldAlert,
  ShieldCheck,
  ShieldX,
} from 'lucide-react';
import type { PostState } from '../lib/api';

const CONFIG: Record<
  PostState,
  { label: string; icon: typeof ShieldCheck; className: string }
> = {
  verified: {
    label: 'Verified',
    icon: ShieldCheck,
    className: 'border-verified/20 bg-verified-bg text-verified',
  },
  draft: {
    label: 'Tracked draft',
    icon: FileClock,
    className: 'border-draft/15 bg-draft-bg text-draft',
  },
  pending: {
    label: 'Pending sync',
    icon: Clock3,
    className: 'border-warning/20 bg-warning-bg text-warning',
  },
  mismatch: {
    label: 'Content mismatch',
    icon: ShieldAlert,
    className: 'border-danger/20 bg-danger-bg text-danger',
  },
  tampered: {
    label: 'Integrity failure',
    icon: ShieldX,
    className: 'border-danger/20 bg-danger-bg text-danger',
  },
  private: {
    label: 'Members only',
    icon: LockKeyhole,
    className: 'border-draft/15 bg-draft-bg text-draft',
  },
  none: {
    label: 'Not recorded',
    icon: FileQuestion,
    className: 'border-line bg-surface-2 text-muted',
  },
};

export function StatusBadge({ state }: { state: PostState }) {
  const { label, icon: Icon, className } = CONFIG[state];
  return (
    <span
      className={`inline-flex items-center gap-1.5 whitespace-nowrap rounded-full border px-2.5 py-1 text-[12px] font-medium leading-none ${className}`}
    >
      <Icon size={13} strokeWidth={2.2} aria-hidden="true" />
      {label}
    </span>
  );
}

import {
  AlertTriangle,
  ArrowUpRight,
  Check,
  CheckCircle2,
  Info,
  MinusCircle,
  RefreshCw,
  XCircle,
} from 'lucide-react';
import type { PostDetail as PostDetailData } from '../lib/api';
import { formatDateTimeUtc } from '../lib/utils';
import { Button } from './ui/button';
import { Skeleton } from './ui/skeleton';

export function PostDetail({
  detail,
  loading,
  error,
  onRetry,
}: {
  detail: PostDetailData | undefined;
  loading: boolean;
  error: string | null;
  onRetry: () => void;
}) {
  if (loading && !detail) {
    return (
      <div className="grid gap-6 lg:grid-cols-[280px_minmax(0,1fr)]" aria-label="Loading revision detail">
        <div className="space-y-3">
          <Skeleton className="h-4 w-32" />
          <Skeleton className="h-4 w-full" />
          <Skeleton className="h-4 w-4/5" />
          <Skeleton className="h-4 w-3/5" />
        </div>
        <div className="space-y-2 rounded-[12px] border border-line bg-surface p-3">
          <Skeleton className="h-5 w-full" />
          <Skeleton className="h-5 w-full" />
          <Skeleton className="h-5 w-4/5" />
        </div>
      </div>
    );
  }

  if (error && !detail) {
    return (
      <div className="flex flex-col items-start gap-3 sm:flex-row sm:items-center sm:justify-between">
        <div className="flex items-start gap-2.5 text-[13px] leading-5 text-danger" role="alert">
          <AlertTriangle size={16} className="mt-0.5 shrink-0" aria-hidden="true" />
          <span>{error}</span>
        </div>
        <Button variant="secondary" size="sm" onClick={onRetry}>
          <RefreshCw size={13} aria-hidden="true" />
          Retry
        </Button>
      </div>
    );
  }

  if (!detail) return null;

  const state = detail.post.state;
  const chainOk = detail.chainOk;
  const hasEntries = detail.entries.length > 0;
  const contentLabel =
    detail.contentMatch === true
      ? 'Matches latest fingerprint'
      : detail.contentMatch === false
        ? 'Differs from latest fingerprint'
        : !hasEntries
          ? 'No recorded content to compare'
          : state === 'pending'
            ? 'Latest draft edit not recorded'
            : 'No public comparison available';
  const contentOk =
    detail.contentMatch === true ? true : detail.contentMatch === false ? false : null;

  const checks = [
    {
      label: 'Stored revision chain',
      value: !hasEntries ? 'Not recorded yet' : chainOk ? 'Intact · every hash links' : 'Broken or altered',
      tone: !hasEntries ? 'neutral' : chainOk ? 'ok' : 'bad',
      icon: !hasEntries ? MinusCircle : chainOk ? CheckCircle2 : XCircle,
    },
    {
      label: 'Ghost content comparison',
      value: contentLabel,
      tone: contentOk === true ? 'ok' : contentOk === false ? 'bad' : 'neutral',
      icon: contentOk === true ? CheckCircle2 : contentOk === false ? XCircle : Info,
    },
    {
      label: 'Public proof page',
      value: detail.verifyUrl ? 'Available' : 'After publishing',
      tone: detail.verifyUrl ? 'ok' : 'neutral',
      icon: detail.verifyUrl ? CheckCircle2 : MinusCircle,
    },
  ] as const;

  const entries = [...detail.entries].reverse();

  return (
    <div className="grid gap-6 lg:grid-cols-[280px_minmax(0,1fr)]">
      <div>
        <h3 className="text-[13px] font-semibold text-text">Verification</h3>
        <ul className="mt-3 space-y-3">
          {checks.map((check) => {
            const Icon = check.icon;
            return (
              <li key={check.label} className="flex items-start gap-2.5">
                <Icon
                  size={16}
                  className={
                    check.tone === 'ok'
                      ? 'mt-0.5 shrink-0 text-verified'
                      : check.tone === 'bad'
                        ? 'mt-0.5 shrink-0 text-danger'
                        : 'mt-0.5 shrink-0 text-muted'
                  }
                  aria-hidden="true"
                />
                <div className="min-w-0">
                  <div className="text-[12.5px] font-medium leading-5 text-text">{check.label}</div>
                  <div className="text-[12.5px] leading-5 text-muted">{check.value}</div>
                </div>
              </li>
            );
          })}
        </ul>
        <p className="mt-4 max-w-[42ch] text-[12px] leading-5 text-muted">
          History shows when Ghost saved distinct versions. It cannot establish who wrote them or
          whether AI was involved.
        </p>
        {(detail.verifyUrl || detail.logUrl) && (
          <div className="mt-4 flex flex-wrap items-center gap-x-4 gap-y-2 text-[12.5px] font-medium">
            {detail.verifyUrl && (
              <a
                href={detail.verifyUrl}
                target="_blank"
                rel="noreferrer"
                className="inline-flex items-center gap-1 text-copper underline decoration-copper/30 underline-offset-4 hover:decoration-copper"
              >
                Open public proof
                <ArrowUpRight size={13} aria-hidden="true" />
              </a>
            )}
            {detail.logUrl && (
              <a
                href={detail.logUrl}
                target="_blank"
                rel="noreferrer"
                className="inline-flex items-center gap-1 text-muted underline decoration-line-strong underline-offset-4 hover:text-text"
              >
                Signed log (JSON)
              </a>
            )}
          </div>
        )}
      </div>

      <div className="min-w-0">
        <div className="mb-2 flex items-baseline justify-between gap-3">
          <h3 className="text-[13px] font-semibold text-text">Recorded versions</h3>
          <span className="text-[12px] tabular-nums text-muted">
            {entries.length} {entries.length === 1 ? 'version' : 'versions'}
          </span>
        </div>
        {entries.length === 0 ? (
          <div className="rounded-[12px] border border-dashed border-line-strong bg-surface px-4 py-6 text-center text-[13px] text-muted">
            No revisions have been recorded for this post yet.
          </div>
        ) : (
          <div className="max-h-[268px] overflow-auto rounded-[12px] border border-line bg-surface">
            <table className="w-full border-collapse text-left">
              <thead className="sticky top-0 z-10 border-b border-line bg-surface-2">
                <tr className="text-[11.5px] font-medium text-muted">
                  <th scope="col" className="px-3 py-2 font-medium">
                    Version
                  </th>
                  <th scope="col" className="px-3 py-2 font-medium">
                    Recorded (UTC)
                  </th>
                  <th scope="col" className="px-3 py-2 text-right font-medium">
                    Words
                  </th>
                  <th scope="col" className="px-3 py-2 font-medium">
                    Fingerprint
                  </th>
                  <th scope="col" className="px-3 py-2 font-medium">
                    Chain
                  </th>
                </tr>
              </thead>
              <tbody className="divide-y divide-line/70">
                {entries.map((entry) => {
                  const when = formatDateTimeUtc(entry.saved);
                  return (
                    <tr key={entry.n} className="text-[12.5px] text-text">
                      <td className="whitespace-nowrap px-3 py-2 font-medium tabular-nums">
                        #{entry.n}
                      </td>
                      <td className="whitespace-nowrap px-3 py-2 tabular-nums text-muted">
                        {when ? when.full.replace(' UTC', '') : entry.saved}
                      </td>
                      <td className="whitespace-nowrap px-3 py-2 text-right tabular-nums">
                        {entry.words.toLocaleString('en-US')}
                      </td>
                      <td className="whitespace-nowrap px-3 py-2 text-muted" title={entry.digest}>
                        {entry.digest.slice(0, 10)}…
                      </td>
                      <td className="whitespace-nowrap px-3 py-2">
                        {entry.verified ? (
                          <span className="inline-flex items-center gap-1 text-verified">
                            <Check size={13} strokeWidth={2.4} aria-hidden="true" />
                            Valid
                          </span>
                        ) : (
                          <span className="inline-flex items-center gap-1 text-danger">
                            <XCircle size={13} aria-hidden="true" />
                            Invalid
                          </span>
                        )}
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
        )}
      </div>
    </div>
  );
}


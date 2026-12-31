import { useCallback, useEffect, useState } from 'react';
import { ArrowUpRight, Check, Copy, FileText, LogOut, RefreshCw, ShieldCheck } from 'lucide-react';
import type { Overview, PostDetail as PostDetailData } from '../lib/api';
import { fetchPostDetail } from '../lib/api';
import { cn, formatClockUtc, formatDateTimeUtc } from '../lib/utils';
import { ChainRule } from './ChainRule';
import { PostDetail } from './PostDetail';
import { StatusBadge } from './StatusBadge';
import { Badge } from './ui/badge';
import { Button } from './ui/button';
import { LOGO_URL, SITE_NAME, SITE_TAGLINE, SITE_URL } from '../config';

function visibilityWord(visibility: string) {
  switch (visibility) {
    case 'members':
      return 'Members only';
    case 'paid':
      return 'Paid members';
    case 'tiers':
      return 'Specific tiers';
    case 'public':
      return 'Public';
    default:
      return visibility;
  }
}

export function Dashboard({
  overview,
  token,
  refreshing,
  onRefresh,
  onSignOut,
}: {
  overview: Overview;
  token: string;
  refreshing: boolean;
  onRefresh: () => void;
  onSignOut: () => void;
}) {
  const post = overview.posts[0] ?? null;
  const [detail, setDetail] = useState<PostDetailData | undefined>();
  const [detailLoading, setDetailLoading] = useState(false);
  const [detailError, setDetailError] = useState<string | null>(null);
  const [retryTick, setRetryTick] = useState(0);
  const [copied, setCopied] = useState(false);

  useEffect(() => {
    setDetail(undefined);
    setDetailError(null);
  }, [post?.id, overview.generatedAt]);

  useEffect(() => {
    if (!post) return;
    let cancelled = false;
    setDetailLoading(true);
    setDetailError(null);
    fetchPostDetail(post.id, token)
      .then((data) => {
        if (!cancelled) setDetail(data);
      })
      .catch((error: Error & { status?: number }) => {
        if (cancelled) return;
        setDetailError(
          error.status === 401
            ? 'Your session expired. Sign out and enter the token again.'
            : error.message || 'Could not load revision detail.',
        );
      })
      .finally(() => {
        if (!cancelled) setDetailLoading(false);
      });
    return () => {
      cancelled = true;
    };
  }, [overview.generatedAt, post, retryTick, token]);

  const copyLink = useCallback(async (url: string) => {
    try {
      await navigator.clipboard.writeText(url);
    } catch {
      const input = document.createElement('textarea');
      input.value = url;
      input.style.position = 'fixed';
      input.style.opacity = '0';
      document.body.appendChild(input);
      input.select();
      document.execCommand('copy');
      document.body.removeChild(input);
    }
    setCopied(true);
    window.setTimeout(() => setCopied(false), 1700);
  }, []);

  const lastLoaded = formatClockUtc(overview.generatedAt);
  const when = post ? formatDateTimeUtc(post.lastSaved) : null;
  const chainLabel = !post || post.revisions === 0 ? 'Not recorded' : post.chainOk ? 'Intact' : 'Failed';
  const chainTone =
    !post || post.revisions === 0 ? 'text-ink' : post.chainOk ? 'text-verified' : 'text-danger';

  return (
    <div className="min-h-svh bg-paper">
      <header className="border-b border-line/80 bg-paper">
        <div className="mx-auto flex max-w-[1188px] items-center justify-between gap-4 px-4 py-4 sm:px-6">
          <div className="flex min-w-0 items-center gap-3">
            {LOGO_URL ? (
              <img
                src={LOGO_URL}
                alt=""
                width={44}
                height={44}
                className="h-11 w-11 shrink-0 rounded-full object-cover"
              />
            ) : (
              <span className="grid h-11 w-11 shrink-0 place-items-center rounded-full bg-brand-strong text-white">
                <ShieldCheck size={20} strokeWidth={2} aria-hidden="true" />
              </span>
            )}
            <div className="min-w-0 leading-tight">
              <div className="font-serif text-[18px] font-semibold text-ink">{SITE_NAME}</div>
              <div className="hidden truncate text-[14px] text-muted sm:block">
                {SITE_TAGLINE}
              </div>
            </div>
          </div>
          <div className="flex shrink-0 items-center gap-2 sm:gap-4">
            <span className="hidden items-center gap-2 text-[13px] text-muted sm:flex">
              <span className="h-2 w-2 rounded-full bg-verified" aria-hidden="true" />
              Live from Ghost + D1
            </span>
            <button
              type="button"
              onClick={onSignOut}
              className="inline-flex h-9 items-center gap-1.5 rounded-[12px] border border-line-strong bg-surface px-3 text-[13px] font-medium text-text transition-colors hover:bg-surface-2"
            >
              <LogOut size={14} aria-hidden="true" />
              Sign out
            </button>
          </div>
        </div>
      </header>

      <main className="mx-auto max-w-[1188px] px-4 py-8 sm:px-6">
        <div className="flex flex-col gap-4 sm:flex-row sm:items-end sm:justify-between sm:gap-6">
          <div className="min-w-0">
            <h1 className="font-serif text-[34px] font-semibold leading-[1.12] tracking-[-0.02em] text-ink sm:text-[40px]">
              Current draft
            </h1>
            <p className="mt-2 max-w-[64ch] text-[16px] leading-7 text-muted">
              The most recently edited Ghost draft and the signed revision history behind it.
              Older posts are not listed.
            </p>
          </div>
          <div className="flex shrink-0 items-center gap-3">
            <span className="text-[13px] tabular-nums text-muted">
              {lastLoaded ? `Refreshed ${lastLoaded} UTC` : 'Not refreshed yet'}
            </span>
            <Button variant="secondary" size="sm" onClick={onRefresh} disabled={refreshing}>
              <RefreshCw
                size={14}
                className={cn(refreshing && 'animate-spin')}
                aria-hidden="true"
              />
              {refreshing ? 'Refreshing…' : 'Refresh'}
            </Button>
          </div>
        </div>

        {!post ? (
          <section
            aria-label="Current draft"
            className="mt-7 rounded-[20px] border border-line bg-surface shadow-md"
          >
            <div className="flex flex-col items-center justify-center gap-3 px-6 py-16 text-center">
              <div className="grid h-12 w-12 place-items-center rounded-full border border-line bg-surface-2 text-muted">
                <FileText size={20} aria-hidden="true" />
              </div>
              <div>
                <div className="font-serif text-[22px] font-semibold text-text">
                  No current draft in Ghost
                </div>
                <p className="mx-auto mt-1.5 max-w-[50ch] text-[15px] leading-6 text-muted">
                  Open or start a draft in Ghost, then refresh. The latest draft will appear here
                  with its recorded writing history.
                </p>
              </div>
              <Button variant="secondary" size="sm" onClick={onRefresh} disabled={refreshing}>
                <RefreshCw size={13} aria-hidden="true" />
                Refresh
              </Button>
            </div>
          </section>
        ) : (
          <section
            aria-label="Current draft"
            className="mt-7 overflow-hidden rounded-[20px] border border-line bg-surface shadow-md"
          >
            <div className="flex flex-col gap-4 px-5 py-5 sm:flex-row sm:items-start sm:justify-between sm:px-6 sm:py-6">
              <div className="min-w-0">
                <div className="flex flex-wrap items-center gap-1.5">
                  <Badge>Draft</Badge>
                  {post.visibility !== 'public' && <Badge>{visibilityWord(post.visibility)}</Badge>}
                  <span className="max-w-[260px] truncate text-[12px] text-faint">{post.slug}</span>
                </div>
                <h2 className="mt-2.5 max-w-[52ch] font-serif text-[28px] font-semibold leading-[1.2] tracking-[-0.01em] text-ink">
                  {post.title}
                </h2>
                <div className="mt-3 flex flex-wrap items-center gap-x-2.5 gap-y-2">
                  <StatusBadge state={post.state} />
                  <span className="text-[15px] leading-6 text-muted">{post.detail}</span>
                </div>
              </div>
              <a
                href={`${SITE_URL}/ghost/#/editor/post/${post.id}`}
                target="_blank"
                rel="noreferrer"
                className="inline-flex shrink-0 items-center gap-1 self-start text-[14px] font-medium text-copper underline decoration-copper/25 underline-offset-4 hover:decoration-copper"
              >
                Edit in Ghost
                <ArrowUpRight size={13} aria-hidden="true" />
              </a>
            </div>

            <dl className="grid grid-cols-2 gap-px border-t border-line bg-line sm:grid-cols-4">
              <div className="bg-surface px-5 py-4">
                <dt className="text-[12.5px] font-medium text-muted">Recorded versions</dt>
                <dd className="mt-1 text-[23px] font-semibold leading-none tabular-nums tracking-[-0.01em] text-ink">
                  {post.revisions}
                </dd>
                <div className="mt-2 flex items-center gap-2">
                  <ChainRule count={post.revisions} state={post.state} />
                  <span className="text-[12px] leading-4 text-muted">
                    {post.words != null
                      ? `${post.words.toLocaleString('en-US')} words`
                      : 'No revisions yet'}
                  </span>
                </div>
              </div>
              <div className="bg-surface px-5 py-4">
                <dt className="text-[12.5px] font-medium text-muted">Last recorded</dt>
                {when ? (
                  <>
                    <dd className="mt-1 text-[16px] font-semibold leading-tight text-ink">
                      {when.date}
                    </dd>
                    <p className="mt-1.5 text-[12px] leading-4 tabular-nums text-muted">
                      {when.time}
                    </p>
                  </>
                ) : (
                  <>
                    <dd className="mt-1 text-[23px] font-semibold leading-none text-muted">—</dd>
                    <p className="mt-2 text-[12px] leading-4 text-muted">No revisions yet</p>
                  </>
                )}
              </div>
              <div className="bg-surface px-5 py-4">
                <dt className="text-[12.5px] font-medium text-muted">Chain integrity</dt>
                <dd
                  className={cn(
                    'mt-1 text-[16px] font-semibold leading-tight',
                    chainTone,
                  )}
                >
                  {chainLabel}
                </dd>
                <p className="mt-1.5 text-[12px] leading-4 text-muted">
                  {post.revisions === 0
                    ? 'Records on the next draft save'
                    : 'Hash links and Ed25519 signatures'}
                </p>
              </div>
              <div className="bg-surface px-5 py-4">
                <dt className="text-[12.5px] font-medium text-muted">Public proof</dt>
                {post.verifyUrl ? (
                  <>
                    <dd className="mt-1 text-[16px] font-semibold leading-tight text-verified">
                      Available
                    </dd>
                    <div className="mt-1.5 flex items-center gap-1">
                      <a
                        href={post.verifyUrl}
                        target="_blank"
                        rel="noreferrer"
                        className="inline-flex items-center gap-1 text-[12.5px] font-medium text-copper underline decoration-copper/25 underline-offset-4 hover:decoration-copper"
                      >
                        View proof
                        <ArrowUpRight size={13} aria-hidden="true" />
                      </a>
                      <Button
                        variant="ghost"
                        size="icon"
                        className="h-7 w-7 text-muted hover:text-text"
                        onClick={() => void copyLink(post.verifyUrl!)}
                        aria-label="Copy verification link"
                        title={copied ? 'Copied' : 'Copy verification link'}
                      >
                        {copied ? (
                          <Check size={14} className="text-verified" aria-hidden="true" />
                        ) : (
                          <Copy size={14} aria-hidden="true" />
                        )}
                      </Button>
                    </div>
                  </>
                ) : (
                  <>
                    <dd className="mt-1 text-[16px] font-semibold leading-tight text-ink">
                      After publishing
                    </dd>
                    <p className="mt-1.5 text-[12px] leading-4 text-muted">
                      History stays private while it is a draft
                    </p>
                  </>
                )}
              </div>
            </dl>

            <div className="border-t border-line bg-surface-2/50 px-5 py-5 sm:px-6">
              <PostDetail
                detail={detail}
                loading={detailLoading}
                error={detailError}
                onRetry={() => setRetryTick((value) => value + 1)}
              />
            </div>
          </section>
        )}

        <p className="mx-auto mt-6 max-w-[64ch] text-center text-[13px] leading-5 text-muted">
          Writing history is process evidence, not proof of authorship. A verified chain means the
          stored signatures check out and the live public post matches the latest fingerprint.
        </p>
      </main>
    </div>
  );
}

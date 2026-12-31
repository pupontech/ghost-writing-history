import { type FormEvent, useState } from 'react';
import { AlertCircle, LockKeyhole, RefreshCw, ShieldCheck } from 'lucide-react';
import { LOGO_URL, SITE_NAME, SITE_TAGLINE } from '../config';
import { Button } from './ui/button';
import { Input } from './ui/input';


export function LoginScreen({
  onSubmit,
  busy,
  error,
}: {
  onSubmit: (token: string) => void;
  busy: boolean;
  error: string | null;
}) {
  const [token, setToken] = useState('');
  const [localError, setLocalError] = useState<string | null>(null);
  const shownError = localError ?? error;

  function handleSubmit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    const trimmed = token.trim();
    if (!trimmed) {
      setLocalError('Enter the admin token to continue.');
      return;
    }
    setLocalError(null);
    onSubmit(trimmed);
  }

  return (
    <div className="flex min-h-svh flex-col bg-paper">
      <div className="mx-auto flex min-h-svh w-full max-w-[1188px] flex-col px-5 py-6 sm:px-6">
        <div className="flex items-center gap-3">
          {LOGO_URL ? (
            <img
              src={LOGO_URL}
              alt=""
              width={44}
              height={44}
              className="h-11 w-11 shrink-0 rounded-full object-cover"
            />
          ) : (
            <span className="grid h-11 w-11 shrink-0 place-items-center rounded-full bg-brand-strong text-on-brand">
              <ShieldCheck size={20} strokeWidth={2} aria-hidden="true" />
            </span>
          )}
          <div className="leading-tight">
            <div className="font-serif text-[18px] font-semibold text-ink">{SITE_NAME}</div>
            <div className="text-[14px] text-muted">{SITE_TAGLINE}</div>
          </div>
        </div>

        <main className="flex flex-1 items-center justify-center py-10">
          <div className="w-full max-w-[440px]">
            <h1 className="font-serif text-[34px] font-semibold leading-[1.12] tracking-[-0.02em] text-ink sm:text-[40px]">
              Writing history register
            </h1>
            <p className="mt-3 max-w-[48ch] text-[16px] leading-7 text-muted">
              Owner sign in for the current draft's writing history.
            </p>

            <form
              onSubmit={handleSubmit}
              className="mt-7 rounded-[20px] border border-line bg-surface p-6 shadow-md"
              noValidate
            >
              <label htmlFor="admin-token" className="block text-[14px] font-medium text-text">
                Admin token
              </label>
              <Input
                id="admin-token"
                name="token"
                type="password"
                value={token}
                onChange={(event) => {
                  setToken(event.target.value);
                  if (localError) setLocalError(null);
                }}
                className="mt-2 h-11"
                placeholder="Paste your dashboard token"
                autoFocus
                autoComplete="off"
                spellCheck={false}
                aria-invalid={Boolean(shownError)}
                aria-describedby={shownError ? 'login-error' : undefined}
                disabled={busy}
              />

              {shownError && (
                <div
                  id="login-error"
                  role="alert"
                  className="mt-4 flex items-start gap-2.5 rounded-[12px] border border-danger/20 bg-danger-bg px-3.5 py-3 text-[13px] leading-5 text-danger"
                >
                  <AlertCircle size={16} className="mt-0.5 shrink-0" aria-hidden="true" />
                  <span>{shownError}</span>
                </div>
              )}

              <Button type="submit" className="mt-5 h-11 w-full" disabled={busy}>
                {busy ? (
                  <>
                    <RefreshCw size={15} className="animate-spin" aria-hidden="true" />
                    Checking token…
                  </>
                ) : (
                  <>
                    <LockKeyhole size={15} aria-hidden="true" />
                    Unlock dashboard
                  </>
                )}
              </Button>

              <p className="mt-4 text-[13px] leading-5 text-muted">
                Stored in this tab only. Change it later by updating the Worker’s{' '}
                <span className="font-medium text-text">ADMIN_TOKEN</span> secret.
              </p>
            </form>
          </div>
        </main>

        <footer className="text-[14px] text-muted">
          Writing history shows when Ghost saved each version. It does not prove who wrote the text.
        </footer>
      </div>
    </div>
  );
}

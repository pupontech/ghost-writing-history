import { useCallback, useEffect, useRef, useState } from 'react';
import { ApiError, fetchOverview, type Overview } from './lib/api';
import { Dashboard } from './components/Dashboard';
import { LoginScreen } from './components/LoginScreen';
import { Skeleton } from './components/ui/skeleton';
import { Button } from './components/ui/button';
import { RefreshCw, ShieldAlert } from 'lucide-react';

const TOKEN_KEY = 'writing-history-token';

function LoadingScreen() {
  return (
    <div className="min-h-svh bg-paper">
      <div className="h-[77px] border-b border-line/80 bg-paper" />
      <div className="mx-auto max-w-[1188px] px-4 py-8 sm:px-6" aria-label="Loading dashboard">
        <Skeleton className="h-9 w-[320px] bg-line" />
        <Skeleton className="mt-3 h-4 w-[460px] max-w-full bg-line/80" />
        <div className="mt-6 grid grid-cols-2 gap-px overflow-hidden rounded-[20px] border border-line bg-line sm:grid-cols-4">
          {Array.from({ length: 4 }).map((_, index) => (
            <div key={index} className="bg-surface px-5 py-4">
              <Skeleton className="h-3.5 w-16" />
              <Skeleton className="mt-2.5 h-6 w-12" />
              <Skeleton className="mt-3 h-3 w-24" />
            </div>
          ))}
        </div>
        <div className="mt-6 overflow-hidden rounded-[20px] border border-line bg-surface">
          <div className="px-6 py-6">
            <Skeleton className="h-4 w-24" />
            <Skeleton className="mt-4 h-7 w-2/3" />
            <Skeleton className="mt-3 h-4 w-1/2" />
          </div>
          <div className="grid grid-cols-2 gap-px border-t border-line bg-line sm:grid-cols-4">
            {Array.from({ length: 4 }).map((_, index) => (
              <div key={index} className="bg-surface px-5 py-4">
                <Skeleton className="h-3.5 w-20" />
                <Skeleton className="mt-2.5 h-5 w-14" />
                <Skeleton className="mt-2 h-3 w-24" />
              </div>
            ))}
          </div>
          <div className="border-t border-line px-6 py-5">
            <Skeleton className="h-4 w-40" />
            <Skeleton className="mt-3 h-24 w-full" />
          </div>
        </div>
      </div>
    </div>
  );
}

function ErrorScreen({ message, onRetry }: { message: string; onRetry: () => void }) {
  return (
    <div className="flex min-h-svh items-center justify-center bg-paper px-5">
      <div className="w-full max-w-[420px] rounded-[20px] border border-line bg-surface p-6 text-center shadow-md">
        <div className="mx-auto grid h-11 w-11 place-items-center rounded-full bg-danger-bg text-danger">
          <ShieldAlert size={20} aria-hidden="true" />
        </div>
        <h1 className="mt-4 font-serif text-[24px] font-semibold text-ink">Couldn’t load the register</h1>
        <p className="mt-2 text-[13.5px] leading-6 text-muted" role="alert">
          {message}
        </p>
        <Button variant="secondary" size="sm" className="mt-5" onClick={onRetry}>
          <RefreshCw size={14} aria-hidden="true" />
          Try again
        </Button>
      </div>
    </div>
  );
}

export default function App() {
  const [token, setToken] = useState(() => {
    try {
      return sessionStorage.getItem(TOKEN_KEY) ?? '';
    } catch {
      return '';
    }
  });
  const [overview, setOverview] = useState<Overview | null>(null);
  const [loading, setLoading] = useState(Boolean(token));
  const [refreshBusy, setRefreshBusy] = useState(false);
  const [loginBusy, setLoginBusy] = useState(false);
  const [authError, setAuthError] = useState<string | null>(null);
  const [loadError, setLoadError] = useState<string | null>(null);
  const tokenRef = useRef(token);

  const clearToken = useCallback((message: string | null) => {
    try {
      sessionStorage.removeItem(TOKEN_KEY);
    } catch {
      // ignore storage failures
    }
    tokenRef.current = '';
    setToken('');
    setOverview(null);
    setLoading(false);
    setAuthError(message);
  }, []);

  const load = useCallback(
    async (nextToken: string, mode: 'initial' | 'login' | 'refresh') => {
      if (mode === 'login') setLoginBusy(true);
      if (mode === 'refresh') setRefreshBusy(true);
      if (mode === 'initial') setLoading(true);
      setLoadError(null);
      try {
        const data = await fetchOverview(nextToken);
        tokenRef.current = nextToken;
        setToken(nextToken);
        setOverview(data);
        setAuthError(null);
        try {
          sessionStorage.setItem(TOKEN_KEY, nextToken);
        } catch {
          // ignore storage failures
        }
      } catch (error) {
        const apiError = error instanceof ApiError ? error : new ApiError(0, 'Something went wrong.');
        if (apiError.status === 401) {
          if (mode === 'refresh') {
            clearToken('Your session expired. Enter the token again.');
          } else if (mode === 'initial') {
            clearToken('That token wasn’t accepted. Check the admin token and try again.');
          } else {
            setOverview(null);
            setAuthError('That token wasn’t accepted. Check the admin token and try again.');
          }
        } else if (apiError.status === 503) {
          setLoadError(apiError.message);
          if (mode !== 'refresh') setAuthError(apiError.message);
        } else {
          setLoadError(apiError.message);
          if (mode === 'login') setAuthError(apiError.message);
        }
      } finally {
        if (mode === 'login') setLoginBusy(false);
        if (mode === 'refresh') setRefreshBusy(false);
        if (mode === 'initial') setLoading(false);
      }
    },
    [clearToken],
  );

  useEffect(() => {
    const saved = tokenRef.current;
    if (saved) void load(saved, 'initial');
  }, [load]);

  const handleLogin = useCallback(
    (nextToken: string) => {
      setAuthError(null);
      void load(nextToken, 'login');
    },
    [load],
  );

  const handleRefresh = useCallback(() => {
    const current = tokenRef.current;
    if (current) void load(current, 'refresh');
  }, [load]);

  const handleSignOut = useCallback(() => {
    clearToken(null);
  }, [clearToken]);

  if (!token) {
    return <LoginScreen onSubmit={handleLogin} busy={loginBusy} error={authError} />;
  }

  if (loading && !overview) return <LoadingScreen />;

  if (!overview) {
    return (
      <ErrorScreen
        message={authError ?? loadError ?? 'The dashboard did not return any data.'}
        onRetry={() => void load(tokenRef.current || token, 'initial')}
      />
    );
  }

  return (
    <Dashboard
      overview={overview}
      token={token}
      refreshing={refreshBusy}
      onRefresh={handleRefresh}
      onSignOut={handleSignOut}
    />
  );
}



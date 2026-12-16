import React from 'react';
import { Button } from '@aiostreams/ui/button';
import type { SessionUser } from '@/lib/api';
import { toast } from 'sonner';
import { useStatus } from '@/context/status';
import { AccountForm } from '@/components/shared/account-form';
import { Credits } from '@/components/shared/credits';

/**
 * Sanitises a `?next=` redirect target. Only same-origin absolute paths are
 * accepted (must start with a single `/`); everything else falls back to
 * the configure page, which starts at your setups. Exported so the router's login `beforeLoad` can honour the
 * same value when a session already exists (otherwise a Stremio-style deeplink
 * → /login → already-logged-in flow loses `next`).
 */
export function safeNext(raw: string | null | undefined): string {
  if (!raw) return '/stremio/configure';
  try {
    const decoded = decodeURIComponent(raw);
    // Browsers normalise `\` to `/`, so `/\host` is protocol-relative too.
    if (
      decoded.startsWith('/') &&
      !decoded.startsWith('//') &&
      !decoded.startsWith('/\\')
    ) {
      return decoded;
    }
  } catch {
    // ignore
  }
  return '/stremio/configure';
}

/** Login failures arriving as `?error=`, including every OIDC refusal reason. */
const LOGIN_ERRORS: Record<string, { title: string; description?: string }> = {
  forbidden: {
    title: 'Your account does not have admin access.',
    description: 'Sign in with an admin account to continue.',
  },
  oidc_disabled: { title: 'SSO login is not enabled on this instance.' },
  oidc_not_configured: {
    title: 'SSO is not fully configured.',
    description: 'The instance owner needs to set the issuer and client ID.',
  },
  oidc_discovery_failed: {
    title: 'Could not reach the SSO provider.',
    description: 'It may be down or the issuer URL may be wrong.',
  },
  oidc_state_invalid: {
    title: 'That login attempt expired.',
    description: 'Please try signing in again.',
  },
  oidc_denied: {
    title: 'The SSO provider denied the login request.',
  },
  oidc_exchange_failed: {
    title: 'The SSO provider rejected the login.',
    description: 'Check the client ID, secret, and redirect URI.',
  },
  oidc_claims_invalid: {
    title: 'The SSO provider did not return the expected user details.',
    description: 'Check the configured username claim.',
  },
  oidc_username_conflict: {
    title: 'That SSO username collides with a local account.',
    description: 'The instance owner needs to set an SSO username prefix.',
  },
  oidc_no_permissions: {
    title: 'Your account is not mapped to any permissions.',
    description: 'Ask the instance owner to map one of your groups.',
  },
};

const link = 'text-[--brand] hover:underline';

/** Where Paladin starts for someone who is not signed in. */
export function LoginPage() {
  const { status } = useStatus();
  const [joining, setJoining] = React.useState(false);

  const params = new URLSearchParams(window.location.search);

  const initialError = React.useRef(params.get('error')).current;

  const settings = status?.settings;
  const name = settings?.addonName || 'Paladin';
  const oidc = settings?.oidc;
  const localLoginEnabled = oidc?.localLoginEnabled !== false;
  const ssoStartUrl = `/api/v1/auth/oidc/start?next=${encodeURIComponent(
    safeNext(params.get('next'))
  )}`;

  React.useEffect(() => {
    const entry = initialError ? LOGIN_ERRORS[initialError] : undefined;
    if (entry) {
      toast.error(entry.title, { description: entry.description });
      params.delete('error');
      const search = params.toString();
      window.history.replaceState(
        null,
        '',
        search ? `?${search}` : window.location.pathname
      );
    }
  }, []);

  // `?local=1` is the documented recovery path. Skipping when the navigation
  // carried an error stops a refused user bouncing back to the provider forever.
  React.useEffect(() => {
    if (!oidc?.enabled || !oidc.autoRedirect) return;
    if (params.has('local') || initialError) return;
    // Here by itself, and free to go on without an account.
    if (!settings?.protected && !params.has('next')) return;
    window.location.assign(ssoStartUrl);
  }, [oidc?.enabled, oidc?.autoRedirect]);

  const enter = (user: SessionUser) => {
    const next = safeNext(params.get('next'));
    // The dashboard is the owner's.
    window.location.href =
      !user.isAdmin && next.startsWith('/dashboard')
        ? '/stremio/configure'
        : next;
  };

  return (
    <main className="flex min-h-screen flex-col items-center px-6 py-10">
      <div className="my-auto w-full max-w-sm">
        <img
          src="/logo.png"
          alt=""
          className="-ml-1 h-14 w-14 object-contain"
        />
        <h1 className="mt-6 text-3xl font-medium tracking-tight text-white">
          {joining ? 'Create an account' : `Sign in to ${name}`}
        </h1>
        {joining && (
          <p className="mt-2 text-sm text-[--muted]">
            All your setups behind one username and password.
          </p>
        )}

        <div className="mt-8 space-y-4">
          {oidc?.enabled && (
            // Navigation rather than fetch: this 302s cross-origin, and the
            // state cookie has to be set by a document request.
            <Button
              intent={localLoginEnabled ? 'gray-outline' : 'white'}
              size="lg"
              className="w-full text-base"
              onClick={() => window.location.assign(ssoStartUrl)}
            >
              {oidc.buttonLabel}
            </Button>
          )}
          {oidc?.enabled && localLoginEnabled && (
            <div className="flex items-center gap-3">
              <span className="h-px flex-1 bg-[--border]" />
              <span className="text-xs text-[--muted]">or</span>
              <span className="h-px flex-1 bg-[--border]" />
            </div>
          )}
          {localLoginEnabled && (
            <AccountForm
              key={String(joining)}
              isNew={joining}
              autoFocus
              onDone={enter}
            >
              {(busy) => (
                <Button
                  type="submit"
                  intent="white"
                  size="lg"
                  className="order-last mt-2 w-full text-base"
                  loading={busy}
                >
                  {joining ? 'Create account' : 'Sign in'}
                </Button>
              )}
            </AccountForm>
          )}
        </div>

        {(settings?.signUp || !settings?.protected) && (
          <div className="mt-8 space-y-2 border-t border-[--border] pt-6 text-sm text-[--muted]">
            {settings?.signUp && localLoginEnabled && (
              <p>
                {joining ? 'Have an account?' : 'New here?'}{' '}
                <button
                  type="button"
                  className={link}
                  onClick={() => setJoining(!joining)}
                >
                  {joining ? 'Sign in' : 'Create an account'}
                </button>
              </p>
            )}
            {!settings?.protected && (
              <p>
                No account?{' '}
                <a href="/stremio/configure?guest=id" className={link}>
                  Use a user ID
                </a>{' '}
                or{' '}
                <a href="/stremio/configure?guest=new" className={link}>
                  start without one
                </a>
              </p>
            )}
          </div>
        )}
        {settings?.customHtml && (
          <div
            className="mt-6 text-sm text-[--muted] [&_a:hover]:underline [&_a]:text-[--brand]"
            dangerouslySetInnerHTML={{ __html: settings.customHtml }}
          />
        )}
      </div>
      <footer className="mt-10 text-center">
        <Credits />
      </footer>
    </main>
  );
}

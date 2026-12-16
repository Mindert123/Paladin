import { useId, useState, type ComponentProps } from 'react';
import { CheckIcon } from 'lucide-react';
import { Button } from '@aiostreams/ui/button';
import { PasswordInput } from '@aiostreams/ui/password-input';
import { TextInput } from '@aiostreams/ui/text-input';
import { api } from '@/lib/api';

export type KeyVerdict =
  | { ok: true; posters?: string[]; lines?: { from: string; to: string }[] }
  | { ok: false; error: string };

/** Accounts with one key that they can be asked about. */
const ACCOUNTS = [
  ...['realdebrid', 'alldebrid', 'premiumize', 'debridlink', 'torbox'],
];
export const canVerify = (service: string | null, field: string) =>
  field === 'apiKey' && ACCOUNTS.includes(service ?? '');

/** A key of a service the server knows how to ask. */
export const verifyWith =
  (service: string, extra?: Record<string, string | undefined>) =>
  (key: string) =>
    api<KeyVerdict>('POST /keys/verify', { body: { service, key, ...extra } });

type Props = Omit<
  ComponentProps<typeof PasswordInput>,
  'value' | 'help' | 'error'
> & {
  value: string | null | undefined;
  help?: React.ReactNode;
  verify: (value: string) => Promise<KeyVerdict>;
  /** What else the check depends on: another value, and it has to run again. */
  scope?: string;
  /** Shown as it is typed, for an address. */
  plain?: boolean;
  /** Can be checked without a value. */
  optional?: boolean;
};

/** A field for a key, with a button that checks whether it works. */
export function KeyField({
  value: given,
  help,
  verify,
  scope = '',
  plain,
  optional,
  disabled,
  ...props
}: Props) {
  // The server sends null for a default it doesn't have.
  const value = given ?? '';
  const id = useId();
  const [busy, setBusy] = useState(false);
  const [result, setResult] = useState<{ for: string; verdict: KeyVerdict }>();
  const now = JSON.stringify([value, scope]);
  // It says nothing about a key that changed since.
  const verdict = result?.for === now ? result.verdict : undefined;

  const run = async () => {
    setBusy(true);
    const verdict = await verify(value.trim()).catch((error): KeyVerdict => ({
      ok: false,
      error: error instanceof Error ? error.message : String(error),
    }));
    setResult({ for: now, verdict });
    setBusy(false);
  };

  const field = {
    autoComplete: 'new-password',
    ...props,
    disabled,
    value,
    fieldLabelClass: 'pr-24',
    'aria-describedby': `${id}-help ${id}-result`,
  } as const;

  return (
    <div className="space-y-1">
      <div className="relative flex items-end gap-2">
        <div className="min-w-0 flex-1">
          {plain ? <TextInput {...field} /> : <PasswordInput {...field} />}
        </div>
        <Button
          type="button"
          intent="gray-outline"
          loading={busy}
          disabled={disabled || (!optional && !value.trim())}
          onClick={run}
        >
          Verify
        </Button>
        {verdict?.ok && (
          <span className="absolute right-0 top-0 flex items-center gap-1 rounded-full border border-emerald-500/50 bg-emerald-500/10 px-2 py-0.5 text-xs font-medium text-emerald-400">
            <CheckIcon aria-hidden className="h-3.5 w-3.5" />
            Verified
          </span>
        )}
      </div>
      {help && (
        <div id={`${id}-help`} className="text-sm text-[--muted]">
          {help}
        </div>
      )}
      <div id={`${id}-result`} role="status">
        {verdict?.ok && <span className="sr-only">Verified. </span>}
        {verdict?.ok && verdict.lines && (
          <div className="pt-2">
            <p className="text-sm text-gray-300">
              Does this sound natural? If not, try another model.
            </p>
            <ul className="mt-2 divide-y divide-[--border] rounded-lg bg-gray-950 px-3">
              {verdict.lines.map(({ from, to }) => (
                <li key={from} className="whitespace-pre-line py-2 text-sm">
                  <span className="block text-white">{to}</span>
                  <span className="block text-xs text-[--muted]">{from}</span>
                </li>
              ))}
            </ul>
          </div>
        )}
        {verdict && !verdict.ok && (
          <p className="break-words text-sm text-red-400">{verdict.error}</p>
        )}
        {verdict?.ok && verdict.posters && (
          <div className="pt-2">
            <p className="text-sm text-gray-300">
              This is how your posters will look:
            </p>
            <div className="mt-2 flex gap-2">
              {verdict.posters.map((url) => (
                <img
                  key={url}
                  src={url}
                  alt="Example poster"
                  referrerPolicy="no-referrer"
                  className="aspect-[2/3] w-28 min-w-0 rounded-md bg-gray-800 object-cover"
                />
              ))}
            </div>
          </div>
        )}
      </div>
    </div>
  );
}

import { useState, type ReactNode } from 'react';
import {
  CheckIcon,
  MinusIcon,
  PlusIcon,
  ShieldAlertIcon,
  UsersIcon,
} from 'lucide-react';
import { toast } from 'sonner';
import type { StatusResponse, UserData } from '@aiostreams/core';
import { Alert } from '@aiostreams/ui/alert';
import { Button } from '@aiostreams/ui/button';
import { Combobox } from '@aiostreams/ui/combobox';
import { cn } from '@aiostreams/ui/core/styling';
import { useStatus } from '@/context/status';
import { hasWork, useUserData } from '@/context/userData';
import { POPULAR_ACCOUNTS } from '@/lib/services';
import {
  ACCOUNT_NOTES,
  PICTURES,
  WAYS,
  accountsFor,
  activeAccounts,
  addonsFor,
  answersFrom,
  applyAnswers,
  credentialInputs,
  indexerOption,
  isDirect,
  subtitleOption,
  waysWithoutAccount,
  type Answers,
  type Notes,
} from '@/lib/guided-setup';
import type { ServiceId } from '../../../../../core/src/utils/constants';
import MarkdownLite from '../markdown-lite';
import { ServiceLogo } from '../service-logo';
import TemplateOption from '../template-option';
import { SetupFooter, SetupShell } from './setup-shell';
import { TemplateCredentialInputsStep } from './steps/credential-inputs';

type Settings = StatusResponse['settings'];
type StepId =
  'ways' | 'accounts' | 'keys' | 'addons' | 'subtitles' | 'picture' | 'review';

const APPS = [
  { id: 'nuvio', name: 'Nuvio' },
  { id: 'stremio', name: 'Stremio' },
] as const;

const scroll = 'flex-1 min-h-0 overflow-y-auto p-1 -m-1';

function ProsCons({ pros, cons }: Notes) {
  const list = (items: string[], good: boolean) => (
    <ul className="space-y-1">
      {items.map((item) => (
        <li key={item} className="flex gap-2">
          {good ? (
            <PlusIcon
              aria-hidden
              className="mt-0.5 h-3.5 w-3.5 shrink-0 text-emerald-400"
            />
          ) : (
            <MinusIcon
              aria-hidden
              className="mt-0.5 h-3.5 w-3.5 shrink-0 text-amber-400"
            />
          )}
          <span>
            <span className="sr-only">{good ? 'Benefit: ' : 'Downside: '}</span>
            {item}
          </span>
        </li>
      ))}
    </ul>
  );
  return (
    <div className="mt-3 grid gap-x-6 gap-y-1 text-xs leading-5 text-gray-300 sm:grid-cols-2">
      {list(pros, true)}
      {list(cons, false)}
    </div>
  );
}

/** A card that is a checkbox, or a radio button when it has a group. */
function Pick({
  selected,
  onSelect,
  group,
  icon,
  title,
  tag,
  children,
}: {
  selected: boolean;
  onSelect: () => void;
  group?: string;
  icon?: ReactNode;
  title: string;
  tag?: string;
  children?: ReactNode;
}) {
  return (
    <label
      className={cn(
        'relative flex cursor-pointer items-start gap-3 rounded-xl border p-4 transition-colors',
        'has-[:focus-visible]:ring-2 has-[:focus-visible]:ring-brand-500',
        selected
          ? 'border-brand-500/70 bg-brand-500/10'
          : 'border-gray-700/70 bg-gray-800/40 hover:border-gray-600 hover:bg-gray-800/70'
      )}
    >
      <input
        type={group ? 'radio' : 'checkbox'}
        name={group}
        checked={selected}
        onChange={onSelect}
        aria-label={title}
        className="sr-only"
      />
      <span
        aria-hidden
        className={cn(
          'mt-0.5 flex h-5 w-5 shrink-0 items-center justify-center border transition-colors',
          group ? 'rounded-full' : 'rounded',
          selected
            ? 'border-brand-500 bg-brand-500 text-gray-950'
            : 'border-gray-600'
        )}
      >
        {selected && <CheckIcon className="h-3.5 w-3.5" />}
      </span>
      {icon}
      <div className="min-w-0 flex-1">
        <div className="flex flex-wrap items-center gap-2">
          <span className="text-sm font-medium text-white">{title}</span>
          {tag && (
            <span className="rounded bg-brand-500/20 px-1.5 py-1 text-[11px] font-medium leading-none text-[--brand]">
              {tag}
            </span>
          )}
        </div>
        {children}
      </div>
    </label>
  );
}

const Line = ({ children }: { children: ReactNode }) => (
  <p className="mt-1 text-sm text-[--muted]">{children}</p>
);

// It opens under the card, often out of sight. Outside the component, so it
// runs once and not on every render.
const reveal = (el: HTMLElement | null) =>
  el?.scrollIntoView({ block: 'nearest' });

/** What plain torrents show to others, and how to avoid it. */
function AddressWarning() {
  return (
    <div
      ref={reveal}
      role="note"
      className="rounded-xl border border-amber-500/40 bg-amber-500/[0.07] p-4 text-sm text-gray-300"
    >
      <p className="flex items-center gap-2 font-medium text-white">
        <ShieldAlertIcon className="h-4 w-4 shrink-0 text-amber-400" />
        Torrents show your IP address to everyone
      </p>
      <p className="mt-2">
        Anyone sharing the same file can see it, and you upload to them while
        you watch. Rights holders collect these addresses, and some countries
        act on it more than others. In Germany it often ends in a letter from a
        lawyer with a bill of hundreds of euros.
      </p>
      <p className="mt-3 font-medium text-white">How to avoid it</p>
      <ul className="mt-1 list-disc space-y-1 pl-5">
        <li>
          Use debrid or Usenet instead. Then you only connect to your own
          provider.
        </li>
        <li>
          Or use a VPN that allows torrents, on the device you watch on. A VPN
          on your computer does not protect your TV.
        </li>
        <li>
          Turn on its kill switch, so nothing slips out when the VPN drops. Not
          every TV app has one. Many Android devices have their own: Always-on
          VPN, with Block connections without VPN.
        </li>
      </ul>
      <p className="mt-3 text-[--muted]">
        A VPN hides your address. It does not change what you are allowed to
        download where you live.
      </p>
    </div>
  );
}

function Accounts({
  answers,
  set,
  settings,
}: {
  answers: Answers;
  set: (change: Partial<Answers>) => void;
  settings: Settings;
}) {
  const [expanded, setExpanded] = useState<string[]>([]);
  const toggle = (id: ServiceId) =>
    set({
      accounts: answers.accounts.includes(id)
        ? answers.accounts.filter((other) => other !== id)
        : [...answers.accounts, id],
    });
  const covered =
    answers.ways.includes('debrid') && answers.accounts.includes('torbox');

  return (
    <div className={cn(scroll, 'space-y-6')}>
      {WAYS.filter((way) => answers.ways.includes(way.id)).map((way) => {
        const all = accountsFor(way.id, answers.ways, settings);
        const shown = expanded.includes(way.id)
          ? all
          : all.filter(
              (id) =>
                POPULAR_ACCOUNTS.includes(id) || answers.accounts.includes(id)
            );
        const more = all.length - shown.length;
        return (
          <section key={way.id} className="space-y-2">
            <h3 className="text-sm font-medium text-white">{way.title}</h3>
            {way.id === 'usenet' && covered && (
              <p className="text-sm text-[--muted]">
                Your TorBox account can do this too, with its Pro plan. Pick
                another one here if you have a different plan.
              </p>
            )}
            {way.id === 'torrents' && (
              <Pick
                selected={answers.direct}
                onSelect={() => set({ direct: !answers.direct })}
                icon={
                  <UsersIcon className="h-8 w-8 shrink-0 p-1 text-gray-400" />
                }
                title="Straight in the app"
                tag="No account"
              >
                <Line>
                  Your app downloads from other people itself, if it can play
                  torrents. Use a VPN on that device.
                </Line>
              </Pick>
            )}
            {shown.map((id) => {
              const service = settings.services[id]!;
              const notes = ACCOUNT_NOTES[id];
              return (
                <Pick
                  key={id}
                  selected={answers.accounts.includes(id)}
                  onSelect={() => toggle(id)}
                  icon={
                    <ServiceLogo
                      serviceId={id}
                      shortName={service.shortName}
                      className="h-8 w-8"
                    />
                  }
                  title={service.name}
                >
                  {service.signUpText && (
                    <MarkdownLite className="mt-1 text-sm text-[--muted]">
                      {service.signUpText}
                    </MarkdownLite>
                  )}
                  {notes && <ProsCons {...notes} />}
                </Pick>
              );
            })}
            {more > 0 && (
              <Button
                size="sm"
                intent="gray-subtle"
                onClick={() => setExpanded((prev) => [...prev, way.id])}
              >
                See {more} more
              </Button>
            )}
          </section>
        );
      })}
    </div>
  );
}

export function GuidedSetup({
  answers: saved,
  onAnswersChange,
  onBack,
  onDone,
}: {
  /** Null until the first answer. */
  answers: Answers | null;
  onAnswersChange: (answers: Answers) => void;
  onBack: () => void;
  onDone: (app: Answers['app']) => void;
}) {
  const { status } = useStatus();
  const { userData, setUserData, uuid } = useUserData();
  const [step, setStep] = useState<StepId>('ways');
  if (!status) return null;

  const { settings } = status;
  const answers = saved ?? answersFrom(userData, settings);
  const set = (change: Partial<Answers>) =>
    onAnswersChange({ ...answers, ...change });

  const inputs = credentialInputs(answers, settings, userData);
  const values = Object.fromEntries(
    inputs.map((input) => [
      input.key,
      answers.credentials[input.key] ?? input.value,
    ])
  );
  const missing = inputs.filter(
    (input) => input.required && !values[input.key].trim()
  ).length;
  const without = waysWithoutAccount(answers, settings);
  const addons = addonsFor(answers, settings);
  const indexer = indexerOption(answers, settings);
  const languages = subtitleOption(settings);
  const direct = isDirect(answers);
  const searches =
    addons.some((addon) => addon.selected) ||
    (!!indexer &&
      (!!answers.indexer.url ||
        userData.presets.some((p) => p.type === 'newznab' && p.enabled)));

  const steps: { id: StepId; label: string }[] = [
    { id: 'ways', label: 'How you stream' },
    { id: 'accounts', label: 'Accounts' },
    ...(inputs.length > 0 ? [{ id: 'keys' as const, label: 'Keys' }] : []),
    { id: 'addons', label: 'Addons' },
    ...(languages ? [{ id: 'subtitles' as const, label: 'Subtitles' }] : []),
    { id: 'picture', label: 'Picture and app' },
    { id: 'review', label: 'Review' },
  ];
  const at = steps.findIndex((s) => s.id === step);
  const wayTitle = (id: string) => WAYS.find((way) => way.id === id)!.title;

  const finish = () => {
    setUserData((prev: UserData) =>
      applyAnswers(prev, answers, settings, !hasWork(prev))
    );
    toast.success(
      uuid
        ? 'Your setup is ready. Press Save to keep it.'
        : 'Your setup is ready. Choose a password to get your install link.'
    );
    onDone(answers.app);
  };

  const summary: Partial<Record<StepId, string[]>> = {
    ways: WAYS.filter((way) => answers.ways.includes(way.id)).map(
      (way) => way.title
    ),
    accounts: [
      ...activeAccounts(answers, settings).map(
        (id) => settings.services[id]!.name
      ),
      ...(direct ? ['Straight in the app'] : []),
    ],
    addons: [
      ...addons.filter((addon) => addon.selected).map((addon) => addon.name),
      ...(indexer && answers.indexer.url ? ['Usenet indexer'] : []),
    ],
    subtitles: answers.subtitles.map(
      (code) => languages?.options?.find((o) => o.value === code)?.label ?? code
    ),
    picture: [
      PICTURES.find((p) => p.id === answers.picture)!.title,
      APPS.find((app) => app.id === answers.app)!.name,
    ],
  };

  const pages: Record<
    StepId,
    {
      title: string;
      description: string;
      body: () => ReactNode;
      /** Why there is no going on yet. */
      blocked?: string;
    }
  > = {
    ways: {
      title: 'How do you want to stream?',
      description:
        'Pick one or more. Not sure? Debrid is the easiest place to start.',
      blocked: answers.ways.length === 0 ? 'Pick at least one' : undefined,
      body: () =>
        WAYS.map((way) => {
          const selected = answers.ways.includes(way.id);
          return (
            <div key={way.id} className="space-y-3">
              <Pick
                selected={selected}
                onSelect={() =>
                  set({
                    ways: selected
                      ? answers.ways.filter((id) => id !== way.id)
                      : [...answers.ways, way.id],
                    ...(way.id === 'torrents' ? { direct: !selected } : {}),
                  })
                }
                title={way.title}
                tag={way.recommended ? 'Easiest' : undefined}
              >
                <Line>{way.description}</Line>
                <ProsCons pros={way.pros} cons={way.cons} />
              </Pick>
              {way.id === 'torrents' && selected && <AddressWarning />}
            </div>
          );
        }),
    },
    accounts: {
      title: 'Which accounts do you have?',
      description:
        'One is enough to start. No account yet? Open a sign-up link and come back, your answers stay here.',
      blocked:
        without.length > 0
          ? `Pick something for ${without.map(wayTitle).join(' and ')}`
          : undefined,
      body: () => <Accounts answers={answers} set={set} settings={settings} />,
    },
    keys: {
      title: 'Connect your accounts',
      description:
        'A key lets Paladin use your account. The text under each field says where to find it.',
      blocked:
        missing > 0
          ? `${missing} required field${missing === 1 ? '' : 's'} left`
          : undefined,
      body: () => (
        <TemplateCredentialInputsStep
          inputs={inputs}
          inputValues={values}
          onInputValuesChange={(update) =>
            set({
              credentials: {
                ...answers.credentials,
                ...(typeof update === 'function' ? update(values) : update),
              },
            })
          }
          status={status}
        />
      ),
    },
    addons: {
      title: 'Where should Paladin look?',
      description:
        'Addons search for films and series. With more of them you find more, but searching takes a little longer.',
      body: () => (
        <>
          {addons.map((addon) => (
            <Pick
              key={addon.type}
              selected={addon.selected}
              onSelect={() =>
                set({
                  addons: { ...answers.addons, [addon.type]: !addon.selected },
                })
              }
              title={addon.name}
            >
              <Line>{addon.description}</Line>
            </Pick>
          ))}
          {indexer && (
            <div className="space-y-3 rounded-xl border border-gray-700/70 bg-gray-800/40 p-4">
              <div>
                <h3 className="text-sm font-medium text-white">
                  Your Usenet indexer
                </h3>
                <Line>
                  Your provider has the files, an indexer knows where they are.
                  Without one, Usenet finds nothing. You can add more later
                  under Addons.
                </Line>
              </div>
              <TemplateOption
                option={indexer}
                value={answers.indexer}
                onChange={(value) => set({ indexer: value ?? {} })}
              />
            </div>
          )}
          {!searches && (
            <Alert
              intent="warning"
              title="Nothing to search with yet"
              description="Without an addon or indexer there will be no streams. You can go on and add one later under Addons."
            />
          )}
        </>
      ),
    },
    subtitles: {
      title: 'Which subtitles do you want?',
      description: 'They come from OpenSubtitles. You need no account for it.',
      body: () => (
        <>
          <Combobox
            label="Languages"
            help="Leave it empty if you do not want subtitles."
            multiple
            placeholder="Choose a language"
            emptyMessage="No such language"
            value={answers.subtitles}
            onValueChange={(subtitles) => set({ subtitles })}
            options={(languages?.options ?? []).map((o) => ({
              value: String(o.value),
              label: o.label,
              textValue: o.label,
            }))}
          />
          <Alert
            intent="info"
            title="Nothing in your language?"
            description="Paladin can translate subtitles with your own AI account. Turn that on later under Streams, Subtitles."
          />
        </>
      ),
    },
    picture: {
      title: 'What suits your screen and internet?',
      description:
        'If films keep stopping to load, choose a lower one. You can change this later under Filters.',
      body: () => (
        <>
          {PICTURES.map((picture) => (
            <Pick
              key={picture.id}
              group="guided-picture"
              selected={answers.picture === picture.id}
              onSelect={() => set({ picture: picture.id })}
              title={picture.title}
            >
              <Line>{picture.description}</Line>
            </Pick>
          ))}
          <h3 className="pt-3 text-sm font-medium text-white">
            Which app do you use?
          </h3>
          <div className="grid gap-3 sm:grid-cols-2">
            {APPS.map((app) => (
              <Pick
                key={app.id}
                group="guided-app"
                selected={answers.app === app.id}
                onSelect={() => set({ app: app.id })}
                title={app.name}
              />
            ))}
          </div>
        </>
      ),
    },
    review: {
      title: 'Is this right?',
      description: uuid
        ? 'Nothing is saved until you press Save.'
        : 'After this you choose a password and get your install link.',
      body: () => (
        <>
          <ul className="divide-y divide-[--border] overflow-hidden rounded-xl bg-gray-950">
            {steps.map(({ id, label }) => {
              const items = summary[id];
              if (!items) return null;
              return (
                <li
                  key={id}
                  className="flex items-start gap-4 px-4 py-3 text-sm"
                >
                  <span className="w-28 shrink-0 text-[--muted]">{label}</span>
                  <span className="min-w-0 flex-1 text-white">
                    {items.join(', ') || 'None'}
                  </span>
                  <button
                    type="button"
                    onClick={() => setStep(id)}
                    aria-label={`Change ${label}`}
                    className="shrink-0 text-[--brand] hover:underline"
                  >
                    Change
                  </button>
                </li>
              );
            })}
          </ul>
          {direct && (
            <Alert
              intent="warning"
              title="Your IP address will be visible"
              description="Plain torrents are marked P2P and come last in the list. Before you play one, turn on a VPN with a kill switch on the device you watch on."
            />
          )}
        </>
      ),
    },
  };
  const page = pages[step];
  const ownScroll = step === 'accounts' || step === 'keys';

  return (
    <SetupShell
      steps={steps}
      current={step}
      title={page.title}
      description={page.description}
      footer={
        <SetupFooter
          onBack={at > 0 ? () => setStep(steps[at - 1].id) : onBack}
          primary={
            <div className="flex items-center gap-3">
              {page.blocked && (
                <span className="text-right text-xs text-[--muted]">
                  {page.blocked}
                </span>
              )}
              <Button
                intent="primary"
                disabled={!!page.blocked}
                onClick={
                  step === 'review' ? finish : () => setStep(steps[at + 1].id)
                }
              >
                {step === 'review' ? 'Finish' : 'Continue'}
              </Button>
            </div>
          }
        />
      }
    >
      {ownScroll ? (
        page.body()
      ) : (
        <div className={cn(scroll, 'space-y-3')}>{page.body()}</div>
      )}
    </SetupShell>
  );
}

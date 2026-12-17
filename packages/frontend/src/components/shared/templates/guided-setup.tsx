import { useMemo, useState, type ReactNode } from 'react';
import { MinusIcon, PlusIcon, ShieldAlertIcon, UsersIcon } from 'lucide-react';
import { toast } from 'sonner';
import type { StatusResponse, UserData } from '@aiostreams/core';
import { Alert } from '@aiostreams/ui/alert';
import { Button } from '@aiostreams/ui/button';
import { Combobox } from '@aiostreams/ui/combobox';
import { Select } from '@aiostreams/ui/select';
import { Switch } from '@aiostreams/ui/switch';
import { cn } from '@aiostreams/ui/core/styling';
import { useStatus } from '@/context/status';
import { hasWork, useUserData } from '@/context/userData';
import { aiMissing } from '@/lib/ai-services';
import { POPULAR_ACCOUNTS } from '@/lib/services';
import {
  ACCOUNT_NOTES,
  PICTURES,
  POSTERS,
  WAYS,
  accountsFor,
  activeAccounts,
  addonsFor,
  aiLanguages,
  answersFrom,
  applyAnswers,
  credentialInputs,
  indexerOption,
  isDirect,
  subtitleOption,
  usesAi,
  waysWithoutAccount,
  withAnimeLists,
  withLayout,
  type Answers,
  type Notes,
} from '@/lib/guided-setup';
import {
  ANIME_DETAILS,
  ANIME_LISTS,
} from '../../../../../core/src/utils/anime-sources';
import type { ServiceId } from '../../../../../core/src/utils/constants';
import { HOME_LANGUAGES } from '../../../../../core/src/utils/home-names';
import { nuvioCatalogs } from '../../../../../core/src/utils/nuvio';
import MarkdownLite from '../markdown-lite';
import { Pick } from '../pick';
import {
  CreateConfigForm,
  LoginDetails,
} from '@/components/shared/create-config';
import { useSave } from '@/context/save';
import { useSession } from '@/context/session';
import { AiFields } from '@/components/shared/ai-fields';
import { KeyField, verifyWith } from '../key-field';
import { withAnyLayout, type AnyLayout } from '@/lib/saved-layouts';
import { LayoutPicker } from '../../menu/nuvio/layout-picker';
import { LAYOUTS } from '../../menu/nuvio/layouts';
import { useHasTmdb } from '../../menu/nuvio/catalog-metas';
import { NuvioPreview } from '../../menu/nuvio/preview';
import { ServiceLogo } from '../service-logo';
import TemplateOption from '../template-option';
import { SetupFooter, SetupShell } from './setup-shell';
import { TemplateCredentialInputsStep } from './steps/credential-inputs';

type Settings = StatusResponse['settings'];
type StepId =
  | 'login'
  | 'ways'
  | 'accounts'
  | 'keys'
  | 'titles'
  | 'addons'
  | 'subtitles'
  | 'picture'
  | 'posters'
  | 'layout'
  | 'review';

const APPS = [
  { id: 'nuvio', name: 'Nuvio' },
  { id: 'stremio', name: 'Stremio' },
] as const;

const KeyLink = ({ href, name }: { href: string; name: string }) => (
  <a
    href={href}
    target="_blank"
    rel="noopener noreferrer"
    className="text-[--brand] hover:underline"
  >
    Get a key from {name}
  </a>
);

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

/** Subtitles made by an AI service, when there are none to find. */
function Translate({
  answers,
  set,
  settings,
}: {
  answers: Answers;
  set: (change: Partial<Answers>) => void;
  settings: Settings;
}) {
  const { ai } = answers;
  const into = aiLanguages(answers, settings);
  return (
    <div className="space-y-4 rounded-xl border border-gray-700/70 bg-gray-800/40 p-4">
      <Switch
        side="right"
        label="Translate with AI when there are none"
        help={
          into.length
            ? `Makes ${into.join(', ')} subtitles from another language. You use your own account with an AI service, which may charge you for it, or an AI on your own computer.`
            : answers.subtitles.length
              ? 'Not possible for the languages you picked.'
              : 'Pick a language first.'
        }
        disabled={!into.length}
        value={ai.on && into.length > 0}
        onValueChange={(on) => set({ ai: { ...ai, on } })}
      />
      {ai.on && into.length > 0 && (
        <AiFields
          value={ai}
          onChange={(account) => set({ ai: { ...ai, ...account } })}
          language={into[0]}
        />
      )}
    </div>
  );
}

/** Posters with ratings on them. */
function Posters({
  poster,
  onChange,
}: {
  poster: Answers['poster'];
  onChange: (poster: Answers['poster']) => void;
}) {
  return (
    <>
      <Pick
        group="guided-poster"
        selected={poster.service === 'none'}
        onSelect={() => onChange({ service: 'none', key: '' })}
        title="Normal posters"
      >
        <Line>Nothing to set up.</Line>
      </Pick>
      <Pick
        group="guided-poster"
        selected={poster.service === 'paladin'}
        onSelect={() => onChange({ service: 'paladin', key: 'none needed' })}
        title="Covers by Paladin"
      >
        <Line>
          With the logo, genre, rating and year on them. No key needed.
        </Line>
      </Pick>
      {poster.service === 'custom' && (
        <Pick
          group="guided-poster"
          selected
          onSelect={() => {}}
          title="Your own address"
        >
          <Line>As it is set on the Services page.</Line>
        </Pick>
      )}
      {POSTERS.map(({ id, title, description, keys }) => {
        const selected = poster.service === id;
        return (
          <div key={id} className="space-y-3">
            <Pick
              group="guided-poster"
              selected={selected}
              onSelect={() => onChange({ service: id, key: '' })}
              title={title}
            >
              <Line>{description}</Line>
            </Pick>
            {selected && (
              <div className="px-1 pb-2">
                <KeyField
                  label={`${title} API key`}
                  value={poster.key}
                  onValueChange={(key) => onChange({ service: id, key })}
                  verify={verifyWith(id)}
                  help={<KeyLink href={keys} name={title} />}
                />
              </div>
            )}
          </div>
        );
      })}
    </>
  );
}

/** The language of titles, and anime with the sites it comes from. */
function Titles({
  answers,
  set,
  hasTmdb,
}: {
  answers: Answers;
  set: (change: Partial<Answers>) => void;
  hasTmdb: boolean;
}) {
  const { anime, language } = answers;
  const change = (next: Partial<Answers['anime']>) =>
    set({ anime: { ...anime, ...next } });
  return (
    <>
      <Select
        label="Language"
        help="Of titles, descriptions and episodes, where there is a translation. The rest stays in English."
        options={HOME_LANGUAGES}
        value={language}
        onValueChange={(next) => next && set({ language: next })}
      />
      {language !== 'en' && !hasTmdb && (
        <KeyField
          label="TMDB API key"
          value={answers.tmdbKey}
          onValueChange={(tmdbKey) => set({ tmdbKey })}
          verify={verifyWith('tmdbApiKey')}
          help={
            <>
              The translations come from TMDB, which is free. Without a key,
              titles stay in English.{' '}
              <KeyLink
                href="https://www.themoviedb.org/settings/api"
                name="TMDB"
              />
            </>
          }
        />
      )}
      <h3 className="pt-3 text-sm font-medium text-white">
        Do you watch anime?
      </h3>
      <div className="grid gap-3 sm:grid-cols-2">
        {[true, false].map((on) => (
          <Pick
            key={String(on)}
            group="guided-anime"
            selected={anime.on === on}
            onSelect={() => change({ on })}
            title={on ? 'Yes' : 'No'}
          />
        ))}
      </div>
      {anime.on && (
        <>
          <h3 className="pt-3 text-sm font-medium text-white">
            Whose lists do you want on your home screen?
          </h3>
          {ANIME_LISTS.map(({ id, name, description }) => {
            const selected = anime.lists.includes(id);
            return (
              <Pick
                key={id}
                selected={selected}
                onSelect={() =>
                  change({
                    lists: selected
                      ? anime.lists.filter((other) => other !== id)
                      : [...anime.lists, id],
                  })
                }
                title={name}
              >
                <Line>{description}</Line>
              </Pick>
            );
          })}
          <div className="space-y-4 pt-3">
            <Select
              label="Posters and descriptions of anime from"
              help="These sites write in English. A description in your own language goes first when there is one."
              options={ANIME_DETAILS.map(({ id, name }) => ({
                value: id,
                label: name,
              }))}
              value={anime.details}
              onValueChange={(next) =>
                change({ details: next as typeof anime.details })
              }
            />
            {anime.details === 'mal' && (
              <KeyField
                label="MyAnimeList client ID"
                value={anime.malClientId}
                onValueChange={(malClientId) => change({ malClientId })}
                verify={verifyWith('myanimelist')}
                help={
                  <KeyLink
                    href="https://myanimelist.net/apiconfig"
                    name="MyAnimeList"
                  />
                }
              />
            )}
          </div>
        </>
      )}
    </>
  );
}

const LOGIN_FORM = 'guided-login';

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
  const { userData, setUserData, uuid, password } = useUserData();
  const { user } = useSession();
  const { saveFirst, loading: saving } = useSave();
  const hasTmdb = useHasTmdb();
  // Stays in the list once the login exists.
  const [isNew] = useState(!uuid);
  const [named] = useState(!!user);
  const [creating, setCreating] = useState(false);
  const [step, setStep] = useState<StepId>(isNew ? 'login' : 'ways');
  const [previewing, setPreviewing] = useState(false);
  const layout: AnyLayout | undefined =
    saved?.mine ?? LAYOUTS.find((l) => l.id === saved?.layout);
  const region = saved?.region;
  const language = saved?.language;
  const home = useMemo(
    () =>
      status && saved && layout && region
        ? withAnimeLists(
            withAnyLayout(userData, layout, region, status.settings, {
              language,
            }).data,
            saved,
            status.settings
          )
        : undefined,
    [language, layout, region, saved, status, userData]
  );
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
  const hasLayout = !!userData.nuvioCollections?.length;
  const searches =
    addons.some((addon) => addon.selected) ||
    (!!indexer &&
      (!!answers.indexer.url ||
        userData.presets.some((p) => p.type === 'newznab' && p.enabled)));

  const steps: { id: StepId; label: string }[] = [
    ...(isNew
      ? [{ id: 'login' as const, label: named ? 'Name' : 'Your account' }]
      : []),
    { id: 'ways', label: 'How you stream' },
    { id: 'accounts', label: 'Accounts' },
    ...(inputs.length > 0 ? [{ id: 'keys' as const, label: 'Keys' }] : []),
    { id: 'titles', label: 'Language and anime' },
    { id: 'addons', label: 'Addons' },
    ...(languages ? [{ id: 'subtitles' as const, label: 'Subtitles' }] : []),
    { id: 'picture', label: 'Picture and app' },
    { id: 'posters', label: 'Posters' },
    // Stremio has no folders.
    ...(answers.app === 'nuvio'
      ? [{ id: 'layout' as const, label: 'Home layout' }]
      : []),
    { id: 'review', label: 'Review' },
  ];
  const at = steps.findIndex((s) => s.id === step);
  const wayTitle = (id: string) => WAYS.find((way) => way.id === id)!.title;

  // Nothing to lose yet, so it can be saved without another look. The accounts
  // may come from the defaults for new setups.
  const first = !hasWork({ ...userData, services: [] });
  const finish = async () => {
    const ready = applyAnswers(userData, answers, settings, first);
    const next =
      answers.mine && answers.app === 'nuvio'
        ? withAnimeLists(
            withAnyLayout(ready, answers.mine, answers.region, settings, {
              language: answers.language,
            }).data,
            answers,
            settings
          )
        : ready;
    if (first) {
      if (!(await saveFirst(next))) return;
      toast.success('Your setup is saved and ready to install.');
    } else {
      setUserData(() => next);
      toast.success('Your setup is ready. Press Save to keep it.');
    }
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
    titles: [
      HOME_LANGUAGES.find((l) => l.value === answers.language)?.label ??
        answers.language,
      ...(answers.anime.on
        ? [
            'anime',
            ...ANIME_LISTS.filter((l) =>
              answers.anime.lists.includes(l.id)
            ).map((l) => `lists of ${l.name}`),
            ...(answers.anime.details === 'tmdb'
              ? []
              : [
                  `details from ${ANIME_DETAILS.find((d) => d.id === answers.anime.details)?.name}`,
                ]),
          ]
        : ['no anime']),
    ],
    addons: [
      ...addons.filter((addon) => addon.selected).map((addon) => addon.name),
      ...(indexer && answers.indexer.url ? ['Usenet indexer'] : []),
    ],
    subtitles: [
      ...answers.subtitles.map(
        (code) =>
          languages?.options?.find((o) => o.value === code)?.label ?? code
      ),
      ...(usesAi(answers, settings) ? ['translated with AI if needed'] : []),
    ],
    picture: [
      PICTURES.find((p) => p.id === answers.picture)!.title,
      APPS.find((app) => app.id === answers.app)!.name,
    ],
    posters: [
      POSTERS.find((p) => p.id === answers.poster.service)?.title ??
        (answers.poster.service === 'custom'
          ? 'Your own address'
          : answers.poster.service === 'paladin'
            ? 'Covers by Paladin'
            : 'Normal posters'),
    ],
    layout: [layout?.name ?? (hasLayout ? 'As it is now' : 'Not now')],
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
    login: !uuid
      ? {
          ...(user
            ? {
                title: 'What is this setup for?',
                description:
                  'Such as a language, a person or a TV, so you can tell your setups apart.',
              }
            : settings.signUp
              ? {
                  title: 'First, create your account',
                  description:
                    'Sign in with it on any device to change your setup later, or to make another one. Keep the password in a password manager or a note: nobody can look it up for you.',
                }
              : {
                  title: 'First, choose a password',
                  description:
                    'You get a user ID with it. Together they are your login, to change your setup later.',
                }),
          body: () => (
            <CreateConfigForm
              id={LOGIN_FORM}
              onBusy={setCreating}
              // With an account there is nothing more to write down.
              onCreated={() => {
                if (user || settings.signUp) setStep('ways');
              }}
            />
          ),
        }
      : user
        ? {
            title: `You are signed in as ${user.username}`,
            description:
              'Your setup is in your account. Sign in on any device to change it.',
            body: () => null,
          }
        : {
            title: 'Save these two',
            description:
              'With your user ID and password you can change your setup later, from any device. Neither can be recovered, so keep them in a password manager or a note.',
            body: () => <LoginDetails uuid={uuid} password={password} />,
          },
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
    titles: {
      title: 'Which language, and do you watch anime?',
      description:
        'For the pages of films and series, and for your home screen.',
      blocked:
        answers.anime.on &&
        answers.anime.details === 'mal' &&
        !answers.anime.malClientId.trim()
          ? 'Enter a client ID, or choose another site'
          : undefined,
      body: () => <Titles answers={answers} set={set} hasTmdb={hasTmdb} />,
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
      blocked:
        usesAi(answers, settings) && aiMissing(answers.ai)
          ? `Enter ${aiMissing(answers.ai)}, or turn translation off`
          : undefined,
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
          <Translate answers={answers} set={set} settings={settings} />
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
    posters: {
      title: 'Want ratings on your posters?',
      description:
        'Optional. They show in catalogs from your addons. Folders Nuvio fills by itself, such as those of streaming services, keep normal posters.',
      blocked:
        answers.poster.service !== 'none' && !answers.poster.key.trim()
          ? 'Enter a key, or pick normal posters'
          : undefined,
      body: () => (
        <Posters
          poster={answers.poster}
          onChange={(poster) => set({ poster })}
        />
      ),
    },
    layout: {
      title: 'What should your home screen look like?',
      description: hasLayout
        ? 'Optional. A layout replaces the one you have now.'
        : 'Optional. Pick one to start from, and change it later under Home Layout.',
      body: () => (
        <>
          <LayoutPicker
            value={layout}
            region={answers.region}
            onChange={(next) =>
              set(
                LAYOUTS.some(({ id }) => id === next.id)
                  ? { layout: next.id, mine: undefined }
                  : { mine: next, layout: undefined }
              )
            }
            onRegion={(next) => set({ region: next })}
            language={answers.language}
            onLanguage={(next) => set({ language: next })}
            ai={answers.ai}
            onAi={(account) => set({ ai: { ...answers.ai, ...account } })}
          >
            <Pick
              group="home-layout"
              selected={!layout}
              onSelect={() => set({ layout: undefined, mine: undefined })}
              title={hasLayout ? 'Keep what I have' : 'Not now'}
            />
          </LayoutPicker>
          {previewing && home && (
            <NuvioPreview config={home} onClose={() => setPreviewing(false)} />
          )}
        </>
      ),
    },
    review: {
      title: 'Is this right?',
      description: first
        ? 'Finish saves it and takes you to the install page.'
        : 'Nothing is saved until you press Save.',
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
              {step === 'layout' && home && (
                <Button
                  intent="gray-outline"
                  onClick={() => setPreviewing(true)}
                >
                  Preview
                </Button>
              )}
              {page.blocked && (
                <span className="text-right text-xs text-[--muted]">
                  {page.blocked}
                </span>
              )}
              {step === 'login' && !uuid ? (
                <Button
                  key="create"
                  intent="primary"
                  type="submit"
                  form={LOGIN_FORM}
                  loading={creating}
                >
                  Create
                </Button>
              ) : (
                <Button
                  key="next"
                  intent="primary"
                  disabled={!!page.blocked}
                  loading={saving}
                  onClick={
                    step === 'review' ? finish : () => setStep(steps[at + 1].id)
                  }
                >
                  {step === 'review' ? 'Finish' : 'Continue'}
                </Button>
              )}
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

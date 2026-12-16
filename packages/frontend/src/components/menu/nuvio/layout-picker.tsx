import { useRef, useState, type ReactNode } from 'react';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import type { AiLayout, SavedHomeLayout } from '@aiostreams/core';
import { Button, IconButton } from '@aiostreams/ui/button';
import { Select } from '@aiostreams/ui/select';
import {
  ConfirmationDialog,
  useConfirmationDialog,
} from '@aiostreams/ui/shared/confirmation-dialog';
import { Textarea } from '@aiostreams/ui/textarea';
import { LuSparkles, LuTrash2 } from 'react-icons/lu';
import { toast } from 'sonner';
import { useSession } from '@/context/session';
import { aiMissing, type AiAccount } from '@/lib/ai-services';
import { deleteHomeLayout, makeAiLayout } from '@/lib/api';
import { homeLayoutsQuery } from '@/lib/queries';
import type { AnyLayout } from '@/lib/saved-layouts';
import { isCollection } from '../../../../../core/src/utils/nuvio';
import { HOME_LANGUAGES } from '../../../../../core/src/utils/home-names';
import { AiFields } from '../../shared/ai-fields';
import { Pick } from '../../shared/pick';
import { nuvioFolderArt } from '../../../../../core/src/utils/nuvio-services';
import { useHasTmdb } from './catalog-metas';
import { LAYOUTS, madeLayout, type Layout, type MadeLayout } from './layouts';
import { REGION_OPTIONS } from './service-picker';

const COVERS = 5;

/** The first covers of a layout, a few from each of its rows. */
const coversOf = (layout: Layout, region: string, language: string) => {
  const rows = layout.rows(region);
  const each = Math.ceil(COVERS / Math.max(rows.length, 1));
  return rows
    .flatMap((row) => row.folders.slice(0, each))
    .slice(0, COVERS)
    .flatMap((folder) => nuvioFolderArt(folder, language).coverImageUrl ?? []);
};

/** What the names and titles on the home screen are in. */
export function LanguageSelect({
  value,
  onChange,
}: {
  value: string | undefined;
  onChange: (language: string) => void;
}) {
  const hasTmdb = useHasTmdb();
  return (
    <Select
      label="Language"
      help={
        hasTmdb
          ? 'Of the names of rows and folders, and of the titles in them, where TMDB has them.'
          : 'Of the names of rows and folders. The titles in them follow once you add a TMDB key on the Services page.'
      }
      options={HOME_LANGUAGES}
      value={value ?? 'en'}
      onValueChange={(next) => next && onChange(next)}
    />
  );
}

const plural = (count: number, what: string) =>
  `${count} ${what}${count === 1 ? '' : 's'}`;

function Covers({ urls }: { urls: string[] }) {
  return (
    <div className="mt-3 grid grid-cols-5 gap-1.5">
      {urls.map((url) => (
        <img
          key={url}
          src={url}
          alt=""
          loading="lazy"
          className="aspect-video w-full rounded object-cover"
        />
      ))}
    </div>
  );
}

/** The home screens someone saved. */
function Mine({
  layouts,
  value,
  onChange,
  language,
}: {
  layouts: SavedHomeLayout[];
  value: string | undefined;
  onChange: (layout: SavedHomeLayout) => void;
  language: string;
}) {
  const queryClient = useQueryClient();
  const [leaving, setLeaving] = useState<SavedHomeLayout | null>(null);
  const remove = useMutation({
    mutationFn: (id: string) => deleteHomeLayout(id),
    onSuccess: () => toast.success('The layout is deleted'),
    onError: (error) => toast.error(error.message),
    onSettled: () => queryClient.invalidateQueries(homeLayoutsQuery),
  });
  const confirm = useConfirmationDialog({
    title: `Delete ${leaving?.name ?? ''}`,
    description: 'Setups that use this layout keep their home screen.',
    actionText: 'Delete',
    actionIntent: 'alert',
    onConfirm: () => leaving && remove.mutate(leaving.id),
  });
  return (
    <>
      {layouts.map((saved) => {
        const { entries } = saved.layout;
        const collections = entries.filter(isCollection);
        const covers = collections
          .flatMap((c) => c.folders)
          .flatMap((f) => nuvioFolderArt(f, language).coverImageUrl ?? []);
        return (
          <div key={saved.id} className="relative">
            <Pick
              group="home-layout"
              selected={value === saved.id}
              onSelect={() => onChange(saved)}
              title={saved.name}
            >
              <p className="mt-1 text-sm text-[--muted]">
                {plural(entries.length - collections.length, 'catalog')} and{' '}
                {plural(collections.length, 'collection')}
              </p>
              {covers.length > 0 && (
                <Covers urls={[...new Set(covers)].slice(0, COVERS)} />
              )}
            </Pick>
            <IconButton
              size="sm"
              intent="gray-subtle"
              className="absolute right-3 top-3"
              icon={<LuTrash2 />}
              aria-label={`Delete ${saved.name}`}
              onClick={() => {
                setLeaving(saved);
                confirm.open();
              }}
            />
          </div>
        );
      })}
      <ConfirmationDialog {...confirm} />
    </>
  );
}

/** Asks what someone likes, and has their AI service make a home screen of it. */
function Make({
  ai,
  onAi,
  made,
  onMade,
  region,
  language,
}: {
  ai: AiAccount;
  onAi: (ai: AiAccount) => void;
  made: MadeLayout | undefined;
  onMade: (layout: MadeLayout) => void;
  region: string;
  language: string;
}) {
  const [open, setOpen] = useState(!!made);
  const [wish, setWish] = useState('');
  // Stays in sight while someone fills it in.
  const [asking] = useState(() => !!aiMissing(ai));
  const missing = aiMissing(ai);
  const make = useMutation({
    mutationFn: (before?: AiLayout) => {
      const serviceOf = ({ key, ...rest }: Omit<AiAccount, 'backup'>) => ({
        ...rest,
        apiKey: key.trim() || undefined,
      });
      const { backup, ...first } = ai;
      return makeAiLayout({
        service: {
          ...serviceOf(first),
          ...(backup && !aiMissing(backup) && { backup: serviceOf(backup) }),
        },
        wish: wish.trim(),
        before,
        language,
        region,
      });
    },
    onSuccess: (made) => {
      onMade(madeLayout(made));
      setWish('');
    },
  });
  if (!open)
    return (
      <section className="flex flex-wrap items-center justify-between gap-3 rounded-xl border border-[--border] p-4">
        <div className="min-w-0 flex-[1_1_16rem]">
          <h3 className="text-sm font-medium text-white">
            Want AI to make one for you?
          </h3>
          <p className="text-sm text-[--muted]">
            Say what you like to watch, and get a home screen to match.
          </p>
        </div>
        <Button
          size="sm"
          intent="gray-outline"
          leftIcon={<LuSparkles />}
          onClick={() => setOpen(true)}
        >
          Yes, make one
        </Button>
      </section>
    );
  return (
    <section className="space-y-3 rounded-xl border border-[--border] p-4">
      <Textarea
        label={
          made ? 'What should be different?' : 'What do you like to watch?'
        }
        placeholder={
          made
            ? 'More comedies, and put the series on top'
            : 'Nordic crime series, 90s action with Bruce Willis, and something for the kids. No horror.'
        }
        size="sm"
        autoFocus={!made}
        maxLength={1000}
        value={wish}
        onValueChange={setWish}
        error={make.error?.message}
      />
      {asking && (!made || make.isError) && (
        <AiFields value={ai} onChange={onAi} example={false} />
      )}
      <p className="text-sm text-[--muted]">
        It uses your own AI account, the same one that translates subtitles. It
        gets what you write here, your country and your language.
      </p>
      <div className="flex flex-wrap items-center gap-2">
        <Button
          size="sm"
          intent="white"
          leftIcon={<LuSparkles />}
          loading={make.isPending}
          disabled={!wish.trim() || !!missing}
          onClick={() => make.mutate(made?.made)}
        >
          {made ? 'Change it' : 'Make a layout'}
        </Button>
        {made && (
          <Button
            size="sm"
            intent="gray-outline"
            disabled={!wish.trim() || !!missing || make.isPending}
            onClick={() => make.mutate(undefined)}
          >
            Make another
          </Button>
        )}
        <p aria-live="polite" className="text-xs text-[--muted]">
          {make.isPending
            ? 'This can take up to a minute.'
            : missing && wish.trim()
              ? `Enter ${missing} first.`
              : ''}
        </p>
      </div>
    </section>
  );
}

/** Home screens to pick one of: someone's own, and the ready-made ones. */
export function LayoutPicker({
  value,
  region,
  onChange,
  onRegion,
  language,
  onLanguage,
  ai,
  onAi,
  children,
}: {
  value: AnyLayout | undefined;
  region: string;
  onChange: (layout: AnyLayout) => void;
  onRegion: (region: string) => void;
  language: string;
  onLanguage: (language: string) => void;
  ai: AiAccount;
  onAi: (ai: AiAccount) => void;
  /** Choices that come before them. */
  children?: ReactNode;
}) {
  const { user } = useSession();
  const mine = useQuery({ ...homeLayoutsQuery, enabled: !!user }).data ?? [];
  const [made, setMade] = useState(() =>
    value && 'made' in value ? (value as MadeLayout) : undefined
  );
  const result = useRef<HTMLDivElement>(null);
  const ready = (layout: Layout) => (
    <Pick
      key={layout.id}
      group="home-layout"
      selected={value?.id === layout.id}
      onSelect={() => onChange(layout)}
      title={layout.name}
    >
      <p className="mt-1 text-sm text-[--muted]">{layout.description}</p>
      <Covers urls={coversOf(layout, region, language)} />
    </Pick>
  );
  return (
    <div className="space-y-3">
      <div className="grid gap-3 sm:grid-cols-2">
        <Select
          label="Your country"
          help="Decides which streaming services you get, and what they show."
          options={REGION_OPTIONS}
          value={region}
          onValueChange={(next) => next && onRegion(next)}
        />
        <LanguageSelect value={language} onChange={onLanguage} />
      </div>
      {children}
      <Make
        ai={ai}
        onAi={onAi}
        made={made}
        onMade={(layout) => {
          setMade(layout);
          onChange(layout);
          // On a phone it would come in below what is in sight.
          setTimeout(() =>
            result.current?.scrollIntoView({ block: 'nearest' })
          );
        }}
        region={region}
        language={language}
      />
      {made && <div ref={result}>{ready(made)}</div>}
      {mine.length > 0 && (
        <>
          <h3 className="pt-2 text-sm font-medium text-white">Yours</h3>
          <Mine
            layouts={mine}
            value={value?.id}
            onChange={onChange}
            language={language}
          />
          <h3 className="pt-2 text-sm font-medium text-white">Ready-made</h3>
        </>
      )}
      {LAYOUTS.map(ready)}
    </div>
  );
}

import React from 'react';
import { toast } from 'sonner';
import type { NuvioBadgePack } from '@aiostreams/core';
import { Button, IconButton } from '@aiostreams/ui/button';
import { cn } from '@aiostreams/ui/core/styling';
import { StaticTabs } from '@aiostreams/ui/tabs';
import { TextInput } from '@aiostreams/ui/text-input';
import { Textarea } from '@aiostreams/ui/textarea';
import { FiPlus } from 'react-icons/fi';
import { LuCopy, LuDownload, LuPlay, LuTrash2 } from 'react-icons/lu';
import { useUserData } from '@/context/userData';
import { SettingsCard } from '../../shared/settings-card';
import {
  matchNuvioBadges,
  NUVIO_BADGE_STYLES,
  nuvioBadgePreset,
  readNuvioBadges,
  toNuvioBadgeJson,
} from '../../../../../core/src/utils/nuvio-badges';
import { newId } from '../nuvio/collection-editor';
import { copy, NuvioLink, useBaseUrl } from '../nuvio/nuvio-link';
import { BadgeDialog } from './badge-dialog';
import { BadgeList, GroupList, MAX_BADGES } from './badge-groups';
import { BadgeImage } from './badge-image';

type Style = NuvioBadgePack['style'];

const MAX_PACKS = 10;

const SAMPLES = [
  {
    name: '4K movie',
    size: '58.2 GB',
    file: 'Example.Movie.2026.2160p.UHD.BluRay.REMUX.DV.HDR10+.HEVC.TrueHD.7.1.Atmos-GROUP.mkv',
  },
  {
    name: 'Series episode',
    size: '3.4 GB',
    file: 'Example.Show.S01E02.1080p.NF.WEB-DL.DDP5.1.Atmos.H.264-GROUP.mkv',
  },
  {
    name: '1080p Blu-ray',
    size: '12.7 GB',
    file: 'Example.Movie.1999.1080p.BluRay.DTS-HD.MA.5.1.x264-GROUP.mkv',
  },
];

const PRESET = nuvioBadgePreset();
/** The badges shown next to a set's name. */
const SHOWCASE = [
  '4K',
  'Remux',
  'WEB-DL',
  'HDR10+',
  'Dolby Vision',
  '7.1',
  'HEVC',
  'Netflix',
].flatMap((name) => PRESET.badges.find((b) => b.name === name) ?? []);

const styleName = (style: Style) =>
  NUVIO_BADGE_STYLES.find((s) => s.id === style)?.name ?? 'Badges';

const newPack = (style: Style): NuvioBadgePack => ({
  id: newId(),
  name: styleName(style),
  style,
  ...nuvioBadgePreset(),
});

/** The bare file, of a page that shows one. */
const rawUrl = (url: string) =>
  url
    .trim()
    .replace(
      /^https?:\/\/github\.com\/([^/]+\/[^/]+)\/(?:blob|raw)\//i,
      'https://raw.githubusercontent.com/$1/'
    )
    .replace(
      /^https?:\/\/gist\.github\.com\/([^/]+\/[^/?#]+)\/?$/i,
      'https://gist.githubusercontent.com/$1/raw'
    );

function Preview({
  pack,
  sample,
  onSample,
}: {
  pack: NuvioBadgePack;
  sample: string;
  onSample: (file: string) => void;
}) {
  const [own, setOwn] = React.useState(false);
  const badges = matchNuvioBadges(pack, sample);
  const example = own ? undefined : SAMPLES.find((s) => s.file === sample);
  const choices = [...SAMPLES, { name: 'My file name', file: undefined }];
  return (
    <SettingsCard title="Live preview">
      <div className="flex flex-wrap gap-2">
        {choices.map(({ name, file }) => {
          const current = file ? example?.name === name : own;
          return (
            <Button
              key={name}
              size="sm"
              rounded
              intent={current ? 'primary-subtle' : 'gray-outline'}
              aria-pressed={current}
              onClick={() => {
                setOwn(!file);
                if (file) onSample(file);
              }}
            >
              {name}
            </Button>
          );
        })}
      </div>
      {own && (
        <TextInput
          aria-label="File name"
          placeholder="Paste the file name of a stream"
          value={sample}
          onValueChange={onSample}
        />
      )}
      <div className="flex gap-4 overflow-hidden rounded-xl border border-[--border] bg-black p-3">
        <div className="hidden h-[5.25rem] w-36 shrink-0 items-center justify-center rounded-lg bg-gradient-to-br from-gray-700 to-gray-900 text-white/50 sm:flex">
          <LuPlay className="h-7 w-7" />
        </div>
        <div className="min-w-0 flex-1 space-y-1.5">
          <div className="flex justify-between gap-3 text-sm">
            <p className="font-semibold text-white">Stream</p>
            <p className="text-[--muted]">{example?.size}</p>
          </div>
          <p className="truncate font-mono text-xs text-[--muted]">
            {sample || 'No file name'}
          </p>
          <div className="flex min-h-8 items-center gap-1.5 overflow-x-auto pt-1 [scrollbar-width:none]">
            {badges.map((badge) => (
              <BadgeImage key={badge.id} badge={badge} pack={pack} />
            ))}
          </div>
        </div>
      </div>
      <p className="text-xs text-[--muted]">
        {badges.length === 1 ? '1 badge' : `${badges.length} badges`}
      </p>
    </SettingsCard>
  );
}

function Sets({
  current,
  onPick,
}: {
  current: Style | undefined;
  onPick: (style: Style) => void;
}) {
  return (
    <div
      role="radiogroup"
      aria-label="Badge sets"
      className="-m-4 divide-y divide-[--border] overflow-hidden rounded-xl"
    >
      {NUVIO_BADGE_STYLES.map(({ id, name, description }) => {
        const chosen = id === current;
        return (
          <button
            key={id}
            type="button"
            role="radio"
            aria-checked={chosen}
            aria-label={name}
            onClick={() => onPick(id)}
            className={cn(
              'flex w-full flex-wrap items-center gap-x-4 gap-y-2 px-4 py-3 text-left outline-none hover:bg-[--subtle] focus-visible:bg-[--subtle]',
              chosen && 'bg-[--subtle]'
            )}
          >
            <span
              className={cn(
                'flex h-4 w-4 shrink-0 items-center justify-center rounded-full border-2',
                chosen ? 'border-brand-400' : 'border-gray-500'
              )}
            >
              {chosen && (
                <span className="h-1.5 w-1.5 rounded-full bg-brand-400" />
              )}
            </span>
            <span className="min-w-0 flex-1 sm:w-36 sm:flex-none">
              <span className="block text-sm font-semibold text-white">
                {name}
              </span>
              <span className="block text-xs text-[--muted]">
                {description}
              </span>
            </span>
            <span className="flex w-full min-w-0 gap-1.5 overflow-hidden rounded-lg bg-black px-3 py-2 sm:w-auto sm:flex-1">
              {SHOWCASE.map((badge) => (
                <BadgeImage key={badge.id} badge={badge} pack={{ style: id }} />
              ))}
            </span>
          </button>
        );
      })}
    </div>
  );
}

function Advanced({
  pack,
  full,
  onImport,
}: {
  pack: NuvioBadgePack;
  /** There is no room for another pack. */
  full: boolean;
  onImport: (
    name: string,
    read: Pick<NuvioBadgePack, 'badges' | 'groups'>
  ) => void;
}) {
  const baseUrl = useBaseUrl();
  const [address, setAddress] = React.useState('');
  const [pasted, setPasted] = React.useState('');
  const [loading, setLoading] = React.useState(false);
  const json = JSON.stringify(toNuvioBadgeJson(pack, baseUrl), null, 2);

  const read = (text: string, name: string) => {
    try {
      const found = readNuvioBadges(JSON.parse(text));
      if (found) onImport(name, found);
      else toast.error('There are no badges in that.');
      return !!found;
    } catch {
      toast.error('That is not JSON.');
      return false;
    }
  };
  const load = async () => {
    setLoading(true);
    try {
      const url = rawUrl(address);
      const response = await fetch(url);
      if (!response.ok) throw new Error(`HTTP ${response.status}`);
      const file = /([^/]+)\.json$/i.exec(new URL(url).pathname)?.[1];
      if (read(await response.text(), file ?? 'Imported')) setAddress('');
    } catch {
      // Many sites let only their own pages read a file.
      toast.error(
        'Could not read that address from here. Open it yourself, and paste its text below.'
      );
    } finally {
      setLoading(false);
    }
  };
  const download = () => {
    const link = document.createElement('a');
    link.href = URL.createObjectURL(
      new Blob([json], { type: 'application/json' })
    );
    link.download = `${pack.name || 'badges'}.json`;
    link.click();
    URL.revokeObjectURL(link.href);
  };
  return (
    <div className="space-y-6">
      <form
        className="flex items-end gap-2"
        onSubmit={(e) => {
          e.preventDefault();
          void load();
        }}
      >
        <TextInput
          label="Import a pack from an address"
          placeholder="https://raw.githubusercontent.com/…/badges.json"
          value={address}
          onValueChange={setAddress}
        />
        <Button
          type="submit"
          intent="white"
          loading={loading}
          disabled={full || !/^https?:\/\/\S+$/i.test(address.trim())}
        >
          Import
        </Button>
      </form>
      <div className="space-y-2">
        <Textarea
          label="Or paste its JSON"
          placeholder='{ "filters": […], "groups": […] }'
          className="font-mono text-sm"
          spellCheck={false}
          value={pasted}
          onValueChange={setPasted}
        />
        <Button
          size="sm"
          intent="gray-outline"
          disabled={full || !pasted.trim()}
          onClick={() => {
            if (read(pasted, 'Imported')) setPasted('');
          }}
        >
          Add as a new pack
        </Button>
      </div>
      <div className="space-y-2">
        <Textarea
          label="This pack as JSON"
          className="font-mono text-sm"
          size="lg"
          readOnly
          value={json}
        />
        <div className="flex gap-2">
          <Button
            size="sm"
            intent="gray-outline"
            leftIcon={<LuCopy />}
            onClick={() => void copy(json, 'JSON')}
          >
            Copy
          </Button>
          <Button
            size="sm"
            intent="gray-outline"
            leftIcon={<LuDownload />}
            onClick={download}
          >
            Download
          </Button>
        </div>
      </div>
    </div>
  );
}

function PackList({
  packs,
  current,
  onChoose,
  onDelete,
}: {
  packs: NuvioBadgePack[];
  current: string;
  onChoose: (id: string) => void;
  onDelete: (id: string) => void;
}) {
  if (!packs.length) return <p className="text-sm text-[--muted]">None yet.</p>;
  return (
    <ul className="space-y-2">
      {packs.map(({ id, name, badges }) => (
        <li
          key={id}
          className={cn(
            'flex items-center gap-1 rounded-lg border pr-1',
            id === current ? 'border-brand-400' : 'border-[--border]'
          )}
        >
          <button
            type="button"
            aria-pressed={id === current}
            onClick={() => onChoose(id)}
            className="min-w-0 flex-1 truncate rounded-lg px-3 py-2.5 text-left text-sm outline-none focus-visible:ring-2 focus-visible:ring-white"
          >
            {name || 'No name'}{' '}
            <span className="text-[--muted]">
              {badges.filter((b) => !b.off).length} badges
            </span>
          </button>
          <IconButton
            size="sm"
            intent="alert-subtle"
            icon={<LuTrash2 />}
            aria-label={`Delete ${name}`}
            onClick={() => onDelete(id)}
          />
        </li>
      ))}
    </ul>
  );
}

const TABS = ['Badges', 'Groups', 'Advanced'] as const;

export function Badges() {
  const { userData, setUserData } = useUserData();
  const packs = userData.nuvioBadgePacks ?? [];
  const [chosenId, setChosenId] = React.useState<string | null>(null);
  const [tab, setTab] = React.useState<(typeof TABS)[number]>('Badges');
  const [editing, setEditing] = React.useState<string | null>(null);
  const [sample, setSample] = React.useState(SAMPLES[0].file);
  // What shows until there is a pack; the first change makes it one.
  const [draft] = React.useState(() => newPack('frost'));
  const saved = packs.find((p) => p.id === chosenId) ?? packs[0];
  const pack = saved ?? draft;
  const full = packs.length >= MAX_PACKS;

  const write = (next: NuvioBadgePack[]) =>
    setUserData((prev) => ({
      ...prev,
      nuvioBadgePacks: next.length ? next : undefined,
    }));
  const change = (patch: Partial<NuvioBadgePack>) =>
    write(
      saved
        ? packs.map((p) => (p.id === saved.id ? { ...p, ...patch } : p))
        : [{ ...draft, ...patch }]
    );
  const add = (next: NuvioBadgePack) => {
    write([...packs, next]);
    setChosenId(next.id);
  };
  const pickStyle = (style: Style) =>
    change({
      style,
      // Follows the set until it gets a name of its own.
      ...(pack.name === styleName(pack.style) && { name: styleName(style) }),
    });

  const badge = pack.badges.find((b) => b.id === editing);
  const duplicate = () => {
    if (!badge || pack.badges.length >= MAX_BADGES) return;
    const id = newId();
    const name = `${badge.name.slice(0, 55)} copy`;
    change({
      badges: pack.badges.flatMap((b) =>
        b === badge ? [b, { ...b, id, name }] : [b]
      ),
    });
    setEditing(id);
  };

  return (
    <div className="grid items-start gap-6 xl:grid-cols-[minmax(0,1fr)_22rem]">
      <div className="min-w-0 space-y-6">
        <div className="z-10 -mx-1 bg-[--background] px-1 md:sticky md:top-[4.5rem] md:pb-2 md:pt-2">
          <Preview pack={pack} sample={sample} onSample={setSample} />
        </div>
        {/* A set draws badges; ready-made images have nothing to draw. */}
        {pack.badges.some((b) => !b.imageUrl) && (
          <SettingsCard
            title="Badge sets"
            description="How the badges of this pack look. You can change each badge below."
          >
            <Sets current={saved?.style} onPick={pickStyle} />
          </SettingsCard>
        )}
        <SettingsCard id="nuvioBadgePacks" title="Edit the pack">
          <StaticTabs
            aria-label="Edit the pack"
            className="w-fit rounded-lg border border-[--border] px-1"
            triggerClass="h-8 rounded-md px-3"
            items={TABS.map((name) => ({
              name,
              isCurrent: name === tab,
              onClick: () => setTab(name),
            }))}
          />
          {tab === 'Badges' ? (
            <BadgeList
              key={pack.id}
              pack={pack}
              onChange={change}
              onEdit={setEditing}
            />
          ) : tab === 'Groups' ? (
            <GroupList key={pack.id} pack={pack} onChange={change} />
          ) : (
            <Advanced
              pack={pack}
              full={full}
              onImport={(name, read) => {
                add({
                  id: newId(),
                  name: name.slice(0, 60),
                  style: 'solid',
                  ...read,
                });
                setTab('Badges');
                toast.success(`Added ${read.badges.length} badges`);
              }}
            />
          )}
        </SettingsCard>
      </div>

      <div className="min-w-0 space-y-6">
        <SettingsCard title="Put it in Nuvio">
          {saved ? (
            <>
              <TextInput
                label="Pack name"
                value={saved.name}
                maxLength={60}
                error={saved.name ? undefined : 'Enter a name'}
                onValueChange={(name) => change({ name })}
              />
              <NuvioLink
                path={`badges/${saved.id}.json`}
                fields={['nuvioBadgePacks']}
                ready={saved.badges.some((b) => !b.off)}
              >
                <ul className="list-disc space-y-1.5 pl-5 text-sm text-[--muted]">
                  <li>
                    <b className="text-white">On TV:</b> open Settings, Layout,
                    Fusion badge URLs.
                  </li>
                  <li>
                    <b className="text-white">On a phone:</b> open Settings,
                    Streams, and look for the badge URLs.
                  </li>
                  <li>
                    Paste the link and import it. Nuvio doesn’t follow later
                    changes: save here, then update it there.
                  </li>
                </ul>
              </NuvioLink>
            </>
          ) : (
            <p className="text-sm text-[--muted]">
              Pick a badge set to make your first pack.
            </p>
          )}
        </SettingsCard>
        <SettingsCard
          title="Your packs"
          description="Each has its own link. Nuvio holds up to three."
          action={
            <Button
              size="sm"
              intent="gray-outline"
              leftIcon={<FiPlus />}
              disabled={full}
              onClick={() => add(newPack('frost'))}
            >
              New pack
            </Button>
          }
        >
          <PackList
            packs={packs}
            current={pack.id}
            onChoose={setChosenId}
            onDelete={(id) => write(packs.filter((p) => p.id !== id))}
          />
        </SettingsCard>
      </div>

      <BadgeDialog
        badge={badge}
        pack={pack}
        sample={sample}
        onChange={(patch) =>
          change({
            badges: pack.badges.map((b) =>
              b === badge ? { ...b, ...patch } : b
            ),
          })
        }
        onDuplicate={duplicate}
        onDelete={() => {
          change({ badges: pack.badges.filter((b) => b !== badge) });
          setEditing(null);
        }}
        onClose={() => setEditing(null)}
      />
    </div>
  );
}

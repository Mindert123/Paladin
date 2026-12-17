import React from 'react';
import type { CatalogModification, NuvioFolder } from '@aiostreams/core';
import { useUserData } from '@/context/userData';
import { Button, IconButton } from '@aiostreams/ui/button';
import { Popover } from '@aiostreams/ui/popover';
import { Select } from '@aiostreams/ui/select';
import { Switch } from '@aiostreams/ui/switch';
import { StaticTabs } from '@aiostreams/ui/tabs';
import { TextInput } from '@aiostreams/ui/text-input';
import { LuMaximize2, LuRotateCcw } from 'react-icons/lu';
import {
  nuvioFolderArt,
  nuvioService,
  nuvioTheme,
} from '../../../../../core/src/utils/nuvio-services';
import {
  ratioOf,
  sourcesOf,
  useMetas,
  type PreviewMeta,
  type Source,
} from './catalog-metas';
import { NuvioCovers } from './cover-gallery';
import { FolderSources } from './folder-sources';

const isImageUrl = (value: string) => /^https?:\/\/[^\s/]+/i.test(value);

/** An address of an image or video, with a way back to what it was. */
export function MediaField({
  label,
  help,
  placeholder = 'https://',
  action,
  disabled,
  value,
  onChange,
}: {
  label: string;
  help: string;
  placeholder?: string;
  /** Beside the label. */
  action?: React.ReactNode;
  disabled?: boolean;
  value: string | undefined;
  onChange: (value: string | undefined) => void;
}) {
  const id = React.useId();
  return (
    <div className="min-w-0 space-y-1">
      <div className="flex min-h-7 items-center justify-between gap-2">
        <label htmlFor={id} className="text-sm font-medium text-white">
          {label}
        </label>
        {action}
      </div>
      <div className="flex items-start gap-2">
        <TextInput
          id={id}
          help={help}
          placeholder={placeholder}
          disabled={disabled}
          value={value ?? ''}
          error={
            value && !isImageUrl(value)
              ? 'Enter an address that starts with http:// or https://'
              : undefined
          }
          onValueChange={(next) => onChange(next.trim() || undefined)}
        />
        <IconButton
          intent="gray-outline"
          aria-label={`Reset ${label.toLowerCase()}`}
          icon={<LuRotateCcw />}
          disabled={!value || disabled}
          onClick={() => onChange(undefined)}
        />
      </div>
    </div>
  );
}

function Artwork({
  sources,
  image,
  onPick,
}: {
  sources: Source[];
  image: (meta: PreviewMeta) => string | undefined;
  onPick: (url: string) => void;
}) {
  const [index, setIndex] = React.useState('0');
  const source = sources[Number(index)];
  const { data, isLoading } = useMetas(source);
  const images = (data ?? []).flatMap((meta) => {
    const url = image(meta);
    return url && isImageUrl(url) ? [{ url, name: meta.name ?? '' }] : [];
  });
  return (
    <div className="space-y-3">
      {sources.length > 0 && (
        <Select
          label="Artwork from"
          options={sources.map((s, i) => ({ value: `${i}`, label: s.title }))}
          value={index}
          onValueChange={(next) => setIndex(next || '0')}
        />
      )}
      {images.length ? (
        <div className="flex max-h-72 flex-wrap gap-2 overflow-y-auto p-0.5">
          {images.map(({ url, name }) => (
            <button
              key={url}
              type="button"
              aria-label={`Use artwork of ${name}`}
              onClick={() => onPick(url)}
              className="overflow-hidden rounded-md outline-none hover:ring-2 hover:ring-white focus-visible:ring-2 focus-visible:ring-white"
            >
              <img src={url} alt="" loading="lazy" className="h-20 w-auto" />
            </button>
          ))}
        </div>
      ) : (
        <p className="text-sm text-[--muted]">
          {isLoading
            ? 'Loading…'
            : sources.length
              ? 'No artwork here. New catalogs need to be saved first, and those of streaming services need a TMDB key on the Services page.'
              : 'Add a catalog first.'}
        </p>
      )}
    </div>
  );
}

/** Covers without hunting for an address: the artwork of a catalog's own titles. */
function ArtworkPicker({
  label,
  onPick,
  ...props
}: { label: string } & React.ComponentProps<typeof Artwork>) {
  const [open, setOpen] = React.useState(false);
  return (
    <Popover
      open={open}
      onOpenChange={setOpen}
      align="end"
      className="w-96 max-w-[90vw]"
      trigger={
        <Button size="xs" intent="gray-outline">
          {label}
        </Button>
      }
    >
      <Artwork
        {...props}
        onPick={(url) => {
          onPick(url);
          setOpen(false);
        }}
      />
    </Popover>
  );
}

/** The folder as a TV shows it while its tile has focus. */
function LiveHeader({
  folder,
  count,
  onPreview,
}: {
  folder: NuvioFolder;
  count: number;
  onPreview: () => void;
}) {
  const { homeLanguage } = useUserData().userData;
  const art = nuvioFolderArt(folder, homeLanguage);
  const backdrop = art.heroBackdropUrl ?? art.coverImageUrl;
  const tile = art.focusGifUrl ?? art.coverImageUrl;
  return (
    <div className="relative flex h-56 items-end overflow-hidden bg-[#0c0d0f] p-4">
      {folder.heroVideoUrl ? (
        <video
          key={folder.heroVideoUrl}
          src={folder.heroVideoUrl}
          autoPlay
          muted
          loop
          playsInline
          className="absolute inset-0 h-full w-full object-cover"
        />
      ) : (
        backdrop && (
          <img
            src={backdrop}
            alt=""
            className="absolute inset-0 h-full w-full object-cover object-top"
          />
        )
      )}
      <div className="absolute inset-0 bg-gradient-to-t from-[#0c0d0f] via-[#0c0d0f]/30 to-transparent" />
      <Button
        size="sm"
        intent="gray-outline"
        className="absolute right-3 top-3 bg-black/40"
        leftIcon={<LuMaximize2 />}
        onClick={onPreview}
      >
        Open preview
      </Button>
      <div className="relative flex min-w-0 items-end gap-4">
        <div
          className="relative flex h-28 shrink-0 items-center justify-center overflow-hidden rounded-xl border-2 border-white bg-[#20242a]"
          style={{ aspectRatio: ratioOf(folder.shape) }}
        >
          {tile ? (
            <img src={tile} alt="" className="h-full w-full object-cover" />
          ) : (
            <span className="px-2 text-center text-2xl font-semibold text-white/70">
              {folder.coverEmoji || folder.title.slice(0, 2).toUpperCase()}
            </span>
          )}
          {art.focusGifUrl && (
            <span className="absolute right-1.5 top-1.5 rounded bg-black/60 px-1 text-[0.625rem] font-semibold text-white">
              GIF
            </span>
          )}
        </div>
        <div className="min-w-0 pb-1 text-white">
          {art.titleLogoUrl ? (
            <img
              src={art.titleLogoUrl}
              alt={folder.title}
              className="h-9 max-w-full object-contain object-left"
            />
          ) : (
            <p className="truncate text-2xl font-bold">{folder.title}</p>
          )}
          <p className="mt-1 text-sm text-white/70">
            {count} {count === 1 ? 'catalog' : 'catalogs'}
          </p>
        </div>
      </div>
    </div>
  );
}

export function FolderEditor({
  folder,
  region,
  catalogs,
  onChange,
  onPreview,
}: {
  folder: NuvioFolder;
  region: string | undefined;
  catalogs: CatalogModification[];
  onChange: (patch: Partial<NuvioFolder>) => void;
  onPreview: () => void;
}) {
  const sources = sourcesOf(folder, region, catalogs);
  const [labelled, setLabelled] = React.useState(
    !!folder.coverEmoji && !folder.coverImageUrl
  );
  const service = nuvioTheme(folder.service) ?? nuvioService(folder.service);
  const standard = service && `Standard ${service.name} artwork`;
  const animated = folder.focusGifEnabled !== false;
  return (
    <div className="space-y-5">
      <div className="overflow-hidden rounded-xl border border-[--border]">
        <LiveHeader
          folder={folder}
          count={sources.length}
          onPreview={onPreview}
        />
        <div className="space-y-4 p-4">
          <div className="grid items-start gap-4 sm:grid-cols-2">
            <TextInput
              label="Name"
              value={folder.title}
              maxLength={100}
              error={folder.title ? undefined : 'Enter a name'}
              onValueChange={(title) => onChange({ title })}
            />
            <div className="space-y-1.5">
              <p className="text-sm font-medium text-white">Cover type</p>
              <StaticTabs
                aria-label="Cover type"
                className="w-fit rounded-lg border border-[--border] px-1"
                triggerClass="h-8 rounded-md px-3"
                items={[
                  {
                    name: 'Image',
                    isCurrent: !labelled,
                    onClick: () => {
                      setLabelled(false);
                      onChange({ coverEmoji: undefined });
                    },
                  },
                  {
                    name: 'Short label',
                    isCurrent: labelled,
                    onClick: () => {
                      setLabelled(true);
                      onChange({
                        coverImageUrl: undefined,
                        coverEmoji:
                          folder.coverEmoji ||
                          folder.title.slice(0, 2).toUpperCase() ||
                          undefined,
                      });
                    },
                  },
                ]}
              />
            </div>
            {labelled ? (
              <TextInput
                label="Short label"
                help="An emoji or a few letters, instead of an image."
                value={folder.coverEmoji ?? ''}
                maxLength={16}
                onValueChange={(text) =>
                  onChange({ coverEmoji: text.trim() || undefined })
                }
              />
            ) : (
              <MediaField
                label="Cover image"
                help="The folder’s tile."
                placeholder={standard}
                action={
                  <div className="flex gap-1.5">
                    <NuvioCovers
                      orientation={
                        folder.shape === 'poster' ? 'portrait' : 'landscape'
                      }
                      onPick={(coverImageUrl) => onChange({ coverImageUrl })}
                    />
                    <ArtworkPicker
                      label="From titles"
                      sources={sources}
                      image={(meta) =>
                        folder.shape === 'landscape'
                          ? meta.background
                          : meta.poster
                      }
                      onPick={(coverImageUrl) => onChange({ coverImageUrl })}
                    />
                  </div>
                }
                value={folder.coverImageUrl}
                onChange={(coverImageUrl) => onChange({ coverImageUrl })}
              />
            )}
            <MediaField
              label="Hero backdrop"
              help="The large image on TV while the tile has focus."
              placeholder={standard}
              action={
                <div className="flex gap-1.5">
                  <NuvioCovers
                    orientation="landscape"
                    onPick={(heroBackdropUrl) => onChange({ heroBackdropUrl })}
                  />
                  <ArtworkPicker
                    label="From titles"
                    sources={sources}
                    image={(meta) => meta.background}
                    onPick={(heroBackdropUrl) => onChange({ heroBackdropUrl })}
                  />
                </div>
              }
              value={folder.heroBackdropUrl}
              onChange={(heroBackdropUrl) => onChange({ heroBackdropUrl })}
            />
            <MediaField
              label="Focus GIF"
              help="TVs play it on the focused tile, phones show it in place of the cover."
              placeholder={
                labelled || folder.coverImageUrl ? undefined : standard
              }
              disabled={!animated}
              action={
                <div className="flex items-center gap-1.5">
                  {animated && (
                    <NuvioCovers
                      moving
                      orientation={
                        folder.shape === 'poster' ? 'portrait' : 'landscape'
                      }
                      onPick={(focusGifUrl) => onChange({ focusGifUrl })}
                    />
                  )}
                  <Switch
                    aria-label="Use a focus GIF"
                    value={animated}
                    onValueChange={(on) =>
                      onChange({ focusGifEnabled: on ? undefined : false })
                    }
                  />
                </div>
              }
              value={folder.focusGifUrl}
              onChange={(focusGifUrl) => onChange({ focusGifUrl })}
            />
            <MediaField
              label="Title logo"
              help="Takes the name’s place on the backdrop. Best without a background."
              placeholder={standard}
              value={folder.titleLogoUrl}
              onChange={(titleLogoUrl) => onChange({ titleLogoUrl })}
            />
            <div className="sm:col-span-2">
              <MediaField
                label="Hero video"
                help="TV only. Plays in place of the backdrop: a direct link to a video file, such as an .mp4."
                value={folder.heroVideoUrl}
                onChange={(heroVideoUrl) => onChange({ heroVideoUrl })}
              />
            </div>
          </div>
          <Switch
            side="right"
            label="Show title"
            help="On the tile. Covers that have the name on them don’t need it."
            value={!folder.hideTitle}
            onValueChange={(show) =>
              onChange({ hideTitle: !show || undefined })
            }
          />
        </div>
      </div>
      <FolderSources
        folder={folder}
        catalogs={catalogs}
        onChange={(next) => onChange({ sources: next })}
      />
    </div>
  );
}

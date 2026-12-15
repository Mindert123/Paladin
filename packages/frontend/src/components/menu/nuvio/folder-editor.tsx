import React from 'react';
import type { CatalogModification, NuvioFolder } from '@aiostreams/core';
import { Alert } from '@aiostreams/ui/alert';
import { Button } from '@aiostreams/ui/button';
import { Combobox } from '@aiostreams/ui/combobox';
import { Select } from '@aiostreams/ui/select';
import { Switch } from '@aiostreams/ui/switch';
import { TextInput } from '@aiostreams/ui/text-input';
import { catalogKey } from '../addons/_components/catalog-order';
import { nuvioService } from '../../../../../core/src/utils/nuvio-services';
import {
  catalogSource,
  coverOf,
  useGenres,
  useMetas,
  type Source,
} from './catalog-metas';

const isImageUrl = (value: string) => /^https?:\/\/[^\s/]+/i.test(value);

export function ImageField({
  label,
  help,
  value,
  onChange,
}: {
  label: string;
  help: string;
  value: string | undefined;
  onChange: (value: string | undefined) => void;
}) {
  return (
    <TextInput
      label={label}
      help={help}
      placeholder="https://"
      value={value ?? ''}
      error={
        value && !isImageUrl(value)
          ? 'Enter an address that starts with http:// or https://'
          : undefined
      }
      onValueChange={(next) => onChange(next.trim() || undefined)}
    />
  );
}

/** Covers without hunting for an address: the artwork of a catalog's own titles. */
function ArtworkPicker({
  source,
  shape,
  onPick,
}: {
  source: Source | undefined;
  shape: NuvioFolder['shape'];
  onPick: (url: string) => void;
}) {
  const { data } = useMetas(source);
  const images = (data ?? [])
    .flatMap((meta) => {
      const url = shape === 'landscape' ? meta.background : meta.poster;
      return url && isImageUrl(url) ? [{ url, name: meta.name ?? '' }] : [];
    })
    .slice(0, 12);
  if (!images.length) return null;
  return (
    <div className="space-y-1.5">
      <p className="text-xs text-[--muted]">
        Or use artwork from {source?.title}
      </p>
      <div className="flex gap-2 overflow-x-auto pb-1">
        {images.map(({ url, name }) => (
          <button
            key={url}
            type="button"
            aria-label={`Use artwork of ${name}`}
            onClick={() => onPick(url)}
            className="shrink-0 overflow-hidden rounded-md outline-none hover:ring-2 hover:ring-white focus-visible:ring-2 focus-visible:ring-white"
          >
            <img src={url} alt="" loading="lazy" className="h-16 w-auto" />
          </button>
        ))}
      </div>
    </div>
  );
}

export function FolderEditor({
  folder,
  catalogs,
  onChange,
}: {
  folder: NuvioFolder;
  catalogs: CatalogModification[];
  onChange: (patch: Partial<NuvioFolder>) => void;
}) {
  const options = React.useMemo(
    () =>
      catalogs.map((c) => {
        const label = [c.name ?? c.id, c.overrideType ?? c.type, c.addonName]
          .filter(Boolean)
          .join(' · ');
        return { value: catalogKey(c), label, textValue: label };
      }),
    [catalogs]
  );
  const byKey = new Map(catalogs.map((c) => [catalogKey(c), c] as const));
  const missing = folder.sources.filter((s) => !byKey.has(catalogKey(s)));
  const artwork = folder.sources.find((s) => byKey.has(catalogKey(s)));
  const genres = useGenres();
  const genresOf = (c: CatalogModification | undefined) =>
    (c && genres?.get(`${c.overrideType ?? c.type}/${c.id}`)) ?? [];
  const service = nuvioService(folder.service);
  return (
    <div className="space-y-4">
      <TextInput
        label="Name"
        value={folder.title}
        maxLength={100}
        error={folder.title ? undefined : 'Enter a name'}
        onValueChange={(title) => onChange({ title })}
      />
      <Combobox
        label={service ? 'More catalogs' : 'Catalogs'}
        help={
          service
            ? `Shown after ${service.name}’s own rows, which Nuvio gets from TMDB.`
            : 'What the folder shows, in the order you pick them.'
        }
        multiple
        options={options}
        emptyMessage="No catalogs found"
        placeholder="Choose catalogs"
        value={folder.sources.map(catalogKey)}
        onValueChange={(keys) => {
          const known = new Map(
            [
              ...catalogs.map((c) => ({
                id: c.id,
                type: c.type,
                genre: c.genreRequired ? genresOf(c)[0] : undefined,
              })),
              ...folder.sources, // last, to keep the genres picked before
            ].map((source) => [catalogKey(source), source] as const)
          );
          onChange({ sources: keys.flatMap((key) => known.get(key) ?? []) });
        }}
      />
      {folder.sources.map((source) => {
        const key = catalogKey(source);
        const catalog = byKey.get(key);
        const choices = genresOf(catalog);
        // A genre set earlier stays in sight when the list isn't there.
        const listed = [...new Set([...choices, source.genre ?? ''])].filter(
          Boolean
        );
        if (!catalog || (!listed.length && !catalog.genreRequired)) return null;
        return (
          <Select
            key={key}
            label={`Genre of ${catalog.name ?? catalog.id} (${catalog.overrideType ?? catalog.type})`}
            placeholder={catalog.genreRequired ? 'Choose a genre' : 'All'}
            error={
              catalog.genreRequired && !source.genre
                ? listed.length
                  ? 'This catalog only works with a genre.'
                  : 'This catalog only works with a genre. Save to see which it has.'
                : undefined
            }
            options={listed.map((genre) => ({ value: genre, label: genre }))}
            value={source.genre ?? ''}
            onValueChange={(genre) =>
              onChange({
                sources: folder.sources.map((s) =>
                  s === source ? { ...s, genre: genre || undefined } : s
                ),
              })
            }
          />
        );
      })}
      {missing.length > 0 && (
        <Alert
          intent="warning"
          description={
            <div className="flex flex-wrap items-center justify-between gap-2">
              <span>
                {missing.length === 1
                  ? '1 catalog is turned off or gone, so Nuvio won’t get it.'
                  : `${missing.length} catalogs are turned off or gone, so Nuvio won’t get them.`}
              </span>
              <Button
                size="sm"
                intent="gray-outline"
                onClick={() =>
                  onChange({
                    sources: folder.sources.filter((s) =>
                      byKey.has(catalogKey(s))
                    ),
                  })
                }
              >
                Remove
              </Button>
            </div>
          }
        />
      )}
      {!coverOf(folder) && (
        <TextInput
          label="Emoji"
          help="Shown while there is no cover."
          value={folder.coverEmoji ?? ''}
          maxLength={16}
          onValueChange={(emoji) =>
            onChange({ coverEmoji: emoji.trim() || undefined })
          }
        />
      )}
      <ImageField
        label="Cover"
        help={
          service
            ? `Replaces the ${service.name} cover.`
            : 'The image on the folder’s tile.'
        }
        value={folder.coverImageUrl}
        onChange={(coverImageUrl) => onChange({ coverImageUrl })}
      />
      <ArtworkPicker
        source={
          artwork &&
          catalogSource(byKey.get(catalogKey(artwork))!, artwork.genre)
        }
        shape={folder.shape}
        onPick={(coverImageUrl) => onChange({ coverImageUrl })}
      />
      <ImageField
        label="Animated cover"
        help="A GIF. TVs play it while the tile is focused, phones show it instead of the cover."
        value={folder.focusGifUrl}
        onChange={(focusGifUrl) => onChange({ focusGifUrl })}
      />
      <ImageField
        label="Backdrop"
        help="The large image on TV while the tile is focused."
        value={folder.heroBackdropUrl}
        onChange={(heroBackdropUrl) => onChange({ heroBackdropUrl })}
      />
      <Switch
        side="right"
        label="Hide the title"
        help="For covers that already have the name on them."
        value={folder.hideTitle ?? false}
        onValueChange={(hide) => onChange({ hideTitle: hide || undefined })}
      />
    </div>
  );
}

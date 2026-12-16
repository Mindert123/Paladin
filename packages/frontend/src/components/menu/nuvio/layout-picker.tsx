import type { ReactNode } from 'react';
import { Select } from '@aiostreams/ui/select';
import { HOME_LANGUAGES } from '../../../../../core/src/utils/home-names';
import { Pick } from '../../shared/pick';
import { nuvioFolderArt } from '../../../../../core/src/utils/nuvio-services';
import { useHasTmdb } from './catalog-metas';
import { LAYOUTS, type Layout } from './layouts';
import { REGION_OPTIONS } from './service-picker';

const COVERS = 5;

/** The first covers of a layout, a few from each of its rows. */
const coversOf = (layout: Layout, region: string, language: string) => {
  const rows = layout.rows(region);
  const each = Math.ceil(COVERS / rows.length);
  return rows
    .flatMap((row) => row.folders.slice(0, each))
    .slice(0, COVERS)
    .map((folder) => nuvioFolderArt(folder, language).coverImageUrl);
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

/** The ready-made home screens, to pick one of. */
export function LayoutPicker({
  value,
  region,
  onChange,
  onRegion,
  language,
  onLanguage,
  children,
}: {
  value: string | undefined;
  region: string;
  onChange: (layout: Layout) => void;
  onRegion: (region: string) => void;
  language: string;
  onLanguage: (language: string) => void;
  /** Choices that come before them. */
  children?: ReactNode;
}) {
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
      {LAYOUTS.map((layout) => (
        <Pick
          key={layout.id}
          group="home-layout"
          selected={value === layout.id}
          onSelect={() => onChange(layout)}
          title={layout.name}
        >
          <p className="mt-1 text-sm text-[--muted]">{layout.description}</p>
          <div className="mt-3 grid grid-cols-5 gap-1.5">
            {coversOf(layout, region, language).map((cover) => (
              <img
                key={cover}
                src={cover}
                alt=""
                loading="lazy"
                className="aspect-video w-full rounded object-cover"
              />
            ))}
          </div>
        </Pick>
      ))}
    </div>
  );
}

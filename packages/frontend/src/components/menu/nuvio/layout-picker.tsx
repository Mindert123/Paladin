import type { ReactNode } from 'react';
import { Select } from '@aiostreams/ui/select';
import { Pick } from '../../shared/pick';
import { nuvioFolderArt } from '../../../../../core/src/utils/nuvio-services';
import { LAYOUTS, type Layout } from './layouts';
import { REGION_OPTIONS } from './service-picker';

const COVERS = 5;

/** The first covers of a layout, a few from each of its rows. */
const coversOf = (layout: Layout, region: string) => {
  const rows = layout.rows(region);
  const each = Math.ceil(COVERS / rows.length);
  return rows
    .flatMap((row) => row.folders.slice(0, each))
    .slice(0, COVERS)
    .map((folder) => nuvioFolderArt(folder).coverImageUrl);
};

/** The ready-made home screens, to pick one of. */
export function LayoutPicker({
  value,
  region,
  onChange,
  onRegion,
  children,
}: {
  value: string | undefined;
  region: string;
  onChange: (layout: Layout) => void;
  onRegion: (region: string) => void;
  /** Choices that come before them. */
  children?: ReactNode;
}) {
  return (
    <div className="space-y-3">
      <Select
        label="Your country"
        help="Decides which streaming services you get, and what they show."
        options={REGION_OPTIONS}
        value={region}
        onValueChange={(next) => next && onRegion(next)}
      />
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
            {coversOf(layout, region).map((cover) => (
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

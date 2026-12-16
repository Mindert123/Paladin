import type { NuvioCollection, NuvioFolder } from '@aiostreams/core';
import { cn } from '@aiostreams/ui/core/styling';
import { Select } from '@aiostreams/ui/select';
import { LuCheck } from 'react-icons/lu';
import {
  NUVIO_REGIONS,
  NUVIO_SERVICES,
  nuvioServiceCover,
  nuvioServiceRegion,
  type NuvioService,
} from '../../../../../core/src/utils/nuvio-services';
import { useUserData } from '@/context/userData';
import { folderIn } from '@/lib/home-language';
import { serviceFolder } from './layouts';

const regionName = (region: string) =>
  new Intl.DisplayNames(['en'], { type: 'region' }).of(region) ?? region;

export const REGION_OPTIONS = NUVIO_REGIONS.map((r) => ({
  value: r,
  label: regionName(r),
}));

/** Services to switch on and off, those of the chosen country first. */
export function ServicePicker({
  collection,
  shape,
  onChange,
}: {
  collection: NuvioCollection;
  shape: NuvioFolder['shape'];
  onChange: (patch: Partial<NuvioCollection>) => void;
}) {
  const { homeLanguage } = useUserData().userData;
  const { folders } = collection;
  const region = collection.region ?? 'US';
  const here = (s: NuvioService) => nuvioServiceRegion(s, region) === region;
  const services = [
    ...NUVIO_SERVICES.filter(here),
    ...NUVIO_SERVICES.filter((s) => !here(s)),
  ];
  return (
    <div className="space-y-4">
      <Select
        label="Country"
        help="Services show what they have in this country. One that isn’t available there shows its own country’s titles."
        options={REGION_OPTIONS}
        value={region}
        onValueChange={(next) => next && onChange({ region: next })}
      />
      <ul className="grid grid-cols-2 gap-2 sm:grid-cols-3">
        {services.map((service) => {
          const on = folders.some((f) => f.service === service.id);
          const from = nuvioServiceRegion(service, region);
          return (
            <li key={service.id}>
              <button
                type="button"
                role="switch"
                aria-checked={on}
                aria-label={service.name}
                onClick={() =>
                  onChange({
                    folders: on
                      ? folders.filter((f) => f.service !== service.id)
                      : [
                          ...folders,
                          folderIn(serviceFolder(service, shape), homeLanguage),
                        ],
                  })
                }
                className={cn(
                  'relative block aspect-video w-full overflow-hidden rounded-lg border-2 outline-none focus-visible:ring-2 focus-visible:ring-white',
                  on ? 'border-brand-400' : 'border-transparent'
                )}
              >
                <img
                  src={nuvioServiceCover(service.id)}
                  alt=""
                  loading="lazy"
                  className={cn(
                    'h-full w-full object-cover transition-opacity',
                    !on && 'opacity-40'
                  )}
                />
                {on && (
                  <span className="absolute right-1.5 top-1.5 rounded-full bg-brand-500 p-1 text-gray-950">
                    <LuCheck className="h-3 w-3" />
                  </span>
                )}
                {from !== region && (
                  <span className="absolute bottom-1 left-2 text-xs text-white/80">
                    {regionName(from)}
                  </span>
                )}
              </button>
            </li>
          );
        })}
      </ul>
    </div>
  );
}

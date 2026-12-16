import type { NuvioFolder } from '@aiostreams/core';
import { BiChevronRight } from 'react-icons/bi';
import { Button } from '@aiostreams/ui/button';
import { useMenu } from '@/context/menu';
import { useStatus } from '@/context/status';
import { useUserData } from '@/context/userData';
import type { PageId } from '@/lib/configure-pages';
import {
  NUVIO_SERVICES,
  nuvioFolderArt,
} from '../../../../../../core/src/utils/nuvio-services';
import { serviceFolder } from '../../nuvio/layouts';

const COVERS = 9;

const EXAMPLE = NUVIO_SERVICES.filter((s) => s.preset)
  .slice(0, COVERS)
  .map((s) => serviceFolder(s, 'landscape'));

const count = (n: number, one: string) =>
  n ? `${n} ${one}${n === 1 ? '' : 's'}` : undefined;

/** The folders on the user's own home screen, or what they could be. */
function Covers({ folders }: { folders: NuvioFolder[] }) {
  const { setPage } = useMenu();
  const { homeLanguage } = useUserData().userData;
  const own = folders.length > 0;
  return (
    <div className="space-y-3">
      <button
        type="button"
        onClick={() => setPage('home-layout')}
        aria-label={own ? 'Edit your home layout' : 'Make a home layout'}
        className="grid w-full grid-cols-3 gap-2 rounded-xl outline-none focus-visible:ring-2 focus-visible:ring-white/40 sm:gap-3"
      >
        {(own ? folders : EXAMPLE).slice(0, COVERS).map((folder, i) => {
          const cover = nuvioFolderArt(folder, homeLanguage).coverImageUrl;
          return (
            <span
              key={`${folder.id}-${i}`}
              className="flex aspect-video items-center justify-center overflow-hidden rounded-lg bg-gray-950 text-sm text-gray-200"
            >
              {cover ? (
                <img
                  src={cover}
                  alt={folder.title}
                  className="h-full w-full object-cover"
                />
              ) : (
                <span className="truncate px-2">{folder.title}</span>
              )}
            </span>
          );
        })}
      </button>
      <p className="text-sm text-[--muted]">
        {own
          ? 'Folders on your home screen'
          : 'An example home screen. Make yours in Home Layout'}
      </p>
    </div>
  );
}

export function Overview({
  name,
  description,
  logo,
  hasConfig,
  onStart,
  onGuided,
  onCustomize,
}: {
  name: string;
  description: string;
  logo: string;
  /** Whether anything has been configured yet, which picks the actions shown. */
  hasConfig: boolean;
  onStart: () => void;
  onGuided: () => void;
  onCustomize: () => void;
}) {
  const { setPage } = useMenu();
  const { status } = useStatus();
  const { userData, uuid } = useUserData();
  const folders = (userData.nuvioCollections ?? []).flatMap((c) => c.folders);
  const services = (userData.services ?? [])
    .filter((s) => s.enabled)
    .map((s) => status?.settings.services[s.id]?.name ?? s.id);
  const rows: { page: PageId; label: string; value?: string }[] = [
    { page: 'services', label: 'Services', value: services.join(', ') },
    {
      page: 'addons',
      label: 'Addons',
      value: count(userData.presets.filter((p) => p.enabled).length, 'addon'),
    },
    {
      page: 'home-layout',
      label: 'Home Layout',
      value: count(folders.length, 'folder'),
    },
    {
      page: 'badges',
      label: 'Badges',
      value: userData.nuvioBadgePacks?.map((p) => p.name).join(', '),
    },
  ];
  return (
    <div className="space-y-16">
      <div className="grid items-center gap-10 lg:grid-cols-[minmax(0,5fr)_minmax(0,6fr)] lg:gap-16">
        <div>
          <img src={logo} alt="" className="h-14 w-14 object-contain" />
          <h1 className="mt-6 text-4xl font-medium tracking-tight text-white lg:text-5xl">
            {name}
          </h1>
          <p className="mt-4 max-w-xl text-base text-gray-300">{description}</p>
          <div className="mt-8 flex flex-wrap gap-2">
            <Button
              size="lg"
              className="text-base"
              onClick={hasConfig ? () => setPage('services') : onStart}
            >
              {hasConfig ? 'Continue setup' : 'Start setup'}
            </Button>
            {hasConfig && (
              <Button
                size="lg"
                intent="gray-outline"
                className="text-base"
                onClick={() => setPage('nuvio')}
              >
                Install
              </Button>
            )}
          </div>
        </div>
        <Covers folders={folders} />
      </div>

      <div className="grid gap-6 lg:grid-cols-[16rem_minmax(0,1fr)] lg:gap-16">
        <div>
          <h2 className="text-lg font-medium text-white">Your setup</h2>
          <p className="mt-1 text-sm text-[--muted]">
            {uuid
              ? 'What this configuration has so far.'
              : 'Not saved yet. Create it with a password to get your install links.'}
          </p>
          <div className="mt-4 flex flex-col items-start gap-2 text-sm">
            {hasConfig && (
              <button
                type="button"
                onClick={onGuided}
                className="text-[--brand] hover:underline"
              >
                Run the guided setup again
              </button>
            )}
            <button
              type="button"
              onClick={onCustomize}
              className="text-[--brand] hover:underline"
            >
              Change name and logo
            </button>
          </div>
        </div>
        <ul className="divide-y divide-[--border] self-start overflow-hidden rounded-xl bg-gray-950">
          {rows.map(({ page, label, value }) => (
            <li key={page}>
              <button
                type="button"
                onClick={() => setPage(page)}
                className="flex w-full items-center gap-4 px-5 py-4 text-left text-sm transition-colors hover:bg-[--subtle] focus-visible:bg-[--subtle] focus-visible:outline-none"
              >
                <span className="w-28 shrink-0 text-white">{label}</span>
                <span
                  className={`min-w-0 flex-1 truncate ${value ? 'text-gray-300' : 'text-[--muted]'}`}
                >
                  {value || 'None yet'}
                </span>
                <BiChevronRight className="h-4 w-4 shrink-0 text-[--muted]" />
              </button>
            </li>
          ))}
        </ul>
      </div>
    </div>
  );
}

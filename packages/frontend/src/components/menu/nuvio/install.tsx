import React from 'react';
import { Button } from '@aiostreams/ui/button';
import { Select } from '@aiostreams/ui/select';
import { useMenu } from '@/context/menu';
import { useUserData } from '@/context/userData';
import type { InstallProps } from '../save-install';
import { BadgeImage } from '../badges/badge-image';
import { SettingsCard } from '../../shared/settings-card';
import { nuvioFolderArt } from '../../../../../core/src/utils/nuvio-services';
import {
  BadgeImport,
  LayoutImport,
  LinkRow,
  LocalAddressAlert,
} from './nuvio-link';
import { NuvioPush } from './push';

const COVERS = 6;
const BADGES = 8;

/** A card that opens with a picture of what it imports. */
function Part({
  id,
  picture,
  title,
  description,
  children,
}: {
  id: string;
  picture: React.ReactNode;
  title: string;
  description: string;
  children: React.ReactNode;
}) {
  return (
    <section
      id={id}
      className="flex scroll-mt-32 flex-col overflow-hidden rounded-xl bg-gray-950"
    >
      {picture && (
        <div
          aria-hidden
          className="flex h-36 items-center justify-center overflow-hidden border-b border-[--border] bg-black/30 px-5"
        >
          {picture}
        </div>
      )}
      <div className="flex-1 space-y-4 p-5">
        <div>
          <h3 className="text-base font-medium text-white">{title}</h3>
          <p className="mt-0.5 text-sm text-[--muted]">{description}</p>
        </div>
        {children}
      </div>
    </section>
  );
}

/** Everything Nuvio takes from this configuration, in the order it needs it. */
export function NuvioInstall({ manifestUrl, variantSelector }: InstallProps) {
  const { userData } = useUserData();
  const { setPage } = useMenu();
  const folders = (userData.nuvioCollections ?? []).flatMap((c) => c.folders);
  const covers = folders
    .map(
      (folder) => nuvioFolderArt(folder, userData.homeLanguage).coverImageUrl
    )
    .filter(Boolean)
    .slice(0, COVERS);
  const packs = userData.nuvioBadgePacks ?? [];
  const [packId, setPackId] = React.useState('');
  const pack = packs.find((p) => p.id === packId) ?? packs[0];
  // A few from all over the pack, not its eight resolutions.
  const shown = pack?.badges.filter((b) => !b.off) ?? [];
  const step = Math.ceil(shown.length / BADGES);
  const badges = shown.filter((_, i) => i % step === 0);
  // Nuvio turns stremio:// into https://.
  const opensApp = manifestUrl.startsWith('https://');

  return (
    <div className="space-y-6">
      <LocalAddressAlert />
      <SettingsCard
        id="nuvio-push"
        title="Install"
        description="Signing in is the easy way: your addon and home layout go to every profile you pick, on all your devices."
      >
        {variantSelector}
        <div className="w-full rounded-xl border border-gray-700 bg-gray-800/30 p-5 shadow-inner">
          <div className="grid grid-cols-1 gap-6 lg:grid-cols-2 lg:items-center lg:gap-8">
            <div className="flex flex-col gap-4">
              <div className="flex items-center gap-4">
                <div className="flex h-12 w-12 flex-shrink-0 items-center justify-center rounded-lg bg-gray-900 p-2 shadow-sm">
                  <img
                    src="https://nuvio.tv/assets/Logo_1080x1080.png"
                    alt=""
                    className="h-full w-full object-contain"
                  />
                </div>
                <div>
                  <h3 className="text-lg font-semibold text-white">Nuvio</h3>
                  <p className="text-sm text-gray-400">
                    Push the addon and your home layout to your profiles.
                  </p>
                </div>
              </div>
              <NuvioPush manifestUrl={manifestUrl} />
            </div>

            <div className="space-y-3 lg:border-l lg:border-gray-700/50 lg:pl-8">
              <LinkRow
                label="Or install it by hand"
                value={manifestUrl}
                help="In Nuvio, open Addons and paste this link. On TV, choose Manage from phone there and scan the code. Keep the link to yourself: whoever has it can use your accounts."
              />
              {opensApp && (
                <Button
                  size="sm"
                  intent="gray-outline"
                  onClick={() =>
                    window.open(manifestUrl.replace(/^https:/, 'stremio:'))
                  }
                >
                  Open in the app on this device
                </Button>
              )}
            </div>
          </div>
        </div>
      </SettingsCard>

      <div className="grid gap-6 lg:grid-cols-2">
        <Part
          id="nuvio-layout"
          title={folders.length > 0 ? 'Home layout by hand' : 'Home layout'}
          description={
            folders.length > 0
              ? 'Goes along when you push. Without signing in, install the addon first and then import this.'
              : 'Folders with covers on your home screen.'
          }
          picture={
            covers.length > 0 ? (
              <div className="grid w-full max-w-72 grid-cols-3 gap-2">
                {covers.map((cover, i) => (
                  <img
                    key={i}
                    src={cover}
                    alt=""
                    className="aspect-video w-full rounded-md object-cover"
                  />
                ))}
              </div>
            ) : null
          }
        >
          {folders.length > 0 ? (
            <LayoutImport ready />
          ) : (
            <Button
              size="sm"
              intent="gray-outline"
              onClick={() => setPage('home-layout')}
            >
              Make a home layout
            </Button>
          )}
        </Part>

        <Part
          id="nuvio-badges"
          title="Badges"
          description="Pictures such as 4K and Atmos next to each stream. Nuvio only takes these as a link, up to three packs."
          picture={
            badges.length > 0 ? (
              <div className="flex flex-wrap items-center justify-center gap-2">
                {badges.map((badge) => (
                  <BadgeImage key={badge.id} badge={badge} pack={pack} />
                ))}
              </div>
            ) : null
          }
        >
          {packs.length > 1 && (
            <Select
              label="Pack"
              value={pack.id}
              onValueChange={setPackId}
              options={packs.map((p) => ({
                value: p.id,
                label: p.name || '—',
              }))}
            />
          )}
          {pack ? (
            <BadgeImport pack={pack} />
          ) : (
            <Button
              size="sm"
              intent="gray-outline"
              onClick={() => setPage('badges')}
            >
              Make a badge pack
            </Button>
          )}
        </Part>
      </div>
    </div>
  );
}

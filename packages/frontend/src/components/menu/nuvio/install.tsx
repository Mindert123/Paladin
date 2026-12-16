import React from 'react';
import { Button } from '@aiostreams/ui/button';
import { Select } from '@aiostreams/ui/select';
import { TextInput } from '@aiostreams/ui/text-input';
import { useMenu } from '@/context/menu';
import { useUserData } from '@/context/userData';
import type { InstallProps } from '../save-install';
import { SettingsCard } from '../../shared/settings-card';
import {
  BadgeImport,
  copy,
  LayoutImport,
  LocalAddressAlert,
} from './nuvio-link';
import { NuvioPush } from './push';

/** Everything Nuvio takes from this configuration, in the order it needs it. */
export function NuvioInstall({ manifestUrl, variantSelector }: InstallProps) {
  const { userData } = useUserData();
  const { setPage } = useMenu();
  const collections = userData.nuvioCollections ?? [];
  const packs = userData.nuvioBadgePacks ?? [];
  const [packId, setPackId] = React.useState('');
  const pack = packs.find((p) => p.id === packId) ?? packs[0];
  // Nuvio turns stremio:// into https://.
  const opensApp = manifestUrl.startsWith('https://');

  return (
    <div className="space-y-6">
      <LocalAddressAlert />
      <NuvioPush manifestUrl={manifestUrl} />

      <SettingsCard
        id="nuvio-addon"
        title="Addon, by hand"
        description="Only if you’d rather not sign in. Do this one first: the layout needs it."
      >
        {variantSelector}
        <TextInput
          label="Install link"
          help="Keep it to yourself: whoever has it can use your accounts."
          value={manifestUrl}
          readOnly
          onFocus={(e) => e.currentTarget.select()}
        />
        <div className="flex flex-wrap gap-2">
          <Button
            size="sm"
            intent="white"
            onClick={() => void copy(manifestUrl, 'Link')}
          >
            Copy link
          </Button>
          {opensApp && (
            <Button
              size="sm"
              intent="gray-outline"
              onClick={() =>
                window.open(manifestUrl.replace(/^https:/, 'stremio:'))
              }
            >
              Open in Nuvio
            </Button>
          )}
        </div>
        <ul className="list-disc space-y-1.5 pl-5 text-sm text-[--muted]">
          <li>
            <b className="text-white">On TV:</b> open Addons, choose Manage from
            phone, scan the code and paste the link there.
          </li>
          <li>
            <b className="text-white">On a phone:</b> open Addons and paste the
            link{opensApp && ', or open this page there and tap Open in Nuvio'}.
          </li>
        </ul>
      </SettingsCard>

      <SettingsCard
        id="nuvio-layout"
        title="Home layout, by hand"
        description="Your folders and covers on the home screen."
      >
        {collections.length > 0 ? (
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
      </SettingsCard>

      <SettingsCard
        id="nuvio-badges"
        title="Badges"
        description="Pictures such as 4K and Atmos next to each stream. Nuvio holds up to three packs, and takes them only as a link."
      >
        {packs.length > 1 && (
          <Select
            label="Pack"
            value={pack.id}
            onValueChange={setPackId}
            options={packs.map((p) => ({ value: p.id, label: p.name || '—' }))}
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
      </SettingsCard>
    </div>
  );
}

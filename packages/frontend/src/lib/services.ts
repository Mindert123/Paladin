import type { StatusResponse, UserData } from '@aiostreams/core';
import {
  ServiceCapability,
  ServiceId,
} from '../../../core/src/utils/constants';

export const SERVICE_LOGO_MAP: Record<ServiceId, string> = {
  realdebrid: 'https://cdn.jsdelivr.net/gh/selfhst/icons/png/real-debrid.png',
  debridlink: 'https://debrid-link.com/img/brand/dl-white-blue.svg',
  premiumize: 'https://www.premiumize.me/icon_normal.svg',
  alldebrid: 'https://cdn.alldebrid.com/lib/images/default/logo_alldebrid.png',
  torbox: 'https://torbox.app/assets/logo-bb7a9579.svg',
  putio:
    'https://images.seeklogo.com/logo-png/51/1/put-io-logo-png_seeklogo-516681.png',
  pikpak: 'https://mypikpak.com/apple-touch-icon.png',
  offcloud: 'https://offcloud.com/images/logo-blue-short-lg.png',
  seedr: 'https://static.seedr.cc/images/seed_v2.png',
  easydebrid: 'https://paradise-cloud.com/apple-touch-icon.png',
  debrider: 'https://debrider.app/icon.svg',
  easynews: '/assets/easynews_logo.png',
  stremthru_newz: 'https://emojiapi.dev/api/v1/sparkles/256.png',
  nntp: 'https://emojiapi.dev/api/v1/newspaper/256.png',
  nzbdav:
    'https://raw.githubusercontent.com/nzbdav-dev/nzbdav/refs/heads/main/frontend/public/logo.svg',
  altmount:
    'https://raw.githubusercontent.com/javi11/altmount/refs/heads/main/docs/static/img/logo.png',
  aiostreams: '/logo.png',
  torrin: 'https://torrin.app/favicon.png',
  qbittorrent: 'https://cdn.jsdelivr.net/gh/selfhst/icons/png/qbittorrent.png',
};

type ServiceDetails = NonNullable<
  StatusResponse['settings']['services'][ServiceId]
>;

type ConfiguredService = NonNullable<UserData['services']>[number];

/** Service capabilities in display order. */
export const SERVICE_GROUPS: readonly {
  id: ServiceCapability;
  label: string;
}[] = [
  { id: 'torrents', label: 'Torrents' },
  { id: 'usenet', label: 'Usenet' },
];

/** The accounts by what people call them; a debrid service may do Usenet as well. */
export const ACCOUNT_CATEGORIES = [
  {
    id: 'debrid',
    label: 'Debrid',
    description: 'Downloads torrents for you, so they play right away.',
  },
  {
    id: 'usenet',
    label: 'Usenet',
    description: 'Plays from your Usenet provider.',
  },
  {
    id: 'torrents',
    label: 'Torrents',
    description: 'Your own torrent client, or online storage that downloads.',
  },
] as const;

export const ACCOUNT_CATEGORY: Record<
  ServiceId,
  (typeof ACCOUNT_CATEGORIES)[number]['id']
> = {
  realdebrid: 'debrid',
  torbox: 'debrid',
  alldebrid: 'debrid',
  premiumize: 'debrid',
  debridlink: 'debrid',
  offcloud: 'debrid',
  easydebrid: 'debrid',
  debrider: 'debrid',
  torrin: 'debrid',
  easynews: 'usenet',
  nntp: 'usenet',
  nzbdav: 'usenet',
  altmount: 'usenet',
  stremthru_newz: 'usenet',
  aiostreams: 'usenet',
  qbittorrent: 'torrents',
  putio: 'torrents',
  seedr: 'torrents',
  pikpak: 'torrents',
};

/** Shown before "See more", in this order. */
export const POPULAR_ACCOUNTS: readonly ServiceId[] = [
  'realdebrid',
  'torbox',
  'alldebrid',
  'premiumize',
  'easynews',
  'nntp',
  'nzbdav',
  'qbittorrent',
  'putio',
  'seedr',
];

export function usesCapability(
  service: ConfiguredService,
  details: ServiceDetails | undefined,
  capability: ServiceCapability
): boolean {
  return (
    service.capabilities?.[capability] !== false &&
    !!details?.capabilities.includes(capability)
  );
}

import { z } from 'zod';
import type { RuntimeConfigSection } from '../types.js';

export const linkedAccountsSchema = {
  enabled: {
    schema: z.boolean(),
    default: true,
    label: 'Linked accounts',
    description:
      'Let users link a Nuvio or Stremio account or an AIOManager instance and push their addon to it when their configuration changes. Turning this off hides the feature and rejects every request to it; existing links are kept but never used.',
    env: 'LINKED_ACCOUNTS_ENABLED',
    requiresRestart: false,
    secret: false,
  },
  maxPerUser: {
    schema: z.number().int().min(1),
    default: 10,
    label: 'Max linked accounts per configuration',
    description:
      'How many accounts a single configuration may link, and how many Nuvio accounts someone can have in the addon manager. Links already over the limit are kept, but no new ones can be added until some are removed.',
    env: 'LINKED_ACCOUNTS_MAX_PER_USER',
    requiresRestart: false,
    secret: false,
    ui: { min: 1 },
  },
  nuvioUrl: {
    schema: z.url(),
    default: 'https://api.nuvio.tv',
    label: 'Nuvio server',
    description:
      'The server that Nuvio accounts are on. Change it, and the key below, only if you run your own Nuvio server.',
    env: 'NUVIO_URL',
    requiresRestart: false,
    secret: false,
  },
  nuvioKey: {
    schema: z.string().min(1),
    // Public: Nuvio publishes it for other apps on nuvio.tv/docs/server-api.
    default: 'sb_publishable_1Clq8rlTVACkdcZuqr6_AD__xUUC_EN',
    label: 'Nuvio publishable key',
    description:
      'The public key that goes with the Nuvio server. Never enter a service role key here.',
    env: 'NUVIO_PUBLISHABLE_KEY',
    requiresRestart: false,
    secret: false,
  },
} as const satisfies RuntimeConfigSection;

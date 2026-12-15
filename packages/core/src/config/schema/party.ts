import { z } from 'zod';
import type { RuntimeConfigSection } from '../types.js';

/** Watch parties: SyncPlay for Jellyfin apps. */
export const partySchema = {
  scope: {
    schema: z.enum(['configuration', 'instance']),
    default: 'configuration',
    label: 'Who sees parties',
    description:
      "Which users of this server see each other's parties without an invite. **configuration**: the users of one configuration. **instance**: every user of this server, for a private server shared with friends. On a public server that would show strangers what others watch.",
    env: 'PARTY_SCOPE',
    requiresRestart: false,
    secret: false,
  },
  maxParties: {
    schema: z.number().int().min(1),
    default: 1000,
    label: 'Max parties',
    description:
      "Parties held at once. Each takes a few kilobytes and its members' connections.",
    env: 'PARTY_MAX_PARTIES',
    requiresRestart: false,
    secret: false,
    ui: { min: 1 },
  },
} as const satisfies RuntimeConfigSection;

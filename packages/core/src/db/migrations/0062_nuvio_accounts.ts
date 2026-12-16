import type { Migration } from './types.js';

const tables = (time: string) => `
  CREATE TABLE IF NOT EXISTS nuvio_accounts (
    id          TEXT PRIMARY KEY,
    owner       TEXT NOT NULL,
    identity    TEXT NOT NULL,
    credentials TEXT NOT NULL,
    expired     INTEGER NOT NULL DEFAULT 0,
    created_at  ${time} NOT NULL,
    UNIQUE (owner, identity)
  );
  CREATE TABLE IF NOT EXISTS nuvio_addon_backups (
    id          TEXT PRIMARY KEY,
    account_id  TEXT NOT NULL REFERENCES nuvio_accounts(id) ON DELETE CASCADE,
    profile     INTEGER NOT NULL,
    addons      TEXT NOT NULL,
    addon_count INTEGER NOT NULL,
    created_at  ${time} NOT NULL
  );
  CREATE INDEX IF NOT EXISTS idx_nuvio_addon_backups_profile
    ON nuvio_addon_backups (account_id, profile, created_at);
`;

/**
 * The Nuvio accounts someone manages the addons of. Unlike `linked_accounts`
 * these belong to a person and not to one configuration.
 */
export const nuvioAccounts: Migration = {
  id: 62,
  name: 'nuvio_accounts',
  up: { sqlite: tables('INTEGER'), postgres: tables('BIGINT') },
};

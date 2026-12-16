import type { Migration } from './types.js';

/** Any platform is allowed; the code knows which ones there are. */
export const linkedAccountsPlatforms: Migration = {
  id: 60,
  name: 'linked_accounts_platforms',
  up: {
    // SQLite cannot drop a check, so the table is made again without it.
    sqlite: `
      CREATE TABLE linked_accounts_new (
        id             TEXT PRIMARY KEY,
        uuid           TEXT NOT NULL REFERENCES users(uuid) ON DELETE CASCADE,
        platform       TEXT NOT NULL,
        label          TEXT NOT NULL,
        identity       TEXT,
        credentials    TEXT NOT NULL,
        config         TEXT NOT NULL DEFAULT '{}',
        auto_push      INTEGER NOT NULL DEFAULT 1,
        last_synced_at INTEGER,
        last_pushed_manifest_hash TEXT,
        last_status    TEXT,
        last_error     TEXT,
        created_at     INTEGER NOT NULL DEFAULT 0,
        updated_at     INTEGER NOT NULL DEFAULT 0,
        CHECK (length(label) BETWEEN 1 AND 64 AND trim(label) = label)
      );
      INSERT INTO linked_accounts_new
        SELECT id, uuid, platform, label, identity, credentials, config,
               auto_push, last_synced_at, last_pushed_manifest_hash,
               last_status, last_error, created_at, updated_at
          FROM linked_accounts;
      DROP TABLE linked_accounts;
      ALTER TABLE linked_accounts_new RENAME TO linked_accounts;
      CREATE INDEX IF NOT EXISTS idx_linked_accounts_uuid
        ON linked_accounts (uuid);
    `,
    postgres: `
      ALTER TABLE linked_accounts
        DROP CONSTRAINT IF EXISTS linked_accounts_platform_check;
    `,
  },
};

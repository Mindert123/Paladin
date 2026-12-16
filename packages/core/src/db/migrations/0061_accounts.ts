import type { Migration } from './types.js';

/**
 * People who signed up. Their setups are `config_profiles` rows owned by
 * `account:<id>`, so a name can never lead to someone else's.
 */
export const accounts: Migration = {
  id: 61,
  name: 'accounts',
  up: {
    sqlite: `
      CREATE TABLE IF NOT EXISTS accounts (
        id            TEXT PRIMARY KEY,
        username      TEXT NOT NULL,
        username_key  TEXT NOT NULL UNIQUE,
        password_hash TEXT NOT NULL,
        created_at    INTEGER NOT NULL,
        last_login_at INTEGER NOT NULL
      );
    `,
    postgres: `
      CREATE TABLE IF NOT EXISTS accounts (
        id            TEXT PRIMARY KEY,
        username      TEXT NOT NULL,
        username_key  TEXT NOT NULL UNIQUE,
        password_hash TEXT NOT NULL,
        created_at    BIGINT NOT NULL,
        last_login_at BIGINT NOT NULL
      );
    `,
  },
};

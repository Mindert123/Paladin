import type { Migration } from './types.js';

const table = (time: string) => `
  CREATE TABLE IF NOT EXISTS home_layouts (
    id         TEXT PRIMARY KEY,
    owner      TEXT NOT NULL,
    name       TEXT NOT NULL,
    layout     TEXT NOT NULL,
    updated_at ${time} NOT NULL,
    UNIQUE (owner, name)
  );
  CREATE TABLE IF NOT EXISTS setup_defaults (
    owner TEXT PRIMARY KEY,
    data  TEXT NOT NULL
  );
`;

/**
 * What someone uses in more than one of their setups: home screens they saved,
 * and what a new setup starts with.
 */
export const homeLayouts: Migration = {
  id: 63,
  name: 'home_layouts',
  up: { sqlite: table('INTEGER'), postgres: table('BIGINT') },
};

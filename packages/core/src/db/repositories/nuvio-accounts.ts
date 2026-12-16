import { getDb } from '../db.js';
import { sql } from '../sql.js';
import type { NuvioAddonRow } from '../../linked-accounts/nuvio-merge.js';
import { APIError, ErrorCode } from '../../utils/constants.js';
import {
  decryptString,
  encryptString,
  generateUUID,
} from '../../utils/crypto.js';

/** How many earlier lists of one profile's addons are kept. */
const KEEP = 20;

export interface NuvioAccount {
  id: string;
  identity: string;
  /** Nuvio no longer accepts the sign-in. */
  expired: boolean;
}

/** Holds the sign-in. Must never be sent to a client. */
export interface SignedInNuvioAccount extends NuvioAccount {
  credentials: Record<string, string>;
}

export interface NuvioBackup {
  id: string;
  count: number;
  createdAt: number;
}

interface Row {
  id: string;
  identity: string;
  credentials: string;
  expired: number | string;
  [k: string]: unknown;
}

const seal = (value: unknown): string => {
  const { success, data } = encryptString(JSON.stringify(value));
  if (!success) throw new APIError(ErrorCode.ENCRYPTION_ERROR);
  return data;
};
const unseal = (value: string) => {
  const { success, data } = decryptString(value);
  if (!success) throw new APIError(ErrorCode.ENCRYPTION_ERROR);
  return JSON.parse(data);
};

const toAccount = (row: Row): NuvioAccount => ({
  id: row.id,
  identity: row.identity,
  expired: Number(row.expired) === 1,
});

export class NuvioAccountRepository {
  static async list(owner: string): Promise<NuvioAccount[]> {
    const rows = await getDb().query<Row>(
      sql`SELECT id, identity, expired FROM nuvio_accounts
           WHERE owner = ${owner} ORDER BY created_at ASC`
    );
    return rows.map(toAccount);
  }

  static async open(
    owner: string,
    id: string
  ): Promise<SignedInNuvioAccount | null> {
    const row = await getDb().maybeOne<Row>(
      sql`SELECT id, identity, expired, credentials FROM nuvio_accounts
           WHERE owner = ${owner} AND id = ${id}`
    );
    return row
      ? { ...toAccount(row), credentials: unseal(row.credentials) }
      : null;
  }

  /** Signing in again renews the one there was. */
  static async save(
    owner: string,
    identity: string,
    credentials: Record<string, string>
  ): Promise<void> {
    await getDb().exec(
      sql`INSERT INTO nuvio_accounts
            (id, owner, identity, credentials, expired, created_at)
          VALUES (${generateUUID()}, ${owner}, ${identity},
                  ${seal(credentials)}, 0, ${Date.now()})
          ON CONFLICT (owner, identity) DO UPDATE SET
            credentials = EXCLUDED.credentials, expired = 0`
    );
  }

  static async renew(
    id: string,
    credentials: Record<string, string>
  ): Promise<void> {
    await getDb().exec(
      sql`UPDATE nuvio_accounts
             SET credentials = ${seal(credentials)}, expired = 0
           WHERE id = ${id}`
    );
  }

  static async markExpired(id: string): Promise<void> {
    await getDb().exec(
      sql`UPDATE nuvio_accounts SET expired = 1 WHERE id = ${id}`
    );
  }

  static async remove(owner: string, id: string): Promise<void> {
    await getDb().exec(
      sql`DELETE FROM nuvio_accounts WHERE owner = ${owner} AND id = ${id}`
    );
  }

  /** The addresses can hold keys, so they are stored encrypted. */
  static async backUp(
    accountId: string,
    profile: number,
    addons: NuvioAddonRow[]
  ): Promise<string> {
    const id = generateUUID();
    await getDb().exec(
      sql`INSERT INTO nuvio_addon_backups
            (id, account_id, profile, addons, addon_count, created_at)
          VALUES (${id}, ${accountId}, ${profile}, ${seal(addons)},
                  ${addons.length}, ${Date.now()})`
    );
    await getDb().exec(
      sql`DELETE FROM nuvio_addon_backups
           WHERE account_id = ${accountId} AND profile = ${profile}
             AND id NOT IN
                 (SELECT id FROM nuvio_addon_backups
                   WHERE account_id = ${accountId} AND profile = ${profile}
                   ORDER BY created_at DESC LIMIT ${KEEP})`
    );
    return id;
  }

  static async backups(
    owner: string,
    accountId: string,
    profile: number
  ): Promise<NuvioBackup[]> {
    const rows = await getDb().query<{
      id: string;
      addon_count: number | string;
      created_at: number | string;
    }>(
      sql`SELECT b.id, b.addon_count, b.created_at
            FROM nuvio_addon_backups b
            JOIN nuvio_accounts a ON a.id = b.account_id
           WHERE a.owner = ${owner} AND a.id = ${accountId}
             AND b.profile = ${profile}
           ORDER BY b.created_at DESC`
    );
    return rows.map((row) => ({
      id: row.id,
      count: Number(row.addon_count),
      createdAt: Number(row.created_at),
    }));
  }

  static async backup(
    owner: string,
    id: string
  ): Promise<{
    account: string;
    profile: number;
    addons: NuvioAddonRow[];
  } | null> {
    const row = await getDb().maybeOne<{
      account_id: string;
      profile: number | string;
      addons: string;
    }>(
      sql`SELECT b.account_id, b.profile, b.addons
            FROM nuvio_addon_backups b
            JOIN nuvio_accounts a ON a.id = b.account_id
           WHERE a.owner = ${owner} AND b.id = ${id}`
    );
    return row
      ? {
          account: row.account_id,
          profile: Number(row.profile),
          addons: unseal(row.addons),
        }
      : null;
  }
}

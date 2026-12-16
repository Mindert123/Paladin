import { config as appConfig } from '../../config/index.js';
import { verifySession, type SessionUser } from '../../utils/auth.js';
import { APIError, ErrorCode } from '../../utils/constants.js';
import {
  generateUUID,
  getSimpleTextHash,
  getTextHash,
  verifyHash,
} from '../../utils/crypto.js';
import { getDb } from '../db.js';
import { sql } from '../sql.js';

export const MIN_ACCOUNT_PASSWORD = 8;
const MAX_ACCOUNT_PASSWORD = 200;
const USERNAME = /^[\p{L}\p{N}._-]{2,32}$/u;

export interface Account {
  id: string;
  username: string;
  /** Changes with the password, which ends every session made before. */
  stamp: string;
}

export interface AccountListItem {
  id: string;
  username: string;
  setups: number;
  createdAt: number;
  lastLoginAt: number;
}

interface AccountRow {
  id: string;
  username: string;
  password_hash: string;
  [k: string]: unknown;
}

const keyOf = (username: string) => username.normalize('NFKC').toLowerCase();

const toAccount = (row: AccountRow): Account => ({
  id: row.id,
  username: row.username,
  stamp: getSimpleTextHash(row.password_hash).slice(0, 16),
});

/** What `config_profiles` knows an account by. */
export const accountOwner = (id: string) => `account:${id}`;

const bad = (message: string) =>
  new APIError(ErrorCode.BAD_REQUEST, undefined, message);

function assertPassword(password: string): void {
  if (
    password.length < MIN_ACCOUNT_PASSWORD ||
    password.length > MAX_ACCOUNT_PASSWORD
  ) {
    throw bad(`Use a password of at least ${MIN_ACCOUNT_PASSWORD} characters`);
  }
}

/** Closed by default where the owner asks for a sign in to open the page. */
export function signUpOpen(): boolean {
  if (!appConfig.oidc.allowLocalLogin) return false;
  const { signUp, authRequired } = appConfig.api;
  return signUp === 'auto' ? !authRequired : signUp === 'on';
}

export class AccountRepository {
  static async create(rawName: string, password: string): Promise<Account> {
    const username = rawName.normalize('NFKC').trim();
    if (!USERNAME.test(username)) {
      throw bad(
        'Use 2 to 32 letters, numbers, dots, dashes or underscores for your username'
      );
    }
    assertPassword(password);
    const key = keyOf(username);
    const reserved = [...(appConfig.bootstrap.auth?.keys() ?? [])];
    const now = Date.now();
    const id = generateUUID();
    const inserted =
      !reserved.some((name) => keyOf(name) === key) &&
      (
        await getDb().exec(
          sql`INSERT INTO accounts
                (id, username, username_key, password_hash, created_at, last_login_at)
              VALUES
                (${id}, ${username}, ${key}, ${await getTextHash(password)}, ${now}, ${now})
              ON CONFLICT(username_key) DO NOTHING`
        )
      ).rowCount > 0;
    if (!inserted) {
      throw new APIError(
        ErrorCode.USER_ALREADY_EXISTS,
        409,
        'That username is taken'
      );
    }
    return (await this.get(id))!;
  }

  static async get(id: string): Promise<Account | null> {
    const row = await getDb().maybeOne<AccountRow>(
      sql`SELECT id, username, password_hash FROM accounts WHERE id = ${id}`
    );
    return row ? toAccount(row) : null;
  }

  static async signIn(
    username: string,
    password: string
  ): Promise<Account | null> {
    const row = await getDb().maybeOne<AccountRow>(
      sql`SELECT id, username, password_hash FROM accounts
           WHERE username_key = ${keyOf(username.trim())}`
    );
    if (!row || !(await verifyHash(password, row.password_hash))) return null;
    await getDb().exec(
      sql`UPDATE accounts SET last_login_at = ${Date.now()} WHERE id = ${row.id}`
    );
    return toAccount(row);
  }

  /** Signs out everywhere, also from the setups left open there. */
  static async setPassword(
    id: string,
    password: string
  ): Promise<Account | null> {
    assertPassword(password);
    await getDb().exec(
      sql`UPDATE accounts SET password_hash = ${await getTextHash(password)}
           WHERE id = ${id}`
    );
    await getDb().exec(
      sql`DELETE FROM config_sessions
           WHERE uuid IN (SELECT uuid FROM config_profiles
                           WHERE owner = ${accountOwner(id)})`
    );
    return this.get(id);
  }

  static async list(): Promise<AccountListItem[]> {
    const rows = await getDb().query<{
      id: string;
      username: string;
      setups: number | string;
      created_at: number | string;
      last_login_at: number | string;
    }>(
      sql`SELECT a.id, a.username, a.created_at, a.last_login_at,
                 (SELECT COUNT(*) FROM config_profiles p
                   WHERE p.owner = ${'account:'} || a.id) AS setups
            FROM accounts a
           ORDER BY a.username_key`
    );
    return rows.map((row) => ({
      id: row.id,
      username: row.username,
      setups: Number(row.setups),
      createdAt: Number(row.created_at),
      lastLoginAt: Number(row.last_login_at),
    }));
  }

  /** Takes its setups along, except those another account has too. */
  static async remove(id: string): Promise<boolean> {
    const owner = accountOwner(id);
    return getDb().tx(async (tx) => {
      const res = await tx.exec(sql`DELETE FROM accounts WHERE id = ${id}`);
      if (res.rowCount === 0) return false;
      await tx.exec(
        sql`DELETE FROM users
             WHERE uuid IN
                   (SELECT uuid FROM config_profiles WHERE owner = ${owner})
               AND uuid NOT IN
                   (SELECT uuid FROM config_profiles WHERE owner <> ${owner})`
      );
      await tx.exec(sql`DELETE FROM config_profiles WHERE owner = ${owner}`);
      await tx.exec(sql`DELETE FROM nuvio_accounts WHERE owner = ${owner}`);
      await tx.exec(sql`DELETE FROM home_layouts WHERE owner = ${owner}`);
      await tx.exec(sql`DELETE FROM setup_defaults WHERE owner = ${owner}`);
      return true;
    });
  }
}

/** The user a session token stands for, if it still does. */
export async function resolveSession(
  token: string | undefined
): Promise<SessionUser | null> {
  const user = verifySession(token);
  if (!user?.account) return user;
  const account = await AccountRepository.get(user.account.id);
  return account?.stamp === user.account.stamp ? user : null;
}

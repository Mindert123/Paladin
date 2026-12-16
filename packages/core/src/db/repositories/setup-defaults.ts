import { getDb } from '../db.js';
import { sql } from '../sql.js';
import type { UserData } from '../schemas.js';
import { APIError, ErrorCode } from '../../utils/constants.js';
import { decryptString, encryptString } from '../../utils/crypto.js';

/** What someone's new setups start with. Encrypted, as it can hold keys. */
export class SetupDefaultsRepository {
  static async get(owner: string): Promise<Partial<UserData>> {
    const row = await getDb().maybeOne<{ data: string }>(
      sql`SELECT data FROM setup_defaults WHERE owner = ${owner}`
    );
    if (!row) return {};
    const decrypted = decryptString(row.data);
    // Another secret key than it was saved with. It can be set again.
    return decrypted.success ? JSON.parse(decrypted.data) : {};
  }

  static async set(owner: string, data: Partial<UserData>): Promise<void> {
    const encrypted = encryptString(JSON.stringify(data));
    if (!encrypted.success) throw new APIError(ErrorCode.ENCRYPTION_ERROR);
    await getDb().exec(
      sql`INSERT INTO setup_defaults (owner, data)
          VALUES (${owner}, ${encrypted.data})
          ON CONFLICT (owner) DO UPDATE SET data = EXCLUDED.data`
    );
  }
}

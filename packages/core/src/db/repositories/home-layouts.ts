import { getDb } from '../db.js';
import { sql } from '../sql.js';
import type { HomeLayout } from '../schemas.js';
import { APIError, ErrorCode } from '../../utils/constants.js';
import { generateUUID } from '../../utils/crypto.js';

const MOST = 50;

export interface SavedHomeLayout {
  id: string;
  name: string;
  layout: HomeLayout;
  updatedAt: number;
}

export class HomeLayoutRepository {
  static async list(owner: string): Promise<SavedHomeLayout[]> {
    const rows = await getDb().query<{
      id: string;
      name: string;
      layout: string;
      updated_at: number | string;
    }>(
      sql`SELECT id, name, layout, updated_at FROM home_layouts
           WHERE owner = ${owner} ORDER BY updated_at DESC`
    );
    return rows.map(({ id, name, layout, updated_at }) => ({
      ...{ id, name },
      layout: JSON.parse(layout),
      updatedAt: Number(updated_at),
    }));
  }

  /** One with the same name takes the place of the one there was. */
  static async save(
    owner: string,
    name: string,
    layout: HomeLayout
  ): Promise<void> {
    const saved = await this.list(owner);
    if (saved.length >= MOST && !saved.some((s) => s.name === name))
      throw new APIError(
        ErrorCode.FORBIDDEN,
        undefined,
        `You can save at most ${MOST} layouts`
      );
    await getDb().exec(
      sql`INSERT INTO home_layouts (id, owner, name, layout, updated_at)
          VALUES (${generateUUID()}, ${owner}, ${name},
                  ${JSON.stringify(layout)}, ${Date.now()})
          ON CONFLICT (owner, name) DO UPDATE SET
            layout = EXCLUDED.layout, updated_at = EXCLUDED.updated_at`
    );
  }

  static async remove(owner: string, id: string): Promise<void> {
    await getDb().exec(
      sql`DELETE FROM home_layouts WHERE owner = ${owner} AND id = ${id}`
    );
  }
}

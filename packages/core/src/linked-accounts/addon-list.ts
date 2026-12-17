import { APIError, ErrorCode } from '../utils/constants.js';
import { reloaded } from './matching.js';
import { addonKey, mergeAddons, type NuvioAddonRow } from './nuvio-merge.js';

/** What can be done to a profile's addons. `key` is `addonKey` of one of them. */
export type AddonChange =
  /** Takes the place of the first of `instead` that is there. */
  | { op: 'add'; url: string; instead?: string[] }
  | { op: 'remove'; key: string }
  | { op: 'enable'; key: string; enabled: boolean }
  | { op: 'rename'; key: string; name: string }
  | { op: 'replace'; key: string; url: string }
  /** Without a key, all of them. */
  | { op: 'reinstall'; key?: string }
  | { op: 'order'; keys: string[] }
  | { op: 'list'; addons: NuvioAddonRow[] };

/** The address as Nuvio takes it, from one copied out of an app or a browser. */
export function addonAddress(raw: string): string {
  const url = raw.trim().replace(/^stremio:\/\//i, 'https://');
  if (!/^https?:\/\/[^/\s]+/i.test(url) || !URL.canParse(url)) {
    throw new APIError(
      ErrorCode.BAD_REQUEST,
      400,
      'That is not a link to an addon. It starts with https:// and usually ends with manifest.json.'
    );
  }
  return url;
}

/** Nuvio keeps some addresses without it. */
export function manifestOf(address: string): string {
  const [path, ...query] = address.split('?');
  const whole = /\/manifest\.json$/i.test(path)
    ? path
    : `${path.replace(/\/+$/, '')}/manifest.json`;
  return [whole, ...query].join('?');
}

/** The profile's addons after a change, the whole list as Nuvio wants it. */
export function changeAddons(
  rows: readonly NuvioAddonRow[],
  change: AddonChange
): NuvioAddonRow[] {
  const at = (key: string) => (row: NuvioAddonRow) => addonKey(row.url) === key;
  const edit = (key: string, patch: Partial<NuvioAddonRow>) =>
    rows.map((row) => (at(key)(row) ? { ...row, ...patch } : row));

  /** Puts `url` where `key` is, and not anywhere else as well. */
  const swap = (key: string, url: string, patch: Partial<NuvioAddonRow>) => {
    const index = rows.findIndex(at(key));
    if (index < 0) return rows;
    return rows.flatMap((row, i) =>
      i === index
        ? [{ ...row, ...patch, url }]
        : at(key)(row) || at(addonKey(url))(row)
          ? []
          : [row]
    );
  };

  const next = ((): readonly NuvioAddonRow[] => {
    switch (change.op) {
      case 'add': {
        const { url, instead = [] } = change;
        const there = rows.some(at(addonKey(url)));
        const old = rows.find((row) => instead.includes(addonKey(row.url)));
        return there || !old
          ? mergeAddons(rows, [{ url }]).addons
          : swap(addonKey(old.url), url, { name: undefined });
      }
      case 'remove':
        return rows.filter((row) => !at(change.key)(row));
      case 'enable':
        return edit(change.key, { enabled: change.enabled });
      case 'rename':
        return edit(change.key, { name: change.name.trim() || undefined });
      case 'replace':
        return swap(change.key, change.url, {});
      case 'reinstall':
        return rows.map((row) =>
          !change.key || at(change.key)(row)
            ? { ...row, url: reloaded(row.url) }
            : row
        );
      case 'order': {
        // One added in Nuvio in the meantime stays, at the end.
        const place = (row: NuvioAddonRow) => {
          const index = change.keys.indexOf(addonKey(row.url));
          return index < 0 ? change.keys.length : index;
        };
        return [...rows].sort((a, b) => place(a) - place(b));
      }
      case 'list':
        return change.addons;
    }
  })();

  // Nuvio's apps take an empty list for a mistake, and keep what they have.
  if (rows.length && !next.length) {
    throw new APIError(
      ErrorCode.BAD_REQUEST,
      400,
      'Nuvio needs at least one addon on a profile. Add another one first, or turn this one off.'
    );
  }
  return next.map(({ url, name, enabled }, sort_order) => ({
    url,
    ...(name ? { name } : {}),
    enabled: enabled ?? true,
    sort_order,
  }));
}

/** Whether Nuvio would notice no difference. */
export const sameAddons = (
  a: readonly NuvioAddonRow[],
  b: readonly NuvioAddonRow[]
) => {
  const text = (rows: readonly NuvioAddonRow[]) =>
    JSON.stringify(
      rows.map((row) => [row.url, row.name || '', row.enabled ?? true])
    );
  return text(a) === text(b);
};

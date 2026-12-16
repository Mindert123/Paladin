import type { UserData } from '@aiostreams/core';
import { describe, expect, it } from 'vitest';
import { defaultsFrom, PARTS, partsIn, withDefaults } from '../setup-defaults';

const service = (id: string, key: string, enabled = true) =>
  ({ id, enabled, credentials: { apiKey: key } }) as never;
const setup = {
  presets: [{ type: 'torrentio' }],
  services: [service('torbox', 'a'), service('realdebrid', 'b', false)],
  tmdbApiKey: 't',
  homeLanguage: 'nl',
  excludedResolutions: ['720p'],
  excludedQualities: [],
  excludeCachedFromAddons: ['x'],
  nuvioCollections: [],
} as unknown as UserData;

describe('defaults for new setups', () => {
  it('take the chosen parts, and never addons or a home screen', () => {
    expect(defaultsFrom(setup, ['accounts', 'language'])).toEqual({
      services: [service('torbox', 'a')],
      tmdbApiKey: 't',
      homeLanguage: 'nl',
    });
    const all = defaultsFrom(
      setup,
      PARTS.map((p) => p.id)
    );
    expect(Object.keys(all).sort()).toEqual([
      'excludedResolutions',
      'homeLanguage',
      'services',
      'tmdbApiKey',
    ]);
    expect(partsIn(all).map((p) => p.id)).toEqual([
      'accounts',
      'language',
      'filters',
    ]);
  });

  it('keep the accounts a setup already had', () => {
    const other = {
      ...setup,
      services: [service('torbox', 'old'), service('premiumize', 'p')],
    } as UserData;
    const next = withDefaults(other, defaultsFrom(setup, ['accounts']));
    expect(next.services).toEqual([
      service('torbox', 'a'),
      service('premiumize', 'p'),
    ]);
    expect(next.presets).toBe(other.presets);
  });
});

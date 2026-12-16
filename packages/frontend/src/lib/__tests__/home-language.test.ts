import { existsSync } from 'node:fs';
import { describe, expect, it } from 'vitest';
import type { NuvioFolder, UserData } from '@aiostreams/core';
import { HOME_ROWS, homeRow } from '../../../../core/src/utils/home-rows';
import {
  NUVIO_REGIONS,
  NUVIO_SERVICES,
  NUVIO_THEMES,
  nuvioFolderArt,
  nuvioServiceRows,
  nuvioThemeRows,
} from '../../../../core/src/utils/nuvio-services';
import {
  LAYOUTS,
  layoutCollections,
} from '../../components/menu/nuvio/layouts';
import {
  HOME_LANGUAGES,
  homeName,
} from '../../../../core/src/utils/home-names';
import { withHomeLanguage } from '../home-language';

const OTHERS = HOME_LANGUAGES.map((l) => l.value).filter((l) => l !== 'en');
const ENGLISH =
  /\b(movies|popular on|highly|top rated|latest|favourites|kids|from the|the best|animated|korean)\b|\{/i;

describe('names on the home screen', () => {
  it('have nothing English left in another language', () => {
    const names = [
      ...HOME_ROWS.map((row) => row.name),
      ...NUVIO_THEMES.map((theme) => theme.name),
      ...NUVIO_THEMES.flatMap(nuvioThemeRows).map((row) => row.title),
      ...NUVIO_SERVICES.flatMap(nuvioServiceRows).map((row) => row.title),
      ...LAYOUTS.flatMap((l) => l.rows('US')).map((row) => row.title),
    ];
    for (const language of OTHERS)
      for (const name of names) {
        const shown = homeName(name, language);
        expect(shown, `${name} in ${language}`).not.toMatch(ENGLISH);
        expect(shown.trim(), name).not.toBe('');
      }
    for (const name of names) expect(homeName(name, 'en')).toBe(name);
  });

  it('are put together the way the language does', () => {
    expect(homeName('Highly rated comedy', 'nl')).toBe(
      'Hoog gewaardeerd: komedie'
    );
    expect(homeName('Highly rated comedy', 'de')).toBe('Top bewertet: Komödie');
    expect(homeName('Favourites from the 1990s', 'nl')).toBe(
      'Favorieten uit de jaren 90'
    );
    expect(homeName('Favourites from the 2000s', 'de')).toBe(
      'Lieblingsfilme der 2000er'
    );
    expect(homeName('Popular on Netflix', 'fr')).toBe('Populaires sur Netflix');
    expect(homeName('Latest Netflix series', 'es-MX')).toBe(
      'Series nuevas: Netflix'
    );
    expect(homeName('Popular 80s movies', 'fr')).toBe(
      'Films populaires : années 80'
    );
    expect(homeName('My own name', 'nl')).toBe('My own name');
  });

  it('are on the covers of folders, which are all there', () => {
    const missing = NUVIO_THEMES.flatMap(({ id }) =>
      ['en', ...OTHERS].flatMap((language) => {
        const folder = { service: id } as NuvioFolder;
        const art = nuvioFolderArt(folder, language);
        return [art.coverImageUrl, art.titleLogoUrl].filter(
          (file) => !file || !existsSync(`public${file}`)
        );
      })
    );
    expect(missing).toEqual([]);
  });

  const home = (region: string) =>
    ({
      presets: [{ type: 'home-rows', instanceId: 'abc', enabled: true }],
      catalogModifications: [
        ...HOME_ROWS.map(({ id, name, type }) => ({
          id: `abce3b0.${id}`,
          name,
          type,
        })),
        { id: 'other1234.popular-movies', name: 'Popular', type: 'movie' },
      ],
      nuvioCollections: LAYOUTS.flatMap((layout) =>
        layoutCollections(layout, region)
      ),
    }) as unknown as UserData;

  it('go from any language to any other and back', () => {
    const english = home(NUVIO_REGIONS[0]);
    let now = english;
    for (const language of OTHERS) now = withHomeLanguage(now, language);
    expect(now.homeLanguage).toBe('no');
    expect(now.nuvioCollections![1].title).toBe('Hva har du lyst på?');
    expect(JSON.stringify(withHomeLanguage(now, 'en'))).toBe(
      JSON.stringify(english)
    );
  });

  it('stay when someone made them up, or another addon did', () => {
    const start = home('NL');
    start.catalogModifications![0].name = 'Friday films';
    start.nuvioCollections![0].title = 'Ours';
    const dutch = withHomeLanguage(start, 'nl');
    const name = (id: string) =>
      dutch.catalogModifications!.find((m) => m.id.endsWith(`.${id}`))!.name;
    expect(homeRow('popular-movies')).toBe(HOME_ROWS[0]);
    expect(name('popular-movies')).toBe('Friday films');
    expect(name('christmas-movies')).toBe('Kerst');
    expect(dutch.catalogModifications!.at(-1)!.name).toBe('Popular');
    expect(dutch.nuvioCollections![0].title).toBe('Ours');
  });
});

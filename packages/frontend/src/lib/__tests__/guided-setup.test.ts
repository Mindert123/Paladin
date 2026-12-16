import { describe, expect, it } from 'vitest';
import type { StatusResponse, UserData } from '@aiostreams/core';
import { SERVICE_DETAILS } from '../../../../core/src/utils/constants';
import { homeRow } from '../../../../core/src/utils/home-rows';
import { NUVIO_REGIONS } from '../../../../core/src/utils/nuvio-services';
import {
  LAYOUTS,
  layoutCollections,
} from '../../components/menu/nuvio/layouts';
import {
  addonsFor,
  answersFrom,
  applyAnswers,
  indexerOption,
  waysWithoutAccount,
  withLayout,
  type Answers,
} from '../guided-setup';
import { AI_SERVICES, aiMissing } from '../ai-services';

const preset = (
  ID: string,
  services: string[],
  types: string[],
  options: object[] = []
) => ({
  ID,
  NAME: ID,
  SUPPORTED_SERVICES: services,
  SUPPORTED_STREAM_TYPES: types,
  OPTIONS: options,
});
const p2p = { id: 'includeP2P', type: 'boolean', default: false };
const settings = {
  services: SERVICE_DETAILS,
  presets: [
    preset('torrentio', ['realdebrid', 'torbox'], ['p2p', 'debrid']),
    preset('home-rows', [], []),
    preset('comet', ['realdebrid', 'torbox'], ['p2p', 'debrid'], [p2p]),
    preset('knaben', ['realdebrid', 'qbittorrent'], ['debrid']),
    preset('easynews-search', ['easynews', 'nzbdav'], ['usenet']),
    preset(
      'newznab',
      ['torbox', 'nzbdav'],
      ['usenet'],
      [
        {
          id: 'api',
          type: 'nab-endpoint',
          subOptions: [
            { id: 'url', options: [{ label: 'Geek', value: 'https://geek' }] },
          ],
        },
      ]
    ),
    preset(
      'opensubtitles-v3-plus',
      [],
      [],
      [
        {
          id: 'language',
          type: 'multi-select',
          options: [
            { value: 'nl', label: 'Dutch' },
            { value: 'pt-br', label: 'Portuguese (BR)' },
            { value: 'af', label: 'Afrikaans' },
            { value: 'en', label: 'English' },
          ],
        },
      ]
    ),
  ],
} as unknown as StatusResponse['settings'];

const own = { type: 'custom', instanceId: '001', enabled: true, options: {} };
const empty = { presets: [], services: [] } as unknown as UserData;
const answers = (change: Partial<Answers>): Answers => ({
  ...answersFrom(empty, settings),
  ...change,
});
const types = (data: UserData) => data.presets.map((p) => p.type);

describe('guided setup', () => {
  it('never shows plain torrents unless they were picked', () => {
    const debrid = answers({ ways: ['debrid'], accounts: ['realdebrid'] });
    const safe = applyAnswers(empty, debrid, settings, true);
    expect(safe.excludedStreamTypes).toEqual(['p2p']);
    expect(
      safe.presets.find((p) => p.type === 'comet')?.options.includeP2P
    ).toBe(false);

    // Left on from before, but torrents are no longer picked.
    const changed = applyAnswers(
      empty,
      { ...debrid, direct: true },
      settings,
      true
    );
    expect(changed.excludedStreamTypes).toEqual(['p2p']);
    expect(changed.excludedStreamExpressions).toEqual([]);

    const open = applyAnswers(
      safe,
      answers({ ways: ['torrents'], direct: true }),
      settings,
      false
    );
    expect(open.excludedStreamTypes).toEqual([]);
    expect(open.excludedStreamExpressions).toHaveLength(1);
    expect(
      open.presets.find((p) => p.type === 'comet')?.options.includeP2P
    ).toBe(true);
  });

  it('only offers addons the picked accounts can use', () => {
    const names = (a: Answers) => addonsFor(a, settings).map((x) => x.type);
    expect(names(answers({ ways: ['torrents'], direct: true }))).toEqual([
      'torrentio',
      'comet',
    ]);
    expect(
      names(answers({ ways: ['torrents'], accounts: ['qbittorrent'] }))
    ).toEqual(['knaben']);
    expect(
      names(answers({ ways: ['usenet'], accounts: ['easynews'] }))
    ).toEqual(['easynews-search']);
  });

  it('asks for an indexer unless Easynews does the searching', () => {
    const usenet = (accounts: Answers['accounts']) =>
      indexerOption(answers({ ways: ['usenet'], accounts }), settings);
    expect(usenet(['easynews'])).toBeUndefined();
    expect(usenet(['nzbdav'])?.id).toBe('api');
    expect(usenet(['torbox'])?.id).toBe('api');
  });

  it('wants an account for every way, and lets TorBox cover two', () => {
    const ways: Answers['ways'] = ['debrid', 'usenet'];
    expect(
      waysWithoutAccount(answers({ ways, accounts: ['realdebrid'] }), settings)
    ).toEqual(['usenet']);
    expect(
      waysWithoutAccount(answers({ ways, accounts: ['torbox'] }), settings)
    ).toEqual([]);
  });

  it('keeps what it does not ask about', () => {
    const before = {
      presets: [own],
      services: [
        { id: 'alldebrid', enabled: true, credentials: { apiKey: 'old' } },
      ],
      excludedQualities: ['CAM'],
      excludedResolutions: ['144p'],
    } as unknown as UserData;
    const after = applyAnswers(
      before,
      answers({
        ways: ['debrid', 'usenet'],
        accounts: ['torbox'],
        credentials: { service_torbox_apiKey: ' new ' },
        indexer: { url: 'https://geek', apiKey: 'k' },
        subtitles: ['en'],
        picture: '1080p',
      }),
      settings,
      false
    );
    expect(types(after)).toEqual([
      'custom',
      'torrentio',
      'comet',
      'opensubtitles-v3-plus',
      'newznab',
    ]);
    expect(after.presets.at(-1)?.options).toMatchObject({
      name: 'Geek',
      api: { url: 'https://geek', apiKey: 'k' },
    });
    expect(after.services).toEqual([
      { id: 'torbox', enabled: true, credentials: { apiKey: 'new' } },
      { id: 'alldebrid', enabled: false, credentials: { apiKey: 'old' } },
    ]);
    expect(after.excludedQualities).toEqual(['CAM', 'BluRay REMUX']);
    expect(after.excludedResolutions).toEqual(['144p', '2160p', '1440p']);
    expect(after.formatter).toBeUndefined();

    // Running it again starts from these answers and changes nothing.
    const again = answersFrom(after, settings);
    expect(again.picture).toBe('1080p');
    expect(
      applyAnswers(
        after,
        { ...again, ways: ['debrid', 'usenet'] },
        settings,
        false
      )
    ).toEqual(after);
  });

  it('translates subtitles from English, and forgets it was added', () => {
    const ai = { on: true, baseUrl: 'https://ai', model: 'm', key: ' k ' };
    const made = applyAnswers(
      empty,
      answers({ subtitles: ['nl', 'pt-br', 'af'], ai }),
      settings,
      true
    );
    expect(made.subtitleTranslation).toMatchObject({
      enabled: true,
      languages: ['Dutch', 'Portuguese (Brazil)'],
    });
    expect(made.subtitleTranslationKey).toBe('k');
    expect(made.presets[0].options.language).toEqual([
      ...['nl', 'pt-br', 'af', 'en'],
    ]);
    const again = answersFrom(made, settings);
    expect(again.subtitles).toEqual(['nl', 'pt-br', 'af']);

    const off = applyAnswers(
      made,
      { ...again, ai: { ...again.ai, on: false } },
      settings,
      false
    );
    expect(off.subtitleTranslation?.enabled).toBe(false);
    expect(off.presets[0].options.language).not.toContain('en');
  });

  it('asks a key of a known service, and an address and model of your own', () => {
    const { baseUrl, model } = AI_SERVICES[0];
    expect(aiMissing({ baseUrl, model, key: '' })).toBe('an AI key');
    expect(aiMissing({ baseUrl, model, key: 'k' })).toBeUndefined();
    const own = { baseUrl: 'http://192.168.1.10:11434', model: 'm', key: '' };
    expect(aiMissing(own)).toBeUndefined();
    expect(aiMissing({ ...own, model: ' ' })).toBe('a model');
    expect(aiMissing({ ...own, baseUrl: '192.168.1.10' })).toContain('http');
  });

  it('keeps the poster service and home layout it was not asked to change', () => {
    const own = {
      ...empty,
      posterService: 'custom',
      customPosterUrl: 'https://p/{id}',
      nuvioCollections: [{ id: 'mine', title: 'Mine', folders: [] }],
    } as unknown as UserData;
    const start = answersFrom(own, settings);
    const same = applyAnswers(own, start, settings, false);
    expect(same.posterService).toBe('custom');
    expect(same.customPosterUrl).toBe('https://p/{id}');
    expect(same.nuvioCollections?.[0].id).toBe('mine');

    const changed = applyAnswers(
      own,
      {
        ...start,
        poster: { service: 'rpdb', key: 'abc' },
        layout: 'films',
      },
      settings,
      false
    );
    expect(changed).toMatchObject({ posterService: 'rpdb', rpdbApiKey: 'abc' });
    expect(changed.nuvioCollections?.[0].title).toBe('Streaming');

    const stremio = applyAnswers(
      own,
      { ...start, layout: 'films', app: 'stremio' },
      settings,
      false
    );
    expect(stremio.nuvioCollections?.[0].id).toBe('mine');
  });
});

describe('ready-made layouts', () => {
  it('puts its rows first, and no list of debrid files', () => {
    const before = {
      ...empty,
      presets: [
        { type: 'torrentio', instanceId: '00a', enabled: true, options: {} },
        own,
      ],
      catalogModifications: [
        { id: '00axxxx.torrentio-torbox-torrents', type: 'other' },
        { id: '001xxxx.mine', type: 'movie' },
      ],
      nuvioCollections: [{ id: 'mine', title: 'Mine', folders: [] }],
    } as unknown as UserData;
    const pick = (id: string) => LAYOUTS.find((l) => l.id === id)!;
    const films = withLayout(before, pick('films'), 'NL', settings);
    const ids = (data: UserData) =>
      data.catalogModifications!.map((m) => m.id.split('.')[1]);
    expect(ids(films)).toEqual([...pick('films').titles('NL'), 'mine']);
    expect(films.presets[0].options.resources).toEqual(['stream']);
    expect(types(films)).toEqual(['torrentio', 'custom', 'home-rows']);

    const next = withLayout(films, pick('series'), 'NL', settings);
    expect(ids(next)).toEqual([...pick('series').titles('NL'), 'mine']);
    expect(types(next)).toEqual(types(films));

    const both = withLayout(films, pick('kids'), 'NL', settings, true);
    expect(ids(both)).toEqual([
      'mine',
      ...pick('films').titles('NL'),
      ...pick('kids').titles('NL'),
    ]);
    expect(both.nuvioCollections!.length).toBeGreaterThan(
      films.nuvioCollections!.length
    );
  });

  it('only asks for rows there are', () => {
    for (const layout of LAYOUTS)
      for (const region of NUVIO_REGIONS) {
        const rows = layout.titles(region);
        expect(rows.length, layout.name).toBeGreaterThan(3);
        expect(
          rows.filter((id) => !homeRow(id)),
          layout.name
        ).toEqual([]);
      }
  });

  it('can all be saved, in every country', () => {
    for (const layout of LAYOUTS)
      for (const region of NUVIO_REGIONS)
        for (const { title, folders } of layoutCollections(layout, region)) {
          const where = `${layout.name}, ${title}, ${region}`;
          expect(folders.length, where).toBeGreaterThan(0);
          expect(folders.length, where).toBeLessThanOrEqual(100);
          expect(new Set(folders.map((f) => f.id)).size, where).toBe(
            folders.length
          );
          for (const folder of folders)
            expect(folder.sources.length, folder.title).toBeGreaterThan(0);
        }
  });
});

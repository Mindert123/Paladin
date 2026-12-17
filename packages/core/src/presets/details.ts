import { Addon, Option, UserData } from '../db/index.js';
import type { DetailsConfig } from '../builtins/details/index.js';
import { appConfig, constants, toUrlSafeBase64 } from '../utils/index.js';
import { ANIME_DETAILS, DETAILS_PRESET } from '../utils/anime-sources.js';
import { HOME_LANGUAGES } from '../utils/home-names.js';
import { baseOptions, Preset } from './preset.js';

export class DetailsPreset extends Preset {
  static override get METADATA() {
    const supportedResources = [
      constants.META_RESOURCE,
      constants.CATALOG_RESOURCE,
    ];
    const options: Option[] = [
      ...baseOptions('Detail pages', supportedResources).filter(
        (option) => option.id !== 'url' && option.id !== 'resources'
      ),
      {
        id: 'language',
        name: 'Language',
        description:
          'Of titles, descriptions, episodes and genres, where TMDB has them. The rest stays in English. Needs a TMDB key on the Services page.',
        type: 'select',
        required: true,
        default: 'home',
        options: [
          { value: 'home', label: 'Same as the home screen' },
          ...HOME_LANGUAGES,
        ],
      },
      {
        id: 'anime',
        name: 'Anime',
        description:
          'Where the poster and the description of an anime come from. These sites write in English, so a translation from TMDB goes first when there is one.',
        type: 'select',
        required: true,
        default: 'tmdb',
        options: [
          { value: 'off', label: 'I do not watch anime' },
          ...ANIME_DETAILS.map(({ id, name }) => ({ value: id, label: name })),
        ],
      },
      {
        id: 'malClientId',
        name: 'MyAnimeList client ID',
        description:
          'Only for anime from MyAnimeList. Free: make one at [myanimelist.net/apiconfig](https://myanimelist.net/apiconfig).',
        type: 'password',
        required: false,
      },
    ];

    return {
      ID: DETAILS_PRESET,
      NAME: 'Detail pages',
      LOGO: '/logo.png',
      URL: [`${appConfig.bootstrap.internalUrl}/builtins/details`],
      TIMEOUT: appConfig.presets.defaultTimeout,
      USER_AGENT: appConfig.http.defaultUserAgent,
      SUPPORTED_SERVICES: [],
      DESCRIPTION:
        'Detail pages and search in your own language, with anime from AniList, Kitsu or MyAnimeList. Put it above other addons that have detail pages, and Paladin above Cinemeta in your app.',
      OPTIONS: options,
      SUPPORTED_STREAM_TYPES: [],
      SUPPORTED_RESOURCES: supportedResources,
      CATEGORY: constants.PresetCategory.META_CATALOGS,
      BUILTIN: true,
    };
  }

  static async generateAddons(
    userData: UserData,
    options: Record<string, any>
  ): Promise<Addon[]> {
    const anime = options.anime ?? 'tmdb';
    if (anime === 'mal' && !options.malClientId)
      throw new Error('Anime from MyAnimeList needs a client ID');
    const config: DetailsConfig = {
      language:
        (options.language === 'home' ? undefined : options.language) ??
        userData.homeLanguage ??
        'en',
      anime,
      tmdbApiKey: userData.tmdbApiKey,
      tmdbAccessToken: userData.tmdbAccessToken,
      ...(anime === 'mal' && { malClientId: options.malClientId }),
    };
    return [
      {
        name: options.name || this.METADATA.NAME,
        manifestUrl: `${this.METADATA.URL[0]}/${toUrlSafeBase64(JSON.stringify(config))}/manifest.json`,
        enabled: true,
        library: false,
        resources: this.METADATA.SUPPORTED_RESOURCES,
        timeout: options.timeout || this.METADATA.TIMEOUT,
        preset: { id: '', type: this.METADATA.ID, options },
        headers: { 'User-Agent': this.METADATA.USER_AGENT },
      },
    ];
  }
}

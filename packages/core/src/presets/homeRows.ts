import { Addon, Option, UserData } from '../db/index.js';
import { appConfig, constants } from '../utils/index.js';
import { HOME_ROWS, HOME_ROWS_PRESET } from '../utils/home-rows.js';
import { baseOptions, Preset } from './preset.js';

const ROWS = HOME_ROWS.map(({ id, name, type }) => ({
  value: id,
  label: `${name} - ${type === 'movie' ? 'Movies' : 'Series'}`,
}));

export class HomeRowsPreset extends Preset {
  static override get METADATA() {
    const supportedResources = [constants.CATALOG_RESOURCE];
    const options: Option[] = [
      ...baseOptions('Home rows', supportedResources).filter(
        (option) => option.id !== 'url' && option.id !== 'resources'
      ),
      {
        id: 'rows',
        name: 'Rows',
        description:
          'Which rows to put on the home screen. Change their order on the Home Layout page.',
        type: 'multi-select',
        required: true,
        options: ROWS,
        default: [
          'popular-movies',
          'popular-series',
          'new-movies',
          'new-series',
        ],
      },
    ];

    return {
      ID: HOME_ROWS_PRESET,
      NAME: 'Home rows',
      LOGO: '/logo.png',
      URL: [`${appConfig.bootstrap.internalUrl}/builtins/home-rows`],
      TIMEOUT: appConfig.presets.defaultTimeout,
      USER_AGENT: appConfig.http.defaultUserAgent,
      SUPPORTED_SERVICES: [],
      DESCRIPTION:
        'Rows for your home screen: popular, new and highly rated titles, themes such as Christmas, genres, decades, streaming services and anime. No key needed.',
      OPTIONS: options,
      SUPPORTED_STREAM_TYPES: [],
      SUPPORTED_RESOURCES: supportedResources,
      CATEGORY: constants.PresetCategory.META_CATALOGS,
      BUILTIN: true,
    };
  }

  static async generateAddons(
    _userData: UserData,
    options: Record<string, any>
  ): Promise<Addon[]> {
    const known = new Set(ROWS.map((row) => row.value));
    const rows = (options.rows ?? []).filter((id: string) => known.has(id));
    if (!rows.length) throw new Error('Home rows needs at least one row');
    return [
      {
        name: options.name || this.METADATA.NAME,
        manifestUrl: `${this.METADATA.URL[0]}/${rows.join(',')}/manifest.json`,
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

import { Router, Request, Response, NextFunction } from 'express';
import {
  AIOStreams,
  APIError,
  config as appConfig,
  constants,
  serviceRowCatalogs,
  UserData,
  userScopeIdSuffix,
} from '@aiostreams/core';
import { Manifest } from '@aiostreams/core';
import { createLogger } from '@aiostreams/core';

const logger = createLogger('server');
const router: Router = Router();

export default router;

/** The id the installed addon has, which Nuvio's collections refer to. */
export const addonIdOf = (config?: UserData): string =>
  config
    ? `${appConfig.branding.addonId}.${userScopeIdSuffix(config)}`
    : appConfig.branding.addonId;

const manifest = async (config?: UserData): Promise<Manifest> => {
  const addonId = addonIdOf(config);
  let catalogs: Manifest['catalogs'] = [];
  let resources: Manifest['resources'] = [];
  let addonCatalogs: Manifest['addonCatalogs'] = [];
  let epgProvider = false;
  let catchupDays = 0;
  if (config) {
    const aiostreams = new AIOStreams(config, { skipFailedAddons: true });

    await aiostreams.initialise();

    const rows = serviceRowCatalogs(config);
    catalogs = [...aiostreams.getCatalogs(), ...rows];
    resources = aiostreams.getResources();
    if (
      rows.length &&
      !resources.some((r) => typeof r !== 'string' && r.name === 'catalog')
    ) {
      resources = [
        ...resources,
        { name: 'catalog', types: ['movie', 'series'] },
      ];
    }
    addonCatalogs = aiostreams.getAddonCatalogs();
    epgProvider = aiostreams.isEpgProvider();
    catchupDays = aiostreams.catchupDays();
  }
  return {
    name: config?.addonName || appConfig.branding.addonName,
    id: addonId,
    version:
      appConfig.bootstrap.version === 'unknown'
        ? '0.0.0'
        : appConfig.bootstrap.version,
    description: config?.addonDescription || appConfig.bootstrap.description,
    catalogs,
    resources,
    types: resources.reduce((types, resource) => {
      const resourceTypes =
        typeof resource === 'string' ? [resource] : resource.types;
      return [...new Set([...types, ...resourceTypes])];
    }, [] as string[]),
    logo:
      config?.addonLogo ||
      `${appConfig.bootstrap.baseUrl}/logo${
        appConfig.branding.alternateDesign ? '_alt' : ''
      }.png`,
    background: config?.addonBackground,
    behaviorHints: {
      configurable: true,
      configurationRequired: config ? false : true,
      ...(epgProvider && { epgProvider }),
      ...(catchupDays && { catchupDays }),
    },
    addonCatalogs,
    stremioAddonsConfig:
      appConfig.api.stremioAddonsConfigIssuer &&
      appConfig.api.stremioAddonsConfigSignature
        ? {
            issuer: appConfig.api.stremioAddonsConfigIssuer,
            signature: appConfig.api.stremioAddonsConfigSignature,
          }
        : undefined,
  };
};

router.get(
  '/',
  async (req: Request, res: Response<Manifest>, next: NextFunction) => {
    logger.info({ uuid: req.userData?.uuid }, 'received request for manifest');
    try {
      res.status(200).json(await manifest(req.userData));
    } catch (error) {
      logger.error(`Failed to generate manifest: ${error}`);
      next(new APIError(constants.ErrorCode.INTERNAL_SERVER_ERROR));
    }
  }
);

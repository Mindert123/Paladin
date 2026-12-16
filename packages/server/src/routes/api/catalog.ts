import { Router, Request, Response, NextFunction } from 'express';
import { createResponse } from '../../utils/responses.js';
import {
  catalogApiRateLimiter,
  linkedAccountsRateLimiter,
  stremioCatalogRateLimiter,
} from '../../middlewares/ratelimit.js';
import { attachSession, injectAccessKey } from '../../middlewares/auth.js';
import {
  createLogger,
  UserData,
  AIOStreams,
  UserDataSchema,
  validateConfig,
  APIError,
  constants,
  UserRepository,
  mergeConfigs,
  requiresOnlyGenre,
  HomeRows,
  makeLayout,
} from '@aiostreams/core';
import { z } from 'zod';

const router: Router = Router();

const logger = createLogger('server');
const OwnCatalog = z.object({ row: z.string().max(4000) });

/** What a catalog that is being made would show. Asked for with every change. */
router.post(
  '/own',
  stremioCatalogRateLimiter,
  async (req: Request, res: Response) => {
    const { row } = OwnCatalog.parse(req.body);
    let data;
    try {
      data = await HomeRows.preview(row);
    } catch (error) {
      throw new APIError(
        constants.ErrorCode.BAD_REQUEST,
        undefined,
        error instanceof Error ? error.message : undefined
      );
    }
    res.status(200).json(createResponse({ success: true, data }));
  }
);

const AiService = z.object({
  baseUrl: z.url({ protocol: /^https?$/ }),
  model: z.string().min(1).max(200),
  apiKey: z.string().max(1000).optional(),
});
const Wish = z.object({
  service: AiService.extend({ backup: AiService.optional() }),
  wish: z.string().trim().min(1).max(1000),
  before: z
    .object({
      name: z.string().max(100),
      rows: z.array(z.string().max(4000)).max(50),
      collections: z
        .array(
          z.object({
            title: z.string().max(100),
            folders: z.array(z.string().max(50)).max(50),
          })
        )
        .max(20),
    })
    .optional(),
  language: z.string().regex(/^[a-z]{2}(-[A-Z]{2})?$/),
  region: z.string().regex(/^[A-Z]{2}$/),
});

/** A home screen by someone's own AI service. */
router.post(
  '/ai-layout',
  linkedAccountsRateLimiter,
  async (req: Request, res: Response) => {
    const { service, ...wish } = Wish.parse(req.body);
    let data;
    try {
      data = await makeLayout(service, wish);
    } catch (error) {
      throw new APIError(
        constants.ErrorCode.BAD_REQUEST,
        undefined,
        error instanceof Error ? error.message : undefined
      );
    }
    res.status(200).json(createResponse({ success: true, data }));
  }
);

router.use(catalogApiRateLimiter);
router.use(attachSession);

router.post('/', async (req: Request, res: Response, next: NextFunction) => {
  const { userData } = req.body;
  try {
    let validatedUserData: UserData;

    let configToValidate: UserData = userData;
    if (userData.parentConfig?.uuid) {
      let parent: UserData;
      try {
        const rawParent = await UserRepository.getRawUser(
          userData.parentConfig.uuid,
          userData.parentConfig.password
        );
        if (!rawParent) throw new Error('Parent config not found');
        parent = rawParent;
      } catch (error) {
        return Promise.reject(
          new APIError(
            constants.ErrorCode.PARENT_CONFIG_UNAVAILABLE,
            undefined,
            error instanceof APIError ? error.message : String(error)
          )
        );
      }
      const merged = mergeConfigs(parent, userData);
      merged.trusted = parent.trusted || userData.trusted;
      configToValidate = merged;
    }

    injectAccessKey(req, configToValidate);

    try {
      validatedUserData = await validateConfig(configToValidate, {
        skipErrorsFromAddonsOrProxies: false,
        decryptValues: true,
        increasedManifestTimeout: true,
        bypassManifestCache: true,
      });
    } catch (error) {
      if (
        error instanceof APIError &&
        error.code === constants.ErrorCode.ADDON_PASSWORD_INVALID
      ) {
        next(
          new APIError(
            constants.ErrorCode.ADDON_PASSWORD_INVALID,
            undefined,
            'Please make sure the addon password is provided and correct by attempting to create/save a user first'
          )
        );
        return;
      }
      next(
        new APIError(
          constants.ErrorCode.USER_INVALID_CONFIG,
          undefined,
          error instanceof Error ? error.message : undefined
        )
      );
      return;
    }
    validatedUserData.catalogModifications = undefined;
    validatedUserData.newCatalogsDisabled = undefined;
    validatedUserData.upstreamCatalogOrder = undefined;

    const aio = new AIOStreams(validatedUserData);
    await aio.initialise();
    // return minimal catalog data
    const catalogs = aio.getCatalogs().map((catalog) => ({
      id: catalog.id,
      name: catalog.name,
      type: catalog.type,
      addonName: aio.getAddon(catalog.id.split('.')[0])?.name,

      hideable: catalog.extra
        ? catalog.extra.every((e) => !e.isRequired)
        : true,
      genreRequired: requiresOnlyGenre(catalog.extra),
      searchable: catalog.extra
        ? catalog.extra?.findIndex(
            (e) => e.name === 'search' && !e.isRequired
          ) !== -1
        : false,
    }));
    res.status(200).json(createResponse({ success: true, data: catalogs }));
  } catch (error) {
    if (error instanceof APIError) {
      next(error);
    } else {
      next(new APIError(constants.ErrorCode.INTERNAL_SERVER_ERROR));
    }
  }
});

export default router;

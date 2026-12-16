import { Router, Request, Response } from 'express';
import {
  APIError,
  appConfig,
  constants,
  homeAnchors,
  NuvioBadgeLook,
  nuvioBadgeSvg,
  servesServiceRows,
  toNuvioBadgeJson,
  toNuvioJson,
  UserData,
} from '@aiostreams/core';
import { addonIdOf } from './manifest.js';

const router: Router = Router();

const baseUrlOf = (req: Request) =>
  appConfig.bootstrap.baseUrl?.replace(/\/$/, '') ||
  `${req.protocol}://${req.get('host')}`;

const collectionsOf = (req: Request, userData: UserData) =>
  toNuvioJson(
    userData,
    addonIdOf(userData),
    baseUrlOf(req),
    servesServiceRows(userData)
  );

/** A badge of a pack, drawn from its address. Public, as it holds nothing private. */
export const nuvioBadge = (req: Request, res: Response) => {
  const look = NuvioBadgeLook.safeParse({
    ...req.query,
    ...Object.fromEntries(
      ['color', 'fill', 'border', 'ink']
        .filter((key) => req.query[key])
        .map((key) => [key, `#${req.query[key]}`])
    ),
  });
  if (!look.success) {
    res.status(404).end();
    return;
  }
  res
    .status(200)
    .set('Cache-Control', 'public, max-age=31536000, immutable')
    .type('image/svg+xml')
    .send(nuvioBadgeSvg(look.data));
};

/** A badge pack made on the Badges page, to import in Nuvio by address. */
router.get('/badges/:id.json', (req: Request, res: Response) => {
  const pack = req.userData?.nuvioBadgePacks?.find(
    (p) => p.id === req.params.id
  );
  if (!pack) {
    res.status(404).json({ error: 'There is no such badge pack' });
    return;
  }
  res
    .status(200)
    .set('Cache-Control', 'no-store')
    .json(toNuvioBadgeJson(pack, baseUrlOf(req)));
});

/** The collections made on the Home Layout page, to import in Nuvio by address. */
router.get('/collections.json', (req: Request, res: Response) => {
  if (!req.userData) {
    throw new APIError(constants.ErrorCode.USER_INVALID_DETAILS);
  }
  res
    .status(200)
    .set('Cache-Control', 'no-store')
    .json(collectionsOf(req, req.userData));
});

/** The same with their places on the home screen, for a push to Nuvio. */
router.get('/layout.json', (req: Request, res: Response) => {
  if (!req.userData) {
    throw new APIError(constants.ErrorCode.USER_INVALID_DETAILS);
  }
  res
    .status(200)
    .set('Cache-Control', 'no-store')
    .json({
      collections: collectionsOf(req, req.userData),
      anchors: homeAnchors(req.userData),
    });
});

export default router;

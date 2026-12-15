import { Router, Request, Response } from 'express';
import { APIError, constants, toNuvioJson } from '@aiostreams/core';
import { addonIdOf } from './manifest.js';

const router: Router = Router();

/** The collections made on the Nuvio Home page, to import in Nuvio by address. */
router.get('/collections.json', (req: Request, res: Response) => {
  if (!req.userData) {
    throw new APIError(constants.ErrorCode.USER_INVALID_DETAILS);
  }
  res
    .status(200)
    .set('Cache-Control', 'no-store')
    .json(toNuvioJson(req.userData, addonIdOf(req.userData)));
});

export default router;

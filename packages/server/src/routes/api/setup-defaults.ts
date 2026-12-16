import { Router } from 'express';
import { SetupDefaultsRepository } from '@aiostreams/core';
import { z } from 'zod';
import { attachSession, requireSession } from '../../middlewares/auth.js';
import { formatApiRateLimiter } from '../../middlewares/ratelimit.js';
import { createResponse } from '../../utils/responses.js';

/** What the new setups of whoever is signed in start with. */
const router: Router = Router();

// Not the limit of the user API, which opening a setup nearly fills by itself.
router.use(formatApiRateLimiter);
router.use(attachSession);
router.use(requireSession);

// A part of a setup, which is checked whole once one is made of it.
const Save = z.object({ data: z.record(z.string(), z.unknown()) });

router.get('/', async (req, res) => {
  const data = await SetupDefaultsRepository.get(req.user!.owner);
  res.status(200).json(createResponse({ success: true, data }));
});

router.put('/', async (req, res) => {
  const { data } = Save.parse(req.body);
  await SetupDefaultsRepository.set(req.user!.owner, data);
  res.status(200).json(createResponse({ success: true }));
});

export default router;

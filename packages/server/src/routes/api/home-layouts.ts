import { Router } from 'express';
import { HomeLayoutRepository, HomeLayoutSchema } from '@aiostreams/core';
import { z } from 'zod';
import { attachSession, requireSession } from '../../middlewares/auth.js';
import { formatApiRateLimiter } from '../../middlewares/ratelimit.js';
import { createResponse } from '../../utils/responses.js';

/** The home layouts of whoever is signed in. */
const router: Router = Router();

// Not the limit of the user API, which opening a setup nearly fills by itself.
router.use(formatApiRateLimiter);
router.use(attachSession);
router.use(requireSession);

const Save = z.object({
  name: z.string().trim().min(1).max(64),
  layout: HomeLayoutSchema,
});

router.get('/', async (req, res) => {
  const data = await HomeLayoutRepository.list(req.user!.owner);
  res.status(200).json(createResponse({ success: true, data }));
});

router.post('/', async (req, res) => {
  const { name, layout } = Save.parse(req.body);
  await HomeLayoutRepository.save(req.user!.owner, name, layout);
  res.status(200).json(createResponse({ success: true }));
});

router.delete('/:id', async (req, res) => {
  await HomeLayoutRepository.remove(req.user!.owner, req.params.id);
  res.status(200).json(createResponse({ success: true }));
});

export default router;

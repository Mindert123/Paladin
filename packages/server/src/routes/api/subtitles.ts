import { Router, Request, Response } from 'express';
import { LANGUAGES, testTranslation } from '@aiostreams/core';
import { z } from 'zod';
import { corsMiddleware } from '../../middlewares/cors.js';
import { linkedAccountsRateLimiter } from '../../middlewares/ratelimit.js';
import { createResponse } from '../../utils/responses.js';

const router: Router = Router();
router.use(corsMiddleware);

const TestSchema = z.object({
  baseUrl: z.url(),
  apiKey: z.string().optional(),
  model: z.string().min(1),
  language: z.enum(LANGUAGES),
});

/** The service's own message is the answer here, so a failure is data too. */
router.post(
  '/test',
  linkedAccountsRateLimiter,
  async (req: Request, res: Response) => {
    const { language, ...service } = TestSchema.parse(req.body);
    const data = await testTranslation(service, language).then(
      (text) => ({ ok: true as const, text }),
      (error) => ({
        ok: false as const,
        error: error instanceof Error ? error.message : String(error),
      })
    );
    res.status(200).json(createResponse({ success: true, data }));
  }
);

export default router;

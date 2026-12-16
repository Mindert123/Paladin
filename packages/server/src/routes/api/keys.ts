import { Router, Request, Response } from 'express';
import { verifyKey, VerifyKeySchema } from '@aiostreams/core';
import { corsMiddleware } from '../../middlewares/cors.js';
import { createResponse } from '../../utils/responses.js';

const router: Router = Router();
router.use(corsMiddleware);

/** Whether a service accepts a key. A refusal is an answer, not an error. */
router.post('/verify', async (req: Request, res: Response) => {
  const data = await verifyKey(VerifyKeySchema.parse(req.body));
  res.status(200).json(createResponse({ success: true, data }));
});

export default router;

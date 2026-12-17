import { Router, type Request, type RequestHandler } from 'express';
import { AddonManager, APIError, constants } from '@aiostreams/core';
import { z } from 'zod';
import { attachSession, requireSession } from '../../middlewares/auth.js';
import {
  formatApiRateLimiter,
  linkedAccountsRateLimiter,
} from '../../middlewares/ratelimit.js';
import { createResponse } from '../../utils/responses.js';

/** The Nuvio accounts of whoever is signed in, and the addons on them. */
const router: Router = Router();

// Only for who is signed in, and switching a few addons is a few requests.
router.use(formatApiRateLimiter);
router.use(attachSession);
router.use(requireSession);

const Key = z.string().min(1).max(8192);
const Address = z.string().trim().min(1).max(8192);
const Target = z.object({
  account: z.string().min(1).max(64),
  profile: z.number().int().min(1).max(50),
});

const SignIn = z.object({
  email: z.string().trim().min(1).max(320),
  password: z.string().min(1).max(1024),
});
const Info = z.object({
  urls: z.array(Address).max(200),
  fresh: z.boolean().optional(),
});
const Change = z.object({
  targets: z.array(Target).min(1).max(200),
  change: z.discriminatedUnion('op', [
    z.object({ op: z.literal('add'), url: Address }),
    z.object({ op: z.literal('setup'), setup: z.string().min(1).max(64) }),
    z.object({ op: z.literal('remove'), key: Key }),
    z.object({ op: z.literal('enable'), key: Key, enabled: z.boolean() }),
    z.object({
      op: z.literal('rename'),
      key: Key,
      name: z.string().trim().max(100),
    }),
    z.object({ op: z.literal('replace'), key: Key, url: Address }),
    z.object({ op: z.literal('reinstall'), key: Key.optional() }),
    z.object({ op: z.literal('order'), keys: z.array(Key).min(1).max(500) }),
    z.object({ op: z.literal('copy'), from: Target }),
  ]),
});
const Restore = z.object({
  backups: z.array(z.string().min(1).max(64)).min(1).max(200),
});

const handle =
  (action: (req: Request, owner: string) => Promise<unknown>): RequestHandler =>
  async (req, res, next) => {
    try {
      const data = await action(req, req.user!.owner);
      // The addresses of addons can hold keys.
      res.setHeader('Cache-Control', 'no-store');
      res.status(200).json(createResponse({ success: true, data }));
    } catch (error) {
      next(
        error instanceof APIError
          ? error
          : error instanceof z.ZodError
            ? new APIError(
                constants.ErrorCode.BAD_REQUEST,
                undefined,
                error.issues.map((issue) => issue.message).join('; ')
              )
            : new APIError(constants.ErrorCode.INTERNAL_SERVER_ERROR)
      );
    }
  };

router.get(
  '/',
  handle((_req, owner) => AddonManager.list(owner))
);

router.post(
  '/',
  linkedAccountsRateLimiter,
  handle(async (req, owner) => {
    await AddonManager.signIn(owner, SignIn.parse(req.body));
    return { signedIn: true };
  })
);

router.delete(
  '/:id',
  handle(async (req, owner) => {
    await AddonManager.signOut(owner, String(req.params.id));
    return { signedOut: true };
  })
);

router.post(
  '/info',
  handle(async (req) => {
    const { urls, fresh } = Info.parse(req.body);
    return AddonManager.info(urls, fresh);
  })
);

router.post(
  '/change',
  handle(async (req, owner) => {
    const { targets, change } = Change.parse(req.body);
    return AddonManager.change(owner, targets, change);
  })
);

router.post(
  '/restore',
  handle(async (req, owner) =>
    AddonManager.restore(owner, Restore.parse(req.body).backups)
  )
);

router.get(
  '/:id/profiles/:profile/backups',
  handle(async (req, owner) =>
    AddonManager.backups(
      owner,
      String(req.params.id),
      z.coerce.number().int().parse(req.params.profile)
    )
  )
);

export default router;

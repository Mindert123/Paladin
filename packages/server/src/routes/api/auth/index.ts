import { Router, type Request, type Response } from 'express';
import {
  AccountRepository,
  APIError,
  ConfigSessionRepository,
  constants,
  createLogger,
  validateCredentials,
  isAdminUser,
  getEffectivePermissions,
  signUpOpen,
  ACCOUNT_PERMISSIONS,
  config as appConfig,
} from '@aiostreams/core';
import { loginRateLimiter } from '../../../middlewares/ratelimit.js';
import {
  attachSession,
  requireSession,
  setSessionCookie,
  clearSessionCookie,
  clearConfigSessionCookie,
  readConfigSessionToken,
} from '../../../middlewares/auth.js';
import { createResponse } from '../../../utils/responses.js';
import oidcRouter from './oidc.js';

const router: Router = Router();
const logger = createLogger('server');

router.use(oidcRouter);

/** Signs in to an account someone made themself. */
function enterAccount(
  req: Request,
  res: Response,
  account: { id: string; username: string; stamp: string },
  detail: string
) {
  const { username } = account;
  setSessionCookie(
    req,
    res,
    { username, account },
    req.body.remember !== false
  );
  res.status(200).json(
    createResponse({
      success: true,
      detail,
      data: {
        username,
        isAdmin: false,
        permissions: ACCOUNT_PERMISSIONS,
        source: 'account',
      },
    })
  );
}

const missing = (fields: string) =>
  new APIError(
    constants.ErrorCode.MISSING_REQUIRED_FIELDS,
    undefined,
    `${fields} are required`
  );

// POST /auth/sign-up: make an account and sign in to it.
router.post('/sign-up', loginRateLimiter, async (req, res, next) => {
  const { username, password } = req.body ?? {};
  if (typeof username !== 'string' || typeof password !== 'string') {
    next(missing('username and password'));
    return;
  }
  if (!signUpOpen()) {
    next(
      new APIError(
        constants.ErrorCode.FORBIDDEN,
        undefined,
        'Signing up is turned off here. Ask the owner.'
      )
    );
    return;
  }
  try {
    const account = await AccountRepository.create(username, password);
    logger.info({ account: account.id }, 'someone signed up');
    enterAccount(req, res, account, 'Account created');
  } catch (error) {
    next(error);
  }
});

// POST /auth/password: also ends this account's other sessions.
router.post(
  '/password',
  loginRateLimiter,
  requireSession,
  async (req, res, next) => {
    const { current, password } = req.body ?? {};
    const { account, username } = req.user!;
    if (typeof current !== 'string' || typeof password !== 'string') {
      next(missing('current and password'));
      return;
    }
    try {
      if (!account) {
        throw new APIError(
          constants.ErrorCode.FORBIDDEN,
          undefined,
          'The owner of this server sets your password'
        );
      }
      if (!(await AccountRepository.signIn(username, current))) {
        throw new APIError(
          constants.ErrorCode.UNAUTHORIZED,
          undefined,
          'Your current password is not right'
        );
      }
      const changed = await AccountRepository.setPassword(account.id, password);
      if (!changed) throw new APIError(constants.ErrorCode.UNAUTHORIZED);
      enterAccount(req, res, changed, 'Password changed');
    } catch (error) {
      next(error);
    }
  }
);

// POST /auth/login — validate credentials, set the session cookie.
router.post('/login', loginRateLimiter, async (req, res, next) => {
  if (!appConfig.oidc.allowLocalLogin) {
    next(
      new APIError(
        constants.ErrorCode.FORBIDDEN,
        undefined,
        'Password login is disabled on this instance'
      )
    );
    return;
  }
  const { username, password } = req.body ?? {};
  if (typeof username !== 'string' || typeof password !== 'string') {
    next(missing('username and password'));
    return;
  }

  if (!validateCredentials(username, password)) {
    try {
      const account = await AccountRepository.signIn(username, password);
      if (account) {
        enterAccount(req, res, account, 'Logged in successfully');
        return;
      }
    } catch (error) {
      next(error);
      return;
    }
    logger.warn(`Failed login attempt for user "${username}"`);
    next(
      new APIError(
        constants.ErrorCode.UNAUTHORIZED,
        undefined,
        'Invalid username or password'
      )
    );
    return;
  }

  const permissions = [...getEffectivePermissions(username)];
  setSessionCookie(req, res, { username, permissions, source: 'password' });
  res.status(200).json(
    createResponse({
      success: true,
      detail: 'Logged in successfully',
      data: {
        username,
        isAdmin: isAdminUser(username),
        permissions,
        source: 'password',
      },
    })
  );
});

// POST /auth/logout — also closes the configuration left open in this browser,
// or the next person here would find it.
router.post('/logout', async (req, res) => {
  const opened = readConfigSessionToken(req);
  if (opened) {
    await ConfigSessionRepository.deleteByToken(opened).catch((error) =>
      logger.error(error)
    );
  }
  clearConfigSessionCookie(res);
  clearSessionCookie(res);
  res.status(200).json(
    createResponse({
      success: true,
      detail: 'Logged out successfully',
    })
  );
});

// GET /auth/me — current session user, or 401.
router.get('/me', attachSession, (req, res, next) => {
  if (!req.user) {
    next(new APIError(constants.ErrorCode.UNAUTHORIZED));
    return;
  }
  res.status(200).json(
    createResponse({
      success: true,
      data: {
        username: req.user.username,
        isAdmin: req.user.isAdmin,
        permissions: req.user.permissions,
        source: req.user.source,
      },
    })
  );
});

export default router;

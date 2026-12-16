import { Router, Request, Response, NextFunction } from 'express';
import {
  AIOStreams,
  SubtitleResponse,
  createLogger,
  StremioTransformer,
  readTranslation,
  titleOf,
  translateSubtitle,
  translationServiceOf,
} from '@aiostreams/core';
import { trackResource } from '../../middlewares/analytics.js';
import { rawExtras } from '../../utils/extras.js';

const logger = createLogger('server');
const router: Router = Router();

router.use(trackResource('subtitle'));

interface SubtitleParams {
  type: string;
  id: string;
  extras?: string; // optional
}

router.get(
  '/:type/:id{/:extras}.json',
  async (
    req: Request<SubtitleParams>,
    res: Response<SubtitleResponse>,
    next: NextFunction
  ) => {
    if (!req.userData) {
      res.status(200).json(
        StremioTransformer.createDynamicError('subtitles', {
          errorDescription: 'Please configure the addon first',
        })
      );
      return;
    }
    const transformer = new StremioTransformer(req.userData);
    try {
      const { type, id } = req.params;
      const extras = rawExtras(req);

      res
        .status(200)
        .json(
          transformer.transformSubtitles(
            await (
              await new AIOStreams(req.userData).initialise()
            ).getSubtitles(type, id, extras)
          )
        );
    } catch (error) {
      let errorMessage =
        error instanceof Error ? error.message : 'Unknown error';
      let errors = [
        {
          description: errorMessage,
        },
      ];
      if (transformer.showError('subtitles', errors)) {
        logger.error(
          `Unexpected error during subtitle retrieval: ${errorMessage}`
        );
        res.status(200).json(
          StremioTransformer.createDynamicError('subtitles', {
            errorDescription: errorMessage,
          })
        );
        return;
      }
      next(error);
    }
  }
);

/** A translation that `getSubtitles` listed. */
router.get('/translated/:file.srt', async (req: Request, res: Response) => {
  const { userData } = req;
  const service = userData && translationServiceOf(userData);
  const translation = readTranslation(String(req.params.file));
  if (
    !service ||
    !translation ||
    !userData.subtitleTranslation?.languages?.includes(translation.language)
  ) {
    res.status(404).end();
    return;
  }
  try {
    const { body, complete, done } = await translateSubtitle(
      service,
      translation.language,
      translation.url,
      () => titleOf(userData, translation.type, translation.id)
    );
    res
      .status(200)
      .set('Cache-Control', complete ? 'public, max-age=86400' : 'no-store')
      .type('application/x-subrip; charset=utf-8')
      .send(body);
    if (userData.subtitleTranslation.nextEpisode === false) return;
    // After this one, as both count towards the same limits.
    await done;
    const engine = await new AIOStreams(userData).initialise();
    await engine.translateNextEpisode(translation);
  } catch (error) {
    const message = error instanceof Error ? error.message : String(error);
    if (res.headersSent) {
      logger.warn(`Could not translate the next episode: ${message}`);
    } else {
      res.status(502).type('text/plain').send(message);
    }
  }
});

export default router;

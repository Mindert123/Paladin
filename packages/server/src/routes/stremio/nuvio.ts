import { Router, Request, Response, NextFunction } from 'express';
import {
  APIError,
  appConfig,
  constants,
  NUVIO_SERVICE_ROWS,
  nuvioService,
  nuvioServiceFilters,
  TMDB_IMAGES,
  tmdbFor,
  toNuvioJson,
} from '@aiostreams/core';
import { addonIdOf } from './manifest.js';

const router: Router = Router();

/** The collections made on the Nuvio Home page, to import in Nuvio by address. */
router.get('/collections.json', (req: Request, res: Response) => {
  if (!req.userData) {
    throw new APIError(constants.ErrorCode.USER_INVALID_DETAILS);
  }
  const baseUrl =
    appConfig.bootstrap.baseUrl?.replace(/\/$/, '') ||
    `${req.protocol}://${req.get('host')}`;
  res
    .status(200)
    .set('Cache-Control', 'no-store')
    .json(toNuvioJson(req.userData, addonIdOf(req.userData), baseUrl));
});

/**
 * A row of a streaming service, for the preview only: Nuvio asks TMDB itself.
 * 404 without a TMDB key.
 */
router.get(
  '/services/:service/:row.json',
  async (
    req: Request<{ service: string; row: string }>,
    res: Response,
    next: NextFunction
  ) => {
    try {
      const service = nuvioService(req.params.service);
      const row = NUVIO_SERVICE_ROWS.find((r) => r.id === req.params.row);
      const tmdb = req.userData && tmdbFor(req.userData);
      if (!service || !row || !tmdb) {
        res.status(404).json({ metas: [] });
        return;
      }
      const region = /^[A-Z]{2}$/.test(String(req.query.region))
        ? String(req.query.region)
        : undefined;
      const filters = nuvioServiceFilters(service, row, region);
      const titles = await tmdb.discover(row.mediaType, {
        sort_by: row.sortBy,
        watch_region: filters.watchRegion,
        with_watch_providers: filters.withWatchProviders,
        with_watch_monetization_types: 'flatrate|free|ads|rent|buy',
        ...(filters.withGenres && { with_genres: filters.withGenres }),
        ...(filters.voteCountGte && {
          'vote_count.gte': String(filters.voteCountGte),
        }),
      });
      res.status(200).json({
        metas: titles.map((title) => ({
          id: `tmdb:${title.tmdbId}`,
          name: title.title,
          poster: title.posterPath && `${TMDB_IMAGES}w342${title.posterPath}`,
          background:
            title.backdropPath && `${TMDB_IMAGES}w1280${title.backdropPath}`,
          description: title.overview,
          releaseInfo: title.date?.slice(0, 4),
        })),
      });
    } catch (error) {
      next(error);
    }
  }
);

export default router;

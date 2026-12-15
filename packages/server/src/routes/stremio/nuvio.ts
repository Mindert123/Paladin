import { Router, Request, Response, NextFunction } from 'express';
import {
  APIError,
  appConfig,
  constants,
  NuvioServiceSource,
  nuvioServiceQuery,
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
  '/discover.json',
  async (req: Request, res: Response, next: NextFunction) => {
    try {
      const { since, genre, minRating, region, ...rest } = req.query;
      const number = (value: unknown) => (value ? Number(value) : undefined);
      const source = NuvioServiceSource.safeParse({
        ...rest,
        title: '-',
        originals: 'originals' in rest,
        since: number(since),
        genre: number(genre),
        minRating: number(minRating),
      });
      const query =
        source.data &&
        nuvioServiceQuery(
          source.data,
          /^[A-Z]{2}$/.test(String(region)) ? String(region) : undefined
        );
      const tmdb = req.userData && tmdbFor(req.userData);
      if (!query || !tmdb) {
        res.status(404).json({ metas: [] });
        return;
      }
      const { filters, mediaType, sortBy } = query;
      const date =
        mediaType === 'movie' ? 'primary_release_date' : 'first_air_date';
      const params = {
        sort_by: sortBy,
        with_genres: filters.withGenres,
        [`${date}.gte`]: filters.releaseDateGte,
        'vote_average.gte': filters.voteAverageGte,
        'vote_count.gte': filters.voteCountGte,
        with_networks: filters.withNetworks,
        watch_region: filters.watchRegion,
        with_watch_providers: filters.withWatchProviders,
        with_watch_monetization_types: 'flatrate|free|ads|rent|buy',
      };
      const titles = await tmdb.discover(
        mediaType,
        Object.fromEntries(
          Object.entries(params).flatMap(([key, value]) =>
            value ? [[key, String(value)]] : []
          )
        )
      );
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

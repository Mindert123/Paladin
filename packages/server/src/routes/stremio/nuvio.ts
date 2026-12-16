import { Router, Request, Response, NextFunction } from 'express';
import {
  APIError,
  appConfig,
  constants,
  homeAnchors,
  NuvioBadgeLook,
  NuvioServiceSource,
  nuvioBadgeSvg,
  nuvioServiceQuery,
  TMDB_IMAGES,
  tmdbFor,
  toNuvioBadgeJson,
  toNuvioJson,
} from '@aiostreams/core';
import { addonIdOf } from './manifest.js';

const router: Router = Router();

const baseUrlOf = (req: Request) =>
  appConfig.bootstrap.baseUrl?.replace(/\/$/, '') ||
  `${req.protocol}://${req.get('host')}`;

/** A badge of a pack, drawn from its address. Public, as it holds nothing private. */
export const nuvioBadge = (req: Request, res: Response) => {
  const look = NuvioBadgeLook.safeParse({
    ...req.query,
    ...Object.fromEntries(
      ['color', 'fill', 'border', 'ink']
        .filter((key) => req.query[key])
        .map((key) => [key, `#${req.query[key]}`])
    ),
  });
  if (!look.success) {
    res.status(404).end();
    return;
  }
  res
    .status(200)
    .set('Cache-Control', 'public, max-age=31536000, immutable')
    .type('image/svg+xml')
    .send(nuvioBadgeSvg(look.data));
};

/** A badge pack made on the Badges page, to import in Nuvio by address. */
router.get('/badges/:id.json', (req: Request, res: Response) => {
  const pack = req.userData?.nuvioBadgePacks?.find(
    (p) => p.id === req.params.id
  );
  if (!pack) {
    res.status(404).json({ error: 'There is no such badge pack' });
    return;
  }
  res
    .status(200)
    .set('Cache-Control', 'no-store')
    .json(toNuvioBadgeJson(pack, baseUrlOf(req)));
});

/** The collections made on the Home Layout page, to import in Nuvio by address. */
router.get('/collections.json', (req: Request, res: Response) => {
  if (!req.userData) {
    throw new APIError(constants.ErrorCode.USER_INVALID_DETAILS);
  }
  res
    .status(200)
    .set('Cache-Control', 'no-store')
    .json(toNuvioJson(req.userData, addonIdOf(req.userData), baseUrlOf(req)));
});

/** The same with their places on the home screen, for a push to Nuvio. */
router.get('/layout.json', (req: Request, res: Response) => {
  if (!req.userData) {
    throw new APIError(constants.ErrorCode.USER_INVALID_DETAILS);
  }
  res
    .status(200)
    .set('Cache-Control', 'no-store')
    .json({
      collections: toNuvioJson(
        req.userData,
        addonIdOf(req.userData),
        baseUrlOf(req)
      ),
      anchors: homeAnchors(req.userData),
    });
});

/**
 * A row of a streaming service, for the preview only: Nuvio asks TMDB itself.
 * 404 without a TMDB key.
 */
router.get(
  '/discover.json',
  async (req: Request, res: Response, next: NextFunction) => {
    try {
      const { since, until, genre, minRating, company, region, ...rest } =
        req.query;
      const number = (value: unknown) => (value ? Number(value) : undefined);
      const source = NuvioServiceSource.safeParse({
        ...rest,
        title: '-',
        originals: 'originals' in rest,
        since: number(since),
        until: number(until),
        company: number(company),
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
        [`${date}.lte`]: filters.releaseDateLte,
        with_original_language: filters.withOriginalLanguage,
        with_companies: filters.withCompanies,
        'vote_average.gte': filters.voteAverageGte,
        'vote_count.gte': filters.voteCountGte,
        with_networks: filters.withNetworks,
        watch_region: filters.watchRegion,
        with_watch_providers: filters.withWatchProviders,
        with_watch_monetization_types:
          filters.withWatchProviders && 'flatrate|free|ads|rent|buy',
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

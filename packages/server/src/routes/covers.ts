import { Router } from 'express';
import {
  CoverLook,
  coverType,
  exampleCover,
  readCover,
} from '@aiostreams/core';

const router: Router = Router();
const MONTH = 30 * 24 * 60 * 60;

/** What a look is like, for the Home Layout page. */
router.get('/example.jpg', async (req, res, next) => {
  const { shape, style, rank } = req.query;
  const look = CoverLook.safeParse({
    style,
    ...Object.fromEntries(
      ['genre', 'rating', 'year'].map((key) => [key, req.query[key] !== '0'])
    ),
  });
  if (!look.success) {
    res.status(404).end();
    return;
  }
  try {
    const image = await exampleCover(
      look.data,
      shape === 'wide' ? 'wide' : 'tall',
      rank === '1' ? 1 : undefined
    );
    res
      .set('Cache-Control', 'public, max-age=3600')
      .type(coverType(look.data.style))
      .send(image);
  } catch (error) {
    next(error);
  }
});

/** A cover Paladin draws. Its address says all about it, and only to Paladin. */
router.get('/:cover.jpg', async (req, res, next) => {
  try {
    const found = await readCover(req.params.cover);
    if (found && 'image' in found) {
      res
        .set('Cache-Control', `public, max-age=${MONTH}, immutable`)
        .type(found.type)
        .send(found.image);
      return;
    }
    res.set('Cache-Control', 'public, max-age=3600');
    if (found?.poster && /^https?:\/\//.test(found.poster))
      res.redirect(302, found.poster);
    else res.status(404).end();
  } catch (error) {
    next(error);
  }
});

export default router;

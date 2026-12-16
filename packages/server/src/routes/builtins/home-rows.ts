import { Router } from 'express';
import { HomeRows } from '@aiostreams/core';
import { rawExtras } from '../../utils/extras.js';

const router: Router = Router();

router.get('/:rows/manifest.json', (req, res) => {
  res.json(HomeRows.manifest(req.params.rows));
});

router.get(
  '/:rows/catalog/:type/:id{/:extras}.json',
  async (req, res, next) => {
    try {
      const { rows, id } = req.params;
      res.json({ metas: await HomeRows.catalog(rows, id, rawExtras(req)) });
    } catch (error) {
      next(error);
    }
  }
);

export default router;

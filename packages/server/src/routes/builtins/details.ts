import { Router } from 'express';
import { Details, fromUrlSafeBase64 } from '@aiostreams/core';
import { rawExtras } from '../../utils/extras.js';

const router: Router = Router();
const read = (config: string) => JSON.parse(fromUrlSafeBase64(config));

router.get('/:config/manifest.json', (req, res) => {
  res.json(Details.manifest(read(req.params.config)));
});

router.get('/:config/meta/:type/:id.json', async (req, res, next) => {
  try {
    const { config, type, id } = req.params;
    res.json({ meta: await Details.meta(read(config), type, id) });
  } catch (error) {
    next(error);
  }
});

router.get(
  '/:config/catalog/:type/:id{/:extras}.json',
  async (req, res, next) => {
    try {
      const { config, id } = req.params;
      res.json({
        metas: await Details.catalog(read(config), id, rawExtras(req)),
      });
    } catch (error) {
      next(error);
    }
  }
);

export default router;

import cors from 'cors';
import express, { type NextFunction, type Request, type Response } from 'express';
import helmet from 'helmet';
import { env } from './config/env.js';
import { checkDatabaseHealth, ensureDbInitialized } from './db/adapter.js';
import { ensureCoreDefaults } from './db/seed.js';
import authRoutes from './routes/authRoutes.js';
import { cartRouter } from './routes/cartRoutes.js';
import { adminCategoryRouter, publicCategoryRouter } from './routes/categoryRoutes.js';
import { adminColorLibraryRouter } from './routes/colorLibraryRoutes.js';
import { adminCollectionRouter, publicCollectionRouter } from './routes/collectionRoutes.js';
import { adminFooterRouter, publicFooterRouter } from './routes/footerRoutes.js';
import { adminHeroRouter, publicHeroRouter } from './routes/heroRoutes.js';
import { adminOrderRouter, publicOrderRouter } from './routes/orderRoutes.js';
import { adminPdpRouter, publicPdpRouter } from './routes/pdpSettingsRoutes.js';
import { adminProductRouter, publicProductRouter } from './routes/productRoutes.js';
import { adminReviewRouter, publicReviewRouter } from './routes/reviewRoutes.js';
import { ensureUploadDirs } from './services/imageService.js';

const app = express();

app.use(
  helmet({
    crossOriginResourcePolicy: { policy: 'cross-origin' },
  })
);

app.use(
  cors({
    origin: env.isVercel ? true : env.corsOrigin.split(',').map((o) => o.trim()),
    credentials: true,
  })
);

app.use(express.json({ limit: '2mb' }));

if (!env.isVercel) {
  ensureUploadDirs();
  app.use(
    '/uploads',
    express.static(env.uploadDir, {
      maxAge: '7d',
      immutable: false,
    })
  );
}

app.get('/api/health', async (_req, res) => {
  const db = await checkDatabaseHealth();
  res.status(db.connected ? 200 : 503).json({
    success: db.connected,
    status: db.connected ? 'ok' : 'degraded',
    service: 'atelier-hero-api',
    server: 'OK',
    database: db.connected ? 'Connected' : 'Disconnected',
    dbMode: db.mode,
    dbHost: db.host,
    dbPort: db.port,
    latencyMs: db.latencyMs,
    ...(db.connected ? {} : { dbErrorCode: db.errorCode, dbError: db.errorMessage }),
  });
});

app.use('/api', async (_req, _res, next) => {
  try {
    await ensureDbInitialized(ensureCoreDefaults);
    next();
  } catch (err) {
    next(err);
  }
});

app.use('/api/hero-slides', publicHeroRouter);
app.use('/api/footer', publicFooterRouter);
app.use('/api/collections', publicCollectionRouter);
app.use('/api/products', publicProductRouter);
app.use('/api/products', publicReviewRouter);
app.use('/api/reviews', publicReviewRouter);
app.use('/api/pdp-settings', publicPdpRouter);
app.use('/api/categories', publicCategoryRouter);
app.use('/api/cart', cartRouter);
app.use('/api/orders', publicOrderRouter);
app.use('/api/admin/auth', authRoutes);
app.use('/api/admin/hero-slides', adminHeroRouter);
app.use('/api/admin/footer', adminFooterRouter);
app.use('/api/admin/collections', adminCollectionRouter);
app.use('/api/admin/products', adminProductRouter);
app.use('/api/admin/orders', adminOrderRouter);
app.use('/api/admin/categories', adminCategoryRouter);
app.use('/api/admin/color-library', adminColorLibraryRouter);
app.use('/api/admin/reviews', adminReviewRouter);
app.use('/api/admin/pdp-settings', adminPdpRouter);

app.use((_req, res) => {
  res.status(404).json({ success: false, error: 'Endpoint not found.' });
});

app.use((err: unknown, _req: Request, res: Response, _next: NextFunction) => {
  console.error('[server] Unhandled error:', err);
  res.status(500).json({
    success: false,
    error: 'Internal server error.',
  });
});

async function start() {
  await ensureDbInitialized(ensureCoreDefaults);

  app.listen(env.port, () => {
    console.log(`[server] Atelier Hero API running at http://localhost:${env.port}`);
  });
}

if (!env.isVercel && process.env.VERCEL !== '1') {
  start().catch((err) => {
    console.error('[server] Failed to start:', err);
    process.exit(1);
  });
}

export { app };
export default app;

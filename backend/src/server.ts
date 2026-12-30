import cors from 'cors';
import express, { type NextFunction, type Request, type Response, type Router } from 'express';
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
import { adminHomepageRouter, publicHomepageRouter } from './routes/homepageSettingsRoutes.js';
import { publicMediaRouter } from './routes/mediaRoutes.js';
import { adminAnalyticsRouter, publicAnalyticsRouter } from './routes/analyticsRoutes.js';
import { adminSeoRouter, seoRouter } from './routes/seoRoutes.js';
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

function wrapRouterAsync(router: Router): Router {
  const stack = (router as unknown as {
    stack?: Array<{
      route?: { stack?: Array<{ handle: (...args: unknown[]) => unknown }> };
    }>;
  }).stack;
  if (!Array.isArray(stack)) return router;
  for (const layer of stack) {
    const routeStack = layer.route?.stack;
    if (!Array.isArray(routeStack)) continue;
    for (const item of routeStack) {
      const original = item.handle;
      item.handle = (req: unknown, res: unknown, next: unknown) => {
        try {
          const out = original(req, res, next);
          if (out && typeof (out as Promise<unknown>).catch === 'function') {
            (out as Promise<unknown>).catch(next as (err: unknown) => void);
          }
          return out;
        } catch (err) {
          (next as (err: unknown) => void)(err);
        }
      };
    }
  }
  return router;
}

const publicEdgeCache: express.RequestHandler = (req, res, next) => {
  if (req.method === 'GET') {
    res.setHeader('Cache-Control', 'public, max-age=15, s-maxage=60, stale-while-revalidate=300');
  }
  next();
};

const catalogEdgeCache: express.RequestHandler = (req, res, next) => {
  if (req.method === 'GET') {
    res.setHeader('Cache-Control', 'public, max-age=30, s-maxage=120, stale-while-revalidate=600');
  }
  next();
};

const noindexApiHeader: express.RequestHandler = (_req, res, next) => {
  res.setHeader('X-Robots-Tag', 'noindex, nofollow');
  next();
};

app.use(['/api/admin', '/api/orders', '/api/cart'], noindexApiHeader);

app.use('/api/hero-slides', publicEdgeCache, wrapRouterAsync(publicHeroRouter));
app.use('/api/footer', publicEdgeCache, wrapRouterAsync(publicFooterRouter));
app.use('/api/collections', catalogEdgeCache, wrapRouterAsync(publicCollectionRouter));
app.use('/api/products', catalogEdgeCache, wrapRouterAsync(publicProductRouter));
app.use('/api/products', wrapRouterAsync(publicReviewRouter));
app.use('/api/reviews', wrapRouterAsync(publicReviewRouter));
app.use('/api/pdp-settings', publicEdgeCache, wrapRouterAsync(publicPdpRouter));
app.use('/api/homepage-settings', publicEdgeCache, wrapRouterAsync(publicHomepageRouter));
app.use('/api/media', wrapRouterAsync(publicMediaRouter));
app.use('/api/analytics', wrapRouterAsync(publicAnalyticsRouter));
app.use('/api/admin/analytics', wrapRouterAsync(adminAnalyticsRouter));
app.use('/api/seo', wrapRouterAsync(seoRouter));
app.use('/api/admin/seo', wrapRouterAsync(adminSeoRouter));
app.use('/', wrapRouterAsync(seoRouter));
app.use('/api/categories', publicEdgeCache, wrapRouterAsync(publicCategoryRouter));
app.use('/api/cart', wrapRouterAsync(cartRouter));
app.use('/api/orders', wrapRouterAsync(publicOrderRouter));
app.use('/api/admin/auth', wrapRouterAsync(authRoutes));
app.use('/api/admin/hero-slides', wrapRouterAsync(adminHeroRouter));
app.use('/api/admin/footer', wrapRouterAsync(adminFooterRouter));
app.use('/api/admin/collections', wrapRouterAsync(adminCollectionRouter));
app.use('/api/admin/products', wrapRouterAsync(adminProductRouter));
app.use('/api/admin/orders', wrapRouterAsync(adminOrderRouter));
app.use('/api/admin/categories', wrapRouterAsync(adminCategoryRouter));
app.use('/api/admin/color-library', wrapRouterAsync(adminColorLibraryRouter));
app.use('/api/admin/reviews', wrapRouterAsync(adminReviewRouter));
app.use('/api/admin/pdp-settings', wrapRouterAsync(adminPdpRouter));
app.use('/api/admin/homepage-settings', wrapRouterAsync(adminHomepageRouter));

app.use((_req, res) => {
  res.status(404).json({ success: false, error: 'Endpoint not found.' });
});

app.use((err: unknown, _req: Request, res: Response, _next: NextFunction) => {
  const e = err as { code?: string; message?: string };
  console.error(`[server] Unhandled error: code=${e.code || 'UNKNOWN'} msg=${e.message || String(err)}`);
  res.status(500).json({
    success: false,
    error: e.message || 'Internal server error.',
    code: e.code || undefined,
  });
});

async function start() {
  await ensureDbInitialized(ensureCoreDefaults);

  app.listen(env.port, () => {
    console.log(`[server] Atelier Hero API running at http://localhost:${env.port}`);
  });
}

if (!env.isVercel && process.env.VERCEL !== '1' && process.env.NODE_ENV !== 'test') {
  start().catch((err) => {
    console.error('[server] Failed to start:', err);
    process.exit(1);
  });
}

export { app };
export default app;

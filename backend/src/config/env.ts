import dotenv from 'dotenv';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);
const backendRoot = path.resolve(__dirname, '../..');

dotenv.config({ path: path.join(backendRoot, '.env') });

function resolveFromBackend(p: string): string {
  return path.isAbsolute(p) ? p : path.resolve(backendRoot, p);
}

export const env = {
  port: Number(process.env.PORT || 4000),
  nodeEnv: process.env.NODE_ENV || 'development',
  isVercel: Boolean(process.env.VERCEL),
  databaseUrl: process.env.DATABASE_URL || '',
  blobReadWriteToken: process.env.BLOB_READ_WRITE_TOKEN || '',
  corsOrigin: process.env.CORS_ORIGIN || 'http://localhost:5173',
  databasePath: process.env.VERCEL
    ? '/tmp/hero_store.db'
    : resolveFromBackend(process.env.DATABASE_PATH || '../storage/database/hero_store.db'),
  uploadDir: resolveFromBackend(process.env.UPLOAD_DIR || '../storage/uploads'),
  maxUploadSizeMb: Number(process.env.MAX_UPLOAD_SIZE_MB || 10),
  jwtSecret: process.env.JWT_SECRET || 'dev-fallback-secret-change-in-production-32chars',
  jwtExpiresIn: process.env.JWT_EXPIRES_IN || '12h',
  adminEmail: process.env.ADMIN_EMAIL || 'admin@atelier-maison.com',
  adminPassword: process.env.ADMIN_PASSWORD || 'AtelierAdmin2026!',
  sourceHeroImagesDir:
    process.env.SOURCE_HERO_IMAGES_DIR ||
    'E:\\Antigravity Projects\\WebSites\\Pics for cloth store\\Hero PICs',
  sourceLogoDir:
    process.env.SOURCE_LOGO_DIR ||
    'E:\\Antigravity Projects\\WebSites\\Pics for cloth store\\logo',
  sourceProductsDir:
    process.env.SOURCE_PRODUCTS_DIR ||
    'E:\\Antigravity Projects\\WebSites\\Pics for cloth store\\Products',
};

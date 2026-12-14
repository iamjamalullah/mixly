import { put } from '@vercel/blob';
import crypto from 'node:crypto';
import fs from 'node:fs';
import path from 'node:path';
import sharp from 'sharp';
import { env } from '../config/env.js';
import { dbRun, isPostgresMode } from '../db/adapter.js';
import { ensureMediaAssetsTable } from '../routes/mediaRoutes.js';

export type ImageVariant = 'desktop' | 'mobile';

const ALLOWED_MIME_TYPES = new Set([
  'image/jpeg',
  'image/jpg',
  'image/png',
  'image/webp',
]);

const ALLOWED_SHARP_FORMATS = new Set(['jpeg', 'png', 'webp', 'heif', 'avif']);

export function ensureUploadDirs(): void {
  fs.mkdirSync(path.join(env.uploadDir, 'desktop'), { recursive: true });
  fs.mkdirSync(path.join(env.uploadDir, 'mobile'), { recursive: true });
  fs.mkdirSync(path.join(env.uploadDir, 'logos'), { recursive: true });
  fs.mkdirSync(path.join(env.uploadDir, 'banners'), { recursive: true });
  fs.mkdirSync(path.join(env.uploadDir, 'products'), { recursive: true });
  fs.mkdirSync(path.join(env.uploadDir, 'categories'), { recursive: true });
  fs.mkdirSync(path.join(env.uploadDir, 'receipts'), { recursive: true });
  fs.mkdirSync(path.join(env.uploadDir, 'reviews'), { recursive: true });
}

export function isAllowedUploadMime(mimeType: string): boolean {
  return ALLOWED_MIME_TYPES.has(mimeType.toLowerCase());
}

export async function processAndSaveUploadedImage(
  buffer: Buffer,
  variant: ImageVariant
): Promise<{
  url: string;
  width: number;
  height: number;
  sizeBytes: number;
  format: string;
}> {
  let metadata: sharp.Metadata;
  try {
    metadata = await sharp(buffer).metadata();
  } catch {
    throw new Error('Invalid or corrupted image file.');
  }

  if (!metadata.format || !ALLOWED_SHARP_FORMATS.has(metadata.format)) {
    throw new Error('Unsupported image format. Allowed formats: JPG, JPEG, PNG, WebP.');
  }

  const filename = `${crypto.randomUUID()}.webp`;
  const pipeline = sharp(buffer).rotate();
  if (variant === 'desktop') {
    pipeline.resize({ width: 1920, withoutEnlargement: true });
  } else {
    pipeline.resize({ width: 1080, withoutEnlargement: true });
  }

  const { data: outBuf, info } = await pipeline
    .webp({ quality: variant === 'desktop' ? 86 : 84 })
    .toBuffer({ resolveWithObject: true });

  if (env.blobReadWriteToken) {
    const blob = await put(`uploads/${variant}/${filename}`, outBuf, {
      access: 'public',
      contentType: 'image/webp',
      token: env.blobReadWriteToken,
    });
    return {
      url: blob.url,
      width: info.width,
      height: info.height,
      sizeBytes: info.size,
      format: 'webp',
    };
  }

  if (isPostgresMode()) {
    await ensureMediaAssetsTable();
    await dbRun(
      'INSERT INTO media_assets (id, mime_type, data_base64) VALUES (?, ?, ?)',
      [filename, 'image/webp', outBuf.toString('base64')]
    );
    return {
      url: `/api/media/${filename}`,
      width: info.width,
      height: info.height,
      sizeBytes: info.size,
      format: 'webp',
    };
  }

  ensureUploadDirs();
  const relativePath = `/uploads/${variant}/${filename}`;
  const outputPath = path.join(env.uploadDir, variant, filename);
  fs.writeFileSync(outputPath, outBuf);

  return {
    url: relativePath,
    width: info.width,
    height: info.height,
    sizeBytes: info.size,
    format: 'webp',
  };
}

export async function generateSeedVariantsFromSource(
  sourceFilePath: string,
  slug: string
): Promise<{ desktopUrl: string; mobileUrl: string }> {
  ensureUploadDirs();

  const desktopFilename = `${slug}-desktop.webp`;
  const mobileFilename = `${slug}-mobile.webp`;

  const desktopOutput = path.join(env.uploadDir, 'desktop', desktopFilename);
  const mobileOutput = path.join(env.uploadDir, 'mobile', mobileFilename);

  if (!fs.existsSync(desktopOutput)) {
    await sharp(sourceFilePath)
      .rotate()
      .resize({ width: 1920, withoutEnlargement: true })
      .webp({ quality: 86 })
      .toFile(desktopOutput);
  }

  if (!fs.existsSync(mobileOutput)) {
    await sharp(sourceFilePath)
      .rotate()
      .resize({
        width: 900,
        height: 1350,
        fit: 'cover',
        position: 'attention',
      })
      .webp({ quality: 84 })
      .toFile(mobileOutput);
  }

  return {
    desktopUrl: `/uploads/desktop/${desktopFilename}`,
    mobileUrl: `/uploads/mobile/${mobileFilename}`,
  };
}

export async function generateSeedLogoAssets(
  sourceFilePath: string
): Promise<{ id: string; label: string; url: string }[]> {
  ensureUploadDirs();

  const originalName = 'hania-logo-original.png';
  const transparentName = 'hania-logo-transparent.png';
  const originalOutput = path.join(env.uploadDir, 'logos', originalName);
  const transparentOutput = path.join(env.uploadDir, 'logos', transparentName);

  if (!fs.existsSync(originalOutput)) {
    await sharp(sourceFilePath)
      .resize({ width: 720, withoutEnlargement: true })
      .png({ quality: 95 })
      .toFile(originalOutput);
  }

  if (!fs.existsSync(transparentOutput)) {
    const { data, info } = await sharp(sourceFilePath)
      .resize({ width: 720, withoutEnlargement: true })
      .ensureAlpha()
      .raw()
      .toBuffer({ resolveWithObject: true });

    for (let i = 0; i < data.length; i += 4) {
      const r = data[i];
      const g = data[i + 1];
      const b = data[i + 2];
      const minChannel = Math.min(r, g, b);
      if (minChannel >= 242) {
        data[i + 3] = 0;
      } else if (minChannel >= 215) {
        // Smooth anti-aliased edge transition
        const alpha = Math.round(((242 - minChannel) / 27) * 255);
        data[i + 3] = Math.min(data[i + 3], alpha);
      }
    }

    await sharp(data, {
      raw: {
        width: info.width,
        height: info.height,
        channels: 4,
      },
    })
      .png()
      .toFile(transparentOutput);
  }

  return [
    {
      id: 'transparent',
      label: 'Primary Transparent Logo (Recommended)',
      url: `/uploads/logos/${transparentName}`,
    },
    {
      id: 'original',
      label: 'Original White-Background Logo',
      url: `/uploads/logos/${originalName}`,
    },
  ];
}

export async function generateCollectionBannerVariants(
  sourceFilePath: string,
  slug: string
): Promise<{ desktopUrl: string; mobileUrl: string }> {
  ensureUploadDirs();

  const desktopName = `${slug}-banner-desktop.webp`;
  const mobileName = `${slug}-banner-mobile.webp`;
  const desktopOut = path.join(env.uploadDir, 'banners', desktopName);
  const mobileOut = path.join(env.uploadDir, 'banners', mobileName);

  if (!fs.existsSync(desktopOut)) {
    await sharp(sourceFilePath)
      .rotate()
      .resize({ width: 1920, withoutEnlargement: true })
      .webp({ quality: 86 })
      .toFile(desktopOut);
  }

  if (!fs.existsSync(mobileOut)) {
    await sharp(sourceFilePath)
      .rotate()
      .resize({ width: 900, withoutEnlargement: true })
      .webp({ quality: 84 })
      .toFile(mobileOut);
  }

  return {
    desktopUrl: `/uploads/banners/${desktopName}`,
    mobileUrl: `/uploads/banners/${mobileName}`,
  };
}

export async function generateProductImageAsset(
  sourceFilePath: string,
  outputBaseName: string
): Promise<string> {
  ensureUploadDirs();
  const filename = `${outputBaseName}.webp`;
  const outPath = path.join(env.uploadDir, 'products', filename);

  if (!fs.existsSync(outPath)) {
    await sharp(sourceFilePath)
      .rotate()
      .resize({ width: 1000, withoutEnlargement: true })
      .webp({ quality: 85 })
      .toFile(outPath);
  }

  return `/uploads/products/${filename}`;
}

export async function processAndSaveFolderImage(
  buffer: Buffer,
  folder: 'banners' | 'products' | 'categories' | 'receipts' | 'reviews'
): Promise<{ url: string; width: number; height: number; sizeBytes: number }> {
  let metadata: sharp.Metadata;
  try {
    metadata = await sharp(buffer).metadata();
  } catch {
    throw new Error('Invalid or corrupted image file.');
  }

  if (!metadata.format || !ALLOWED_SHARP_FORMATS.has(metadata.format)) {
    throw new Error('Unsupported image format. Allowed formats: JPG, JPEG, PNG, WebP.');
  }

  const filename = `${crypto.randomUUID()}.webp`;
  const maxWidth = folder === 'banners' ? 1920 : 1000;

  const { data: outBuf, info } = await sharp(buffer)
    .rotate()
    .resize({ width: maxWidth, withoutEnlargement: true })
    .webp({ quality: 85 })
    .toBuffer({ resolveWithObject: true });

  if (env.blobReadWriteToken) {
    const blob = await put(`uploads/${folder}/${filename}`, outBuf, {
      access: 'public',
      contentType: 'image/webp',
      token: env.blobReadWriteToken,
    });
    return {
      url: blob.url,
      width: info.width,
      height: info.height,
      sizeBytes: info.size,
    };
  }

  if (isPostgresMode()) {
    await ensureMediaAssetsTable();
    await dbRun(
      'INSERT INTO media_assets (id, mime_type, data_base64) VALUES (?, ?, ?)',
      [filename, 'image/webp', outBuf.toString('base64')]
    );
    return {
      url: `/api/media/${filename}`,
      width: info.width,
      height: info.height,
      sizeBytes: info.size,
    };
  }

  ensureUploadDirs();
  const outPath = path.join(env.uploadDir, folder, filename);
  fs.writeFileSync(outPath, outBuf);

  return {
    url: `/uploads/${folder}/${filename}`,
    width: info.width,
    height: info.height,
    sizeBytes: info.size,
  };
}

export function deleteManagedUploadIfUnused(imageUrl: string, stillReferenced: boolean): void {
  if (stillReferenced || !imageUrl) return;

  if (imageUrl.startsWith('/api/media/')) {
    const mediaId = imageUrl.replace(/^\/api\/media\//, '').split('?')[0];
    if (mediaId && !mediaId.includes('/') && !mediaId.includes('..')) {
      void ensureMediaAssetsTable()
        .then(() => dbRun('DELETE FROM media_assets WHERE id = ?', [mediaId]))
        .catch(() => {
          // Ignore cleanup errors
        });
    }
    return;
  }

  if (!imageUrl.startsWith('/uploads/')) return;

  const rel = imageUrl.replace(/^\/uploads\//, '');
  const fullPath = path.resolve(env.uploadDir, rel);
  const resolvedUploadRoot = path.resolve(env.uploadDir);

  if (!fullPath.startsWith(resolvedUploadRoot)) return;
  if (fs.existsSync(fullPath)) {
    try {
      fs.unlinkSync(fullPath);
    } catch {
      // Ignore cleanup errors
    }
  }
}

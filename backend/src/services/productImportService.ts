import fs from 'node:fs';
import path from 'node:path';
import { env } from '../config/env.js';

export interface GroupedProductImage {
  originalFilename: string;
  sourcePath: string;
  sequence: number;
}

export interface GroupedProductEntry {
  productCode: string;
  productNumber: number;
  images: GroupedProductImage[];
}

export interface ProductImageImportReport {
  sourceDirectory: string;
  totalFilesScanned: number;
  totalMatchedImages: number;
  totalProductsIdentified: number;
  groups: GroupedProductEntry[];
  unmatchedFiles: string[];
}

const PRODUCT_FILENAME_REGEX = /^pro[\s_-]*(\d+)(?:[\s_-]+(\d+))?\.(webp|avif|png|jpe?g)$/i;

export function scanAndGroupProductImages(
  dir: string = env.sourceProductsDir
): ProductImageImportReport {
  if (!fs.existsSync(dir)) {
    return {
      sourceDirectory: dir,
      totalFilesScanned: 0,
      totalMatchedImages: 0,
      totalProductsIdentified: 0,
      groups: [],
      unmatchedFiles: [`Directory not found: ${dir}`],
    };
  }

  const entries = fs.readdirSync(dir, { withFileTypes: true });
  const files = entries.filter((e) => e.isFile()).map((e) => e.name);

  const groupMap = new Map<string, GroupedProductEntry>();
  const unmatchedFiles: string[] = [];
  let totalMatchedImages = 0;

  for (const filename of files) {
    const match = filename.match(PRODUCT_FILENAME_REGEX);
    if (!match) {
      unmatchedFiles.push(filename);
      continue;
    }

    const rawNum = Number(match[1]);
    const seq = match[2] ? Number(match[2]) : 1;
    if (!Number.isFinite(rawNum) || rawNum <= 0) {
      unmatchedFiles.push(filename);
      continue;
    }

    const padded = String(rawNum).padStart(2, '0');
    const productCode = `PRO-${padded}`;

    if (!groupMap.has(productCode)) {
      groupMap.set(productCode, {
        productCode,
        productNumber: rawNum,
        images: [],
      });
    }

    groupMap.get(productCode)!.images.push({
      originalFilename: filename,
      sourcePath: path.join(dir, filename),
      sequence: seq,
    });
    totalMatchedImages += 1;
  }

  const groups = Array.from(groupMap.values())
    .sort((a, b) => a.productNumber - b.productNumber)
    .map((g) => ({
      ...g,
      images: g.images.sort(
        (a, b) => a.sequence - b.sequence || a.originalFilename.localeCompare(b.originalFilename)
      ),
    }));

  return {
    sourceDirectory: dir,
    totalFilesScanned: files.length,
    totalMatchedImages,
    totalProductsIdentified: groups.length,
    groups,
    unmatchedFiles,
  };
}

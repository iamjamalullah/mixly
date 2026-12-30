const ALLOWED_WIDTHS = [200, 400, 640, 800, 1200] as const;

function snapWidth(width: number): number {
  for (const w of ALLOWED_WIDTHS) {
    if (width <= w) return w;
  }
  return 1200;
}

export function isMediaApiUrl(url: string): boolean {
  return /(?:^|\/)api\/media\/[^/?#]+/i.test(url || '');
}

export function toSizedMediaUrl(url: string, width: number): string {
  if (!url || !isMediaApiUrl(url)) return url;
  const targetW = snapWidth(width);
  const [base, hash] = url.split('#');
  const [pathOnly, query] = base.split('?');
  const params = new URLSearchParams(query || '');
  params.set('w', String(targetW));
  return `${pathOnly}?${params.toString()}${hash ? `#${hash}` : ''}`;
}

export function buildMediaSrcSet(
  url: string,
  widths: number[] = [400, 800, 1200]
): string | undefined {
  if (!url || !isMediaApiUrl(url)) return undefined;
  return widths
    .map((w) => `${toSizedMediaUrl(url, w)} ${snapWidth(w)}w`)
    .join(', ');
}

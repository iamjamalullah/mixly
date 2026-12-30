export interface BlogRelatedProduct {
  slug: string;
  title: string;
  subtitle: string;
  priceLabel: string;
  imageUrl: string;
  ctaLabel: string;
}

export interface BlogSection {
  id: string;
  heading: string;
  paragraphs: string[];
  bullets?: string[];
}

export interface BlogPost {
  slug: string;
  title: string;
  metaTitle: string;
  metaDescription: string;
  excerpt: string;
  category: string;
  readingTime: string;
  publishedAt: string;
  updatedAt: string;
  featuredImage: string;
  featuredImageAlt: string;
  sections: BlogSection[];
  relatedProducts: BlogRelatedProduct[];
}

export const BLOG_POSTS: BlogPost[] = [
  {
    slug: 'how-to-check-real-leather-wallet-pakistan',
    title: 'How to Check a Real Leather Wallet in Pakistan (5 Easy Tests)',
    metaTitle: 'How to Check a Real Leather Wallet in Pakistan (5 Easy Tests) | Mixly',
    metaDescription:
      'Learn 5 practical tests to verify genuine leather wallets in Pakistan: natural smell, grain texture, stitching, edge finish, and water absorption.',
    excerpt:
      'Avoid synthetic PU lookalikes with 5 quick checks you can do at home before buying a pure leather wallet in Pakistan.',
    category: 'Leather Buying Guide',
    readingTime: '4 min read',
    publishedAt: '2026-12-30',
    updatedAt: '2026-12-30',
    featuredImage: '/api/media/13d51ef2-6553-4b6a-9325-61c0129f0f59.webp',
    featuredImageAlt: 'Mixly genuine black leather bifold wallet texture and stitching close-up',
    sections: [
      {
        id: 'natural-leather-smell',
        heading: '1. The Natural Smell Test',
        paragraphs: [
          'Genuine leather has an earthy, organic aroma that synthetic polyurethane (PU) or PVC cannot replicate. Synthetic wallets usually smell sharply of plastic, glue, or chemical dye.',
          'Hold the open wallet close and smell the interior cash lining and card slots — real leather retains its natural scent even after finishing.',
        ],
      },
      {
        id: 'grain-and-texture',
        heading: '2. Pore & Grain Irregularity Check',
        paragraphs: [
          'Real animal hide never has a perfectly uniform, machine-stamped pattern. Look closely at the surface under natural light: genuine leather shows subtle variations in pores, micro-creases, and pebbled texture.',
          'When you press your thumb gently into real leather, tiny natural wrinkles appear and relax smoothly when you release.',
        ],
      },
      {
        id: 'stitching-and-edges',
        heading: '3. Inspect Stitching & Edge Finish',
        paragraphs: [
          'Quality leather wallets pair full or top-grain hides with tight, even perimeter stitching and clean folded or burnished edges. Cheap synthetic wallets often peel along the fold lines within weeks.',
        ],
        bullets: [
          'Check corner bends for clean, taut thread tension with no loose loops.',
          'Inspect card slot cutouts for neat, fray-free edges.',
          'Look for soft suede or smooth leather backing inside cash compartments.',
        ],
      },
      {
        id: 'water-drop-test',
        heading: '4. The Tiny Water Drop Test',
        paragraphs: [
          'Place a single tiny drop of clean water on an inconspicuous interior leather spot (avoid coated or heavily waxed outer surfaces). Real porous leather absorbs the moisture slightly over a few seconds and darkens briefly before drying.',
          'Plastic-coated faux leather leaves the droplet sitting completely on top like a bead on glass.',
        ],
      },
      {
        id: 'flexibility-and-patina',
        heading: '5. Flexibility & Everyday Patina',
        paragraphs: [
          'Genuine leather feels supple from day one and softens to match your pocket over time, developing a rich patina rather than cracking. Explore Mixly Pakistan’s curated pure leather wallets backed by Cash on Delivery across Pakistan.',
        ],
      },
    ],
    relatedProducts: [
      {
        slug: 'pure-leather-2-portion-light-wallet',
        title: 'Pure Leather 2-Portion Compact Wallet (11 × 8 cm)',
        subtitle: 'Smooth black genuine leather bifold for front or back pocket carry',
        priceLabel: 'PKR 850',
        imageUrl: '/api/media/13d51ef2-6553-4b6a-9325-61c0129f0f59.webp',
        ctaLabel: 'View Bifold Wallet',
      },
      {
        slug: 'half-long-pure-leather-light-weight-wallet',
        title: 'Half Long Pure Leather Wallet (16.5 × 9 cm)',
        subtitle: 'Pebbled pure leather coat-pocket organizer with zip pocket',
        priceLabel: 'PKR 1,250',
        imageUrl: '/api/media/1dc11ab3-c5d7-4adf-af3d-0c74a19a0cbe.webp',
        ctaLabel: 'View Long Wallet',
      },
    ],
  },
  {
    slug: 'best-wallet-sizes-daily-use-bifold-vs-long',
    title: 'Best Wallet Sizes for Daily Use: Bifold vs. Long Wallet Guide',
    metaTitle: 'Best Wallet Sizes for Daily Use: Bifold vs. Long Wallet | Mixly',
    metaDescription:
      'Compare bifold (11 × 8 cm) vs long coat-pocket wallets (16.5 × 9 cm) for Pakistani currency notes, card slots, and daily pocket comfort.',
    excerpt:
      'Not sure whether a compact bifold or a tall long wallet fits your daily carry? Compare exact dimensions, PKR note fit, and pocket comfort.',
    category: 'Size & Fit Guide',
    readingTime: '4 min read',
    publishedAt: '2026-12-30',
    updatedAt: '2026-12-30',
    featuredImage: '/api/media/1dc11ab3-c5d7-4adf-af3d-0c74a19a0cbe.webp',
    featuredImageAlt: 'Mixly dark brown pebbled leather long wallet beside compact bifold comparison',
    sections: [
      {
        id: 'compact-bifold-dimensions',
        heading: '1. Compact Bifold Wallets (Approx. 11 × 8 cm / 4.5" × 3.75")',
        paragraphs: [
          'A classic bifold wallet folds once in half, making it the most versatile everyday choice for jeans, chinos, and formal trousers in Pakistan.',
          'At roughly 11 × 8 cm, a 2-portion leather bifold keeps PKR 1,000 and PKR 5,000 notes neatly folded in half without poking above the pocket rim or creating awkward bulk.',
        ],
        bullets: [
          'Best for: Front-pocket and back-pocket daily carry.',
          'Capacity: 4–8 cards plus two full-length cash portions.',
          'Slim profile stays comfortable while driving or sitting.',
        ],
      },
      {
        id: 'long-coat-pocket-dimensions',
        heading: '2. Half-Long & Coat-Pocket Wallets (16.5 × 9 cm)',
        paragraphs: [
          'If you carry crisp, unfolded Pakistani currency notes, multiple bank cards, CNIC, receipts, and coins, a tall 16.5 × 9 cm long wallet keeps everything flat and organized.',
          'Because notes lie flat without creasing, long wallets are popular for shalwar kameez pockets, jacket/coat pockets, and travel bags.',
        ],
        bullets: [
          'Best for: Jacket pockets, side pockets, and crisp unfolded PKR bills.',
          'Extra storage: Multi-card layout, ID window, and center zip pocket.',
          'Zero middle crease keeps bills and receipts neat.',
        ],
      },
      {
        id: 'which-should-you-choose',
        heading: '3. Quick Decision Checklist',
        paragraphs: [
          'Choose a compact bifold if you prefer lightweight jeans-pocket carry and carry under 6 cards. Choose a 16.5 × 9 cm long leather wallet if you carry extra cards, receipts, or prefer flat cash compartments.',
        ],
      },
    ],
    relatedProducts: [
      {
        slug: 'pure-leather-2-portion-light-wallet',
        title: 'Pure Leather 2-Portion Compact Wallet (11 × 8 cm)',
        subtitle: 'Slim everyday bifold carry',
        priceLabel: 'PKR 850',
        imageUrl: '/api/media/13d51ef2-6553-4b6a-9325-61c0129f0f59.webp',
        ctaLabel: 'Shop Compact Bifold',
      },
      {
        slug: 'pure-leather-blue-2-portion-wallet',
        title: 'Pure Leather Blue 2-Portion Wallet',
        subtitle: 'Multi-card dark blue leather bifold',
        priceLabel: 'PKR 800',
        imageUrl: '/api/media/0a82875c-d411-4c14-bdf4-3b64b448d659.webp',
        ctaLabel: 'Shop Blue Bifold',
      },
      {
        slug: 'half-long-pure-leather-light-weight-wallet',
        title: 'Half Long Pure Leather Wallet (16.5 × 9 cm)',
        subtitle: 'Flat cash compartment + center zip pocket',
        priceLabel: 'PKR 1,250',
        imageUrl: '/api/media/1dc11ab3-c5d7-4adf-af3d-0c74a19a0cbe.webp',
        ctaLabel: 'Shop Long Wallet',
      },
    ],
  },
  {
    slug: 'leather-wallet-care-tips-karachi-pakistan',
    title: 'Leather Wallet Care Tips for Karachi’s Humid Weather',
    metaTitle: 'Leather Wallet Care Tips for Karachi’s Humid Weather | Mixly',
    metaDescription:
      'Protect your pure leather wallet from Karachi humidity, monsoon moisture, fungus, cracking, and color fading with these simple care habits.',
    excerpt:
      'Coastal humidity and monsoon heat in Karachi can dull or damage leather over time. Follow these practical habits to keep your wallet fresh for years.',
    category: 'Leather Care',
    readingTime: '3 min read',
    publishedAt: '2026-12-30',
    updatedAt: '2026-12-30',
    featuredImage: '/api/media/0a82875c-d411-4c14-bdf4-3b64b448d659.webp',
    featuredImageAlt: 'Mixly dark blue pure leather wallet cared for against humid weather',
    sections: [
      {
        id: 'prevent-moisture-and-fungus',
        heading: '1. Prevent Monsoon & Coastal Humidity Buildup',
        paragraphs: [
          'Karachi’s sea breeze and monsoon humidity can trap dampness inside closed drawers, which encourages surface mildew on natural leather.',
          'When storing a spare wallet, keep it in a breathable cotton pouch or open shelf with a small silica gel packet — never seal damp leather inside airtight plastic bags.',
        ],
      },
      {
        id: 'dry-properly-after-rain',
        heading: '2. Air-Dry Naturally If Caught in Rain or Sweat',
        paragraphs: [
          'If your wallet gets damp from rain or summer perspiration, wipe it gently with a dry microfiber cloth and let it air-dry in a shaded, ventilated room.',
          'Never use a hairdryer, heater, or direct harsh sunlight — rapid heat pulls natural oils out of the hide and causes stiff cracking.',
        ],
      },
      {
        id: 'avoid-overstuffing-and-conditioning',
        heading: '3. Avoid Overstuffing & Condition Lightly',
        paragraphs: [
          'Overstuffing card slots stretches stitched seams permanently. Clean dust off weekly with a soft dry cloth, and apply a pea-sized amount of neutral leather conditioner every 4–6 months to prevent dryness and fading.',
        ],
        bullets: [
          'Keep 1–2 cards per slot so the leather retains its crisp silhouette.',
          'Store away from perfumes, sanitizers, and harsh alcohol sprays.',
          'Wipe sweat salt off after long summer commutes.',
        ],
      },
    ],
    relatedProducts: [
      {
        slug: 'half-long-pure-leather-light-weight-wallet',
        title: 'Half Long Pure Leather Wallet (16.5 × 9 cm)',
        subtitle: 'Durable pebbled pure leather in Black & Brown',
        priceLabel: 'PKR 1,250',
        imageUrl: '/api/media/1dc11ab3-c5d7-4adf-af3d-0c74a19a0cbe.webp',
        ctaLabel: 'Explore Long Wallet',
      },
      {
        slug: 'miss-cat-galaxy-planet-print-quilted-kids-backpack',
        title: 'Miss Cat Galaxy Planet-Print Quilted Kids Backpack',
        subtitle: 'Lightweight everyday carry in 4 vibrant colors',
        priceLabel: 'PKR 999',
        imageUrl: '/api/media/3a74735c-a844-4801-a27e-31a44cebe13c.webp',
        ctaLabel: 'View Backpack',
      },
    ],
  },
];

export function getBlogBySlug(slug: string): BlogPost | undefined {
  return BLOG_POSTS.find((p) => p.slug === slug);
}

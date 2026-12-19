import {
  ArrowLeft,
  ArrowRight,
  ChevronDown,
  ChevronUp,
  Download,
  Edit3,
  ExternalLink,
  FileCheck2,
  Layers,
  Package,
  Palette,
  Plus,
  RotateCcw,
  Search,
  Sparkles,
  Star,
  Trash2,
  Upload,
  X,
} from 'lucide-react';
import { useEffect, useState, type FormEvent } from 'react';
import {
  checkProductSlug,
  createAdminProduct,
  deleteAdminProduct,
  fetchAdminCategories,
  fetchAdminColorLibrary,
  fetchAdminProducts,
  fetchProductImportReport,
  updateAdminProduct,
  uploadProductImage,
} from '../services/api';
import type {
  CategoryRef,
  ColorLibraryItem,
  Product,
  ProductImportReport,
} from '../types/hero';
import { ColorLibraryModal } from './ColorLibraryModal';

interface EditableImage {
  image_url: string;
  alt_text: string;
  display_order: number;
  is_primary: boolean;
}

interface EditableColor {
  name: string;
  hex: string;
  price_override: string;
  sale_price_override: string;
  is_active: boolean;
  images: EditableImage[];
}

interface EditableDesign {
  name: string;
  code: string;
  thumbnail_url: string;
  images: string[];
  price_override: string;
  is_active: boolean;
}

interface EditableVariant {
  color_name: string;
  design_name: string;
  size_name: string;
  sku: string;
  barcode: string;
  regular_price: number;
  sale_price: string;
  cost_price: string;
  stock_quantity: number;
  low_stock_threshold: number;
  price_source: 'base' | 'color' | 'design' | 'size' | 'manual';
  weight: string;
  images: string[];
  is_active: boolean;
}

export function ProductsManagerPanel() {
  const [products, setProducts] = useState<Product[]>([]);
  const [categories, setCategories] = useState<CategoryRef[]>([]);
  const [colorLibrary, setColorLibrary] = useState<ColorLibraryItem[]>([]);
  const [importReport, setImportReport] = useState<ProductImportReport | null>(null);
  const [showReport, setShowReport] = useState(false);

  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [success, setSuccess] = useState<string | null>(null);
  const [listSearch, setListSearch] = useState('');

  const [editing, setEditing] = useState<Product | null>(null);
  const [modalOpen, setModalOpen] = useState(false);
  const [saving, setSaving] = useState(false);
  const [isDirty, setIsDirty] = useState(false);
  const [colorLibOpen, setColorLibOpen] = useState(false);

  // Collapsible sections
  const [openSections, setOpenSections] = useState({
    basic: true,
    media: true,
    variations: true,
    matrix: true,
    shipping: false,
    seo: false,
  });

  // Form state: Mode & Status
  const [productMode, setProductMode] = useState<'simple' | 'variable' | 'bulk'>('variable');
  const [status, setStatus] = useState<'draft' | 'active' | 'scheduled' | 'archived'>('active');

  // Basic Info
  const [productCode, setProductCode] = useState('');
  const [name, setName] = useState('');
  const [slug, setSlug] = useState('');
  const [slugStatus, setSlugStatus] = useState<'idle' | 'checking' | 'available' | 'taken'>('idle');
  const [subtitle, setSubtitle] = useState('');
  const [description, setDescription] = useState('');
  const [brand, setBrand] = useState('');
  const [vendor, setVendor] = useState('');
  const [tagsInput, setTagsInput] = useState('');
  const [primaryCategoryId, setPrimaryCategoryId] = useState<number | null>(null);
  const [subcategoryId, setSubcategoryId] = useState<number | null>(null);
  const [productType, setProductType] = useState('Standard');

  // Base Pricing & Simple Stock
  const [basePrice, setBasePrice] = useState(5000);
  const [actualPrice, setActualPrice] = useState<string>('');
  const [simpleStock, setSimpleStock] = useState(10);

  // Badges & Toggles
  const [badges, setBadges] = useState<string[]>([]);
  const [newBadgeInput, setNewBadgeInput] = useState('');
  const [isNewArrival, setIsNewArrival] = useState(false);
  const [isBestseller, setIsBestseller] = useState(false);
  const [isFeatured, setIsFeatured] = useState(true);

  // Media
  const [generalImages, setGeneralImages] = useState<EditableImage[]>([]);
  const [videoUrl, setVideoUrl] = useState('');

  // Variation Toggles & Data
  const [enableColors, setEnableColors] = useState(true);
  const [enableDesigns, setEnableDesigns] = useState(false);
  const [enableSizes, setEnableSizes] = useState(true);

  const [colors, setColors] = useState<EditableColor[]>([]);
  const [activeColorIdx, setActiveColorIdx] = useState(0);
  const [newColorName, setNewColorName] = useState('');
  const [newColorHex, setNewColorHex] = useState('#8B1E24');

  const [designs, setDesigns] = useState<EditableDesign[]>([]);
  const [newDesignName, setNewDesignName] = useState('');
  const [newDesignCode, setNewDesignCode] = useState('');

  const [selectedSizes, setSelectedSizes] = useState<string[]>([]);
  const [customOptionInput, setCustomOptionInput] = useState('');

  // Variant Matrix + Bulk Tools
  const [variants, setVariants] = useState<EditableVariant[]>([]);
  const [matrixSearch, setMatrixSearch] = useState('');
  const [bulkPrice, setBulkPrice] = useState('');
  const [bulkSalePrice, setBulkSalePrice] = useState('');
  const [bulkStock, setBulkStock] = useState('');

  // Shipping & SEO
  const [weight, setWeight] = useState('');
  const [length, setLength] = useState('');
  const [width, setWidth] = useState('');
  const [height, setHeight] = useState('');
  const [shippingClass, setShippingClass] = useState('');
  const [countryOfOrigin, setCountryOfOrigin] = useState('');
  const [shippingWithinCity, setShippingWithinCity] = useState('');
  const [shippingOutOfCity, setShippingOutOfCity] = useState('');
  const [seoTitle, setSeoTitle] = useState('');
  const [metaDescription, setMetaDescription] = useState('');
  const [canonicalUrl, setCanonicalUrl] = useState('');

  const loadAll = async () => {
    setLoading(true);
    try {
      const [prods, cats, lib] = await Promise.all([
        fetchAdminProducts(),
        fetchAdminCategories(),
        fetchAdminColorLibrary().catch(() => [] as ColorLibraryItem[]),
      ]);
      setProducts(prods);
      setCategories(cats);
      setColorLibrary(lib);
      setError(null);
    } catch (err: unknown) {
      setError(err instanceof Error ? err.message : 'Failed to load products.');
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    loadAll();
  }, []);

  const markDirty = () => setIsDirty(true);

  const toggleSection = (key: keyof typeof openSections) => {
    setOpenSections((prev) => ({ ...prev, [key]: !prev[key] }));
  };

  const handleOpenReport = async () => {
    try {
      const report = await fetchProductImportReport();
      setImportReport(report);
      setShowReport(true);
    } catch (err: unknown) {
      setError(err instanceof Error ? err.message : 'Failed to load import report.');
    }
  };

  const handleCheckSlug = async (candidateSlug: string) => {
    const clean = candidateSlug.trim().toLowerCase();
    if (!clean) {
      setSlugStatus('idle');
      return;
    }
    setSlugStatus('checking');
    try {
      const res = await checkProductSlug(clean, editing?.id);
      setSlugStatus(res.available ? 'available' : 'taken');
    } catch {
      setSlugStatus('idle');
    }
  };

  const openModal = (prod: Product | null) => {
    setEditing(prod);
    setError(null);
    setIsDirty(false);
    setSlugStatus('idle');
    setActiveColorIdx(0);
    setCustomOptionInput('');
    setNewBadgeInput('');
    setMatrixSearch('');
    setBulkPrice('');
    setBulkSalePrice('');
    setBulkStock('');

    if (prod) {
      setProductMode(prod.product_mode || 'variable');
      setStatus(prod.status || (prod.is_active ? 'active' : 'draft'));
      setProductCode(prod.product_code);
      setName(prod.name);
      setSlug(prod.slug);
      setSubtitle(prod.subtitle);
      setDescription(prod.description);
      setBrand(prod.brand || '');
      setVendor(prod.vendor || '');
      setTagsInput((prod.tags || []).join(', '));
      setPrimaryCategoryId(prod.primary_category?.id ?? null);
      setSubcategoryId(prod.subcategory?.id ?? null);
      setProductType(prod.product_type || 'Standard');
      setBasePrice(prod.price);
      setActualPrice(prod.compare_at_price !== null ? String(prod.compare_at_price) : '');
      setSimpleStock(prod.stock_quantity ?? 10);
      setBadges(prod.badges.filter((b) => b !== 'SALE' && b !== 'OUT OF STOCK'));
      setIsNewArrival(prod.is_new_arrival);
      setIsBestseller(Boolean(prod.is_bestseller));
      setIsFeatured(prod.is_featured);
      setVideoUrl(prod.video_url || '');

      const genImgs: EditableImage[] = prod.images
        .filter((im) => im.color_id === null || im.color_id === undefined)
        .map((im, idx) => ({
          image_url: im.image_url,
          alt_text: im.alt_text,
          display_order: idx,
          is_primary: im.is_primary,
        }));
      setGeneralImages(genImgs);

      const visibleColors = prod.colors.filter(
        (c) => c.name.toLowerCase() !== 'default' || c.is_active
      );
      setEnableColors(prod.enable_colors ?? visibleColors.length > 0);
      setColors(
        visibleColors.map((c) => ({
          name: c.name,
          hex: c.hex,
          price_override:
            c.price_override !== null && c.price_override !== undefined
              ? String(c.price_override)
              : '',
          sale_price_override:
            c.sale_price_override !== null && c.sale_price_override !== undefined
              ? String(c.sale_price_override)
              : '',
          is_active: c.is_active,
          images: c.images.map((im, idx) => ({
            image_url: im.image_url,
            alt_text: im.alt_text,
            display_order: idx,
            is_primary: im.is_primary,
          })),
        }))
      );

      const loadedDesigns = prod.designs || [];
      setEnableDesigns(prod.enable_designs ?? loadedDesigns.length > 0);
      setDesigns(
        loadedDesigns.map((d) => ({
          name: d.name,
          code: d.code || '',
          thumbnail_url: d.thumbnail_url || '',
          images: d.images || [],
          price_override:
            d.price_override !== null && d.price_override !== undefined
              ? String(d.price_override)
              : '',
          is_active: d.is_active,
        }))
      );

      const cleanSizes = (prod.sizes || []).filter((s) => s.toLowerCase() !== 'default');
      setEnableSizes(prod.enable_sizes ?? cleanSizes.length > 0);
      setSelectedSizes(cleanSizes);

      const colorById = new Map(prod.colors.map((c) => [c.id, c.name]));
      setVariants(
        prod.variants.map((v) => ({
          color_name: colorById.get(v.color_id) || 'Default',
          design_name: v.design_name || '',
          size_name: v.size_name,
          sku: v.sku,
          barcode: v.barcode || '',
          regular_price: v.regular_price,
          sale_price: v.sale_price !== null ? String(v.sale_price) : '',
          cost_price:
            v.cost_price !== null && v.cost_price !== undefined ? String(v.cost_price) : '',
          stock_quantity: v.stock_quantity,
          low_stock_threshold: v.low_stock_threshold ?? 3,
          price_source: (v.price_source as EditableVariant['price_source']) || 'base',
          weight: v.weight !== null && v.weight !== undefined ? String(v.weight) : '',
          images:
            v.images && v.images.length > 0
              ? v.images
              : v.image_url
              ? [v.image_url]
              : [],
          is_active: v.is_active,
        }))
      );

      setWeight(prod.weight !== null && prod.weight !== undefined ? String(prod.weight) : '');
      setLength(prod.length !== null && prod.length !== undefined ? String(prod.length) : '');
      setWidth(prod.width !== null && prod.width !== undefined ? String(prod.width) : '');
      setHeight(prod.height !== null && prod.height !== undefined ? String(prod.height) : '');
      setShippingClass(prod.shipping_class || '');
      setCountryOfOrigin(prod.country_of_origin || '');
      setShippingWithinCity(
        prod.shipping_within_city !== null && prod.shipping_within_city !== undefined
          ? String(prod.shipping_within_city)
          : ''
      );
      setShippingOutOfCity(
        prod.shipping_out_of_city !== null && prod.shipping_out_of_city !== undefined
          ? String(prod.shipping_out_of_city)
          : ''
      );
      setSeoTitle(prod.seo_title || '');
      setMetaDescription(prod.meta_description || '');
      setCanonicalUrl(prod.canonical_url || '');
    } else {
      const nextCode = `PRO-${String(products.length + 1).padStart(2, '0')}`;
      setProductMode('variable');
      setStatus('active');
      setProductCode(nextCode);
      setName('');
      setSlug('');
      setSubtitle('');
      setDescription('');
      setBrand('');
      setVendor('');
      setTagsInput('');
      const firstParent = categories.find((c) => c.parent_id === null);
      setPrimaryCategoryId(firstParent?.id ?? null);
      setSubcategoryId(null);
      setProductType('Standard');
      setBasePrice(5000);
      setActualPrice('7500');
      setSimpleStock(10);
      setBadges([]);
      setIsNewArrival(true);
      setIsBestseller(false);
      setIsFeatured(true);
      setGeneralImages([]);
      setVideoUrl('');
      setEnableColors(true);
      setEnableDesigns(false);
      setEnableSizes(true);
      setColors([]);
      setDesigns([]);
      setSelectedSizes([]);
      setVariants([]);
      setWeight('');
      setLength('');
      setWidth('');
      setHeight('');
      setShippingClass('');
      setCountryOfOrigin('Pakistan');
      setShippingWithinCity('');
      setShippingOutOfCity('');
      setSeoTitle('');
      setMetaDescription('');
      setCanonicalUrl('');
    }
    setModalOpen(true);
  };

  const resolveInheritedPrice = (
    col: EditableColor | undefined,
    des: EditableDesign | undefined
  ): {
    regular_price: number;
    sale_price: string;
    price_source: EditableVariant['price_source'];
  } => {
    const parsedAct = actualPrice.trim() ? Number(actualPrice) : null;
    const baseReg =
      parsedAct !== null && parsedAct > basePrice ? parsedAct : Number(basePrice) || 0;
    const baseSale = parsedAct !== null && parsedAct > basePrice ? String(basePrice) : '';

    if (des && des.price_override.trim() !== '') {
      return {
        regular_price: Number(des.price_override),
        sale_price: baseSale,
        price_source: 'design',
      };
    }
    if (col && col.price_override.trim() !== '') {
      return {
        regular_price: Number(col.price_override),
        sale_price: col.sale_price_override.trim() || baseSale,
        price_source: 'color',
      };
    }
    return {
      regular_price: baseReg,
      sale_price: baseSale,
      price_source: 'base',
    };
  };

  const syncVariantsForMatrix = (
    nextColors: EditableColor[],
    nextSizes: string[],
    nextDesigns: EditableDesign[] = designs,
    useColors = enableColors,
    useDesigns = enableDesigns,
    useSizes = enableSizes
  ) => {
    const activeColorsList =
      useColors && nextColors.length > 0
        ? nextColors
        : [{ name: 'Default', hex: '#1C1917', price_override: '', sale_price_override: '', is_active: true, images: [] }];
    const activeDesignsList =
      useDesigns && nextDesigns.length > 0 ? nextDesigns : [null];
    const activeSizesList =
      useSizes && nextSizes.length > 0
        ? nextSizes
        : nextColors.length > 0 || (useDesigns && nextDesigns.length > 0)
        ? ['Default']
        : [];

    if (activeSizesList.length === 0) {
      setVariants([]);
      return;
    }

    setVariants((prev) => {
      const next: EditableVariant[] = [];
      for (const col of activeColorsList) {
        for (const des of activeDesignsList) {
          for (const sizeName of activeSizesList) {
            const desName = des ? des.name : '';
            const existing = prev.find(
              (v) =>
                v.color_name.toLowerCase() === col.name.toLowerCase() &&
                v.design_name.toLowerCase() === desName.toLowerCase() &&
                v.size_name.toLowerCase() === sizeName.toLowerCase()
            );
            const inherited = resolveInheritedPrice(
              col.name === 'Default' ? undefined : col,
              des || undefined
            );

            if (existing) {
              if (existing.price_source !== 'manual') {
                next.push({
                  ...existing,
                  regular_price: inherited.regular_price,
                  sale_price: inherited.sale_price,
                  price_source: inherited.price_source,
                });
              } else {
                next.push(existing);
              }
            } else {
              const colPart = col.name.replace(/[^A-Z0-9]/gi, '').slice(0, 3).toUpperCase();
              const desPart = desName
                ? `-${(des?.code || desName).replace(/[^A-Z0-9]/gi, '').slice(0, 4).toUpperCase()}`
                : '';
              const sizePart =
                sizeName === 'Default'
                  ? ''
                  : `-${sizeName.replace(/[^A-Z0-9]/gi, '').slice(0, 6).toUpperCase()}`;
              const sku = `${productCode || 'PRO'}-${colPart}${desPart}${sizePart}`;
              next.push({
                color_name: col.name,
                design_name: desName,
                size_name: sizeName,
                sku,
                barcode: '',
                regular_price: inherited.regular_price,
                sale_price: inherited.sale_price,
                cost_price: '',
                stock_quantity: 10,
                low_stock_threshold: 3,
                price_source: inherited.price_source,
                weight: '',
                images: [],
                is_active: true,
              });
            }
          }
        }
      }
      return next;
    });
  };

  const addColorToProduct = (colorName: string, hex: string) => {
    const trimmed = colorName.trim();
    if (!trimmed) return;
    const existsIdx = colors.findIndex(
      (c) => c.name.toLowerCase() === trimmed.toLowerCase()
    );
    if (existsIdx >= 0) {
      setActiveColorIdx(existsIdx);
      return;
    }
    const nextColors: EditableColor[] = [
      ...colors,
      {
        name: trimmed,
        hex,
        price_override: '',
        sale_price_override: '',
        is_active: true,
        images: [],
      },
    ];
    setColors(nextColors);
    setActiveColorIdx(nextColors.length - 1);
    markDirty();
    syncVariantsForMatrix(nextColors, selectedSizes);
  };

  const handleAddColor = () => {
    if (!newColorName.trim()) return;
    addColorToProduct(newColorName, newColorHex);
    setNewColorName('');
  };

  const handleToggleLibraryColor = (item: ColorLibraryItem) => {
    const idx = colors.findIndex(
      (c) => c.name.toLowerCase() === item.name.toLowerCase()
    );
    if (idx >= 0) {
      handleRemoveColor(idx);
    } else {
      addColorToProduct(item.name, item.hex);
    }
  };

  const handleRemoveColor = (idx: number) => {
    const nextColors = colors.filter((_, i) => i !== idx);
    setColors(nextColors);
    setActiveColorIdx(0);
    markDirty();
    syncVariantsForMatrix(nextColors, selectedSizes);
  };

  const handleAddDesign = () => {
    const trimmed = newDesignName.trim();
    if (!trimmed) return;
    if (designs.some((d) => d.name.toLowerCase() === trimmed.toLowerCase())) return;
    const nextDesigns: EditableDesign[] = [
      ...designs,
      {
        name: trimmed,
        code: newDesignCode.trim() || `DES-${designs.length + 1}`,
        thumbnail_url: '',
        images: [],
        price_override: '',
        is_active: true,
      },
    ];
    setDesigns(nextDesigns);
    setNewDesignName('');
    setNewDesignCode('');
    markDirty();
    syncVariantsForMatrix(colors, selectedSizes, nextDesigns);
  };

  const handleDesignImageUpload = async (
    e: React.ChangeEvent<HTMLInputElement>,
    dIdx: number
  ) => {
    const files = e.target.files;
    if (!files || files.length === 0) return;
    try {
      const urls: string[] = [];
      for (const f of Array.from(files)) {
        const res = await uploadProductImage(f);
        urls.push(res.url);
      }
      setDesigns((prev) =>
        prev.map((d, idx) =>
          idx === dIdx
            ? {
                ...d,
                thumbnail_url: d.thumbnail_url || urls[0] || '',
                images: [...d.images, ...urls],
              }
            : d
        )
      );
      markDirty();
    } catch (err: unknown) {
      setError(err instanceof Error ? err.message : 'Design image upload failed.');
    } finally {
      e.target.value = '';
    }
  };

  const handleAddCustomSizeOrOption = () => {
    const trimmed = customOptionInput.trim();
    if (!trimmed) return;
    if (selectedSizes.some((s) => s.toLowerCase() === trimmed.toLowerCase())) {
      setCustomOptionInput('');
      return;
    }
    const nextSizes = [...selectedSizes, trimmed];
    setSelectedSizes(nextSizes);
    setCustomOptionInput('');
    markDirty();
    syncVariantsForMatrix(colors, nextSizes);
  };

  const handleGeneralImageUpload = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const files = e.target.files;
    if (!files || files.length === 0) return;
    try {
      for (const file of Array.from(files)) {
        const res = await uploadProductImage(file);
        setGeneralImages((prev) => [
          ...prev,
          {
            image_url: res.url,
            alt_text: name || productCode || 'Product Image',
            display_order: prev.length,
            is_primary: prev.length === 0,
          },
        ]);
      }
      markDirty();
    } catch (err: unknown) {
      setError(err instanceof Error ? err.message : 'Image upload failed.');
    } finally {
      e.target.value = '';
    }
  };

  const moveGeneralImage = (imgIdx: number, dir: -1 | 1) => {
    setGeneralImages((prev) => {
      const target = imgIdx + dir;
      if (target < 0 || target >= prev.length) return prev;
      const next = [...prev];
      const [moved] = next.splice(imgIdx, 1);
      next.splice(target, 0, moved);
      return next.map((im, i) => ({ ...im, display_order: i }));
    });
    markDirty();
  };

  const handleColorImageUpload = async (
    e: React.ChangeEvent<HTMLInputElement>,
    colorIdx: number
  ) => {
    const files = e.target.files;
    if (!files || files.length === 0) return;
    try {
      for (const file of Array.from(files)) {
        const res = await uploadProductImage(file);
        setColors((prev) =>
          prev.map((col, idx) =>
            idx === colorIdx
              ? {
                  ...col,
                  images: [
                    ...col.images,
                    {
                      image_url: res.url,
                      alt_text: `${name || productCode} — ${col.name}`,
                      display_order: col.images.length,
                      is_primary: col.images.length === 0,
                    },
                  ],
                }
              : col
          )
        );
      }
      markDirty();
    } catch (err: unknown) {
      setError(err instanceof Error ? err.message : 'Image upload failed.');
    } finally {
      e.target.value = '';
    }
  };

  const handleVariantImageUpload = async (
    e: React.ChangeEvent<HTMLInputElement>,
    vIdx: number
  ) => {
    const files = e.target.files;
    if (!files || files.length === 0) return;
    try {
      const uploadedUrls: string[] = [];
      for (const file of Array.from(files)) {
        const res = await uploadProductImage(file);
        uploadedUrls.push(res.url);
      }
      setVariants((prev) =>
        prev.map((v, idx) =>
          idx === vIdx ? { ...v, images: [...v.images, ...uploadedUrls] } : v
        )
      );
      markDirty();
    } catch (err: unknown) {
      setError(err instanceof Error ? err.message : 'Variant image upload failed.');
    } finally {
      e.target.value = '';
    }
  };

  const moveColorImage = (colorIdx: number, imgIdx: number, dir: -1 | 1) => {
    setColors((prev) =>
      prev.map((col, cIdx) => {
        if (cIdx !== colorIdx) return col;
        const target = imgIdx + dir;
        if (target < 0 || target >= col.images.length) return col;
        const nextImgs = [...col.images];
        const [moved] = nextImgs.splice(imgIdx, 1);
        nextImgs.splice(target, 0, moved);
        return { ...col, images: nextImgs.map((im, i) => ({ ...im, display_order: i })) };
      })
    );
    markDirty();
  };

  const applyBulkEdit = () => {
    setVariants((prev) =>
      prev.map((v) => {
        const matchesSearch =
          !matrixSearch.trim() ||
          v.sku.toLowerCase().includes(matrixSearch.toLowerCase()) ||
          v.color_name.toLowerCase().includes(matrixSearch.toLowerCase()) ||
          v.design_name.toLowerCase().includes(matrixSearch.toLowerCase()) ||
          v.size_name.toLowerCase().includes(matrixSearch.toLowerCase());
        if (!matchesSearch) return v;
        return {
          ...v,
          ...(bulkPrice.trim()
            ? { regular_price: Number(bulkPrice), price_source: 'manual' as const }
            : {}),
          ...(bulkSalePrice.trim()
            ? { sale_price: bulkSalePrice.trim(), price_source: 'manual' as const }
            : {}),
          ...(bulkStock.trim() ? { stock_quantity: Number(bulkStock) } : {}),
        };
      })
    );
    markDirty();
  };

  const handleExportCsv = () => {
    const headers = ['Color', 'Design', 'Option', 'SKU', 'Barcode', 'RegularPrice', 'SalePrice', 'Stock', 'Active'];
    const rows = variants.map((v) =>
      [
        v.color_name,
        v.design_name,
        v.size_name,
        v.sku,
        v.barcode,
        v.regular_price,
        v.sale_price,
        v.stock_quantity,
        v.is_active ? '1' : '0',
      ]
        .map((val) => `"${String(val).replace(/"/g, '""')}"`)
        .join(',')
    );
    const blob = new Blob([[headers.join(','), ...rows].join('\n')], { type: 'text/csv' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = `${slug || productCode || 'variants'}.csv`;
    a.click();
    URL.revokeObjectURL(url);
  };

  const handleImportCsv = (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    const reader = new FileReader();
    reader.onload = () => {
      const text = String(reader.result || '');
      const lines = text.split(/\r?\n/).filter((l) => l.trim());
      if (lines.length <= 1) return;
      const importedMap = new Map<string, { reg?: number; sale?: string; stock?: number; active?: boolean }>();
      for (const line of lines.slice(1)) {
        const cols = line.split(',').map((c) => c.replace(/^"|"$/g, '').trim());
        const sku = cols[3];
        if (!sku) continue;
        importedMap.set(sku.toLowerCase(), {
          reg: cols[5] ? Number(cols[5]) : undefined,
          sale: cols[6] ?? undefined,
          stock: cols[7] ? Number(cols[7]) : undefined,
          active: cols[8] ? cols[8] !== '0' : undefined,
        });
      }
      setVariants((prev) =>
        prev.map((v) => {
          const patch = importedMap.get(v.sku.toLowerCase());
          if (!patch) return v;
          return {
            ...v,
            regular_price: patch.reg ?? v.regular_price,
            sale_price: patch.sale !== undefined ? patch.sale : v.sale_price,
            stock_quantity: patch.stock ?? v.stock_quantity,
            is_active: patch.active ?? v.is_active,
            price_source: patch.reg !== undefined ? 'manual' : v.price_source,
          };
        })
      );
      markDirty();
    };
    reader.readAsText(file);
    e.target.value = '';
  };

  const parsedActual = actualPrice.trim() ? Number(actualPrice) : null;
  const discountPct =
    parsedActual !== null && parsedActual > basePrice && basePrice >= 0
      ? Math.round(((parsedActual - basePrice) / parsedActual) * 100)
      : null;

  const submitWithStatus = async (targetStatus: typeof status) => {
    const hasGeneralImages = generalImages.length > 0;
    const hasColorImages = enableColors && colors.some((c) => c.images.length > 0);
    if (!hasGeneralImages && !hasColorImages) {
      setError('Please upload at least one General Product Photo or Color Photo.');
      return;
    }
    setSaving(true);
    setError(null);
    try {
      const primaryCatObj = categories.find((c) => c.id === primaryCategoryId);
      const isSimple = productMode === 'simple';
      const totalVariantStock = variants.reduce(
        (s, v) => s + (v.is_active ? Number(v.stock_quantity) : 0),
        0
      );

      const payload = {
        product_code: productCode.trim(),
        name: name.trim(),
        slug: slug.trim().toLowerCase(),
        subtitle: subtitle.trim(),
        description: description.trim(),
        brand: brand.trim(),
        vendor: vendor.trim(),
        tags: tagsInput
          .split(',')
          .map((t) => t.trim())
          .filter(Boolean),
        video_url: videoUrl.trim(),
        product_mode: productMode,
        status: targetStatus,
        enable_colors: !isSimple && enableColors,
        enable_sizes: !isSimple && enableSizes,
        enable_designs: !isSimple && enableDesigns,
        is_bestseller: isBestseller,
        seo_title: seoTitle.trim(),
        meta_description: metaDescription.trim(),
        canonical_url: canonicalUrl.trim(),
        weight: weight.trim() ? Number(weight) : null,
        length: length.trim() ? Number(length) : null,
        width: width.trim() ? Number(width) : null,
        height: height.trim() ? Number(height) : null,
        shipping_class: shippingClass.trim(),
        country_of_origin: countryOfOrigin.trim(),
        shipping_within_city: shippingWithinCity.trim() ? Number(shippingWithinCity) : null,
        shipping_out_of_city: shippingOutOfCity.trim() ? Number(shippingOutOfCity) : null,
        fabric: '',
        care_instructions: '',
        fit_notes: '',
        category: primaryCatObj?.name || 'General',
        product_type: productType.trim() || 'Standard',
        primary_category_id: primaryCategoryId,
        subcategory_id: subcategoryId,
        price: Number(basePrice),
        compare_at_price:
          parsedActual !== null && parsedActual > 0 ? parsedActual : null,
        badges,
        is_new_arrival: isNewArrival,
        colors:
          !isSimple && enableColors
            ? colors.map((c) => ({
                ...c,
                price_override: c.price_override.trim() ? Number(c.price_override) : null,
                sale_price_override: c.sale_price_override.trim()
                  ? Number(c.sale_price_override)
                  : null,
              }))
            : [],
        designs:
          !isSimple && enableDesigns
            ? designs.map((d) => ({
                ...d,
                price_override: d.price_override.trim() ? Number(d.price_override) : null,
              }))
            : [],
        images: generalImages,
        sizes: !isSimple && enableSizes ? selectedSizes : [],
        variants:
          !isSimple
            ? variants.map((v) => ({
                ...v,
                regular_price: Number(v.regular_price),
                sale_price: v.sale_price.trim() ? Number(v.sale_price) : null,
                cost_price: v.cost_price.trim() ? Number(v.cost_price) : null,
                weight: v.weight.trim() ? Number(v.weight) : null,
                stock_quantity: Number(v.stock_quantity),
                image_url: v.images[0] || '',
                images: v.images,
              }))
            : [],
        stock_quantity:
          !isSimple && variants.length > 0 ? totalVariantStock : Number(simpleStock),
        is_in_stock:
          !isSimple && variants.length > 0
            ? variants.some((v) => v.is_active && Number(v.stock_quantity) > 0)
            : Number(simpleStock) > 0,
        is_featured: isFeatured,
        is_active: targetStatus === 'active',
        collection_ids: [],
      };

      if (editing) {
        await updateAdminProduct(editing.id, payload);
        setSuccess(`Product "${payload.name}" saved (${targetStatus}).`);
      } else {
        await createAdminProduct(payload);
        setSuccess(`Product "${payload.name}" created (${targetStatus}).`);
      }
      setIsDirty(false);
      setModalOpen(false);
      await loadAll();
    } catch (err: unknown) {
      setError(err instanceof Error ? err.message : 'Failed to save product.');
    } finally {
      setSaving(false);
    }
  };

  const handleSubmit = async (e: FormEvent) => {
    e.preventDefault();
    await submitWithStatus(status);
  };

  const handleCloseModal = () => {
    if (isDirty && !window.confirm('You have unsaved changes. Discard them?')) return;
    setModalOpen(false);
  };

  const handleDelete = async (p: Product) => {
    if (!window.confirm(`Delete product "${p.name}"?`)) return;
    try {
      await deleteAdminProduct(p.id);
      setSuccess(`Product "${p.name}" deleted.`);
      await loadAll();
    } catch (err: unknown) {
      setError(err instanceof Error ? err.message : 'Delete failed.');
    }
  };

  const parentCategories = categories.filter((c) => c.parent_id === null);
  const subCategories = categories.filter((c) => c.parent_id === primaryCategoryId);
  const currentColor = colors[activeColorIdx] || colors[0];
  const filteredProducts = products.filter(
    (p) =>
      !listSearch.trim() ||
      p.name.toLowerCase().includes(listSearch.toLowerCase()) ||
      p.product_code.toLowerCase().includes(listSearch.toLowerCase()) ||
      (p.primary_category?.name || p.category).toLowerCase().includes(listSearch.toLowerCase())
  );
  const filteredVariants = variants.filter(
    (v) =>
      !matrixSearch.trim() ||
      v.sku.toLowerCase().includes(matrixSearch.toLowerCase()) ||
      v.color_name.toLowerCase().includes(matrixSearch.toLowerCase()) ||
      v.design_name.toLowerCase().includes(matrixSearch.toLowerCase()) ||
      v.size_name.toLowerCase().includes(matrixSearch.toLowerCase())
  );

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-center justify-between gap-4">
        <div>
          <h2 className="font-editorial text-2xl text-white">Products, Variants &amp; Inventory</h2>
          <p className="text-xs text-neutral-400">
            Shopify-level Simple, Variable &amp; Bulk product creation with Visual Color Library, Price Inheritance, Designs &amp; SEO
          </p>
        </div>
        <div className="flex flex-wrap items-center gap-3">
          <div className="relative">
            <Search className="pointer-events-none absolute left-2.5 top-1/2 h-3.5 w-3.5 -translate-y-1/2 text-neutral-500" />
            <input
              type="text"
              placeholder="Search products..."
              value={listSearch}
              onChange={(e) => setListSearch(e.target.value)}
              className="border border-neutral-800 bg-neutral-900 py-2 pl-8 pr-3 text-xs text-white"
            />
          </div>
          <button
            type="button"
            onClick={handleOpenReport}
            className="inline-flex items-center gap-2 border border-neutral-700 px-3.5 py-2 text-xs uppercase tracking-[0.14em] text-neutral-200 hover:border-white cursor-pointer"
          >
            <FileCheck2 className="h-4 w-4" />
            Image Report
          </button>
          <button
            type="button"
            onClick={() => openModal(null)}
            className="inline-flex items-center gap-2 bg-white px-5 py-2.5 text-xs font-semibold uppercase tracking-[0.18em] text-neutral-950 hover:bg-neutral-200 cursor-pointer"
          >
            <Plus className="h-4 w-4" />
            Add Product
          </button>
        </div>
      </div>

      {error && (
        <div className="border border-red-500/40 bg-red-500/10 px-4 py-3 text-xs text-red-300">
          {error}
        </div>
      )}
      {success && (
        <div className="border border-[#D3AB34]/40 bg-[#FDF8EC] px-4 py-3 text-xs text-[#7C5C10]">
          {success}
        </div>
      )}

      {loading ? (
        <div className="border border-neutral-800 p-10 text-center text-sm text-neutral-400">
          Loading products...
        </div>
      ) : (
        <div className="space-y-3">
          {filteredProducts.map((p) => (
            <div
              key={p.id}
              className="flex flex-col gap-4 border border-neutral-800 bg-neutral-900/50 p-4 sm:flex-row sm:items-center sm:justify-between"
            >
              <div className="flex items-start gap-4">
                {p.images[0] && (
                  <img
                    src={p.images[0].image_url}
                    alt={p.name}
                    className="h-20 w-16 shrink-0 border border-neutral-800 bg-neutral-950 object-contain"
                  />
                )}
                <div className="space-y-1">
                  <div className="flex flex-wrap items-center gap-2">
                    <span className="border border-neutral-700 px-1.5 py-0.5 text-[10px] font-mono text-neutral-300">
                      {p.product_code}
                    </span>
                    <span
                      className={`px-1.5 py-0.5 text-[10px] uppercase tracking-wider ${
                        (p.status || 'active') === 'active'
                          ? 'bg-[#FDF8EC] text-[#8E6A12] border border-[#D3AB34]/40'
                          : 'bg-amber-500/15 text-amber-300'
                      }`}
                    >
                      {p.status || (p.is_active ? 'active' : 'draft')}
                    </span>
                    <h3 className="font-editorial text-xl text-white">{p.name}</h3>
                    {p.primary_category && (
                      <span className="border border-neutral-700 px-1.5 py-0.5 text-[10px] uppercase text-neutral-300">
                        {p.primary_category.name}
                        {p.subcategory ? ` / ${p.subcategory.name}` : ''}
                      </span>
                    )}
                  </div>
                  <p className="text-xs text-neutral-400">
                    PKR {p.price.toLocaleString()}
                    {p.compare_at_price && p.compare_at_price > p.price && (
                      <span className="ml-2 text-[#9A7418]">
                        (Actual: PKR {p.compare_at_price.toLocaleString()} ·{' '}
                        {Math.round(((p.compare_at_price - p.price) / p.compare_at_price) * 100)}% OFF)
                      </span>
                    )}
                    {' '}• Mode: <span className="uppercase">{p.product_mode || 'variable'}</span>
                    {' '}• {p.colors.filter((c) => c.name.toLowerCase() !== 'default' || c.is_active).length} colors
                    {' '}• {p.variants.length} variants • Stock {p.stock_quantity}
                  </p>
                </div>
              </div>

              <div className="flex items-center gap-2">
                <a
                  href={`/products/${p.slug}`}
                  target="_blank"
                  rel="noreferrer"
                  className="inline-flex items-center gap-1 border border-neutral-800 px-2.5 py-1.5 text-xs text-neutral-300 hover:border-neutral-600 cursor-pointer"
                >
                  <ExternalLink className="h-3.5 w-3.5" />
                  Preview
                </a>
                <button
                  type="button"
                  onClick={() => openModal(p)}
                  className="inline-flex items-center gap-1.5 border border-neutral-700 px-3 py-1.5 text-xs text-neutral-200 hover:border-white cursor-pointer"
                >
                  <Edit3 className="h-3.5 w-3.5" />
                  Edit
                </button>
                <button
                  type="button"
                  onClick={() => handleDelete(p)}
                  className="inline-flex items-center gap-1.5 border border-red-900/60 px-3 py-1.5 text-xs text-red-400 hover:bg-red-950/40 cursor-pointer"
                >
                  <Trash2 className="h-3.5 w-3.5" />
                  Delete
                </button>
              </div>
            </div>
          ))}
        </div>
      )}

      {/* Image Grouping Report Modal */}
      {showReport && importReport && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/80 p-4 backdrop-blur-xs">
          <div className="max-h-[85vh] w-full max-w-2xl overflow-y-auto border border-neutral-800 bg-neutral-950 p-6 text-neutral-100">
            <div className="mb-4 flex items-center justify-between border-b border-neutral-800 pb-3">
              <h3 className="font-editorial text-2xl text-white">Product Image Grouping Report</h3>
              <button
                type="button"
                onClick={() => setShowReport(false)}
                className="text-neutral-400 hover:text-white cursor-pointer"
              >
                <X className="h-5 w-5" />
              </button>
            </div>
            <div className="space-y-4 text-xs">
              <div className="grid grid-cols-3 gap-3 border border-neutral-800 bg-neutral-900/50 p-3">
                <div>
                  <span className="text-neutral-500">Total Images</span>
                  <p className="text-lg font-semibold text-white">{importReport.totalMatchedImages}</p>
                </div>
                <div>
                  <span className="text-neutral-500">Product Groups</span>
                  <p className="text-lg font-semibold text-white">{importReport.totalProductsIdentified}</p>
                </div>
                <div>
                  <span className="text-neutral-500">Unmatched</span>
                  <p className="text-lg font-semibold text-amber-400">{importReport.unmatchedFiles.length}</p>
                </div>
              </div>
              <div className="space-y-2">
                {importReport.groups.map((g) => (
                  <div key={g.productCode} className="border border-neutral-800 p-3">
                    <p className="font-semibold text-white">
                      {g.productCode} ({g.images.length} images)
                    </p>
                    <p className="mt-1 text-neutral-400">
                      {g.images.map((i) => i.originalFilename).join(' → ')}
                    </p>
                  </div>
                ))}
              </div>
            </div>
          </div>
        </div>
      )}

      {/* Shopify-Level Product Editor Modal */}
      {modalOpen && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/80 p-2 sm:p-5 backdrop-blur-xs">
          <div className="flex max-h-[95vh] w-full max-w-6xl flex-col overflow-hidden border border-neutral-800 bg-neutral-950 text-neutral-100 shadow-2xl">
            {/* Sticky Header with Mode Switcher & Status */}
            <div className="flex flex-wrap items-center justify-between gap-3 border-b border-neutral-800 bg-neutral-950 px-5 py-4">
              <div>
                <h3 className="font-editorial text-2xl text-white">
                  {editing ? `Edit ${editing.product_code}` : 'Create New Product'}
                </h3>
                <p className="text-[11px] text-neutral-400">
                  Choose creation mode: Simple, Variable (Colors/Designs/Options), or Bulk Matrix
                </p>
              </div>

              <div className="flex flex-wrap items-center gap-2 text-xs">
                <div className="flex border border-neutral-700 bg-neutral-900 p-0.5">
                  {(
                    [
                      { id: 'simple', label: 'Simple Product', icon: Package },
                      { id: 'variable', label: 'Variable Product', icon: Palette },
                      { id: 'bulk', label: 'Bulk Matrix', icon: Layers },
                    ] as const
                  ).map((m) => {
                    const Icon = m.icon;
                    const active = productMode === m.id;
                    return (
                      <button
                        key={m.id}
                        type="button"
                        onClick={() => {
                          setProductMode(m.id);
                          markDirty();
                        }}
                        className={`inline-flex items-center gap-1.5 px-3 py-1.5 font-medium transition cursor-pointer ${
                          active ? 'bg-white text-neutral-950' : 'text-neutral-300 hover:text-white'
                        }`}
                      >
                        <Icon className="h-3.5 w-3.5" />
                        {m.label}
                      </button>
                    );
                  })}
                </div>

                <select
                  value={status}
                  onChange={(e) => {
                    setStatus(e.target.value as typeof status);
                    markDirty();
                  }}
                  className="border border-neutral-700 bg-neutral-900 px-3 py-1.5 text-white"
                >
                  <option value="active">Status: Active</option>
                  <option value="draft">Status: Draft</option>
                  <option value="scheduled">Status: Scheduled</option>
                  <option value="archived">Status: Archived</option>
                </select>

                <button
                  type="button"
                  onClick={handleCloseModal}
                  className="ml-1 text-neutral-400 hover:text-white cursor-pointer"
                >
                  <X className="h-5 w-5" />
                </button>
              </div>
            </div>

            <form onSubmit={handleSubmit} className="space-y-4 overflow-y-auto p-5 text-xs">
              {error && (
                <div className="border border-red-500/40 bg-red-500/10 px-4 py-3 text-xs text-red-300">
                  {error}
                </div>
              )}

              {/* Section 1: Basic Info & Pricing */}
              <div className="border border-neutral-800 bg-neutral-900/20">
                <button
                  type="button"
                  onClick={() => toggleSection('basic')}
                  className="flex w-full items-center justify-between px-4 py-3 text-left font-semibold uppercase tracking-wider text-white cursor-pointer"
                >
                  <span>1. Basic Information, Category &amp; Base Pricing</span>
                  {openSections.basic ? <ChevronUp className="h-4 w-4" /> : <ChevronDown className="h-4 w-4" />}
                </button>
                {openSections.basic && (
                  <div className="space-y-4 border-t border-neutral-800 p-4">
                    <div className="grid grid-cols-1 gap-4 sm:grid-cols-3">
                      <div>
                        <label className="mb-1 block uppercase tracking-wider text-neutral-400">Product Code / SKU *</label>
                        <input
                          type="text"
                          required
                          value={productCode}
                          onChange={(e) => {
                            setProductCode(e.target.value);
                            markDirty();
                          }}
                          className="w-full border border-neutral-700 bg-neutral-900 px-3 py-2 text-sm text-white"
                        />
                      </div>
                      <div>
                        <label className="mb-1 block uppercase tracking-wider text-neutral-400">Product Name *</label>
                        <input
                          type="text"
                          required
                          value={name}
                          onChange={(e) => {
                            setName(e.target.value);
                            markDirty();
                            if (!editing) {
                              const nextSlug = e.target.value
                                .toLowerCase()
                                .replace(/[^a-z0-9]+/g, '-')
                                .replace(/^-|-$/g, '');
                              setSlug(nextSlug);
                            }
                          }}
                          className="w-full border border-neutral-700 bg-neutral-900 px-3 py-2 text-sm text-white"
                        />
                      </div>
                      <div>
                        <div className="mb-1 flex items-center justify-between">
                          <label className="uppercase tracking-wider text-neutral-400">Slug *</label>
                          {slugStatus === 'available' && (
                            <span className="text-[10px] text-[#9A7418]">Available</span>
                          )}
                          {slugStatus === 'taken' && (
                            <span className="text-[10px] text-red-400">Already in use</span>
                          )}
                        </div>
                        <input
                          type="text"
                          required
                          value={slug}
                          onChange={(e) => {
                            setSlug(e.target.value);
                            markDirty();
                          }}
                          onBlur={() => handleCheckSlug(slug)}
                          className="w-full border border-neutral-700 bg-neutral-900 px-3 py-2 text-sm text-white"
                        />
                      </div>
                    </div>

                    <div className="grid grid-cols-1 gap-4 sm:grid-cols-5">
                      <div>
                        <label className="mb-1 block uppercase tracking-wider text-neutral-400">Category *</label>
                        <select
                          value={primaryCategoryId ?? ''}
                          onChange={(e) => {
                            setPrimaryCategoryId(e.target.value ? Number(e.target.value) : null);
                            setSubcategoryId(null);
                            markDirty();
                          }}
                          className="w-full border border-neutral-700 bg-neutral-900 px-3 py-2 text-sm text-white"
                        >
                          <option value="">Select Category</option>
                          {parentCategories.map((c) => (
                            <option key={c.id} value={c.id}>{c.name}</option>
                          ))}
                        </select>
                      </div>
                      <div>
                        <label className="mb-1 block uppercase tracking-wider text-neutral-400">Subcategory</label>
                        <select
                          value={subcategoryId ?? ''}
                          onChange={(e) => {
                            setSubcategoryId(e.target.value ? Number(e.target.value) : null);
                            markDirty();
                          }}
                          className="w-full border border-neutral-700 bg-neutral-900 px-3 py-2 text-sm text-white"
                        >
                          <option value="">Select Subcategory</option>
                          {subCategories.map((c) => (
                            <option key={c.id} value={c.id}>{c.name}</option>
                          ))}
                        </select>
                      </div>
                      <div>
                        <label className="mb-1 block uppercase tracking-wider text-neutral-400">Product Type</label>
                        <input
                          type="text"
                          value={productType}
                          onChange={(e) => {
                            setProductType(e.target.value);
                            markDirty();
                          }}
                          className="w-full border border-neutral-700 bg-neutral-900 px-3 py-2 text-sm text-white"
                        />
                      </div>
                      <div>
                        <label className="mb-1 block uppercase tracking-wider text-neutral-400">Default Price (PKR) *</label>
                        <input
                          type="number"
                          required
                          min={0}
                          value={basePrice}
                          onChange={(e) => {
                            setBasePrice(Number(e.target.value));
                            markDirty();
                          }}
                          className="w-full border border-neutral-700 bg-neutral-900 px-3 py-2 text-sm text-white"
                        />
                      </div>
                      <div>
                        <label className="mb-1 block uppercase tracking-wider text-neutral-400">Actual Price (PKR)</label>
                        <input
                          type="number"
                          min={0}
                          placeholder="e.g. 7500"
                          value={actualPrice}
                          onChange={(e) => {
                            setActualPrice(e.target.value);
                            markDirty();
                          }}
                          className="w-full border border-neutral-700 bg-neutral-900 px-3 py-2 text-sm text-white"
                        />
                        {discountPct !== null && (
                          <p className="mt-1 text-[11px] font-semibold text-[#9A7418]">
                            {discountPct}% OFF (Save PKR {(parsedActual! - basePrice).toLocaleString()})
                          </p>
                        )}
                      </div>
                    </div>

                    <div className="grid grid-cols-1 gap-4 sm:grid-cols-4">
                      <div>
                        <label className="mb-1 block uppercase tracking-wider text-neutral-400">Brand</label>
                        <input
                          type="text"
                          value={brand}
                          onChange={(e) => {
                            setBrand(e.target.value);
                            markDirty();
                          }}
                          className="w-full border border-neutral-700 bg-neutral-900 px-3 py-2 text-sm text-white"
                        />
                      </div>
                      <div>
                        <label className="mb-1 block uppercase tracking-wider text-neutral-400">Vendor</label>
                        <input
                          type="text"
                          value={vendor}
                          onChange={(e) => {
                            setVendor(e.target.value);
                            markDirty();
                          }}
                          className="w-full border border-neutral-700 bg-neutral-900 px-3 py-2 text-sm text-white"
                        />
                      </div>
                      <div>
                        <label className="mb-1 block uppercase tracking-wider text-neutral-400">Tags (comma separated)</label>
                        <input
                          type="text"
                          placeholder="leather, handbag, festive"
                          value={tagsInput}
                          onChange={(e) => {
                            setTagsInput(e.target.value);
                            markDirty();
                          }}
                          className="w-full border border-neutral-700 bg-neutral-900 px-3 py-2 text-sm text-white"
                        />
                      </div>
                      {productMode === 'simple' && (
                        <div>
                          <label className="mb-1 block uppercase tracking-wider text-neutral-400">Stock Quantity *</label>
                          <input
                            type="number"
                            min={0}
                            value={simpleStock}
                            onChange={(e) => {
                              setSimpleStock(Number(e.target.value));
                              markDirty();
                            }}
                            className="w-full border border-neutral-700 bg-neutral-900 px-3 py-2 text-sm text-white"
                          />
                        </div>
                      )}
                    </div>

                    <div>
                      <label className="mb-1 block uppercase tracking-wider text-neutral-400">Subtitle</label>
                      <input
                        type="text"
                        value={subtitle}
                        onChange={(e) => {
                          setSubtitle(e.target.value);
                          markDirty();
                        }}
                        className="w-full border border-neutral-700 bg-neutral-900 px-3 py-2 text-sm text-white"
                      />
                    </div>

                    <div>
                      <div className="mb-1 flex items-center justify-between">
                        <label className="uppercase tracking-wider text-neutral-400">Description</label>
                        <div className="flex gap-1.5 text-[10px]">
                          <button
                            type="button"
                            onClick={() => {
                              setDescription((d) => `${d}${d ? '\n• ' : '• '}`);
                              markDirty();
                            }}
                            className="border border-neutral-700 px-2 py-0.5 text-neutral-300 hover:border-white cursor-pointer"
                          >
                            + Bullet
                          </button>
                        </div>
                      </div>
                      <textarea
                        rows={4}
                        value={description}
                        onChange={(e) => {
                          setDescription(e.target.value);
                          markDirty();
                        }}
                        placeholder="Write detailed product description (3-4+ lines)..."
                        className="w-full border border-neutral-700 bg-neutral-900 px-3 py-2 text-sm text-white"
                      />
                    </div>

                    {/* Custom Promotional Badges */}
                    <div className="border border-neutral-800 p-3 space-y-2">
                      <div className="flex flex-wrap items-center justify-between gap-2">
                        <span className="uppercase tracking-wider text-neutral-300">
                          Promotional Badges (Optional)
                        </span>
                        <div className="flex items-center gap-2">
                          <input
                            type="text"
                            placeholder="Badge text (e.g. HOT SELLING)"
                            value={newBadgeInput}
                            onChange={(e) => setNewBadgeInput(e.target.value)}
                            onKeyDown={(e) => {
                              if (e.key === 'Enter') {
                                e.preventDefault();
                                const t = newBadgeInput.trim().toUpperCase();
                                if (t && !badges.includes(t)) {
                                  setBadges((prev) => [...prev, t]);
                                  markDirty();
                                }
                                setNewBadgeInput('');
                              }
                            }}
                            className="border border-neutral-700 bg-neutral-900 px-2.5 py-1 text-white"
                          />
                          <button
                            type="button"
                            onClick={() => {
                              const t = newBadgeInput.trim().toUpperCase();
                              if (t && !badges.includes(t)) {
                                setBadges((prev) => [...prev, t]);
                                markDirty();
                              }
                              setNewBadgeInput('');
                            }}
                            className="inline-flex items-center gap-1 border border-neutral-600 bg-neutral-800 px-3 py-1 text-white hover:bg-neutral-700 cursor-pointer"
                          >
                            <Plus className="h-3.5 w-3.5" /> Add
                          </button>
                        </div>
                      </div>
                      {badges.length > 0 && (
                        <div className="flex flex-wrap gap-2">
                          {badges.map((b) => (
                            <span
                              key={b}
                              className="inline-flex items-center gap-1.5 border border-white bg-white px-2.5 py-1 text-xs font-semibold text-neutral-950"
                            >
                              {b}
                              <button
                                type="button"
                                onClick={() => {
                                  setBadges((prev) => prev.filter((x) => x !== b));
                                  markDirty();
                                }}
                                aria-label={`Remove ${b}`}
                                className="text-neutral-600 hover:text-red-600 cursor-pointer"
                              >
                                <X className="h-3 w-3" />
                              </button>
                            </span>
                          ))}
                        </div>
                      )}
                    </div>
                  </div>
                )}
              </div>

              {/* Section 2: General Product Media & Video */}
              <div className="border border-neutral-800 bg-neutral-900/20">
                <button
                  type="button"
                  onClick={() => toggleSection('media')}
                  className="flex w-full items-center justify-between px-4 py-3 text-left font-semibold uppercase tracking-wider text-white cursor-pointer"
                >
                  <span>2. General Product Photos ({generalImages.length}) &amp; Video</span>
                  {openSections.media ? <ChevronUp className="h-4 w-4" /> : <ChevronDown className="h-4 w-4" />}
                </button>
                {openSections.media && (
                  <div className="space-y-4 border-t border-neutral-800 p-4">
                    <div className="flex flex-wrap items-center justify-between gap-3">
                      <p className="text-[11px] text-neutral-400">
                        Upload main gallery images. Click Star to set primary image.
                      </p>
                      <label className="inline-flex items-center gap-1.5 border border-neutral-700 bg-neutral-800 px-3 py-1.5 cursor-pointer hover:bg-neutral-700">
                        <Upload className="h-3.5 w-3.5" /> Upload General Photos
                        <input
                          type="file"
                          multiple
                          accept="image/*"
                          className="hidden"
                          onChange={handleGeneralImageUpload}
                        />
                      </label>
                    </div>

                    {generalImages.length > 0 && (
                      <div className="grid grid-cols-2 gap-3 sm:grid-cols-5">
                        {generalImages.map((img, iIdx) => (
                          <div key={`${img.image_url}-${iIdx}`} className="border border-neutral-800 p-2 space-y-2">
                            <img src={img.image_url} alt={img.alt_text} className="aspect-[4/5] w-full bg-neutral-900 object-contain" />
                            <input
                              type="text"
                              placeholder="Alt text"
                              value={img.alt_text}
                              onChange={(e) => {
                                setGeneralImages((prev) =>
                                  prev.map((im, k) =>
                                    k === iIdx ? { ...im, alt_text: e.target.value } : im
                                  )
                                );
                                markDirty();
                              }}
                              className="w-full border border-neutral-800 bg-neutral-900 px-2 py-1 text-[10px] text-white"
                            />
                            <div className="flex items-center justify-between">
                              <button
                                type="button"
                                onClick={() => moveGeneralImage(iIdx, -1)}
                                disabled={iIdx === 0}
                                className="p-1 text-neutral-400 hover:text-white disabled:opacity-25 cursor-pointer"
                              >
                                <ArrowLeft className="h-3.5 w-3.5" />
                              </button>
                              <button
                                type="button"
                                onClick={() => {
                                  setGeneralImages((prev) =>
                                    prev.map((im, k) => ({ ...im, is_primary: k === iIdx }))
                                  );
                                  markDirty();
                                }}
                                title="Set as Main Photo"
                                className={`p-1 cursor-pointer ${
                                  img.is_primary ? 'text-amber-400' : 'text-neutral-500 hover:text-white'
                                }`}
                              >
                                <Star className="h-3.5 w-3.5 fill-current" />
                              </button>
                              <button
                                type="button"
                                onClick={() => moveGeneralImage(iIdx, 1)}
                                disabled={iIdx === generalImages.length - 1}
                                className="p-1 text-neutral-400 hover:text-white disabled:opacity-25 cursor-pointer"
                              >
                                <ArrowRight className="h-3.5 w-3.5" />
                              </button>
                              <button
                                type="button"
                                onClick={() => {
                                  setGeneralImages((prev) => prev.filter((_, k) => k !== iIdx));
                                  markDirty();
                                }}
                                className="p-1 text-red-400 hover:text-red-300 cursor-pointer"
                              >
                                <Trash2 className="h-3.5 w-3.5" />
                              </button>
                            </div>
                          </div>
                        ))}
                      </div>
                    )}

                    <div>
                      <label className="mb-1 block uppercase tracking-wider text-neutral-400">Product Video URL (Optional)</label>
                      <input
                        type="url"
                        placeholder="https://... (MP4 or YouTube embed URL)"
                        value={videoUrl}
                        onChange={(e) => {
                          setVideoUrl(e.target.value);
                          markDirty();
                        }}
                        className="w-full border border-neutral-700 bg-neutral-900 px-3 py-2 text-sm text-white"
                      />
                    </div>
                  </div>
                )}
              </div>

              {/* Section 3: Variations (Colors, Designs, Sizes) — hidden in Simple Mode */}
              {productMode !== 'simple' && (
                <div className="border border-neutral-800 bg-neutral-900/20">
                  <button
                    type="button"
                    onClick={() => toggleSection('variations')}
                    className="flex w-full items-center justify-between px-4 py-3 text-left font-semibold uppercase tracking-wider text-white cursor-pointer"
                  >
                    <span>3. Variations: Colors ({colors.length}), Designs ({designs.length}) &amp; Options ({selectedSizes.length})</span>
                    {openSections.variations ? <ChevronUp className="h-4 w-4" /> : <ChevronDown className="h-4 w-4" />}
                  </button>
                  {openSections.variations && (
                    <div className="space-y-5 border-t border-neutral-800 p-4">
                      {/* Independent Variation Toggles */}
                      <div className="flex flex-wrap items-center gap-6 border border-neutral-800 bg-neutral-900/40 px-4 py-2.5">
                        <label className="inline-flex items-center gap-2 cursor-pointer">
                          <input
                            type="checkbox"
                            checked={enableColors}
                            onChange={(e) => {
                              setEnableColors(e.target.checked);
                              syncVariantsForMatrix(colors, selectedSizes, designs, e.target.checked, enableDesigns, enableSizes);
                              markDirty();
                            }}
                            className="accent-white"
                          />
                          Enable Colors
                        </label>
                        <label className="inline-flex items-center gap-2 cursor-pointer">
                          <input
                            type="checkbox"
                            checked={enableDesigns}
                            onChange={(e) => {
                              setEnableDesigns(e.target.checked);
                              syncVariantsForMatrix(colors, selectedSizes, designs, enableColors, e.target.checked, enableSizes);
                              markDirty();
                            }}
                            className="accent-white"
                          />
                          Enable Designs / Patterns
                        </label>
                        <label className="inline-flex items-center gap-2 cursor-pointer">
                          <input
                            type="checkbox"
                            checked={enableSizes}
                            onChange={(e) => {
                              setEnableSizes(e.target.checked);
                              syncVariantsForMatrix(colors, selectedSizes, designs, enableColors, enableDesigns, e.target.checked);
                              markDirty();
                            }}
                            className="accent-white"
                          />
                          Enable Sizes / Custom Options
                        </label>
                      </div>

                      {/* A. Colors + Visual Color Library + Per-Color Override & Gallery */}
                      {enableColors && (
                        <div className="border border-neutral-800 p-4 space-y-4">
                          <div className="flex flex-wrap items-center justify-between gap-3">
                            <div>
                              <span className="font-semibold uppercase tracking-wider text-white">
                                Colors &amp; Per-Color Galleries
                              </span>
                              <p className="text-[11px] text-neutral-400">
                                Pick from the 38+ Visual Color Library or add custom colors with independent prices &amp; photos.
                              </p>
                            </div>
                            <div className="flex flex-wrap items-center gap-2">
                              <button
                                type="button"
                                onClick={() => setColorLibOpen(true)}
                                className="inline-flex items-center gap-1.5 border border-teal-500/60 bg-teal-500/10 px-3 py-1.5 text-teal-300 hover:bg-teal-500/20 cursor-pointer"
                              >
                                <Palette className="h-3.5 w-3.5" />
                                Color Library ({colorLibrary.length})
                              </button>
                              <input
                                type="text"
                                placeholder="Custom Color"
                                value={newColorName}
                                onChange={(e) => setNewColorName(e.target.value)}
                                className="w-28 border border-neutral-700 bg-neutral-900 px-2.5 py-1.5 text-white"
                              />
                              <input
                                type="color"
                                value={newColorHex}
                                onChange={(e) => setNewColorHex(e.target.value)}
                                className="h-8 w-8 cursor-pointer border border-neutral-700 bg-neutral-900"
                              />
                              <button
                                type="button"
                                onClick={handleAddColor}
                                className="border border-neutral-600 bg-neutral-800 px-3 py-1.5 text-white hover:bg-neutral-700 cursor-pointer"
                              >
                                + Add Color
                              </button>
                            </div>
                          </div>

                          {colors.length > 0 && (
                            <div className="flex flex-wrap gap-2">
                              {colors.map((c, idx) => (
                                <div
                                  key={`${c.name}-${idx}`}
                                  className={`inline-flex items-center gap-2 border px-3 py-1.5 ${
                                    activeColorIdx === idx
                                      ? 'border-white bg-white text-neutral-950 font-semibold'
                                      : 'border-neutral-700 bg-neutral-900 text-neutral-200'
                                  }`}
                                >
                                  <button
                                    type="button"
                                    onClick={() => setActiveColorIdx(idx)}
                                    className="inline-flex items-center gap-2 cursor-pointer"
                                  >
                                    <span
                                      className="h-3 w-3 rounded-full border border-black/20"
                                      style={{ backgroundColor: c.hex }}
                                    />
                                    {c.name} ({c.images.length})
                                  </button>
                                  <button
                                    type="button"
                                    onClick={() => handleRemoveColor(idx)}
                                    aria-label={`Remove ${c.name}`}
                                    className="ml-1 text-red-500 hover:text-red-400 cursor-pointer"
                                  >
                                    <X className="h-3.5 w-3.5" />
                                  </button>
                                </div>
                              ))}
                            </div>
                          )}

                          {currentColor && (
                            <div className="border border-neutral-800 bg-neutral-900/40 p-3 space-y-3">
                              <div className="flex flex-wrap items-center justify-between gap-3">
                                <span className="text-neutral-300">
                                  Photos &amp; Price Override for <strong>{currentColor.name}</strong>
                                </span>
                                <div className="flex flex-wrap items-center gap-2">
                                  <input
                                    type="number"
                                    placeholder="Color Price Override"
                                    value={currentColor.price_override}
                                    onChange={(e) => {
                                      const val = e.target.value;
                                      const nextColors = colors.map((col, idx) =>
                                        idx === activeColorIdx ? { ...col, price_override: val } : col
                                      );
                                      setColors(nextColors);
                                      syncVariantsForMatrix(nextColors, selectedSizes);
                                      markDirty();
                                    }}
                                    className="w-36 border border-neutral-700 bg-neutral-950 px-2.5 py-1 text-white"
                                  />
                                  <label className="inline-flex items-center gap-1.5 border border-neutral-700 bg-neutral-800 px-3 py-1.5 cursor-pointer hover:bg-neutral-700">
                                    <Upload className="h-3.5 w-3.5" /> Upload {currentColor.name} Photos
                                    <input
                                      type="file"
                                      multiple
                                      accept="image/*"
                                      className="hidden"
                                      onChange={(e) => handleColorImageUpload(e, activeColorIdx)}
                                    />
                                  </label>
                                </div>
                              </div>

                              <div className="grid grid-cols-2 gap-3 sm:grid-cols-5">
                                {currentColor.images.map((img, iIdx) => (
                                  <div key={`${img.image_url}-${iIdx}`} className="border border-neutral-800 p-2 space-y-2">
                                    <img src={img.image_url} alt={img.alt_text} className="aspect-[4/5] w-full bg-neutral-950 object-contain" />
                                    <div className="flex items-center justify-between">
                                      <button
                                        type="button"
                                        onClick={() => moveColorImage(activeColorIdx, iIdx, -1)}
                                        disabled={iIdx === 0}
                                        className="p-1 text-neutral-400 hover:text-white disabled:opacity-25 cursor-pointer"
                                      >
                                        <ArrowLeft className="h-3.5 w-3.5" />
                                      </button>
                                      <button
                                        type="button"
                                        onClick={() => {
                                          setColors((prev) =>
                                            prev.map((c, cIdx) =>
                                              cIdx === activeColorIdx
                                                ? {
                                                    ...c,
                                                    images: c.images.map((im, k) => ({
                                                      ...im,
                                                      is_primary: k === iIdx,
                                                    })),
                                                  }
                                                : c
                                            )
                                          );
                                          markDirty();
                                        }}
                                        className={`p-1 cursor-pointer ${
                                          img.is_primary ? 'text-amber-400' : 'text-neutral-500 hover:text-white'
                                        }`}
                                      >
                                        <Star className="h-3.5 w-3.5 fill-current" />
                                      </button>
                                      <button
                                        type="button"
                                        onClick={() => moveColorImage(activeColorIdx, iIdx, 1)}
                                        disabled={iIdx === currentColor.images.length - 1}
                                        className="p-1 text-neutral-400 hover:text-white disabled:opacity-25 cursor-pointer"
                                      >
                                        <ArrowRight className="h-3.5 w-3.5" />
                                      </button>
                                      <button
                                        type="button"
                                        onClick={() => {
                                          setColors((prev) =>
                                            prev.map((c, cIdx) =>
                                              cIdx === activeColorIdx
                                                ? { ...c, images: c.images.filter((_, k) => k !== iIdx) }
                                                : c
                                            )
                                          );
                                          markDirty();
                                        }}
                                        className="p-1 text-red-400 hover:text-red-300 cursor-pointer"
                                      >
                                        <Trash2 className="h-3.5 w-3.5" />
                                      </button>
                                    </div>
                                  </div>
                                ))}
                              </div>
                            </div>
                          )}
                        </div>
                      )}

                      {/* B. Design / Pattern Variants */}
                      {enableDesigns && (
                        <div className="border border-neutral-800 p-4 space-y-3">
                          <div className="flex flex-wrap items-center justify-between gap-3">
                            <div>
                              <span className="font-semibold uppercase tracking-wider text-white">
                                Designs / Patterns
                              </span>
                              <p className="text-[11px] text-neutral-400">
                                Add unlimited designs (e.g. Floral, Traditional) with thumbnails, galleries &amp; price overrides.
                              </p>
                            </div>
                            <div className="flex flex-wrap items-center gap-2">
                              <input
                                type="text"
                                placeholder="Design Name (e.g. Floral)"
                                value={newDesignName}
                                onChange={(e) => setNewDesignName(e.target.value)}
                                className="border border-neutral-700 bg-neutral-900 px-2.5 py-1.5 text-white"
                              />
                              <input
                                type="text"
                                placeholder="Code (e.g. D-01)"
                                value={newDesignCode}
                                onChange={(e) => setNewDesignCode(e.target.value)}
                                className="w-24 border border-neutral-700 bg-neutral-900 px-2.5 py-1.5 text-white"
                              />
                              <button
                                type="button"
                                onClick={handleAddDesign}
                                className="border border-neutral-600 bg-neutral-800 px-3 py-1.5 text-white hover:bg-neutral-700 cursor-pointer"
                              >
                                + Add Design
                              </button>
                            </div>
                          </div>

                          {designs.length > 0 && (
                            <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
                              {designs.map((des, dIdx) => (
                                <div key={`${des.name}-${dIdx}`} className="border border-neutral-800 bg-neutral-900/40 p-3 space-y-2">
                                  <div className="flex items-center justify-between gap-2">
                                    <div>
                                      <span className="font-semibold text-white">{des.name}</span>
                                      <span className="ml-2 font-mono text-[10px] text-neutral-400">{des.code}</span>
                                    </div>
                                    <div className="flex items-center gap-2">
                                      <input
                                        type="number"
                                        placeholder="Price Override"
                                        value={des.price_override}
                                        onChange={(e) => {
                                          const val = e.target.value;
                                          const nextDesigns = designs.map((d, k) =>
                                            k === dIdx ? { ...d, price_override: val } : d
                                          );
                                          setDesigns(nextDesigns);
                                          syncVariantsForMatrix(colors, selectedSizes, nextDesigns);
                                          markDirty();
                                        }}
                                        className="w-28 border border-neutral-700 bg-neutral-950 px-2 py-1 text-white"
                                      />
                                      <button
                                        type="button"
                                        onClick={() => {
                                          const nextDesigns = designs.filter((_, k) => k !== dIdx);
                                          setDesigns(nextDesigns);
                                          syncVariantsForMatrix(colors, selectedSizes, nextDesigns);
                                          markDirty();
                                        }}
                                        className="text-red-400 hover:text-red-300 cursor-pointer"
                                      >
                                        <Trash2 className="h-3.5 w-3.5" />
                                      </button>
                                    </div>
                                  </div>
                                  <div className="flex flex-wrap items-center gap-2">
                                    {des.images.map((url, uIdx) => (
                                      <img key={`${url}-${uIdx}`} src={url} alt={des.name} className="h-12 w-12 border border-neutral-700 object-cover" />
                                    ))}
                                    <label className="inline-flex items-center gap-1 border border-neutral-700 bg-neutral-950 px-2.5 py-1 text-[11px] text-neutral-300 hover:border-white cursor-pointer">
                                      <Upload className="h-3 w-3" /> + Design Photos
                                      <input
                                        type="file"
                                        multiple
                                        accept="image/*"
                                        className="hidden"
                                        onChange={(e) => handleDesignImageUpload(e, dIdx)}
                                      />
                                    </label>
                                  </div>
                                </div>
                              ))}
                            </div>
                          )}
                        </div>
                      )}

                      {/* C. Custom Sizes / Options */}
                      {enableSizes && (
                        <div className="border border-neutral-800 p-4 space-y-3">
                          <div className="flex flex-wrap items-center justify-between gap-3">
                            <div>
                              <span className="font-semibold uppercase tracking-wider text-white">
                                Sizes / Custom Options
                              </span>
                              <p className="text-[11px] text-neutral-400">
                                Add any size or custom option (e.g. M, L, China Leather, Original Leather) via + Add.
                              </p>
                            </div>
                            <div className="flex items-center gap-2">
                              <input
                                type="text"
                                placeholder="Option (e.g. China Leather)"
                                value={customOptionInput}
                                onChange={(e) => setCustomOptionInput(e.target.value)}
                                onKeyDown={(e) => {
                                  if (e.key === 'Enter') {
                                    e.preventDefault();
                                    handleAddCustomSizeOrOption();
                                  }
                                }}
                                className="border border-neutral-700 bg-neutral-900 px-2.5 py-1.5 text-white"
                              />
                              <button
                                type="button"
                                onClick={handleAddCustomSizeOrOption}
                                className="inline-flex items-center gap-1 border border-neutral-600 bg-neutral-800 px-3 py-1.5 text-white hover:bg-neutral-700 cursor-pointer"
                              >
                                <Plus className="h-3.5 w-3.5" /> Add
                              </button>
                            </div>
                          </div>

                          {selectedSizes.length > 0 && (
                            <div className="flex flex-wrap items-center gap-2">
                              {selectedSizes.map((sizeName) => (
                                <span
                                  key={sizeName}
                                  className="inline-flex items-center gap-1.5 border border-white bg-white px-2.5 py-1 text-xs font-semibold text-neutral-950"
                                >
                                  {sizeName}
                                  <button
                                    type="button"
                                    onClick={() => {
                                      const nextSizes = selectedSizes.filter((x) => x !== sizeName);
                                      setSelectedSizes(nextSizes);
                                      syncVariantsForMatrix(colors, nextSizes);
                                      markDirty();
                                    }}
                                    aria-label={`Remove ${sizeName}`}
                                    className="text-neutral-600 hover:text-red-600 cursor-pointer"
                                  >
                                    <X className="h-3 w-3" />
                                  </button>
                                </span>
                              ))}
                            </div>
                          )}
                        </div>
                      )}

                      <div className="flex justify-end">
                        <button
                          type="button"
                          onClick={() => {
                            syncVariantsForMatrix(colors, selectedSizes, designs, enableColors, enableDesigns, enableSizes);
                            markDirty();
                          }}
                          className="inline-flex items-center gap-1.5 border border-white bg-white/10 px-4 py-2 text-xs font-semibold uppercase tracking-wider text-white hover:bg-white hover:text-neutral-950 cursor-pointer"
                        >
                          <Sparkles className="h-3.5 w-3.5" />
                          Generate / Sync Variants
                        </button>
                      </div>
                    </div>
                  )}
                </div>
              )}

              {/* Section 4: Advanced Variant Matrix & Bulk Management */}
              {productMode !== 'simple' && (
                <div className="border border-neutral-800 bg-neutral-900/20">
                  <button
                    type="button"
                    onClick={() => toggleSection('matrix')}
                    className="flex w-full items-center justify-between px-4 py-3 text-left font-semibold uppercase tracking-wider text-white cursor-pointer"
                  >
                    <span>4. Variant Matrix ({variants.length}) &amp; Bulk Tools</span>
                    {openSections.matrix ? <ChevronUp className="h-4 w-4" /> : <ChevronDown className="h-4 w-4" />}
                  </button>
                  {openSections.matrix && (
                    <div className="space-y-4 border-t border-neutral-800 p-4">
                      {/* Bulk Edit & CSV Toolbar */}
                      <div className="flex flex-wrap items-center justify-between gap-3 border border-neutral-800 bg-neutral-900/50 p-3">
                        <div className="flex flex-wrap items-center gap-2">
                          <input
                            type="text"
                            placeholder="Filter SKU / Color / Option..."
                            value={matrixSearch}
                            onChange={(e) => setMatrixSearch(e.target.value)}
                            className="w-44 border border-neutral-700 bg-neutral-950 px-2.5 py-1.5 text-white"
                          />
                          <input
                            type="number"
                            placeholder="Bulk Before Price"
                            value={bulkPrice}
                            onChange={(e) => setBulkPrice(e.target.value)}
                            className="w-32 border border-neutral-700 bg-neutral-950 px-2.5 py-1.5 text-white"
                          />
                          <input
                            type="number"
                            placeholder="Bulk Sale Price"
                            value={bulkSalePrice}
                            onChange={(e) => setBulkSalePrice(e.target.value)}
                            className="w-32 border border-neutral-700 bg-neutral-950 px-2.5 py-1.5 text-white"
                          />
                          <input
                            type="number"
                            placeholder="Bulk Stock"
                            value={bulkStock}
                            onChange={(e) => setBulkStock(e.target.value)}
                            className="w-24 border border-neutral-700 bg-neutral-950 px-2.5 py-1.5 text-white"
                          />
                          <button
                            type="button"
                            onClick={applyBulkEdit}
                            className="bg-white px-3 py-1.5 font-semibold uppercase tracking-wider text-neutral-950 cursor-pointer"
                          >
                            Apply Bulk
                          </button>
                        </div>

                        <div className="flex items-center gap-2">
                          <button
                            type="button"
                            onClick={handleExportCsv}
                            className="inline-flex items-center gap-1 border border-neutral-700 px-2.5 py-1.5 text-neutral-200 hover:border-white cursor-pointer"
                          >
                            <Download className="h-3.5 w-3.5" /> CSV Export
                          </button>
                          <label className="inline-flex items-center gap-1 border border-neutral-700 px-2.5 py-1.5 text-neutral-200 hover:border-white cursor-pointer">
                            <Upload className="h-3.5 w-3.5" /> CSV Import
                            <input type="file" accept=".csv" className="hidden" onChange={handleImportCsv} />
                          </label>
                        </div>
                      </div>

                      {filteredVariants.length === 0 ? (
                        <p className="py-6 text-center text-neutral-500">
                          Add Colors, Designs, or Options above and click "Generate / Sync Variants".
                        </p>
                      ) : (
                        <div className="overflow-x-auto">
                          <table className="w-full border-collapse text-left">
                            <thead>
                              <tr className="border-b border-neutral-800 text-[10px] uppercase tracking-wider text-neutral-400">
                                <th className="py-2 pr-2">Color</th>
                                {enableDesigns && <th className="py-2 pr-2">Design</th>}
                                <th className="py-2 pr-2">Option</th>
                                <th className="py-2 pr-2">SKU / Barcode</th>
                                <th className="py-2 pr-2">Before (PKR)</th>
                                <th className="py-2 pr-2">Sale (PKR)</th>
                                <th className="py-2 pr-2">Cost</th>
                                <th className="py-2 pr-2">Price Mode</th>
                                <th className="py-2 pr-2">Stock</th>
                                <th className="py-2 pr-2">Photos</th>
                                <th className="py-2">Active</th>
                              </tr>
                            </thead>
                            <tbody className="divide-y divide-neutral-800/70">
                              {filteredVariants.map((v) => {
                                const vIdx = variants.indexOf(v);
                                return (
                                  <tr key={`${v.color_name}-${v.design_name}-${v.size_name}-${vIdx}`}>
                                    <td className="py-2 pr-2 text-neutral-200">{v.color_name}</td>
                                    {enableDesigns && (
                                      <td className="py-2 pr-2 text-neutral-300">{v.design_name || '—'}</td>
                                    )}
                                    <td className="py-2 pr-2 font-semibold text-white">{v.size_name}</td>
                                    <td className="py-2 pr-2 space-y-1">
                                      <input
                                        type="text"
                                        value={v.sku}
                                        onChange={(e) => {
                                          const next = [...variants];
                                          next[vIdx] = { ...v, sku: e.target.value };
                                          setVariants(next);
                                          markDirty();
                                        }}
                                        className="w-28 border border-neutral-800 bg-neutral-900 px-2 py-1 text-white"
                                      />
                                      <input
                                        type="text"
                                        placeholder="Barcode"
                                        value={v.barcode}
                                        onChange={(e) => {
                                          const next = [...variants];
                                          next[vIdx] = { ...v, barcode: e.target.value };
                                          setVariants(next);
                                          markDirty();
                                        }}
                                        className="block w-28 border border-neutral-800 bg-neutral-950 px-2 py-0.5 text-[10px] text-neutral-300"
                                      />
                                    </td>
                                    <td className="py-2 pr-2">
                                      <input
                                        type="number"
                                        value={v.regular_price}
                                        onChange={(e) => {
                                          const next = [...variants];
                                          next[vIdx] = {
                                            ...v,
                                            regular_price: Number(e.target.value),
                                            price_source: 'manual',
                                          };
                                          setVariants(next);
                                          markDirty();
                                        }}
                                        className="w-24 border border-neutral-800 bg-neutral-900 px-2 py-1 text-white"
                                      />
                                    </td>
                                    <td className="py-2 pr-2">
                                      <input
                                        type="number"
                                        placeholder="—"
                                        value={v.sale_price}
                                        onChange={(e) => {
                                          const next = [...variants];
                                          next[vIdx] = {
                                            ...v,
                                            sale_price: e.target.value,
                                            price_source: 'manual',
                                          };
                                          setVariants(next);
                                          markDirty();
                                        }}
                                        className="w-24 border border-neutral-800 bg-neutral-900 px-2 py-1 text-white"
                                      />
                                    </td>
                                    <td className="py-2 pr-2">
                                      <input
                                        type="number"
                                        placeholder="—"
                                        value={v.cost_price}
                                        onChange={(e) => {
                                          const next = [...variants];
                                          next[vIdx] = { ...v, cost_price: e.target.value };
                                          setVariants(next);
                                          markDirty();
                                        }}
                                        className="w-20 border border-neutral-800 bg-neutral-900 px-2 py-1 text-white"
                                      />
                                    </td>
                                    <td className="py-2 pr-2">
                                      <div className="flex items-center gap-1">
                                        <span
                                          className={`px-1.5 py-0.5 text-[10px] uppercase ${
                                            v.price_source === 'manual'
                                              ? 'bg-amber-500/20 text-amber-300'
                                              : 'bg-neutral-800 text-neutral-300'
                                          }`}
                                        >
                                          {v.price_source === 'manual' ? 'Override' : `Inherited (${v.price_source})`}
                                        </span>
                                        {v.price_source === 'manual' && (
                                          <button
                                            type="button"
                                            title="Reset to inherited price"
                                            onClick={() => {
                                              const col = colors.find(
                                                (c) => c.name.toLowerCase() === v.color_name.toLowerCase()
                                              );
                                              const des = designs.find(
                                                (d) => d.name.toLowerCase() === v.design_name.toLowerCase()
                                              );
                                              const inh = resolveInheritedPrice(col, des);
                                              const next = [...variants];
                                              next[vIdx] = {
                                                ...v,
                                                regular_price: inh.regular_price,
                                                sale_price: inh.sale_price,
                                                price_source: inh.price_source,
                                              };
                                              setVariants(next);
                                              markDirty();
                                            }}
                                            className="p-0.5 text-neutral-400 hover:text-white cursor-pointer"
                                          >
                                            <RotateCcw className="h-3 w-3" />
                                          </button>
                                        )}
                                      </div>
                                    </td>
                                    <td className="py-2 pr-2">
                                      <input
                                        type="number"
                                        value={v.stock_quantity}
                                        onChange={(e) => {
                                          const next = [...variants];
                                          next[vIdx] = { ...v, stock_quantity: Number(e.target.value) };
                                          setVariants(next);
                                          markDirty();
                                        }}
                                        className="w-16 border border-neutral-800 bg-neutral-900 px-2 py-1 text-white"
                                      />
                                    </td>
                                    <td className="py-2 pr-2">
                                      <div className="flex flex-wrap items-center gap-1">
                                        {v.images.map((imgUrl, imgIdx) => (
                                          <div key={`${imgUrl}-${imgIdx}`} className="relative">
                                            <img
                                              src={imgUrl}
                                              alt={`${v.size_name} ${imgIdx + 1}`}
                                              className="h-8 w-8 border border-neutral-700 object-cover"
                                            />
                                            <button
                                              type="button"
                                              onClick={() => {
                                                const next = [...variants];
                                                next[vIdx] = {
                                                  ...v,
                                                  images: v.images.filter((_, k) => k !== imgIdx),
                                                };
                                                setVariants(next);
                                                markDirty();
                                              }}
                                              className="absolute -top-1 -right-1 flex h-3.5 w-3.5 items-center justify-center rounded-full bg-red-600 text-white cursor-pointer"
                                            >
                                              <X className="h-2.5 w-2.5" />
                                            </button>
                                          </div>
                                        ))}
                                        <label className="inline-flex items-center gap-1 border border-neutral-700 bg-neutral-900 px-2 py-1 text-[10px] text-neutral-300 hover:border-white cursor-pointer">
                                          <Upload className="h-3 w-3" /> + Photos
                                          <input
                                            type="file"
                                            multiple
                                            accept="image/*"
                                            className="hidden"
                                            onChange={(e) => handleVariantImageUpload(e, vIdx)}
                                          />
                                        </label>
                                      </div>
                                    </td>
                                    <td className="py-2">
                                      <input
                                        type="checkbox"
                                        checked={v.is_active}
                                        onChange={(e) => {
                                          const next = [...variants];
                                          next[vIdx] = { ...v, is_active: e.target.checked };
                                          setVariants(next);
                                          markDirty();
                                        }}
                                        className="accent-white"
                                      />
                                    </td>
                                  </tr>
                                );
                              })}
                            </tbody>
                          </table>
                        </div>
                      )}
                    </div>
                  )}
                </div>
              )}

              {/* Section 5: Shipping & Dimensions */}
              <div className="border border-neutral-800 bg-neutral-900/20">
                <button
                  type="button"
                  onClick={() => toggleSection('shipping')}
                  className="flex w-full items-center justify-between px-4 py-3 text-left font-semibold uppercase tracking-wider text-white cursor-pointer"
                >
                  <span>5. Shipping &amp; Dimensions (Optional)</span>
                  {openSections.shipping ? <ChevronUp className="h-4 w-4" /> : <ChevronDown className="h-4 w-4" />}
                </button>
                {openSections.shipping && (
                  <div className="grid grid-cols-2 gap-4 border-t border-neutral-800 p-4 sm:grid-cols-6">
                    <div>
                      <label className="mb-1 block uppercase tracking-wider text-neutral-400">Weight (kg)</label>
                      <input type="number" step="0.01" value={weight} onChange={(e) => { setWeight(e.target.value); markDirty(); }} className="w-full border border-neutral-700 bg-neutral-900 px-3 py-2 text-white" />
                    </div>
                    <div>
                      <label className="mb-1 block uppercase tracking-wider text-neutral-400">Length (cm)</label>
                      <input type="number" step="0.1" value={length} onChange={(e) => { setLength(e.target.value); markDirty(); }} className="w-full border border-neutral-700 bg-neutral-900 px-3 py-2 text-white" />
                    </div>
                    <div>
                      <label className="mb-1 block uppercase tracking-wider text-neutral-400">Width (cm)</label>
                      <input type="number" step="0.1" value={width} onChange={(e) => { setWidth(e.target.value); markDirty(); }} className="w-full border border-neutral-700 bg-neutral-900 px-3 py-2 text-white" />
                    </div>
                    <div>
                      <label className="mb-1 block uppercase tracking-wider text-neutral-400">Height (cm)</label>
                      <input type="number" step="0.1" value={height} onChange={(e) => { setHeight(e.target.value); markDirty(); }} className="w-full border border-neutral-700 bg-neutral-900 px-3 py-2 text-white" />
                    </div>
                    <div>
                      <label className="mb-1 block uppercase tracking-wider text-neutral-400">Shipping Class</label>
                      <input type="text" placeholder="Standard" value={shippingClass} onChange={(e) => { setShippingClass(e.target.value); markDirty(); }} className="w-full border border-neutral-700 bg-neutral-900 px-3 py-2 text-white" />
                    </div>
                    <div>
                      <label className="mb-1 block uppercase tracking-wider text-neutral-400">Origin</label>
                      <input type="text" placeholder="Pakistan" value={countryOfOrigin} onChange={(e) => { setCountryOfOrigin(e.target.value); markDirty(); }} className="w-full border border-neutral-700 bg-neutral-900 px-3 py-2 text-white" />
                    </div>
                    <div>
                      <label className="mb-1 block uppercase tracking-wider text-neutral-400">Within City Shipping (PKR)</label>
                      <input type="number" min={0} placeholder="Default (e.g. 150)" value={shippingWithinCity} onChange={(e) => { setShippingWithinCity(e.target.value); markDirty(); }} className="w-full border border-neutral-700 bg-neutral-900 px-3 py-2 text-white" />
                    </div>
                    <div>
                      <label className="mb-1 block uppercase tracking-wider text-neutral-400">Out of City Shipping (PKR)</label>
                      <input type="number" min={0} placeholder="Default (e.g. 250)" value={shippingOutOfCity} onChange={(e) => { setShippingOutOfCity(e.target.value); markDirty(); }} className="w-full border border-neutral-700 bg-neutral-900 px-3 py-2 text-white" />
                    </div>
                  </div>
                )}
              </div>

              {/* Section 6: SEO & Canonical URL */}
              <div className="border border-neutral-800 bg-neutral-900/20">
                <button
                  type="button"
                  onClick={() => toggleSection('seo')}
                  className="flex w-full items-center justify-between px-4 py-3 text-left font-semibold uppercase tracking-wider text-white cursor-pointer"
                >
                  <span>6. SEO &amp; Search Visibility</span>
                  {openSections.seo ? <ChevronUp className="h-4 w-4" /> : <ChevronDown className="h-4 w-4" />}
                </button>
                {openSections.seo && (
                  <div className="space-y-3 border-t border-neutral-800 p-4">
                    <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
                      <div>
                        <label className="mb-1 block uppercase tracking-wider text-neutral-400">SEO Title</label>
                        <input type="text" value={seoTitle} onChange={(e) => { setSeoTitle(e.target.value); markDirty(); }} className="w-full border border-neutral-700 bg-neutral-900 px-3 py-2 text-white" />
                      </div>
                      <div>
                        <label className="mb-1 block uppercase tracking-wider text-neutral-400">Canonical URL</label>
                        <input type="text" placeholder={`/products/${slug || 'product-slug'}`} value={canonicalUrl} onChange={(e) => { setCanonicalUrl(e.target.value); markDirty(); }} className="w-full border border-neutral-700 bg-neutral-900 px-3 py-2 text-white" />
                      </div>
                    </div>
                    <div>
                      <label className="mb-1 block uppercase tracking-wider text-neutral-400">Meta Description</label>
                      <textarea rows={2} value={metaDescription} onChange={(e) => { setMetaDescription(e.target.value); markDirty(); }} className="w-full border border-neutral-700 bg-neutral-900 px-3 py-2 text-white" />
                    </div>
                  </div>
                )}
              </div>

              {/* Footer Actions: Toggles, Save Draft, Publish */}
              <div className="flex flex-wrap items-center justify-between gap-4 border-t border-neutral-800 pt-4">
                <div className="flex flex-wrap items-center gap-4">
                  <label className="inline-flex items-center gap-2 cursor-pointer">
                    <input type="checkbox" checked={isNewArrival} onChange={(e) => { setIsNewArrival(e.target.checked); markDirty(); }} className="accent-white" />
                    New Arrival
                  </label>
                  <label className="inline-flex items-center gap-2 cursor-pointer">
                    <input type="checkbox" checked={isBestseller} onChange={(e) => { setIsBestseller(e.target.checked); markDirty(); }} className="accent-white" />
                    Bestseller
                  </label>
                  <label className="inline-flex items-center gap-2 cursor-pointer">
                    <input type="checkbox" checked={isFeatured} onChange={(e) => { setIsFeatured(e.target.checked); markDirty(); }} className="accent-white" />
                    Featured
                  </label>
                </div>

                <div className="flex flex-wrap items-center gap-2.5">
                  <button
                    type="button"
                    disabled={saving}
                    onClick={() => submitWithStatus('draft')}
                    className="border border-neutral-700 px-4 py-2.5 font-semibold uppercase tracking-wider text-neutral-200 hover:border-white cursor-pointer"
                  >
                    Save Draft
                  </button>
                  <button
                    type="button"
                    disabled={saving}
                    onClick={() => submitWithStatus('active')}
                    className="bg-white px-6 py-2.5 font-semibold uppercase tracking-wider text-neutral-950 hover:bg-neutral-200 cursor-pointer"
                  >
                    {saving ? 'Saving...' : 'Publish Product'}
                  </button>
                </div>
              </div>
            </form>
          </div>
        </div>
      )}

      <ColorLibraryModal
        open={colorLibOpen}
        library={colorLibrary}
        selectedColorNames={colors.map((c) => c.name)}
        onClose={() => setColorLibOpen(false)}
        onSelectColor={handleToggleLibraryColor}
        onLibraryChange={() => {
          fetchAdminColorLibrary().then(setColorLibrary).catch(() => {});
        }}
      />
    </div>
  );
}

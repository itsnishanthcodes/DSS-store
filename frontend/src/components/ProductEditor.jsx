import React, { useState, useEffect } from 'react';
import {
  ArrowLeft,
  Plus,
  Trash2,
  Check,
  X,
  Sparkles,
  Image as ImageIcon,
  Upload,
  Layers,
  Palette,
  Ruler,
  Tag,
  Star,
  RefreshCw,
  AlertCircle,
  CheckCircle2,
  Copy,
  Info,
  DollarSign,
  Package,
  Globe,
  Sliders,
  ExternalLink,
} from 'lucide-react';
import { API_BASE } from '../config/api';
import { buildMultiUploadForm } from '../lib/imageUpload';

// Curated palette of modern fashion garment colors
const POPULAR_COLORS = [
  { name: 'Black', hex: '#111111' },
  { name: 'White', hex: '#FFFFFF' },
  { name: 'Off White', hex: '#F5F5F0' },
  { name: 'Charcoal Grey', hex: '#333333' },
  { name: 'Navy Blue', hex: '#1B263B' },
  { name: 'Olive Green', hex: '#4B5320' },
  { name: 'Forest Green', hex: '#1B4332' },
  { name: 'Maroon / Wine', hex: '#58111A' },
  { name: 'Beige / Sand', hex: '#D7C4A5' },
  { name: 'Chocolate Brown', hex: '#4A2E18' },
  { name: 'Lavender Mist', hex: '#9B72CF' },
  { name: 'Cobalt Blue', hex: '#0047AB' },
];

const STANDARD_SIZES = ['S', 'M', 'L', 'XL', '2XL'];
const SIZE_PRESETS = {
  men: { label: 'Men S-3XL', sizes: ['S', 'M', 'L', 'XL', '2XL', '3XL'] },
  women: { label: 'Women XS-2XL', sizes: ['XS', 'S', 'M', 'L', 'XL', '2XL'] },
  kids: { label: 'Kids by age', sizes: ['0-6M', '1-2Y', '3-4Y', '5-6Y', '7-8Y', '9-10Y', '11-12Y'] },
  baby: { label: 'Baby', sizes: ['0-3M', '3-6M', '6-12M', '12-18M'] },
  free: { label: 'Free size', sizes: ['FREE SIZE'] },
};
const EXTRA_SIZES = ['XS', '3XL', '4XL', 'Free Size', '0-6M', '1-2Y', '3-4Y', '5-6Y', '7-8Y', '9-10Y', '11-12Y', '28', '30', '32', '34', '36', '38'];

export default function ProductEditor({
  product = null,
  categories = [],
  token,
  onSaveSuccess,
  onCancel,
  showToast,
}) {
  const isEditing = Boolean(product && product.id);

  // Core Form State
  const [title, setTitle] = useState(product?.title || '');
  const [handle, setHandle] = useState(product?.handle || '');
  const [isHandleCustomized, setIsHandleCustomized] = useState(Boolean(product?.handle));
  const [description, setDescription] = useState(product?.description || '');
  const [category, setCategory] = useState(
    product?.category || (categories[0]?.slug || 't-shirts')
  );
  const [price, setPrice] = useState(product?.price !== undefined ? String(product.price) : '');
  const [originalPrice, setOriginalPrice] = useState(
    product?.originalPrice !== undefined ? String(product.originalPrice) : ''
  );
  const [sku, setSku] = useState(
    product?.sku || `DSS-${Math.floor(1000 + Math.random() * 9000)}`
  );
  const [fabric, setFabric] = useState(product?.fabric || '100% Cotton');
  const [fit, setFit] = useState(product?.fit || 'Regular Fit');
  const [careInstructions, setCareInstructions] = useState(
    product?.careInstructions || 'Machine wash cold inside out, tumble dry low'
  );
  const [status, setStatus] = useState(product?.status || 'published');
  const [tags, setTags] = useState(Array.isArray(product?.tags) ? product.tags : ['new-arrival']);
  const [seoTitle, setSeoTitle] = useState(product?.seoTitle || product?.title || '');
  const [seoDescription, setSeoDescription] = useState(
    product?.seoDescription || product?.description || ''
  );

  // Images state
  const [images, setImages] = useState(() => {
    if (Array.isArray(product?.images) && product.images.length > 0) return product.images;
    if (product?.featuredImage) return [product.featuredImage];
    return [];
  });
  const [featuredImage, setFeaturedImage] = useState(
    product?.featuredImage || product?.images?.[0] || ''
  );
  const [manualImageUrl, setManualImageUrl] = useState('');
  const [uploadingImage, setUploadingImage] = useState(false);

  // Multi-Color & Multi-Size Matrix State
  // Structure: [{ id: 'col-1', name: 'Black', hex: '#111111', sizes: { S: 10, M: 20, L: 25, XL: 15, '2XL': 5 } }]
  const [colorVariants, setColorVariants] = useState(() => {
    // If product has existing variants from product_variants
    if (Array.isArray(product?.variants) && product.variants.length > 0) {
      const colorMap = new Map();
      for (const v of product.variants) {
        const cName = v.color && v.color !== 'Standard' ? v.color : 'Black';
        if (!colorMap.has(cName)) {
          const matched = POPULAR_COLORS.find(
            (pc) => pc.name.toLowerCase() === cName.toLowerCase()
          );
          colorMap.set(cName, {
            id: `col-${Date.now()}-${Math.random().toString(36).substr(2, 5)}`,
            name: cName,
            hex: matched ? matched.hex : '#111111',
            sizes: {},
          });
        }
        const cObj = colorMap.get(cName);
        cObj.sizes[v.size] = Number(v.stockQuantity) || 0;
      }
      return Array.from(colorMap.values());
    }

    // If product has colors array and sizeStock
    if (Array.isArray(product?.colors) && product.colors.length > 0) {
      const rawStock =
        product.sizeStock && typeof product.sizeStock === 'object'
          ? product.sizeStock
          : { S: 10, M: 20, L: 20, XL: 10, '2XL': 5 };

      return product.colors.map((cName, idx) => {
        const matched = POPULAR_COLORS.find(
          (pc) => pc.name.toLowerCase() === cName.toLowerCase()
        );
        return {
          id: `col-${idx}-${Date.now()}`,
          name: cName,
          hex: matched ? matched.hex : '#111111',
          sizes: { ...rawStock },
        };
      });
    }

    // Default for brand new product: 1 default color (Black) with Standard sizes
    const initialSizes = {};
    STANDARD_SIZES.forEach((sz) => {
      initialSizes[sz] = 10;
    });

    return [
      {
        id: `col-default-${Date.now()}`,
        name: 'Black',
        hex: '#111111',
        sizes: initialSizes,
      },
    ];
  });

  // Custom Color inputs for adding new colors
  const [newColorName, setNewColorName] = useState('');
  const [newColorHex, setNewColorHex] = useState('#111111');
  const [showAddColorDropdown, setShowAddColorDropdown] = useState(false);

  // Saving state
  const [isSaving, setIsSaving] = useState(false);
  const [saveError, setSaveError] = useState('');

  // Auto-slug handle if user hasn't typed custom handle
  const handleTitleChange = (val) => {
    setTitle(val);
    if (!isHandleCustomized && !isEditing) {
      const generated = val
        .toLowerCase()
        .replace(/[^a-z0-9]+/g, '-')
        .replace(/^-|-$/g, '');
      setHandle(generated);
    }
  };

  // Pricing calculations
  const numPrice = Number(price) || 0;
  const numOriginalPrice = Number(originalPrice) || numPrice;
  const discountPercent =
    numOriginalPrice > numPrice
      ? Math.round(((numOriginalPrice - numPrice) / numOriginalPrice) * 100)
      : 0;

  // Aggregate matrix metrics
  const totalStock = colorVariants.reduce((cAcc, cv) => {
    const sizeTotal = Object.values(cv.sizes).reduce(
      (sAcc, qty) => sAcc + Math.max(0, Number(qty) || 0),
      0
    );
    return cAcc + sizeTotal;
  }, 0);

  const allDistinctSizes = Array.from(
    new Set(colorVariants.flatMap((cv) => Object.keys(cv.sizes)))
  );

  const totalVariantCombinations = colorVariants.reduce(
    (acc, cv) => acc + Object.keys(cv.sizes).length,
    0
  );

  /* ---------------- MATRIX MANIPULATION ---------------- */

  const handleAddPresetColor = (preset) => {
    if (colorVariants.some((c) => c.name.toLowerCase() === preset.name.toLowerCase())) {
      showToast?.(`Color "${preset.name}" is already in the matrix.`);
      return;
    }

    const templateSizes =
      colorVariants.length > 0 && Object.keys(colorVariants[0].sizes).length > 0
        ? Object.fromEntries(Object.keys(colorVariants[0].sizes).map((s) => [s, 10]))
        : Object.fromEntries(STANDARD_SIZES.map((s) => [s, 10]));

    setColorVariants((prev) => [
      ...prev,
      {
        id: `col-${Date.now()}-${Math.random().toString(36).substr(2, 4)}`,
        name: preset.name,
        hex: preset.hex,
        sizes: templateSizes,
      },
    ]);
    setShowAddColorDropdown(false);
    showToast?.(`Added color "${preset.name}".`);
  };

  const handleAddCustomColor = (e) => {
    e.preventDefault();
    const cleanName = newColorName.trim();
    if (!cleanName) return;

    if (colorVariants.some((c) => c.name.toLowerCase() === cleanName.toLowerCase())) {
      alert(`Color "${cleanName}" already exists in the product matrix.`);
      return;
    }

    const templateSizes =
      colorVariants.length > 0 && Object.keys(colorVariants[0].sizes).length > 0
        ? Object.fromEntries(Object.keys(colorVariants[0].sizes).map((s) => [s, 10]))
        : Object.fromEntries(STANDARD_SIZES.map((s) => [s, 10]));

    setColorVariants((prev) => [
      ...prev,
      {
        id: `col-${Date.now()}-${Math.random().toString(36).substr(2, 4)}`,
        name: cleanName,
        hex: newColorHex,
        sizes: templateSizes,
      },
    ]);

    setNewColorName('');
    setNewColorHex('#111111');
    setShowAddColorDropdown(false);
    showToast?.(`Added color "${cleanName}".`);
  };

  const handleRemoveColor = (colorId, colorName) => {
    if (colorVariants.length <= 1) {
      alert('Every product must have at least one color variant.');
      return;
    }
    if (window.confirm(`Are you sure you want to remove color "${colorName}" and all its size stocks?`)) {
      setColorVariants((prev) => prev.filter((c) => c.id !== colorId));
      showToast?.(`Removed color "${colorName}".`);
    }
  };

  const handleUpdateColorMeta = (colorId, field, value) => {
    setColorVariants((prev) =>
      prev.map((c) => (c.id === colorId ? { ...c, [field]: value } : c))
    );
  };

  const handleUpdateSizeStock = (colorId, sizeKey, newQty) => {
    const val = newQty === '' ? 0 : Math.max(0, parseInt(newQty, 10) || 0);
    setColorVariants((prev) =>
      prev.map((c) => {
        if (c.id !== colorId) return c;
        return {
          ...c,
          sizes: {
            ...c.sizes,
            [sizeKey]: val,
          },
        };
      })
    );
  };

  const handleAdjustSizeStock = (colorId, sizeKey, delta) => {
    setColorVariants((prev) =>
      prev.map((c) => {
        if (c.id !== colorId) return c;
        const curr = Number(c.sizes[sizeKey]) || 0;
        return {
          ...c,
          sizes: {
            ...c.sizes,
            [sizeKey]: Math.max(0, curr + delta),
          },
        };
      })
    );
  };

  const handleAddSizeToColor = (colorId, sizeLabel) => {
    const clean = sizeLabel.trim().toUpperCase();
    if (!clean) return;

    setColorVariants((prev) =>
      prev.map((c) => {
        if (c.id !== colorId) return c;
        if (c.sizes[clean] !== undefined) return c;
        return {
          ...c,
          sizes: {
            ...c.sizes,
            [clean]: 10,
          },
        };
      })
    );
  };

  const applySizePreset = (sizes) => {
    setColorVariants((prev) =>
      prev.map((c) => ({
        ...c,
        sizes: Object.fromEntries(sizes.map((sz) => [sz, c.sizes[sz] !== undefined ? c.sizes[sz] : 10])),
      }))
    );
  };

  const handleRemoveSizeFromColor = (colorId, sizeLabel) => {
    setColorVariants((prev) =>
      prev.map((c) => {
        if (c.id !== colorId) return c;
        if (Object.keys(c.sizes).length <= 1) {
          alert('Each color must have at least one size.');
          return c;
        }
        const nextSizes = { ...c.sizes };
        delete nextSizes[sizeLabel];
        return {
          ...c,
          sizes: nextSizes,
        };
      })
    );
  };

  const handleCloneSizesToAll = (sourceColorId) => {
    const source = colorVariants.find((c) => c.id === sourceColorId);
    if (!source) return;

    if (
      !window.confirm(
        `Copy all size stocks from "${source.name}" to all other colors?`
      )
    ) {
      return;
    }

    setColorVariants((prev) =>
      prev.map((c) => {
        if (c.id === sourceColorId) return c;
        return {
          ...c,
          sizes: { ...source.sizes },
        };
      })
    );
    showToast?.(`Cloned sizes from "${source.name}" to all colors.`);
  };

  /* ---------------- IMAGE MANAGEMENT ---------------- */

  const handleMultiFileUpload = async (files) => {
    if (!files || files.length === 0) return;
    setUploadingImage(true);
    try {
      const formData = await buildMultiUploadForm(files, 'products');

      const res = await fetch(`${API_BASE}/admin/upload-multiple`, {
        method: 'POST',
        headers: { Authorization: `Bearer ${token}` },
        body: formData,
      });

      if (!res.ok) throw new Error((await res.json().catch(() => ({})))?.message || 'Multi-upload failed');
      const data = await res.json();
      if (data.urls && data.urls.length > 0) {
        setImages((prev) => {
          const next = [...prev, ...data.urls];
          if (!featuredImage) setFeaturedImage(next[0] || '');
          return next;
        });
        showToast?.(`${data.urls.length} images uploaded successfully!`);
      }
    } catch (err) {
      console.error('Multi upload error:', err);
      alert('Failed to upload image(s): ' + err.message);
    } finally {
      setUploadingImage(false);
    }
  };

  const handleAddManualImage = () => {
    const clean = manualImageUrl.trim();
    if (!clean) return;
    setImages((prev) => {
      const next = [...prev, clean];
      if (!featuredImage) setFeaturedImage(clean);
      return next;
    });
    setManualImageUrl('');
    showToast?.('Added image URL.');
  };

  const handleRemoveImage = (indexToRemove) => {
    setImages((prev) => {
      const next = prev.filter((_, idx) => idx !== indexToRemove);
      if (prev[indexToRemove] === featuredImage) {
        setFeaturedImage(next[0] || '');
      }
      return next;
    });
  };

  const handleSetPrimaryImage = (imgUrl) => {
    setFeaturedImage(imgUrl);
    showToast?.('Primary cover image updated.');
  };

  /* ---------------- SAVE PRODUCT ---------------- */

  const handleSubmit = async (e) => {
    if (e) e.preventDefault();
    setSaveError('');

    if (!title.trim()) {
      alert('Please enter a Product Title.');
      return;
    }
    if (!handle.trim()) {
      alert('Please enter a URL Handle / Slug.');
      return;
    }
    if (price === '' || isNaN(Number(price))) {
      alert('Please enter a valid selling price.');
      return;
    }
    if (colorVariants.length === 0) {
      alert('Please add at least one color variant.');
      return;
    }

    setIsSaving(true);

    try {
      // 1. Compile colors list
      const distinctColors = colorVariants.map((c) => c.name.trim());

      // 2. Compile aggregated sizeStock (sum across all colors for backwards compatibility)
      const aggregatedSizeStock = {};
      for (const cv of colorVariants) {
        for (const [sName, sQty] of Object.entries(cv.sizes)) {
          aggregatedSizeStock[sName] =
            (aggregatedSizeStock[sName] || 0) + Math.max(0, Number(sQty) || 0);
        }
      }

      // 3. Compile backend `variants` array of VariantInputDto
      const baseSku = (sku || `DSS-${handle.slice(0, 6)}`).toUpperCase().replace(/[^A-Z0-9-]/g, '');
      const variantsList = [];

      for (const cv of colorVariants) {
        const colorSlug = cv.name.toUpperCase().replace(/[^A-Z0-9]/g, '').slice(0, 4);
        for (const [sz, qty] of Object.entries(cv.sizes)) {
          const varSku = `${baseSku}-${colorSlug}-${sz.toUpperCase()}`;
          variantsList.push({
            sku: varSku,
            size: sz,
            color: cv.name,
            price: numPrice,
            originalPrice: numOriginalPrice,
            stockQuantity: Math.max(0, Number(qty) || 0),
            lowStockThreshold: 5,
            isActive: true,
          });
        }
      }

      const finalImages = images.length > 0 ? images : featuredImage ? [featuredImage] : [];
      const primaryImage = featuredImage || (finalImages.length > 0 ? finalImages[0] : '');

      const payload = {
        title: title.trim(),
        handle: handle.trim().toLowerCase(),
        description: description.trim(),
        category: category || 't-shirts',
        price: numPrice,
        originalPrice: numOriginalPrice,
        stockQuantity: totalStock,
        sizeStock: aggregatedSizeStock,
        sizes: allDistinctSizes,
        colors: distinctColors,
        variants: variantsList,
        fabric: fabric.trim(),
        fit: fit.trim(),
        careInstructions: careInstructions.trim(),
        images: finalImages,
        featuredImage: primaryImage,
        sku: baseSku,
        tags,
        status,
        seoTitle: (seoTitle || title).trim(),
        seoDescription: (seoDescription || description).trim(),
      };

      const headers = {
        'Content-Type': 'application/json',
        Authorization: `Bearer ${token}`,
      };

      const url = isEditing
        ? `${API_BASE}/admin/products/${product.id}`
        : `${API_BASE}/admin/products`;

      const method = isEditing ? 'PUT' : 'POST';

      const res = await fetch(url, {
        method,
        headers,
        body: JSON.stringify(payload),
      });

      if (!res.ok) {
        const errJson = await res.json().catch(() => ({}));
        throw new Error(errJson.message || `Failed to save product (HTTP ${res.status})`);
      }

      showToast?.(
        isEditing
          ? `Product "${title}" updated with ${variantsList.length} color/size variants!`
          : `Product "${title}" created successfully with ${variantsList.length} variants!`
      );

      if (onSaveSuccess) onSaveSuccess();
    } catch (err) {
      console.error('Error saving product:', err);
      setSaveError(err.message);
      alert('Error: ' + err.message);
    } finally {
      setIsSaving(false);
    }
  };

  return (
    <div className="space-y-8 animate-fadeIn">
      {/* =========================================================================
          STICKY TOP SUB-HEADER & QUICK ACTIONS
      ========================================================================= */}
      <div className="bg-white rounded-3xl p-5 sm:p-6 border border-neutral-200 shadow-sm flex flex-col sm:flex-row sm:items-center justify-between gap-4 sticky top-14 md:top-18 z-20 backdrop-blur-md bg-white/95">
        {/* Left: Back button & Breadcrumb Title */}
        <div className="flex items-center gap-3.5">
          <button
            type="button"
            onClick={onCancel}
            className="p-2.5 rounded-full bg-neutral-100 hover:bg-neutral-200 text-neutral-700 hover:text-black transition-all cursor-pointer flex items-center gap-1.5 text-xs font-bold shrink-0"
            title="Return to products catalog"
          >
            <ArrowLeft className="w-4 h-4" />
            <span className="hidden sm:inline font-bold">Back to Products</span>
          </button>

          <div>
            <div className="flex items-center gap-2">
              <h2 className="text-xl sm:text-2xl font-black text-neutral-900 tracking-tight truncate max-w-lg">
                {isEditing ? `Edit: ${product.title}` : 'Add New Clothing Product'}
              </h2>
              <span
                className={`px-2.5 py-0.5 rounded-full text-[10px] font-black uppercase tracking-wider border ${
                  status === 'published'
                    ? 'bg-emerald-50 text-emerald-700 border-emerald-300'
                    : status === 'draft'
                    ? 'bg-neutral-100 text-neutral-700 border-neutral-300'
                    : status === 'scheduled'
                    ? 'bg-purple-50 text-purple-700 border-purple-300'
                    : 'bg-red-50 text-red-700 border-red-300'
                }`}
              >
                {status}
              </span>
            </div>
            <p className="text-xs text-neutral-500 mt-0.5">
              Dedicated product studio with independent size inventory for each color
            </p>
          </div>
        </div>

        {/* Right: Metrics Pills & Action Buttons */}
        <div className="flex items-center gap-3 self-end sm:self-auto">
          {/* Quick Metrics */}
          <div className="hidden lg:flex items-center gap-2.5 px-3.5 py-1.5 rounded-full bg-neutral-100 border border-neutral-200 text-xs">
            <span className="text-neutral-500 font-bold">Colors:</span>
            <strong className="text-black font-black">{colorVariants.length}</strong>
            <span className="text-neutral-300">•</span>
            <span className="text-neutral-500 font-bold">Total Stock:</span>
            <strong className="text-emerald-700 font-black">{totalStock} units</strong>
          </div>

          <button
            type="button"
            onClick={onCancel}
            className="px-5 py-2.5 rounded-full border border-neutral-300 hover:bg-neutral-100 text-neutral-700 text-xs font-bold transition-all cursor-pointer"
          >
            Cancel
          </button>

          <button
            type="button"
            onClick={handleSubmit}
            disabled={isSaving}
            className="px-6 py-2.5 bg-black hover:bg-neutral-800 text-white font-black text-xs uppercase tracking-wider rounded-full shadow-md transition-all flex items-center gap-2 cursor-pointer disabled:opacity-50 hover:scale-[1.02] active:scale-95"
          >
            {isSaving ? (
              <>
                <RefreshCw className="w-4 h-4 animate-spin text-white" />
                <span>Saving...</span>
              </>
            ) : (
              <>
                <Check className="w-4 h-4 stroke-[3]" />
                <span>{isEditing ? 'Save Changes' : 'Publish Product'}</span>
              </>
            )}
          </button>
        </div>
      </div>

      {saveError && (
        <div className="p-4 rounded-2xl bg-red-50 border border-red-200 text-red-800 text-xs flex items-center gap-3">
          <AlertCircle className="w-5 h-5 text-red-600 shrink-0" />
          <span className="font-bold">{saveError}</span>
        </div>
      )}

      {/* =========================================================================
          MAIN EDITOR BODY (2 COLUMNS)
      ========================================================================= */}
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-8 items-start">
        {/* =====================================================================
            LEFT COLUMN: MAIN DETAILS & COLOR/SIZE MATRIX (7 COLS)
        ===================================================================== */}
        <div className="lg:col-span-7 space-y-6">
          {/* 1. BASIC DETAILS CARD */}
          <div className="bg-white rounded-3xl p-6 sm:p-7 border border-neutral-200 shadow-sm space-y-5">
            <div className="flex items-center justify-between pb-3 border-b border-neutral-100">
              <div className="flex items-center gap-2">
                <Package className="w-4 h-4 text-black" />
                <h3 className="text-sm font-black uppercase tracking-wider text-neutral-900">
                  1. Basic Garment Information
                </h3>
              </div>
              <span className="text-[10px] text-neutral-400 font-bold uppercase tracking-wider">
                Required Fields *
              </span>
            </div>

            <div>
              <label className="text-xs font-bold text-neutral-700">
                Product Title *
              </label>
              <input
                type="text"
                required
                value={title}
                onChange={(e) => handleTitleChange(e.target.value)}
                placeholder="e.g. Kanchipuram Silk Saree"
                className="mt-1.5 w-full px-4 py-2.5 text-xs bg-neutral-50 border border-neutral-300 rounded-2xl font-bold text-neutral-900 placeholder-neutral-400 focus:outline-hidden focus:border-black focus:bg-white transition-colors"
              />
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
              <div>
                <div className="flex items-center justify-between">
                  <label className="text-xs font-bold text-neutral-700">
                    URL Handle / Slug *
                  </label>
                  <button
                    type="button"
                    onClick={() => {
                      const auto = title
                        .toLowerCase()
                        .replace(/[^a-z0-9]+/g, '-')
                        .replace(/^-|-$/g, '');
                      setHandle(auto);
                      setIsHandleCustomized(false);
                    }}
                    className="text-[10px] text-red-600 hover:underline font-bold"
                  >
                    Reset from Title
                  </button>
                </div>
                <input
                  type="text"
                  required
                  value={handle}
                  onChange={(e) => {
                    setHandle(e.target.value.toLowerCase().replace(/[^a-z0-9]+/g, '-'));
                    setIsHandleCustomized(true);
                  }}
                  placeholder="e.g. kanchipuram-silk-saree"
                  className="mt-1.5 w-full px-4 py-2.5 text-xs bg-neutral-50 border border-neutral-300 rounded-2xl font-mono font-bold text-neutral-900 placeholder-neutral-400 focus:outline-hidden focus:border-black focus:bg-white transition-colors"
                />
              </div>

              <div>
                <label className="text-xs font-bold text-neutral-700">
                  Category *
                </label>
                <select
                  value={category}
                  onChange={(e) => setCategory(e.target.value)}
                  className="mt-1.5 w-full px-4 py-2.5 text-xs bg-neutral-50 border border-neutral-300 rounded-2xl font-bold text-neutral-900 focus:outline-hidden focus:border-black focus:bg-white transition-colors"
                >
                  {categories.map((c) => (
                    <option key={c.id} value={c.slug}>
                      {c.name}
                    </option>
                  ))}
                </select>
              </div>
            </div>

            {/* Department (Men / Women / Kids). Saved as a dept:<id> tag. */}
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
              <div>
                <label className="text-xs font-bold text-neutral-700">Department</label>
                <div className="mt-1.5 flex flex-wrap gap-1.5">
                  {[
                    { id: 'men', label: 'Men' },
                    { id: 'women', label: 'Women' },
                    { id: 'kids', label: 'Kids' },
                    { id: '', label: 'From category' },
                  ].map((d) => {
                    const current = (tags.find((t) => typeof t === 'string' && t.startsWith('dept:')) || '').slice(5);
                    const on = current === d.id;
                    return (
                      <button
                        key={d.id || 'auto'}
                        type="button"
                        onClick={() =>
                          setTags((prev) => [
                            ...prev.filter((t) => !(typeof t === 'string' && t.startsWith('dept:'))),
                            ...(d.id ? [`dept:${d.id}`] : []),
                          ])
                        }
                        className={`px-3.5 py-2 rounded-full text-xs font-bold border transition-colors ${
                          on ? 'bg-neutral-950 text-white border-black' : 'bg-neutral-50 text-neutral-700 border-neutral-300 hover:border-neutral-500'
                        }`}
                      >
                        {d.label}
                      </button>
                    );
                  })}
                </div>
                <p className="text-[10px] text-neutral-400 mt-1">"From category" uses the category's navbar department.</p>
              </div>
              <div>
                <label className="text-xs font-bold text-neutral-700">Size set</label>
                <div className="mt-1.5 flex flex-wrap gap-1.5">
                  {Object.entries(SIZE_PRESETS).map(([key, preset]) => (
                    <button
                      key={key}
                      type="button"
                      onClick={() => applySizePreset(preset.sizes)}
                      className="px-3.5 py-2 rounded-full text-xs font-bold border bg-neutral-50 text-neutral-700 border-neutral-300 hover:border-neutral-500 transition-colors"
                    >
                      {preset.label}
                    </button>
                  ))}
                </div>
                <p className="text-[10px] text-neutral-400 mt-1">Replaces the sizes on every colour below (stock is kept for sizes that stay).</p>
              </div>
            </div>

            <div>
              <label className="text-xs font-bold text-neutral-700">
                Product Description
              </label>
              <textarea
                value={description}
                onChange={(e) => setDescription(e.target.value)}
                rows={3}
                placeholder="Describe the fabric, weave, border, fit and occasion..."
                className="mt-1.5 w-full px-4 py-2.5 text-xs bg-neutral-50 border border-neutral-300 rounded-2xl text-neutral-800 placeholder-neutral-400 focus:outline-hidden focus:border-black focus:bg-white transition-colors"
              />
            </div>
          </div>

          {/* =================================================================
              2. MULTI-COLOR & MULTI-SIZE MATRIX CARD (THE CORE FEATURE!)
          ================================================================= */}
          <div className="bg-white rounded-3xl p-6 sm:p-7 border-2 border-black/10 shadow-md space-y-6">
            <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 pb-3 border-b border-neutral-100">
              <div>
                <div className="flex items-center gap-2">
                  <Palette className="w-5 h-5 text-red-600" />
                  <h3 className="text-sm font-black uppercase tracking-wider text-neutral-900">
                    2. Garment Color & Size Matrix
                  </h3>
                </div>
                <p className="text-xs text-neutral-500 mt-0.5">
                  Add all garment colors. For each color, define available sizes and individual stock quantities.
                </p>
              </div>

              {/* Add Color Trigger Button */}
              <div className="relative">
                <button
                  type="button"
                  onClick={() => setShowAddColorDropdown(!showAddColorDropdown)}
                  className="px-4 py-2 bg-black hover:bg-neutral-800 text-white rounded-full text-xs font-black uppercase tracking-wider flex items-center gap-2 transition-all cursor-pointer shadow-xs active:scale-95"
                >
                  <Plus className="w-4 h-4" />
                  <span>+ Add New Color</span>
                </button>

                {/* Add Color Popover */}
                {showAddColorDropdown && (
                  <div className="absolute right-0 top-12 z-40 w-80 bg-white border border-neutral-200 rounded-3xl shadow-2xl p-5 animate-scaleUp">
                    <div className="flex items-center justify-between pb-2 border-b border-neutral-100 mb-3">
                      <span className="text-xs font-black uppercase tracking-wider text-neutral-900">
                        Choose or Create Color
                      </span>
                      <button
                        type="button"
                        onClick={() => setShowAddColorDropdown(false)}
                        className="text-neutral-400 hover:text-black p-1"
                      >
                        <X className="w-4 h-4" />
                      </button>
                    </div>

                    {/* Popular Fashion Color Presets */}
                    <span className="text-[10px] font-bold text-neutral-400 uppercase tracking-wider block mb-2">
                      Popular Fashion Colors:
                    </span>
                    <div className="grid grid-cols-2 gap-1.5 mb-4 max-h-44 overflow-y-auto pr-1">
                      {POPULAR_COLORS.map((pc) => {
                        const isAlreadyAdded = colorVariants.some(
                          (c) => c.name.toLowerCase() === pc.name.toLowerCase()
                        );
                        return (
                          <button
                            key={pc.name}
                            type="button"
                            disabled={isAlreadyAdded}
                            onClick={() => handleAddPresetColor(pc)}
                            className={`flex items-center gap-2 px-2.5 py-1.5 rounded-xl text-xs font-bold text-left transition-colors ${
                              isAlreadyAdded
                                ? 'opacity-40 cursor-not-allowed bg-neutral-100 text-neutral-400'
                                : 'bg-neutral-50 hover:bg-neutral-100 text-neutral-800 cursor-pointer'
                            }`}
                          >
                            <span
                              className="w-4 h-4 rounded-full border border-neutral-300 shrink-0 shadow-2xs"
                              style={{ backgroundColor: pc.hex }}
                            />
                            <span className="truncate">{pc.name}</span>
                          </button>
                        );
                      })}
                    </div>

                    {/* Custom Color Input Form */}
                    <form
                      onSubmit={handleAddCustomColor}
                      className="pt-3 border-t border-neutral-100 space-y-2.5"
                    >
                      <span className="text-[10px] font-bold text-neutral-400 uppercase tracking-wider block">
                        Or Type Custom Color:
                      </span>
                      <div className="flex items-center gap-2">
                        <input
                          type="color"
                          value={newColorHex}
                          onChange={(e) => setNewColorHex(e.target.value)}
                          className="w-10 h-10 rounded-xl border border-neutral-200 cursor-pointer p-0.5 bg-neutral-50 shrink-0"
                          title="Choose color hex swatch"
                        />
                        <input
                          type="text"
                          placeholder="e.g. Acid Slate Wash"
                          value={newColorName}
                          onChange={(e) => setNewColorName(e.target.value)}
                          className="flex-1 px-3 py-2 text-xs bg-neutral-50 border border-neutral-300 rounded-xl text-neutral-900 font-bold placeholder-neutral-400 focus:outline-hidden focus:border-black focus:bg-white"
                        />
                      </div>
                      <button
                        type="submit"
                        className="w-full py-2 bg-neutral-900 hover:bg-black text-white text-xs font-black rounded-xl uppercase tracking-wider"
                      >
                        Add Custom Color
                      </button>
                    </form>
                  </div>
                )}
              </div>
            </div>

            {/* LIST OF COLOR CARDS */}
            <div className="space-y-5">
              {colorVariants.map((cv, colorIdx) => {
                const colorStockSum = Object.values(cv.sizes).reduce(
                  (acc, qty) => acc + Math.max(0, Number(qty) || 0),
                  0
                );

                return (
                  <div
                    key={cv.id}
                    className="bg-neutral-50 rounded-2xl p-5 border border-neutral-200/90 space-y-4 hover:border-neutral-300 transition-colors shadow-2xs"
                  >
                    {/* Color Header Row */}
                    <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 pb-3 border-b border-neutral-200">
                      {/* Left: Swatch + Editable Color Name */}
                      <div className="flex items-center gap-3">
                        <div className="relative group">
                          <input
                            type="color"
                            value={cv.hex || '#111111'}
                            onChange={(e) =>
                              handleUpdateColorMeta(cv.id, 'hex', e.target.value)
                            }
                            className="w-9 h-9 rounded-full border-2 border-neutral-300 cursor-pointer p-0 shrink-0 shadow-xs"
                            title="Click to change color swatch"
                          />
                        </div>

                        <div className="flex items-center gap-2">
                          <input
                            type="text"
                            value={cv.name}
                            onChange={(e) =>
                              handleUpdateColorMeta(cv.id, 'name', e.target.value)
                            }
                            className="px-3 py-1.5 text-xs font-black text-neutral-900 bg-white border border-neutral-300 rounded-xl focus:outline-hidden focus:border-black shadow-2xs"
                          />
                          <span className="text-[10px] text-neutral-400 font-mono">
                            Color #{colorIdx + 1}
                          </span>
                        </div>

                        <span className="px-3 py-1 rounded-full text-xs font-mono font-bold bg-white text-neutral-900 border border-neutral-200 shadow-2xs">
                          {colorStockSum} units
                        </span>
                      </div>

                      {/* Right: Color actions */}
                      <div className="flex items-center gap-2 self-end sm:self-auto">
                        <button
                          type="button"
                          onClick={() => handleCloneSizesToAll(cv.id)}
                          className="text-[11px] text-neutral-600 hover:text-black px-3 py-1.5 rounded-full bg-white hover:bg-neutral-100 border border-neutral-200 transition-colors flex items-center gap-1.5 font-bold cursor-pointer"
                          title="Copy this size breakdown to all other colors"
                        >
                          <Copy className="w-3 h-3 text-neutral-500" />
                          <span>Apply to all colors</span>
                        </button>

                        {colorVariants.length > 1 && (
                          <button
                            type="button"
                            onClick={() => handleRemoveColor(cv.id, cv.name)}
                            className="p-1.5 text-neutral-400 hover:text-red-600 hover:bg-red-50 rounded-full transition-colors cursor-pointer"
                            title="Remove this color"
                          >
                            <Trash2 className="w-4 h-4" />
                          </button>
                        )}
                      </div>
                    </div>

                    {/* SIZES GRID UNDER THIS COLOR */}
                    <div>
                      <div className="flex items-center justify-between mb-2.5">
                        <span className="text-xs font-black uppercase tracking-wider text-neutral-700 flex items-center gap-1.5">
                          <Ruler className="w-3.5 h-3.5 text-neutral-500" />
                          <span>Sizes & Stock for {cv.name}:</span>
                        </span>
                        <span className="text-[11px] text-neutral-400 font-semibold">
                          {Object.keys(cv.sizes).length} sizes active
                        </span>
                      </div>

                      <div className="grid grid-cols-2 sm:grid-cols-5 gap-2.5">
                        {Object.entries(cv.sizes).map(([szKey, szQty]) => (
                          <div
                            key={szKey}
                            className="p-3 bg-white rounded-2xl border border-neutral-200 shadow-2xs space-y-2 hover:border-neutral-300 transition-colors"
                          >
                            <div className="flex items-center justify-between">
                              <span className="text-xs font-black px-2 py-0.5 bg-neutral-100 rounded-md font-mono text-neutral-900">
                                {szKey}
                              </span>
                              <button
                                type="button"
                                onClick={() => handleRemoveSizeFromColor(cv.id, szKey)}
                                className="text-neutral-400 hover:text-red-600 text-xs font-bold transition-colors cursor-pointer"
                                title={`Remove ${szKey} for ${cv.name}`}
                              >
                                ✕
                              </button>
                            </div>

                            <div>
                              <input
                                type="number"
                                min={0}
                                value={szQty}
                                onChange={(e) =>
                                  handleUpdateSizeStock(cv.id, szKey, e.target.value)
                                }
                                className="w-full px-2.5 py-1 text-xs font-mono font-black text-neutral-900 bg-neutral-50 border border-neutral-200 rounded-xl focus:outline-hidden focus:border-black focus:bg-white"
                              />
                            </div>

                            {/* Quick Increment/Decrement Buttons */}
                            <div className="flex items-center justify-between pt-0.5">
                              <button
                                type="button"
                                onClick={() => handleAdjustSizeStock(cv.id, szKey, -5)}
                                className="px-1.5 py-0.5 text-[9px] font-bold text-neutral-500 hover:text-black bg-neutral-100 rounded-md hover:bg-neutral-200 transition-colors cursor-pointer"
                                title="Decrease by 5"
                              >
                                -5
                              </button>
                              <button
                                type="button"
                                onClick={() => handleAdjustSizeStock(cv.id, szKey, +5)}
                                className="px-1.5 py-0.5 text-[9px] font-bold text-neutral-500 hover:text-black bg-neutral-100 rounded-md hover:bg-neutral-200 transition-colors cursor-pointer"
                                title="Increase by 5"
                              >
                                +5
                              </button>
                              <button
                                type="button"
                                onClick={() => handleAdjustSizeStock(cv.id, szKey, +10)}
                                className="px-1.5 py-0.5 text-[9px] font-bold text-neutral-900 bg-neutral-100 rounded-md hover:bg-neutral-200 transition-colors cursor-pointer"
                                title="Increase by 10"
                              >
                                +10
                              </button>
                            </div>
                          </div>
                        ))}
                      </div>

                      {/* Add More Sizes Pills */}
                      <div className="mt-3 flex items-center gap-1.5 flex-wrap">
                        <span className="text-[10px] text-neutral-400 font-bold uppercase tracking-wider mr-1">
                          + Add Size:
                        </span>
                        {[...STANDARD_SIZES, ...EXTRA_SIZES]
                          .filter((sz) => cv.sizes[sz] === undefined)
                          .slice(0, 8)
                          .map((missingSize) => (
                            <button
                              key={missingSize}
                              type="button"
                              onClick={() => handleAddSizeToColor(cv.id, missingSize)}
                              className="px-2.5 py-1 bg-white hover:bg-neutral-100 text-neutral-700 hover:text-black border border-neutral-200 rounded-full text-[10px] font-mono font-bold transition-colors cursor-pointer shadow-2xs"
                            >
                              + {missingSize}
                            </button>
                          ))}
                      </div>
                    </div>
                  </div>
                );
              })}
            </div>

            {/* Matrix Summary Callout */}
            <div className="p-4 rounded-2xl bg-neutral-100 border border-neutral-200 flex flex-col sm:flex-row sm:items-center justify-between gap-3 text-xs">
              <div className="flex items-center gap-2.5 text-neutral-700">
                <Info className="w-4 h-4 text-neutral-900 shrink-0" />
                <span>
                  Matrix configured: <strong>{colorVariants.length} colors</strong> ×{' '}
                  <strong>{allDistinctSizes.length} sizes</strong> ={' '}
                  <strong>{totalVariantCombinations} unique variant SKUs</strong>.
                </span>
              </div>
              <div className="font-mono font-black text-neutral-900 text-xs shrink-0">
                Total Units: {totalStock}
              </div>
            </div>
          </div>

          {/* 3. PRICING & SKU DETAILS CARD */}
          <div className="bg-white rounded-3xl p-6 sm:p-7 border border-neutral-200 shadow-sm space-y-4">
            <div className="flex items-center gap-2 pb-2 border-b border-neutral-100">
              <DollarSign className="w-4 h-4 text-black" />
              <h3 className="text-sm font-black uppercase tracking-wider text-neutral-900">
                3. Pricing & Base SKU
              </h3>
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
              <div>
                <label className="text-xs font-bold text-neutral-700">
                  Selling Price (₹) *
                </label>
                <input
                  type="number"
                  min={0}
                  required
                  value={price}
                  onChange={(e) => setPrice(e.target.value)}
                  placeholder="e.g. 599"
                  className="mt-1.5 w-full px-4 py-2.5 text-xs bg-neutral-50 border border-neutral-300 rounded-2xl font-mono font-black text-neutral-900 placeholder-neutral-400 focus:outline-hidden focus:border-black focus:bg-white"
                />
              </div>

              <div>
                <label className="text-xs font-bold text-neutral-700">
                  MRP / Strike-Through (₹)
                </label>
                <input
                  type="number"
                  min={0}
                  value={originalPrice}
                  onChange={(e) => setOriginalPrice(e.target.value)}
                  placeholder="e.g. 1199"
                  className="mt-1.5 w-full px-4 py-2.5 text-xs bg-neutral-50 border border-neutral-300 rounded-2xl font-mono font-bold text-neutral-500 placeholder-neutral-400 focus:outline-hidden focus:border-black focus:bg-white"
                />
              </div>

              <div>
                <label className="text-xs font-bold text-neutral-700">
                  Calculated Discount
                </label>
                <div className="mt-1.5 px-4 py-2.5 rounded-2xl bg-neutral-50 border border-neutral-200 text-xs font-black flex items-center justify-between">
                  <span className="text-neutral-500">Badge:</span>
                  <span
                    className={`font-mono ${
                      discountPercent > 0 ? 'text-emerald-700' : 'text-neutral-400'
                    }`}
                  >
                    {discountPercent > 0 ? `${discountPercent}% OFF` : 'No Discount'}
                  </span>
                </div>
              </div>
            </div>

            <div>
              <label className="text-xs font-bold text-neutral-700">
                Base SKU Prefix
              </label>
              <input
                type="text"
                value={sku}
                onChange={(e) => setSku(e.target.value.toUpperCase())}
                placeholder="e.g. DSS-SAREE-24"
                className="mt-1.5 w-full px-4 py-2.5 text-xs bg-neutral-50 border border-neutral-300 rounded-2xl font-mono font-bold text-neutral-900 placeholder-neutral-400 focus:outline-hidden focus:border-black focus:bg-white"
              />
              <span className="text-[10px] text-neutral-400 mt-1 block">
                Individual SKUs are generated per color & size (e.g.{' '}
                <code className="text-neutral-700 font-bold">{sku}-BLAC-M</code>)
              </span>
            </div>
          </div>

          {/* 4. GARMENT SPECIFICATIONS CARD */}
          <div className="bg-white rounded-3xl p-6 sm:p-7 border border-neutral-200 shadow-sm space-y-4">
            <div className="flex items-center gap-2 pb-2 border-b border-neutral-100">
              <Sliders className="w-4 h-4 text-black" />
              <h3 className="text-sm font-black uppercase tracking-wider text-neutral-900">
                4. Garment Specifications
              </h3>
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
              <div>
                <label className="text-xs font-bold text-neutral-700">
                  Fabric & GSM
                </label>
                <input
                  type="text"
                  value={fabric}
                  onChange={(e) => setFabric(e.target.value)}
                  placeholder="e.g. Pure Mulberry Silk with Zari"
                  className="mt-1.5 w-full px-4 py-2.5 text-xs bg-neutral-50 border border-neutral-300 rounded-2xl font-semibold text-neutral-800 placeholder-neutral-400 focus:outline-hidden focus:border-black focus:bg-white"
                />
                <div className="flex gap-1.5 mt-2 flex-wrap">
                  {['100% Cotton', 'Pure Silk', 'Silk Cotton', 'Linen', 'Rayon', 'Chiffon'].map(
                    (fPreset) => (
                      <button
                        key={fPreset}
                        type="button"
                        onClick={() => setFabric(fPreset)}
                        className="text-[10px] px-2.5 py-0.5 rounded-full bg-neutral-100 text-neutral-600 hover:text-black hover:bg-neutral-200 transition-colors"
                      >
                        {fPreset}
                      </button>
                    )
                  )}
                </div>
              </div>

              <div>
                <label className="text-xs font-bold text-neutral-700">
                  Fit Silhouette
                </label>
                <input
                  type="text"
                  value={fit}
                  onChange={(e) => setFit(e.target.value)}
                  placeholder="e.g. Regular Fit / Free Size, 5.5 m + blouse"
                  className="mt-1.5 w-full px-4 py-2.5 text-xs bg-neutral-50 border border-neutral-300 rounded-2xl font-semibold text-neutral-800 placeholder-neutral-400 focus:outline-hidden focus:border-black focus:bg-white"
                />
                <div className="flex gap-1.5 mt-2 flex-wrap">
                  {['Regular Fit', 'Slim Fit', 'A-line', 'Free Size', 'Free Size, 5.5 m + 0.8 m blouse'].map(
                    (fitPreset) => (
                      <button
                        key={fitPreset}
                        type="button"
                        onClick={() => setFit(fitPreset)}
                        className="text-[10px] px-2.5 py-0.5 rounded-full bg-neutral-100 text-neutral-600 hover:text-black hover:bg-neutral-200 transition-colors"
                      >
                        {fitPreset}
                      </button>
                    )
                  )}
                </div>
              </div>
            </div>

            <div>
              <label className="text-xs font-bold text-neutral-700">
                Care Instructions
              </label>
              <input
                type="text"
                value={careInstructions}
                onChange={(e) => setCareInstructions(e.target.value)}
                placeholder="e.g. Machine wash cold inside out, tumble dry low, do not bleach"
                className="mt-1.5 w-full px-4 py-2.5 text-xs bg-neutral-50 border border-neutral-300 rounded-2xl text-neutral-800 placeholder-neutral-400 focus:outline-hidden focus:border-black focus:bg-white"
              />
            </div>
          </div>
        </div>

        {/* =====================================================================
            RIGHT COLUMN: MEDIA GALLERY, STOREFRONT TAGS, SEO & STATUS (5 COLS)
        ===================================================================== */}
        <div className="lg:col-span-5 space-y-6">
          {/* 1. MEDIA GALLERY CARD */}
          <div className="bg-white rounded-3xl p-6 sm:p-7 border border-neutral-200 shadow-sm space-y-4">
            <div className="flex items-center justify-between pb-2 border-b border-neutral-100">
              <div className="flex items-center gap-2">
                <ImageIcon className="w-4 h-4 text-black" />
                <h3 className="text-sm font-black uppercase tracking-wider text-neutral-900">
                  Product Images Gallery
                </h3>
              </div>
              <span className="text-[11px] text-neutral-400 font-bold">
                {images.length} photos
              </span>
            </div>

            {/* Direct Multi-Photo Upload */}
            <div>
              <label className="cursor-pointer w-full py-5 bg-neutral-50 hover:bg-neutral-100 border-2 border-dashed border-neutral-300 hover:border-black rounded-3xl flex flex-col items-center justify-center gap-1.5 transition-all text-neutral-700">
                <Upload className="w-5 h-5 text-neutral-600" />
                <span className="text-xs font-black uppercase tracking-wider text-neutral-900">
                  {uploadingImage ? 'Uploading Photos...' : '📁 Upload Photos (Multi-Select)'}
                </span>
                <span className="text-[10px] text-neutral-400">
                  PNG, JPG, WebP up to 10MB each
                </span>
                <input
                  type="file"
                  multiple
                  accept="image/*"
                  className="hidden"
                  disabled={uploadingImage}
                  onChange={(e) => e.target.files?.length && handleMultiFileUpload(e.target.files)}
                />
              </label>
            </div>

            {/* Manual URL Input */}
            <div className="flex items-center gap-2">
              <input
                type="url"
                placeholder="Or paste external image URL..."
                value={manualImageUrl}
                onChange={(e) => setManualImageUrl(e.target.value)}
                className="flex-1 px-4 py-2 text-xs bg-neutral-50 border border-neutral-300 rounded-full text-neutral-900 placeholder-neutral-400 focus:outline-hidden focus:border-black focus:bg-white"
              />
              <button
                type="button"
                onClick={handleAddManualImage}
                className="px-4 py-2 bg-neutral-900 hover:bg-black text-white rounded-full text-xs font-bold transition-colors cursor-pointer shrink-0"
              >
                + Add
              </button>
            </div>

            {/* Image Preview Grid */}
            {images.length > 0 ? (
              <div className="grid grid-cols-3 gap-3 pt-2">
                {images.map((img, idx) => {
                  const isCover = featuredImage === img || (!featuredImage && idx === 0);
                  return (
                    <div
                      key={idx}
                      className={`relative aspect-3/4 rounded-2xl overflow-hidden border-2 bg-neutral-100 group shadow-2xs ${
                        isCover ? 'border-black ring-2 ring-black/20' : 'border-neutral-200'
                      }`}
                    >
                      <img loading="lazy" decoding="async"
                        src={img}
                        alt=""
                        className="w-full h-full object-cover object-top"
                      />

                      {/* Primary Cover Badge */}
                      {isCover && (
                        <span className="absolute top-1.5 left-1.5 px-2 py-0.5 rounded-full bg-black text-white font-black text-[9px] uppercase tracking-wider shadow">
                          Cover
                        </span>
                      )}

                      {/* Image Action Buttons */}
                      <div className="absolute inset-0 bg-black/60 opacity-0 group-hover:opacity-100 transition-opacity flex items-center justify-center gap-2">
                        <button
                          type="button"
                          onClick={() => handleSetPrimaryImage(img)}
                          className="p-1.5 rounded-full bg-white/90 hover:bg-white text-black transition-colors"
                          title="Set as Primary Cover"
                        >
                          <Star className={`w-3.5 h-3.5 ${isCover ? 'fill-black' : ''}`} />
                        </button>
                        <button
                          type="button"
                          onClick={() => handleRemoveImage(idx)}
                          className="p-1.5 rounded-full bg-white/90 hover:bg-red-600 hover:text-white text-black transition-colors"
                          title="Delete Image"
                        >
                          <Trash2 className="w-3.5 h-3.5" />
                        </button>
                      </div>
                    </div>
                  );
                })}
              </div>
            ) : (
              <div className="p-6 text-center border-2 border-dashed border-neutral-200 rounded-2xl bg-neutral-50 text-neutral-400 text-xs">
                No images added yet. Upload files or paste image URLs.
              </div>
            )}
          </div>

          {/* 2. STOREFRONT SECTION TAGS */}
          <div className="bg-white rounded-3xl p-6 sm:p-7 border border-neutral-200 shadow-sm space-y-3">
            <div className="flex items-center gap-2 pb-2 border-b border-neutral-100">
              <Sparkles className="w-4 h-4 text-amber-500" />
              <h3 className="text-sm font-black uppercase tracking-wider text-neutral-900">
                Storefront Section Tags
              </h3>
            </div>
            <p className="text-xs text-neutral-500">
              Choose where this garment appears on the home page. Home Studio decides which tag each section uses.
            </p>

            <div className="space-y-2.5 pt-1">
              {[
                { id: 'featured', label: '🔥 Featured', desc: 'Shown in "Woven to be remembered" on the home page' },
                { id: 'festive', label: '🪔 Festive & Wedding', desc: 'Shown in the festive season band' },
                { id: 'new-arrival', label: '✨ New Arrival', desc: 'Pick this tag for "Trending this week" in Home Studio' },
                { id: 'bestseller', label: '⭐ Best Seller', desc: 'Available to any home section in Home Studio' },
              ].map((tagItem) => {
                const isChecked = tags.includes(tagItem.id);
                return (
                  <label
                    key={tagItem.id}
                    className={`flex items-center gap-3 p-3.5 rounded-2xl border-2 transition-all cursor-pointer ${
                      isChecked
                        ? 'border-black bg-neutral-50 text-neutral-900 shadow-2xs'
                        : 'border-neutral-200 bg-white hover:border-neutral-300 text-neutral-600'
                    }`}
                  >
                    <input
                      type="checkbox"
                      checked={isChecked}
                      onChange={() => {
                        setTags((prev) =>
                          isChecked
                            ? prev.filter((t) => t !== tagItem.id)
                            : [...prev, tagItem.id]
                        );
                      }}
                      className="w-4 h-4 rounded text-black focus:ring-black border-neutral-300"
                    />
                    <div>
                      <span className="text-xs font-black block text-neutral-900">
                        {tagItem.label}
                      </span>
                      <span className="text-[10px] text-neutral-400">{tagItem.desc}</span>
                    </div>
                  </label>
                );
              })}
            </div>

            <CustomTags tags={tags} setTags={setTags} />
          </div>

          {/* 3. PUBLICATION STATUS & SEO */}
          <div className="bg-white rounded-3xl p-6 sm:p-7 border border-neutral-200 shadow-sm space-y-4">
            <div className="flex items-center gap-2 pb-2 border-b border-neutral-100">
              <Globe className="w-4 h-4 text-black" />
              <h3 className="text-sm font-black uppercase tracking-wider text-neutral-900">
                Visibility & SEO
              </h3>
            </div>

            <div>
              <label className="text-xs font-bold text-neutral-700">
                Catalog Visibility Status
              </label>
              <select
                value={status}
                onChange={(e) => setStatus(e.target.value)}
                className="mt-1.5 w-full px-4 py-2.5 text-xs bg-neutral-50 border border-neutral-300 rounded-2xl font-bold text-neutral-900 focus:outline-hidden focus:border-black focus:bg-white"
              >
                <option value="published">🟢 Published (Live on Storefront)</option>
                <option value="draft">⚪ Draft (Hidden from Storefront)</option>
                <option value="scheduled">🟣 Scheduled (Coming Soon)</option>
                <option value="archived">🔴 Archived (Discontinued)</option>
              </select>
            </div>

            <div>
              <label className="text-xs font-bold text-neutral-700">
                SEO Page Title
              </label>
              <input
                type="text"
                value={seoTitle}
                onChange={(e) => setSeoTitle(e.target.value)}
                placeholder="e.g. Kanchipuram Silk Saree | DSS Dubai Sundar"
                className="mt-1.5 w-full px-4 py-2.5 text-xs bg-neutral-50 border border-neutral-300 rounded-2xl text-neutral-900 placeholder-neutral-400 focus:outline-hidden focus:border-black focus:bg-white"
              />
            </div>

            <div>
              <label className="text-xs font-bold text-neutral-700">
                SEO Meta Description
              </label>
              <textarea
                value={seoDescription}
                onChange={(e) => setSeoDescription(e.target.value)}
                rows={2}
                placeholder="Search engine summary preview..."
                className="mt-1.5 w-full px-4 py-2 text-xs bg-neutral-50 border border-neutral-300 rounded-2xl text-neutral-800 placeholder-neutral-400 focus:outline-hidden focus:border-black focus:bg-white"
              />
            </div>
          </div>
        </div>
      </div>
    </div>
  );
}

/* Free-form tags (for example "wedding" or "aadi-offer") that Home Studio
   sections can be set to show. Built-in tags and department tags are handled above. */
const BUILT_IN_TAGS = ['featured', 'festive', 'new-arrival', 'bestseller'];

function CustomTags({ tags, setTags }) {
  const [text, setText] = useState('');
  const custom = tags.filter((t) => typeof t === 'string' && !BUILT_IN_TAGS.includes(t) && !t.startsWith('dept:'));
  const add = () => {
    const t = text.trim().toLowerCase().replace(/[^a-z0-9]+/g, '-').replace(/^-+|-+$/g, '').slice(0, 30);
    if (t && !tags.includes(t)) setTags((prev) => [...prev, t]);
    setText('');
  };
  return (
    <div className="pt-3 mt-1 border-t border-neutral-100 space-y-2">
      <span className="text-xs font-black text-neutral-900 block">Your own tags</span>
      <div className="flex gap-2">
        <input
          value={text}
          onChange={(e) => setText(e.target.value)}
          onKeyDown={(e) => {
            if (e.key === 'Enter') {
              e.preventDefault();
              add();
            }
          }}
          placeholder="e.g. wedding, aadi-offer"
          className="flex-1 min-w-0 px-4 py-2.5 text-xs border border-neutral-300 rounded-2xl outline-hidden focus:border-black"
        />
        <button type="button" onClick={add} className="px-4 py-2.5 rounded-2xl bg-black text-white text-xs font-black hover:bg-neutral-800">
          Add
        </button>
      </div>
      {custom.length > 0 && (
        <div className="flex flex-wrap gap-1.5">
          {custom.map((t) => (
            <span key={t} className="inline-flex items-center gap-1.5 pl-3 pr-1.5 py-1 rounded-full bg-neutral-100 text-[11px] font-black text-neutral-700">
              {t}
              <button type="button" aria-label={`Remove ${t}`} onClick={() => setTags((prev) => prev.filter((x) => x !== t))} className="w-4 h-4 grid place-items-center rounded-full hover:bg-neutral-300">
                ×
              </button>
            </span>
          ))}
        </div>
      )}
      <p className="text-[10px] text-neutral-400">Any home section can be set to show a tag, in Home Studio.</p>
    </div>
  );
}

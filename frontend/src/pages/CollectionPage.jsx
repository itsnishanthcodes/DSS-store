import React, { useState, useMemo, useEffect } from 'react';
import { DEPARTMENTS, productDepartment } from '../lib/departments';

// Highest price the price filter allows (silk sarees and lehengas sit near the top)
const PRICE_CAP = 10000;
import { 
  SlidersHorizontal, 
  ChevronDown, 
  X, 
  Check, 
  ArrowUpDown, 
  Grid,
  LayoutGrid,
  Filter
} from 'lucide-react';
import { useShop } from '../context/ShopContext';
import ProductCard from '../components/ProductCard';
import { PREDEFINED_PARENT_CATEGORIES } from '../constants/categories';

export default function CollectionPage({ collectionSlug = 'all' }) {
  const { products, collections, navigate } = useShop();

  const [desktopFilterOpen, setDesktopFilterOpen] = useState(false);
  const [mobileFilterOpen, setMobileFilterOpen] = useState(false);

  // Accordion toggle states inside the filter box
  const [categoryExpanded, setCategoryExpanded] = useState(true);
  const [sizeExpanded, setSizeExpanded] = useState(true);
  const [priceExpanded, setPriceExpanded] = useState(true);

  const [selectedSize, setSelectedSize] = useState('ALL');
  const [selectedSort, setSelectedSort] = useState('featured');
  const [maxPrice, setMaxPrice] = useState(PRICE_CAP);
  const [deptFilter, setDeptFilter] = useState('all');
  const [inStockOnly, setInStockOnly] = useState(false);
  const [viewColumns, setViewColumns] = useState(3);

  // Close desktop filter on ESC key and prevent body scroll when open
  useEffect(() => {
    const handleKey = (e) => {
      if (e.key === 'Escape' && desktopFilterOpen) {
        setDesktopFilterOpen(false);
      }
    };
    window.addEventListener('keydown', handleKey);

    if (desktopFilterOpen) {
      document.body.style.overflow = 'hidden';
    } else {
      document.body.style.overflow = '';
    }

    return () => {
      window.removeEventListener('keydown', handleKey);
      document.body.style.overflow = '';
    };
  }, [desktopFilterOpen]);

  const isGroup = collectionSlug && collectionSlug.startsWith('group-');
  const parentGroupId = isGroup ? collectionSlug.replace('group-', '') : null;
  const parentCat = isGroup
    ? PREDEFINED_PARENT_CATEGORIES.find((p) => p.id === parentGroupId)
    : null;

  const matched = collections.find((c) => c.slug === collectionSlug || c.id === collectionSlug);
  const currentCollection = parentCat
    ? {
        name: parentCat.name,
        title: `${parentCat.name} Collection`,
        description: `Explore our complete ${parentCat.name} collection picked for comfort, colour and lasting quality.`,
      }
    : matched
    ? {
        name: matched.name,
        title: matched.name,
        description: matched.description || 'Explore our complete factory-direct collection.',
      }
    : {
        name: collectionSlug === 'all' ? 'All Collections' : collectionSlug.replace(/-/g, ' ').toUpperCase(),
        title: collectionSlug === 'all' ? 'All Collections' : collectionSlug.replace(/-/g, ' ').toUpperCase(),
        description: 'Our full collection for men, women and kids.'
      };

  const normalize = (t) => (t || '').toLowerCase().replace(/[-_\s]+/g, '');

  const baseProducts = useMemo(() => {
    if (!collectionSlug || collectionSlug === 'all') return products;
    const slugLower = collectionSlug.toLowerCase();

    // 0. Predefined Parent Group Matching (e.g. group-topwear)
    if (isGroup && parentGroupId) {
      if (parentGroupId === 'newarrivals') {
        return products.filter((p) =>
          (p.tags || []).some((t) => normalize(t) === 'newarrival' || normalize(t) === 'newdrop') ||
          collections
            .filter((c) => (c.parentCategories || []).includes('newarrivals'))
            .map((c) => c.slug)
            .includes(p.category)
        );
      }
      const childSlugs = collections
        .filter((c) => (c.parentCategories || []).includes(parentGroupId))
        .map((c) => c.slug);
      return products.filter((p) => childSlugs.includes(p.category));
    }

    // 1. Tag-based dynamic collections
    if (slugLower === 'featured') {
      return products.filter((p) => (p.tags || []).some((t) => normalize(t) === 'featured'));
    }
    if (slugLower === 'top-sellers' || slugLower === 'bestseller' || slugLower === 'bestsellers') {
      return products.filter((p) => (p.tags || []).some((t) => normalize(t) === 'bestseller' || normalize(t) === 'topseller'));
    }
    if (slugLower === 'new-collections' || slugLower === 'new-arrivals' || slugLower === 'new-drops' || slugLower === 'new') {
      return products.filter((p) => (p.tags || []).some((t) => normalize(t) === 'newarrival' || normalize(t) === 'newdrop'));
    }

    // 2. Exact Category Slug Matching
    return products.filter((p) => {
      if (p.category && (p.category.toLowerCase() === slugLower || p.category === collectionSlug)) return true;
      return false;
    });
  }, [products, collectionSlug, isGroup, parentGroupId, collections]);

  const filteredProducts = useMemo(() => {
    let result = [...baseProducts];

    if (deptFilter !== 'all') {
      result = result.filter((p) => productDepartment(p, collections) === deptFilter);
    }

    if (selectedSize !== 'ALL') {
      result = result.filter((p) => (p.sizes || []).includes(selectedSize));
    }

    result = result.filter((p) => p.price <= maxPrice);

    if (inStockOnly) {
      result = result.filter((p) => p.inStock !== false && (p.stockQuantity === undefined || p.stockQuantity > 0));
    }

    if (selectedSort === 'price-low') {
      result.sort((a, b) => a.price - b.price);
    } else if (selectedSort === 'price-high') {
      result.sort((a, b) => b.price - a.price);
    } else if (selectedSort === 'rating') {
      result.sort((a, b) => b.rating - a.rating);
    } else if (selectedSort === 'discount') {
      result.sort((a, b) => b.discount_percentage - a.discount_percentage);
    }

    return result;
  }, [baseProducts, selectedSize, maxPrice, inStockOnly, selectedSort, deptFilter, collections]);

  const clearAllFilters = () => {
    setSelectedSize('ALL');
    setMaxPrice(PRICE_CAP);
    setInStockOnly(false);
    setSelectedSort('featured');
  };

  const isFiltered = selectedSize !== 'ALL' || maxPrice < PRICE_CAP || inStockOnly;

  return (
    <div className="max-w-[1400px] mx-auto px-4 sm:px-6 lg:px-8 py-8 sm:py-12 space-y-8">
      {/* Breadcrumb & Collection Header with Curvy Box */}
      <div className="bg-neutral-50/70 p-6 sm:p-8 rounded-3xl border border-neutral-200/80">
        <div className="flex items-center gap-2 text-xs text-neutral-400 font-bold mb-2">
          <button onClick={() => navigate('home')} className="hover:text-black transition-colors cursor-pointer">Home</button>
          <span>/</span>
          <span className="text-neutral-600">Collections</span>
          <span>/</span>
          <span className="text-red-600 font-extrabold capitalize">{currentCollection.title}</span>
        </div>

        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
          <div className="min-w-0">
            <h1 className="text-2xl sm:text-4xl md:text-5xl font-black text-neutral-900 tracking-tight capitalize font-display break-normal">
              {currentCollection.title}
            </h1>
            <p className="font-editorial italic text-xs sm:text-base text-neutral-500 mt-1 max-w-2xl leading-relaxed break-normal">
              "{currentCollection.description || 'Quality clothing for the whole family.'}"
            </p>
          </div>
          <span className="text-xs font-black text-neutral-800 bg-white border border-neutral-200 px-3.5 sm:px-4 py-1.5 sm:py-2 rounded-full shadow-xs self-start sm:self-auto font-mono whitespace-nowrap">
            {filteredProducts.length} Items Found
          </span>
        </div>
      </div>

      {/* Department chips */}
      <div className="flex gap-2 flex-wrap pt-4 pb-1">
        {[{ id: 'all', name: 'All departments' }, ...DEPARTMENTS].map((d) => (
          <button
            type="button"
            key={d.id}
            className={`ds-chip ${deptFilter === d.id ? 'is-on' : ''}`}
            onClick={() => setDeptFilter(d.id)}
          >
            {d.name}
          </button>
        ))}
      </div>

      {/* Filter & Sort Bar */}
      <div className="flex items-center justify-between gap-4 py-2 border-b border-neutral-100">
        {/* Mobile Filter Button (Preserved) */}
        <button
          onClick={() => setMobileFilterOpen(true)}
          className="lg:hidden flex items-center gap-2 px-5 py-2.5 text-xs font-black uppercase tracking-wider text-neutral-900 bg-neutral-100 hover:bg-neutral-200 rounded-full border border-neutral-200 transition-colors cursor-pointer"
        >
          <Filter className="w-3.5 h-3.5" />
          <span>Filters {isFiltered && '• Active'}</span>
        </button>

        {/* Desktop Filter Pop-out Trigger Button */}
        <button
          onClick={() => setDesktopFilterOpen(true)}
          className="hidden lg:flex items-center gap-2 px-4 py-2 text-xs font-black uppercase tracking-wider text-neutral-900 bg-white hover:bg-neutral-50 rounded-full border border-neutral-200 shadow-xs transition-all cursor-pointer active:scale-95"
        >
          <SlidersHorizontal className="w-3.5 h-3.5 text-red-600" />
          <span>Filter Products</span>
          {isFiltered && (
            <span className="w-2 h-2 rounded-full bg-red-600 animate-pulse" />
          )}
        </button>

        {/* Active Filter Chips */}
        <div className="hidden lg:flex items-center gap-2 flex-wrap">
          {isFiltered && (
            <button
              onClick={clearAllFilters}
              className="text-xs font-black text-red-600 hover:underline flex items-center gap-1 mr-2 cursor-pointer"
            >
              <X className="w-3.5 h-3.5" />
              <span>Clear All</span>
            </button>
          )}
          {selectedSize !== 'ALL' && (
            <span className="px-3 py-1 text-xs font-bold bg-neutral-100 rounded-full flex items-center gap-1.5 border border-neutral-200">
              Size: {selectedSize}
              <button onClick={() => setSelectedSize('ALL')} className="cursor-pointer"><X className="w-3 h-3" /></button>
            </span>
          )}
          {maxPrice < PRICE_CAP && (
            <span className="px-3 py-1 text-xs font-bold bg-neutral-100 rounded-full flex items-center gap-1.5 border border-neutral-200">
              Under ₹{maxPrice}
              <button onClick={() => setMaxPrice(PRICE_CAP)} className="cursor-pointer"><X className="w-3 h-3" /></button>
            </span>
          )}
          {inStockOnly && (
            <span className="px-3 py-1 text-xs font-bold bg-neutral-100 rounded-full flex items-center gap-1.5 border border-neutral-200">
              In Stock Only
              <button onClick={() => setInStockOnly(false)} className="cursor-pointer"><X className="w-3 h-3" /></button>
            </span>
          )}
        </div>

        {/* Sort and View Controls */}
        <div className="flex items-center gap-3 ml-auto">
          {/* View Toggle */}
          <div className="hidden sm:flex items-center border border-neutral-200 rounded-full p-0.5 bg-neutral-100">
            <button
              onClick={() => setViewColumns(2)}
              className={`p-1.5 rounded-full transition-all cursor-pointer ${
                viewColumns === 2 ? 'bg-white shadow-xs text-black' : 'text-neutral-400 hover:text-black'
              }`}
              title="2 Columns (Editorial Lookbook View)"
            >
              <LayoutGrid className="w-3.5 h-3.5" />
            </button>
            <button
              onClick={() => setViewColumns(3)}
              className={`p-1.5 rounded-full transition-all cursor-pointer ${
                viewColumns === 3 ? 'bg-white shadow-xs text-black' : 'text-neutral-400 hover:text-black'
              }`}
              title="3 Columns (Standard Grid View)"
            >
              <Grid className="w-3.5 h-3.5" />
            </button>
          </div>

          <div className="flex items-center gap-2">
            <span className="hidden sm:inline text-xs font-black uppercase tracking-wider text-neutral-400 font-display">
              Sort:
            </span>
            <select
              value={selectedSort}
              onChange={(e) => setSelectedSort(e.target.value)}
              className="text-xs font-bold text-neutral-900 bg-white border border-neutral-200 rounded-full px-4 py-2 outline-hidden cursor-pointer focus:border-black shadow-xs font-display"
            >
              <option value="featured">Featured / Best Selling</option>
              <option value="price-low">Price: Low to High</option>
              <option value="price-high">Price: High to Low</option>
              <option value="rating">Customer Rating</option>
              <option value="discount">Biggest Discount %</option>
            </select>
          </div>
        </div>
      </div>

      {/* Main Layout: Full Width Product Grid (Spacious, elegant 4-column layout) */}
      <div className="w-full">
        {filteredProducts.length === 0 ? (
          <div className="text-center py-20 bg-neutral-50 rounded-3xl border border-dashed border-neutral-300">
            <p className="text-base font-black text-neutral-800">No products match your filters</p>
            <p className="text-xs text-neutral-500 mt-1">Try loosening your size or price constraints.</p>
            <button
              onClick={clearAllFilters}
              className="mt-5 px-6 py-2.5 text-xs font-black uppercase tracking-wider text-white bg-black rounded-full hover:bg-neutral-800 shadow-md transition-all active:scale-95 cursor-pointer"
            >
              Reset All Filters
            </button>
          </div>
        ) : (
          <div className={`grid gap-4 sm:gap-6 ${
            viewColumns === 2
              ? 'grid-cols-1 sm:grid-cols-2 md:grid-cols-2 lg:grid-cols-3'
              : 'grid-cols-2 sm:grid-cols-2 md:grid-cols-3 lg:grid-cols-4'
          }`}>
            {filteredProducts.map((p) => (
              <ProductCard key={p.id} product={p} />
            ))}
          </div>
        )}
      </div>

      {/* Desktop Filter Drawer (Pops out from left side, closes when touching outside, scrollable base) */}
      <div
        className={`fixed inset-0 z-50 transition-all duration-300 ${
          desktopFilterOpen ? 'opacity-100 pointer-events-auto' : 'opacity-0 pointer-events-none'
        } hidden lg:block`}
      >
        {/* Backdrop (Touching/clicking outside closes the drawer) */}
        <div
          className="fixed inset-0 bg-black/40 backdrop-blur-xs transition-opacity cursor-pointer"
          onClick={() => setDesktopFilterOpen(false)}
          aria-label="Close filters backdrop"
        />

        {/* Slide-over panel (In-box display with scrollable base) */}
        <div
          className={`fixed inset-y-0 left-0 w-full max-w-sm sm:max-w-md bg-white shadow-2xl flex flex-col h-full transform transition-transform duration-300 ease-in-out z-10 ${
            desktopFilterOpen ? 'translate-x-0' : '-translate-x-full'
          }`}
        >
          {/* Drawer Sticky Header */}
          <div className="p-5 border-b border-neutral-100 flex items-center justify-between bg-white shrink-0">
            <div className="flex items-center gap-2.5">
              <div className="w-8 h-8 rounded-full bg-red-50 flex items-center justify-center">
                <SlidersHorizontal className="w-4 h-4 text-red-600" />
              </div>
              <div>
                <h3 className="text-sm font-black uppercase tracking-tight text-neutral-900">
                  Filter Products
                </h3>
                <p className="text-[11px] text-neutral-400 font-medium">
                  {filteredProducts.length} items found
                </p>
              </div>
            </div>
            <div className="flex items-center gap-2">
              {isFiltered && (
                <button
                  type="button"
                  onClick={clearAllFilters}
                  className="text-xs font-black text-red-600 hover:underline px-2 py-1 cursor-pointer"
                >
                  Reset
                </button>
              )}
              <button
                type="button"
                onClick={() => setDesktopFilterOpen(false)}
                className="w-8 h-8 rounded-full bg-neutral-100 hover:bg-neutral-200 flex items-center justify-center transition-colors cursor-pointer"
                title="Close filters (Esc or click outside)"
                aria-label="Close filters"
              >
                <X className="w-4 h-4 text-neutral-700" />
              </button>
            </div>
          </div>

          {/* Drawer Body: In-Box Display, Scrollable Base if exceeding page height */}
          <div className="flex-1 overflow-y-auto p-5 space-y-4 overscroll-contain">
            {/* Category Section: Displayed directly in the box itself */}
            {collections.length > 0 && (
              <div className="border border-neutral-200/90 rounded-2xl bg-neutral-50/50 overflow-hidden transition-all shadow-xs">
                <button
                  type="button"
                  onClick={() => setCategoryExpanded(!categoryExpanded)}
                  className="w-full px-4 py-3.5 flex items-center justify-between text-left cursor-pointer hover:bg-neutral-100/60 transition-colors"
                >
                  <div className="flex items-center gap-2">
                    <span className="text-xs font-black text-neutral-800 uppercase tracking-wider">
                      Category
                    </span>
                    {collectionSlug !== 'all' && (
                      <span className="text-[10px] font-bold text-red-600 bg-red-50 border border-red-200/60 px-2 py-0.5 rounded-full">
                        {collections.find((c) => c.slug === collectionSlug)?.name || collectionSlug}
                      </span>
                    )}
                  </div>
                  <ChevronDown className={`w-4 h-4 text-neutral-500 transition-transform duration-200 ${categoryExpanded ? 'rotate-180' : ''}`} />
                </button>

                {categoryExpanded && (
                  <div className="p-3 pt-0 max-h-60 overflow-y-auto space-y-1 overscroll-contain border-t border-neutral-100">
                    <button
                      type="button"
                      onClick={() => navigate('collection', 'all')}
                      className={`w-full px-3 py-2 text-xs font-bold rounded-xl transition-all flex items-center justify-between cursor-pointer ${
                        collectionSlug === 'all' || !collectionSlug
                          ? 'bg-neutral-900 text-white shadow-xs'
                          : 'text-neutral-700 hover:bg-neutral-200/60'
                      }`}
                    >
                      <span>All Fits</span>
                      <span className="text-[10px] opacity-75 font-mono">{products.length}</span>
                    </button>
                    {collections.map((cat) => {
                      const count = products.filter((p) => p.category === cat.slug).length;
                      const isSelected = collectionSlug === cat.slug;
                      return (
                        <button
                          key={cat.id || cat.slug}
                          type="button"
                          onClick={() => navigate('collection', cat.slug)}
                          className={`w-full px-3 py-2 text-xs font-bold rounded-xl transition-all flex items-center justify-between cursor-pointer ${
                            isSelected
                              ? 'bg-neutral-900 text-white shadow-xs'
                              : 'text-neutral-700 hover:bg-neutral-200/60'
                          }`}
                        >
                          <span>{cat.name}</span>
                          <span className="text-[10px] opacity-75 font-mono">{count}</span>
                        </button>
                      );
                    })}
                  </div>
                )}
              </div>
            )}

            {/* Size Section: Displayed directly in the box itself */}
            <div className="border border-neutral-200/90 rounded-2xl bg-neutral-50/50 overflow-hidden transition-all shadow-xs">
              <button
                type="button"
                onClick={() => setSizeExpanded(!sizeExpanded)}
                className="w-full px-4 py-3.5 flex items-center justify-between text-left cursor-pointer hover:bg-neutral-100/60 transition-colors"
              >
                <div className="flex items-center gap-2">
                  <span className="text-xs font-black text-neutral-800 uppercase tracking-wider">
                    Size
                  </span>
                  {selectedSize !== 'ALL' && (
                    <span className="text-[10px] font-bold text-red-600 bg-red-50 border border-red-200/60 px-2 py-0.5 rounded-full">
                      Size {selectedSize}
                    </span>
                  )}
                </div>
                <ChevronDown className={`w-4 h-4 text-neutral-500 transition-transform duration-200 ${sizeExpanded ? 'rotate-180' : ''}`} />
              </button>

              {sizeExpanded && (
                <div className="p-3.5 pt-0 border-t border-neutral-100">
                  <div className="grid grid-cols-3 gap-2 pt-2">
                    {['ALL', 'S', 'M', 'L', 'XL', '2XL'].map((size) => (
                      <button
                        key={size}
                        type="button"
                        onClick={() => setSelectedSize(size)}
                        className={`py-2 text-xs font-black rounded-xl border transition-all cursor-pointer ${
                          selectedSize === size
                            ? 'border-black bg-black text-white shadow-xs scale-[1.02]'
                            : 'border-neutral-200 bg-white text-neutral-700 hover:border-neutral-400'
                        }`}
                      >
                        {size === 'ALL' ? 'All Sizes' : size}
                      </button>
                    ))}
                  </div>
                </div>
              )}
            </div>

            {/* Price Range Section: Displayed directly in the box itself */}
            <div className="border border-neutral-200/90 rounded-2xl bg-neutral-50/50 overflow-hidden transition-all shadow-xs">
              <button
                type="button"
                onClick={() => setPriceExpanded(!priceExpanded)}
                className="w-full px-4 py-3.5 flex items-center justify-between text-left cursor-pointer hover:bg-neutral-100/60 transition-colors"
              >
                <div className="flex items-center gap-2">
                  <span className="text-xs font-black text-neutral-800 uppercase tracking-wider">
                    Price Range
                  </span>
                  {maxPrice < PRICE_CAP && (
                    <span className="text-[10px] font-bold text-red-600 bg-red-50 border border-red-200/60 px-2 py-0.5 rounded-full">
                      Under ₹{maxPrice}
                    </span>
                  )}
                </div>
                <ChevronDown className={`w-4 h-4 text-neutral-500 transition-transform duration-200 ${priceExpanded ? 'rotate-180' : ''}`} />
              </button>

              {priceExpanded && (
                <div className="p-4 pt-1 space-y-3 border-t border-neutral-100">
                  <div className="flex justify-between items-center text-xs font-bold pt-1">
                    <span className="text-neutral-500">Maximum Budget</span>
                    <span className="text-red-600 font-black text-sm">₹{maxPrice}</span>
                  </div>
                  <input
                    type="range"
                    min="199"
                    max={PRICE_CAP}
                    step="50"
                    value={maxPrice}
                    onChange={(e) => setMaxPrice(Number(e.target.value))}
                    className="w-full accent-black cursor-pointer"
                  />
                  <div className="flex justify-between text-[10px] text-neutral-400 font-bold">
                    <span>₹299</span>
                    <span>₹1,500</span>
                  </div>
                </div>
              )}
            </div>

            {/* Availability Section */}
            <div className="p-4 border border-neutral-200/90 rounded-2xl bg-neutral-50/50 shadow-xs">
              <label className="flex items-center justify-between cursor-pointer">
                <span className="text-xs font-black text-neutral-800 uppercase tracking-wider">
                  In Stock Only
                </span>
                <input
                  type="checkbox"
                  checked={inStockOnly}
                  onChange={(e) => setInStockOnly(e.target.checked)}
                  className="w-4 h-4 rounded text-black border-neutral-300 cursor-pointer accent-black"
                />
              </label>
            </div>
          </div>

          {/* Drawer Sticky Footer Actions */}
          <div className="p-5 border-t border-neutral-100 bg-neutral-50/90 backdrop-blur-xs flex gap-3 shrink-0">
            <button
              type="button"
              onClick={clearAllFilters}
              className="flex-1 py-3 text-xs font-black uppercase tracking-wider text-neutral-800 bg-white border border-neutral-200 hover:bg-neutral-100 rounded-full transition-all cursor-pointer"
            >
              Clear All
            </button>
            <button
              type="button"
              onClick={() => setDesktopFilterOpen(false)}
              className="flex-1 py-3 text-xs font-black uppercase tracking-wider text-white bg-black hover:bg-neutral-800 rounded-full shadow-md transition-all cursor-pointer active:scale-95"
            >
              View Results
            </button>
          </div>
        </div>
      </div>

      {/* Mobile Filter Bottom Sheet with Curvy Top (Preserved unchanged) */}
      {mobileFilterOpen && (
        <div className="fixed inset-0 z-50 flex items-end lg:hidden">
          <div
            className="fixed inset-0 bg-black/60 backdrop-blur-sm"
            onClick={() => setMobileFilterOpen(false)}
          />
          <div className="relative w-full bg-white rounded-t-3xl shadow-2xl p-6 z-10 space-y-5 max-h-[85vh] overflow-y-auto">
            <div className="flex items-center justify-between pb-3 border-b border-neutral-200">
              <h3 className="text-sm font-black uppercase tracking-tight text-neutral-900">
                Filter Products
              </h3>
              <button onClick={() => setMobileFilterOpen(false)} className="w-8 h-8 rounded-full bg-neutral-100 flex items-center justify-center cursor-pointer">
                <X className="w-4 h-4" />
              </button>
            </div>

            {/* Mobile Categories Filter */}
            {collections.length > 0 && (
              <div>
                <label className="text-xs font-black text-neutral-700 uppercase tracking-wider block mb-2">
                  Category
                </label>
                <div className="flex flex-wrap gap-2">
                  <button
                    onClick={() => {
                      navigate('collection', 'all');
                      setMobileFilterOpen(false);
                    }}
                    className={`px-3 py-1.5 text-xs font-bold rounded-full border ${
                      collectionSlug === 'all' || !collectionSlug
                        ? 'border-black bg-black text-white'
                        : 'border-neutral-200 bg-white text-neutral-800'
                    }`}
                  >
                    All Fits ({products.length})
                  </button>
                  {collections.map((cat) => (
                    <button
                      key={cat.id || cat.slug}
                      onClick={() => {
                        navigate('collection', cat.slug);
                        setMobileFilterOpen(false);
                      }}
                      className={`px-3 py-1.5 text-xs font-bold rounded-full border ${
                        collectionSlug === cat.slug
                          ? 'border-black bg-black text-white'
                          : 'border-neutral-200 bg-white text-neutral-800'
                      }`}
                    >
                      {cat.name} ({products.filter((p) => p.category === cat.slug).length})
                    </button>
                  ))}
                </div>
              </div>
            )}

            <div>
              <label className="text-xs font-black text-neutral-700 uppercase tracking-wider block mb-2">
                Size
              </label>
              <div className="grid grid-cols-3 gap-2">
                {['ALL', 'S', 'M', 'L', 'XL', '2XL'].map((size) => (
                  <button
                    key={size}
                    onClick={() => setSelectedSize(size)}
                    className={`py-2 text-xs font-black rounded-full border ${
                      selectedSize === size
                        ? 'border-black bg-black text-white'
                        : 'border-neutral-200 bg-white text-neutral-800'
                    }`}
                  >
                    {size}
                  </button>
                ))}
              </div>
            </div>

            <div>
              <div className="flex justify-between items-center text-xs font-bold mb-2">
                <span className="text-neutral-700 uppercase tracking-wider">Max Price</span>
                <span className="text-red-600 font-black">₹{maxPrice}</span>
              </div>
              <input
                type="range"
                min="199"
                max={PRICE_CAP}
                step="50"
                value={maxPrice}
                onChange={(e) => setMaxPrice(Number(e.target.value))}
                className="w-full accent-black"
              />
            </div>

            <div className="pt-2 flex gap-3">
              <button
                onClick={clearAllFilters}
                className="flex-1 py-3 text-xs font-black uppercase tracking-wider text-neutral-800 bg-neutral-100 rounded-full"
              >
                Clear
              </button>
              <button
                onClick={() => setMobileFilterOpen(false)}
                className="flex-1 py-3 text-xs font-black uppercase tracking-wider text-white bg-black rounded-full"
              >
                Apply Filters
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}

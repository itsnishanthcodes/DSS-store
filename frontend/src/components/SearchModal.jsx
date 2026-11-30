import React, { useState, useEffect, useRef } from 'react';
import { Search, X, ArrowRight, Tag, Star, Sparkles, Filter } from 'lucide-react';
import { useShop } from '../context/ShopContext';
import { API_BASE, thumbUrl, thumbFallback } from '../config/api';

export default function SearchModal() {
  const { isSearchOpen, setIsSearchOpen, products, collections, navigate } = useShop();
  const [query, setQuery] = useState('');
  const [serverResults, setServerResults] = useState(null);
  const [suggestions, setSuggestions] = useState([]);
  const [matchedCategories, setMatchedCategories] = useState([]);
  const [isSearching, setIsSearching] = useState(false);
  const inputRef = useRef(null);

  useEffect(() => {
    if (isSearchOpen) {
      setTimeout(() => inputRef.current?.focus(), 50);
    }
  }, [isSearchOpen]);

  useEffect(() => {
    const handleKeyDown = (e) => {
      if ((e.metaKey || e.ctrlKey) && e.key === 'k') {
        e.preventDefault();
        setIsSearchOpen(true);
      }
      if (e.key === 'Escape') {
        setIsSearchOpen(false);
      }
    };
    window.addEventListener('keydown', handleKeyDown);
    return () => window.removeEventListener('keydown', handleKeyDown);
  }, [setIsSearchOpen]);

  // Debounced Server-Side Trigram & Discovery Search
  useEffect(() => {
    const cleanQ = query.trim();
    if (!cleanQ) {
      setServerResults(null);
      setSuggestions([]);
      setMatchedCategories([]);
      return;
    }

    const timer = setTimeout(async () => {
      setIsSearching(true);
      try {
        const [searchRes, sugRes] = await Promise.all([
          fetch(`${API_BASE}/catalog/search?q=${encodeURIComponent(cleanQ)}&limit=8`),
          fetch(`${API_BASE}/catalog/search/suggestions?q=${encodeURIComponent(cleanQ)}`),
        ]);

        if (searchRes.ok) {
          const sData = await searchRes.json();
          setServerResults(sData);
        }
        if (sugRes.ok) {
          const sugData = await sugRes.json();
          setSuggestions(sugData.suggestions || []);
          setMatchedCategories(sugData.categories || []);
        }
      } catch (err) {
        console.warn('Server search fallback to client-side:', err.message);
      } finally {
        setIsSearching(false);
      }
    }, 180);

    return () => clearTimeout(timer);
  }, [query]);

  if (!isSearchOpen) return null;

  const rawTags = [
    ...collections.map((c) => c.name),
    ...Array.from(new Set(products.flatMap((p) => p.tags || []))),
  ];
  const trendingTags = rawTags.length > 0 ? rawTags.slice(0, 8) : ['Silk sarees', 'Kurtis', 'Veshti', 'Kids frocks', 'Kurta sets'];

  // Fallback to local catalog products if server hasn't answered
  const displayProducts = serverResults?.data || (query.trim()
    ? products.filter((p) => {
        const q = query.toLowerCase();
        return (
          p.title?.toLowerCase().includes(q) ||
          p.category?.toLowerCase().includes(q) ||
          p.tags?.some((t) => t.toLowerCase().includes(q))
        );
      }).slice(0, 8)
    : []);

  const isFallback = serverResults?.fallbackSuggestions || false;

  const handleSelectProduct = (handle) => {
    setIsSearchOpen(false);
    navigate('product', handle);
  };

  return (
    <div className="fixed inset-0 z-50 flex items-start justify-center pt-10 sm:pt-20 px-4">
      {/* Backdrop */}
      <div 
        className="fixed inset-0 bg-black/60 backdrop-blur-sm transition-opacity duration-300"
        onClick={() => setIsSearchOpen(false)}
      />

      {/* Modal Dialog with Curvy 3xl Edges */}
      <div className="relative w-full max-w-2xl bg-white rounded-3xl shadow-2xl overflow-hidden z-10 border border-neutral-200/90 transition-all duration-300">
        {/* Input Bar */}
        <div className="flex items-center px-5 py-4 border-b border-neutral-100 bg-neutral-50/50">
          <Search className="w-5 h-5 text-neutral-400 mr-3" />
          <input
            ref={inputRef}
            type="text"
            value={query}
            onChange={(e) => setQuery(e.target.value)}
            placeholder="Search sarees, kurtis, shirts, veshtis, frocks..."
            className="flex-1 text-xs sm:text-sm outline-hidden text-neutral-900 placeholder:text-neutral-400 font-semibold bg-transparent"
          />
          {query && (
            <button 
              onClick={() => setQuery('')}
              className="w-7 h-7 rounded-full bg-neutral-200/70 hover:bg-neutral-300 flex items-center justify-center text-neutral-500 mr-2 transition-colors cursor-pointer"
            >
              <X className="w-3.5 h-3.5" />
            </button>
          )}
          <button 
            onClick={() => setIsSearchOpen(false)}
            className="text-[11px] font-black text-neutral-500 hover:text-black px-2.5 py-1 bg-neutral-200/60 rounded-full cursor-pointer"
          >
            ESC
          </button>
        </div>

        {/* Content Area */}
        <div className="max-h-[65vh] overflow-y-auto p-5 space-y-4">
          {query.trim() === '' ? (
            <div>
              <p className="text-xs font-black uppercase tracking-wider text-neutral-400 mb-3 flex items-center gap-1.5">
                <Tag className="w-3.5 h-3.5 text-red-600" />
                <span>Trending Searches</span>
              </p>
              <div className="flex flex-wrap gap-2">
                {trendingTags.map((tag) => (
                  <button
                    key={tag}
                    onClick={() => setQuery(tag)}
                    className="px-4 py-1.5 text-xs font-bold text-neutral-700 bg-neutral-100 hover:bg-black hover:text-white rounded-full transition-all duration-200 cursor-pointer"
                  >
                    {tag}
                  </button>
                ))}
              </div>

              {/* Quick Picks with Curvy Tiles */}
              <div className="mt-7">
                <p className="text-xs font-black uppercase tracking-wider text-neutral-400 mb-3">
                  Popular Right Now
                </p>
                <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
                  {products.slice(0, 4).map((p) => (
                    <div
                      key={p.id}
                      onClick={() => handleSelectProduct(p.handle)}
                      className="flex items-center gap-3 p-2.5 rounded-2xl hover:bg-neutral-50 cursor-pointer transition-all duration-200 border border-neutral-100 hover:border-neutral-300 hover:shadow-sm"
                    >
                      <img
                        src={thumbUrl(p.cdnImage || p.images?.[0] || p.featuredImage)} onError={thumbFallback(p.cdnImage || p.images?.[0] || p.featuredImage)} loading="lazy" decoding="async"
                        alt={p.title}
                        className="w-13 h-15 object-cover rounded-xl bg-neutral-100 shadow-xs"
                      />
                      <div className="flex-1 min-w-0">
                        <p className="text-xs font-bold text-neutral-900 truncate">
                          {p.title}
                        </p>
                        <div className="flex items-center gap-2 mt-1">
                          <span className="text-xs font-black text-black">₹{p.price}</span>
                          {p.originalPrice > p.price && (
                            <span className="text-[10px] text-neutral-400 line-through">₹{p.originalPrice}</span>
                          )}
                        </div>
                      </div>
                    </div>
                  ))}
                </div>
              </div>
            </div>
          ) : (
            <div className="space-y-4">
              {/* Category Suggestions */}
              {matchedCategories.length > 0 && (
                <div className="flex items-center gap-2 overflow-x-auto pb-1">
                  <span className="text-[10px] font-black uppercase text-neutral-400 tracking-wider shrink-0">Categories:</span>
                  {matchedCategories.map((c) => (
                    <button
                      key={c.id || c.slug}
                      onClick={() => {
                        setIsSearchOpen(false);
                        navigate('collection', c.slug);
                      }}
                      className="px-3 py-1 bg-neutral-100 hover:bg-neutral-900 hover:text-white text-xs font-bold rounded-full transition-colors shrink-0 cursor-pointer"
                    >
                      {c.name}
                    </button>
                  ))}
                </div>
              )}

              {/* Zero-Results Fallback Banner */}
              {isFallback && (
                <div className="p-3 bg-neutral-50 rounded-2xl border border-neutral-200 text-xs text-neutral-600 flex items-center gap-2">
                  <Sparkles className="w-4 h-4 text-amber-500 shrink-0" />
                  <span>No exact match for "{query}". Explore our trending popular items:</span>
                </div>
              )}

              {/* Products list */}
              {displayProducts.length > 0 ? (
                <div className="space-y-2">
                  <div className="flex justify-between items-center text-xs font-bold text-neutral-400">
                    <span>{isFallback ? 'Recommended for you' : `Found ${serverResults?.totalMatches || displayProducts.length} items`}</span>
                    {isSearching && <span className="text-[10px] text-neutral-400 animate-pulse">Searching catalog...</span>}
                  </div>
                  {displayProducts.map((p) => (
                    <div
                      key={p.id}
                      onClick={() => handleSelectProduct(p.handle)}
                      className="flex items-center justify-between p-3 rounded-2xl hover:bg-neutral-50 cursor-pointer transition-all duration-200 border border-neutral-150 hover:border-neutral-300 hover:shadow-sm"
                    >
                      <div className="flex items-center gap-3.5 min-w-0">
                        <img
                          src={thumbUrl(p.cdnImage || p.images?.[0] || p.featuredImage)} onError={thumbFallback(p.cdnImage || p.images?.[0] || p.featuredImage)} loading="lazy" decoding="async"
                          alt={p.title}
                          className="w-14 h-16 object-cover rounded-xl bg-neutral-100 flex-shrink-0 shadow-xs"
                        />
                        <div className="min-w-0">
                          <p className="text-xs sm:text-sm font-bold text-neutral-900 truncate">
                            {p.title}
                          </p>
                          <div className="flex items-center gap-2 mt-1">
                            <span className="text-xs sm:text-sm font-black text-black">₹{p.price}</span>
                            {p.originalPrice > p.price && (
                              <span className="text-xs text-neutral-400 line-through">₹{p.originalPrice}</span>
                            )}
                            {p.discountPercentage > 0 && (
                              <span className="text-xs font-black text-red-600">({p.discountPercentage}% OFF)</span>
                            )}
                          </div>
                          {p.sku && (
                            <p className="text-[10px] font-mono text-neutral-400 mt-0.5">SKU: {p.sku}</p>
                          )}
                        </div>
                      </div>
                      <ArrowRight className="w-4 h-4 text-neutral-400 flex-shrink-0 ml-2" />
                    </div>
                  ))}
                </div>
              ) : (
                <div className="text-center py-12">
                  <p className="text-sm font-bold text-neutral-700">No products found for "{query}"</p>
                  <p className="text-xs text-neutral-400 mt-1">Try searching for "saree", "kurti" or "frock"</p>
                </div>
              )}
            </div>
          )}
        </div>
      </div>
    </div>
  );
}

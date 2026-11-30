import React, { useState, useEffect } from 'react';
import {
  Sparkles,
  Layers,
  Monitor,
  Smartphone,
  Download,
  Copy,
  Check,
  Eye,
  Filter,
  Grid,
  Image as ImageIcon,
  Search,
  ArrowRight,
  SlidersHorizontal,
  CheckCircle2,
  Maximize2,
  X,
  ExternalLink,
  Info,
  Plus,
  Upload,
  ChevronRight,
} from 'lucide-react';
import { API_BASE } from '../config/api';
import { buildUploadForm } from '../lib/imageUpload';

export default function BannerStudio({ onDeployHero, token: tokenProp, cmsSections = [] }) {
  const [bannersData, setBannersData] = useState([]);
  const [catalogAssets, setCatalogAssets] = useState([]);
  const [activeMainTab, setActiveMainTab] = useState('custom'); // 'custom' | 'banners' | 'assets'
  const [selectedCategory, setSelectedCategory] = useState('all');
  const [selectedAspect, setSelectedAspect] = useState('all');
  const [selectedTemplate, setSelectedTemplate] = useState('all');
  const [searchQuery, setSearchQuery] = useState('');

  // Custom Banner Designer state
  const [customBannerForm, setCustomBannerForm] = useState({
    title: '',
    eyebrow: 'ATELIER EDITIONS 2026',
    cta: 'EXPLORE COLLECTION',
    url: '/collection/all',
    desktopUrl: '',
    mobileUrl: '',
  });
  const [uploadingDesktop, setUploadingDesktop] = useState(false);
  const [uploadingMobile, setUploadingMobile] = useState(false);
  const [customPreviewDevice, setCustomPreviewDevice] = useState('desktop'); // 'desktop' | 'mobile'

  // Lightbox & Preview state
  const [previewBanner, setPreviewBanner] = useState(null);
  const [previewDevice, setPreviewDevice] = useState('desktop'); // 'desktop' | 'mobile'
  const [copiedUrl, setCopiedUrl] = useState(null);
  const [deployingId, setDeployingId] = useState(null);
  const [deployToast, setDeployToast] = useState(null);

  // Discover hero slider section and active hero banner URLs
  const heroSection = cmsSections?.find(
    (s) => s.section_type === 'hero_slider' || s.section_key === 'hero_slider'
  );
  const activeHeroUrls = new Set(
    (heroSection?.banners || []).map((b) => b.desktop_image_url)
  );

  // Load generated banners manifest and catalog assets
  useEffect(() => {
    fetch('/assets/banners/banners_manifest.json')
      .then((res) => (res.ok ? res.json() : Promise.reject('Failed to load')))
      .then((data) => {
        if (data && data.banners) {
          setBannersData(data.banners);
        }
      })
      .catch((err) => console.warn('Could not load banners manifest:', err));

    fetch('/assets/banners/catalog_assets.json')
      .then((res) => (res.ok ? res.json() : Promise.reject('Failed to load')))
      .then((data) => {
        if (data && data.assets) {
          setCatalogAssets(data.assets);
        }
      })
      .catch((err) => console.warn('Could not load catalog assets:', err));
  }, []);

  // Filter banners
  const filteredBanners = bannersData.filter((b) => {
    if (selectedCategory !== 'all' && b.category !== selectedCategory) return false;
    if (selectedAspect !== 'all' && b.aspect !== selectedAspect) return false;
    if (selectedTemplate !== 'all' && b.template !== selectedTemplate) return false;
    if (searchQuery.trim()) {
      const q = searchQuery.toLowerCase();
      const match =
        b.title?.toLowerCase().includes(q) ||
        b.eyebrow?.toLowerCase().includes(q) ||
        b.filename?.toLowerCase().includes(q) ||
        b.template?.toLowerCase().includes(q);
      if (!match) return false;
    }
    return true;
  });

  // Fallback helpers for banner title & eyebrow
  const getBannerTitle = (b) => {
    if (b?.title && b.title.trim()) return b.title;
    const clean = (b?.filename || '')
      .replace(/\.[^/.]+$/, '')
      .replace(/_\d+x\d+$/i, '')
      .replace(/_/g, ' ')
      .toUpperCase();
    return clean || 'EDITORIAL CAMPAIGN';
  };

  const getBannerEyebrow = (b) => {
    if (b?.eyebrow && b.eyebrow.trim()) return b.eyebrow;
    return 'ATELIER EDITIONS 2026';
  };

  const copyToClipboard = (text) => {
    navigator.clipboard.writeText(text);
    setCopiedUrl(text);
    setTimeout(() => setCopiedUrl(null), 2500);
  };

  const handleDeployToHero = async (banner) => {
    setDeployingId(banner.filename);
    try {
      const authToken = tokenProp || localStorage.getItem('dss_admin_token') || '';
      if (!authToken) {
        setDeployToast('Admin login required. Please sign in to the Admin Dashboard first.');
        setTimeout(() => setDeployToast(null), 4000);
        return;
      }

      const displayTitle = getBannerTitle(banner);
      const displayEyebrow = getBannerEyebrow(banner);

      // Determine hero section ID dynamically
      let sectionId = heroSection?.id;
      if (!sectionId) {
        try {
          const checkRes = await fetch(`${API_BASE}/cms/homepage`);
          if (checkRes.ok) {
            const checkData = await checkRes.json();
            const found = checkData?.sections?.find(
              (s) => s.section_type === 'hero_slider' || s.section_key === 'hero_slider'
            );
            if (found?.id) sectionId = found.id;
          }
        } catch { }
      }
      if (!sectionId) {
        sectionId = '12a8ea4c-6a70-4cb5-9483-0f9e04c7aede';
      }

      const desktopUrl = banner.url;
      const mobileUrl = banner.url.includes('/hero/')
        ? banner.url.replace('/hero/', '/mobile/').replace('_16x9.webp', '_4x5.webp')
        : banner.url;

      // Check if this banner already exists in hero section
      const existingBanner = heroSection?.banners?.find(
        (b) => b.desktop_image_url === desktopUrl || b.desktop_image_url === banner.url
      );

      let res;
      if (existingBanner) {
        // Already exists: ensure it's active and moved to front
        res = await fetch(`${API_BASE}/admin/cms/banners/${existingBanner.id}`, {
          method: 'PUT',
          headers: {
            'Content-Type': 'application/json',
            Authorization: `Bearer ${authToken}`,
          },
          body: JSON.stringify({
            title: displayTitle,
            subtitle: displayEyebrow,
            highlight_text: displayEyebrow,
            desktop_image_url: desktopUrl,
            mobile_image_url: mobileUrl,
            is_active: true,
            sort_order: 1,
          }),
        });
      } else {
        // Create new banner under hero section
        res = await fetch(`${API_BASE}/admin/cms/banners`, {
          method: 'POST',
          headers: {
            'Content-Type': 'application/json',
            Authorization: `Bearer ${authToken}`,
          },
          body: JSON.stringify({
            section_id: sectionId,
            title: displayTitle,
            subtitle: displayEyebrow,
            highlight_text: displayEyebrow,
            description: 'Engineered with 240+ GSM bio-washed combed cotton with modern relaxed silhouette.',
            cta_text: banner.cta || 'EXPLORE COLLECTION',
            cta_url: '/collection/all',
            desktop_image_url: desktopUrl,
            mobile_image_url: mobileUrl,
            bg_gradient: 'from-neutral-950 via-neutral-900 to-neutral-950',
            sort_order: 1,
            is_active: true,
          }),
        });
      }

      if (res.ok) {
        setDeployToast(`Deployed "${displayTitle}" directly to storefront Hero Slides!`);
        setTimeout(() => setDeployToast(null), 4000);
        if (onDeployHero) onDeployHero();
      } else {
        const errData = await res.json().catch(() => ({}));
        throw new Error(errData.message || `HTTP ${res.status}: Failed to deploy banner`);
      }
    } catch (err) {
      console.error('Failed to deploy banner to hero:', err);
      setDeployToast(`Failed to deploy: ${err.message}`);
      setTimeout(() => setDeployToast(null), 4500);
    } finally {
      setDeployingId(null);
    }
  };

  const handleUploadCustomImage = async (file, type) => {
    if (!file) return;
    const isDesk = type === 'desktop';
    if (isDesk) setUploadingDesktop(true);
    else setUploadingMobile(true);

    try {
      const authToken = tokenProp || localStorage.getItem('dss_admin_token') || '';
      const formData = await buildUploadForm(file, 'banners');

      const res = await fetch(`${API_BASE}/admin/upload`, {
        method: 'POST',
        headers: { Authorization: `Bearer ${authToken}` },
        body: formData,
      });

      if (!res.ok) throw new Error((await res.json().catch(() => ({})))?.message || 'Upload failed');
      const data = await res.json();
      if (data.url) {
        setCustomBannerForm((prev) => ({
          ...prev,
          [isDesk ? 'desktopUrl' : 'mobileUrl']: data.url,
        }));
        setDeployToast(`✓ Uploaded ${isDesk ? 'Laptop' : 'Mobile'} image successfully!`);
        setTimeout(() => setDeployToast(null), 3000);
      }
    } catch (err) {
      console.error(err);
      setDeployToast(`Upload failed: ${err.message}`);
      setTimeout(() => setDeployToast(null), 3500);
    } finally {
      if (isDesk) setUploadingDesktop(false);
      else setUploadingMobile(false);
    }
  };

  const handleDeployCustomBanner = async (e) => {
    e.preventDefault();
    if (!customBannerForm.desktopUrl) {
      setDeployToast('Please upload or specify a Laptop / Desktop banner image.');
      setTimeout(() => setDeployToast(null), 3000);
      return;
    }
    await handleDeployToHero({
      title: customBannerForm.title || 'ARCHITECTURAL DRAPE & FORM',
      eyebrow: customBannerForm.eyebrow || 'ATELIER EDITIONS 2026',
      cta: customBannerForm.cta || 'EXPLORE COLLECTION',
      url: customBannerForm.desktopUrl,
      mobile_url: customBannerForm.mobileUrl || customBannerForm.desktopUrl,
      filename: `custom_banner_${Date.now()}`,
    });
  };

  const handleSelectCatalogAsset = (asset, e) => {
    if (e) e.stopPropagation();
    const fullImgUrl = `/images/${asset.filename}`;
    setCustomBannerForm((prev) => ({
      ...prev,
      desktopUrl: fullImgUrl,
      mobileUrl: fullImgUrl,
    }));
    setDeployToast(`✓ Selected catalog photo #${asset.index} (${asset.category?.replace('_', ' ') || 'collection'})`);
    setTimeout(() => {
      const previewBox = document.getElementById('custom-banner-preview-box');
      if (previewBox) {
        previewBox.scrollIntoView({ behavior: 'smooth', block: 'center' });
      }
    }, 100);
    setTimeout(() => setDeployToast(null), 3500);
  };

  const categories = [
    { id: 'all', label: 'All Banners', count: bannersData.length },
    { id: 'hero', label: 'Hero Sliders', count: bannersData.filter((b) => b.category === 'hero').length },
    { id: 'mobile', label: 'Mobile (4:5)', count: bannersData.filter((b) => b.category === 'mobile').length },
    { id: 'campaigns', label: 'Campaigns', count: bannersData.filter((b) => b.category === 'campaigns').length },
    { id: 'collections', label: 'Collections', count: bannersData.filter((b) => b.category === 'collections').length },
    { id: 'promotions', label: 'Promotions', count: bannersData.filter((b) => b.category === 'promotions').length },
  ];

  const aspectRatios = [
    { id: 'all', label: 'All Ratios' },
    { id: '16x9', label: '16:9 Landscape' },
    { id: '21x9', label: '21:9 Ultrawide' },
    { id: '3:1', label: '3:1 Panorama' },
    { id: '2:1', label: '2:1 Editorial' },
    { id: '4:3', label: '4:3 Standard' },
    { id: '4x5', label: '4:5 Mobile Frame' },
  ];

  const templates = [
    { id: 'all', label: 'All Templates' },
    { id: 'editorial_campaign', label: 'Editorial Campaign' },
    { id: 'streetwear_poster', label: 'Festive Poster' },
    { id: 'floating_composition', label: 'Floating Composition' },
    { id: 'minimal_campaign', label: 'Minimal Product' },
    { id: 'collection_showcase', label: 'Collection Showcase' },
    { id: 'promotional_lookbook', label: 'Promotional Lookbook' },
  ];

  return (
    <div className="space-y-6">
      {/* Toast Notification */}
      {deployToast && (
        <div className="fixed bottom-6 right-6 z-50 bg-neutral-900 border border-amber-500/40 text-white px-5 py-3 rounded-2xl text-xs font-bold shadow-2xl flex items-center gap-2.5 animate-slideUp">
          <CheckCircle2 className="w-4 h-4 text-amber-400 shrink-0" />
          <span>{deployToast}</span>
        </div>
      )}

      {/* Header Banner */}
      <div className="relative overflow-hidden rounded-3xl bg-neutral-900 border border-neutral-800 p-6 sm:p-8">
        <div className="absolute top-0 right-0 w-96 h-96 bg-amber-500/10 rounded-full blur-3xl pointer-events-none" />
        <div className="relative z-10 flex flex-col md:flex-row md:items-center justify-between gap-6">
          <div className="space-y-2">
            <div className="inline-flex items-center gap-2 px-3 py-1 rounded-full bg-amber-400/10 border border-amber-400/30 text-amber-300 text-[10px] font-black uppercase tracking-widest font-display">
              <Sparkles className="w-3.5 h-3.5" />
              <span>Programmatic Fashion Banner Studio</span>
            </div>
            <h1 className="text-2xl sm:text-3xl font-black text-white uppercase tracking-tight font-display">
              Fashion Campaign Studio
            </h1>
            <p className="text-xs sm:text-sm text-neutral-400 max-w-2xl leading-relaxed">
              Dynamic image-processing studio generating high-end editorial campaign banners from existing catalog apparel photography. Pure fashion editorial aesthetic with zero offer terms and authentic garment drape.
            </p>
          </div>

          <div className="flex items-center gap-3">
            <div className="flex p-1 bg-black/60 border border-neutral-800 rounded-2xl">
              <button
                onClick={() => setActiveMainTab('custom')}
                className={`px-4 py-2 rounded-xl text-xs font-bold transition-all cursor-pointer flex items-center gap-2 ${activeMainTab === 'custom'
                  ? 'bg-amber-400 text-black font-black shadow-md'
                  : 'text-neutral-400 hover:text-white'
                  }`}
              >
                <Plus className="w-4 h-4" />
                <span>Design Custom Banner</span>
              </button>
              <button
                onClick={() => setActiveMainTab('banners')}
                className={`px-4 py-2 rounded-xl text-xs font-bold transition-all cursor-pointer flex items-center gap-2 ${activeMainTab === 'banners'
                  ? 'bg-amber-400 text-black font-black shadow-md'
                  : 'text-neutral-400 hover:text-white'
                  }`}
              >
                <Layers className="w-4 h-4" />
                <span>Generated Banners ({bannersData.length})</span>
              </button>
              <button
                onClick={() => setActiveMainTab('assets')}
                className={`px-4 py-2 rounded-xl text-xs font-bold transition-all cursor-pointer flex items-center gap-2 ${activeMainTab === 'assets'
                  ? 'bg-amber-400 text-black font-black shadow-md'
                  : 'text-neutral-400 hover:text-white'
                  }`}
              >
                <ImageIcon className="w-4 h-4" />
                <span>Catalog Assets ({catalogAssets.length})</span>
              </button>
            </div>
          </div>
        </div>
      </div>

      {/* Main Tab Content */}
      {activeMainTab === 'banners' && (
        <div className="space-y-5">
          {/* Filter Bar */}
          <div className="bg-neutral-900 border border-neutral-800 rounded-2xl p-4 space-y-4">
            <div className="flex flex-col sm:flex-row items-center justify-between gap-3">
              {/* Category Pills */}
              <div className="flex items-center gap-1.5 overflow-x-auto no-scrollbar w-full sm:w-auto pb-1 sm:pb-0">
                {categories.map((c) => (
                  <button
                    key={c.id}
                    onClick={() => setSelectedCategory(c.id)}
                    className={`px-3 py-1.5 rounded-xl text-xs font-bold whitespace-nowrap transition-all cursor-pointer ${selectedCategory === c.id
                      ? 'bg-white text-black font-black shadow-sm'
                      : 'bg-neutral-800/60 text-neutral-400 hover:text-white hover:bg-neutral-800'
                      }`}
                  >
                    <span>{c.label}</span>
                    <span className="ml-1.5 text-[10px] opacity-70">({c.count})</span>
                  </button>
                ))}
              </div>

              {/* Search Box */}
              <div className="relative w-full sm:w-64">
                <Search className="w-4 h-4 absolute left-3 top-1/2 -translate-y-1/2 text-neutral-500" />
                <input
                  type="text"
                  placeholder="Search banners..."
                  value={searchQuery}
                  onChange={(e) => setSearchQuery(e.target.value)}
                  className="w-full bg-neutral-950 border border-neutral-800 rounded-xl pl-9 pr-3 py-1.5 text-xs text-white placeholder-neutral-500 focus:outline-hidden focus:border-neutral-600"
                />
              </div>
            </div>

            {/* Sub-Filters: Aspect Ratio and Template */}
            <div className="flex flex-wrap items-center gap-3 pt-2 border-t border-neutral-800/60">
              <div className="flex items-center gap-2 text-xs text-neutral-400 font-medium">
                <SlidersHorizontal className="w-3.5 h-3.5 text-neutral-500" />
                <span>Aspect:</span>
                <select
                  value={selectedAspect}
                  onChange={(e) => setSelectedAspect(e.target.value)}
                  className="bg-neutral-950 border border-neutral-800 rounded-lg px-2.5 py-1 text-xs text-white focus:outline-hidden"
                >
                  {aspectRatios.map((a) => (
                    <option key={a.id} value={a.id}>
                      {a.label}
                    </option>
                  ))}
                </select>
              </div>

              <div className="flex items-center gap-2 text-xs text-neutral-400 font-medium">
                <span>Template Style:</span>
                <select
                  value={selectedTemplate}
                  onChange={(e) => setSelectedTemplate(e.target.value)}
                  className="bg-neutral-950 border border-neutral-800 rounded-lg px-2.5 py-1 text-xs text-white focus:outline-hidden"
                >
                  {templates.map((t) => (
                    <option key={t.id} value={t.id}>
                      {t.label}
                    </option>
                  ))}
                </select>
              </div>

              <div className="ml-auto text-xs text-neutral-500">
                Showing <strong className="text-white">{filteredBanners.length}</strong> of{' '}
                {bannersData.length} generated banners
              </div>
            </div>
          </div>

          {/* Banners Grid */}
          <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-6">
            {filteredBanners.map((banner) => (
              <div
                key={banner.filename}
                className="group bg-neutral-900 border border-neutral-800 rounded-2xl overflow-hidden hover:border-neutral-700 transition-all duration-300 flex flex-col"
              >
                {/* Banner Thumbnail Frame */}
                <div
                  onClick={() => {
                    setPreviewBanner(banner);
                    setPreviewDevice(banner.aspect === '4x5' ? 'mobile' : 'desktop');
                  }}
                  className="relative aspect-16/10 bg-neutral-950 overflow-hidden cursor-pointer flex items-center justify-center p-2"
                >
                  <img
                    src={banner.url}
                    alt={banner.title}
                    className="w-full h-full object-contain rounded-lg transition-transform duration-500 group-hover:scale-102"
                    loading="lazy"
                  />
                  {/* Aspect Ratio Badge */}
                  <span className="absolute top-3 left-3 px-2 py-0.5 rounded-md text-[10px] font-black uppercase tracking-wider bg-black/80 text-white border border-neutral-700 backdrop-blur-md">
                    {banner.aspect} • {banner.dimensions}
                  </span>

                  {/* Template Badge */}
                  <span className="absolute top-3 right-3 px-2 py-0.5 rounded-md text-[10px] font-bold capitalize bg-amber-400/90 text-black backdrop-blur-md">
                    {banner.template?.replace('_', ' ')}
                  </span>

                  {/* Hover Inspect Overlay */}
                  <div className="absolute inset-0 bg-black/40 opacity-0 group-hover:opacity-100 transition-opacity flex items-center justify-center gap-2">
                    <span className="px-3.5 py-2 rounded-full bg-white text-black text-xs font-black uppercase tracking-wider flex items-center gap-1.5 shadow-lg">
                      <Maximize2 className="w-3.5 h-3.5" />
                      <span>Inspect</span>
                    </span>
                  </div>
                </div>

                {/* Banner Info & Action Bar */}
                <div className="p-4 flex-1 flex flex-col justify-between space-y-3">
                  <div>
                    <span className="text-[10px] font-black uppercase tracking-wider text-amber-400 font-display">
                      {getBannerEyebrow(banner)}
                    </span>
                    <h3 className="text-sm font-black text-white uppercase tracking-tight font-display mt-0.5 line-clamp-1">
                      {getBannerTitle(banner)}
                    </h3>
                    <p className="text-[11px] text-neutral-400 mt-1 font-mono truncate">
                      {banner.url}
                    </p>
                  </div>

                  <div className="pt-2 border-t border-neutral-800 flex items-center justify-between gap-2">
                    <div className="flex items-center gap-1">
                      <button
                        onClick={() => copyToClipboard(banner.url)}
                        className="p-2 rounded-lg bg-neutral-800 hover:bg-neutral-700 text-neutral-300 hover:text-white transition-colors cursor-pointer"
                        title="Copy Image URL"
                      >
                        {copiedUrl === banner.url ? (
                          <Check className="w-3.5 h-3.5 text-emerald-400" />
                        ) : (
                          <Copy className="w-3.5 h-3.5" />
                        )}
                      </button>
                      <a
                        href={banner.url}
                        download={banner.filename}
                        className="p-2 rounded-lg bg-neutral-800 hover:bg-neutral-700 text-neutral-300 hover:text-white transition-colors cursor-pointer"
                        title="Download WebP"
                      >
                        <Download className="w-3.5 h-3.5" />
                      </a>
                    </div>

                    <button
                      onClick={() => handleDeployToHero(banner)}
                      disabled={deployingId === banner.filename}
                      className={`px-3 py-1.5 rounded-xl text-xs font-black uppercase tracking-wider flex items-center gap-1.5 transition-all cursor-pointer disabled:opacity-50 ${activeHeroUrls.has(banner.url)
                        ? 'bg-amber-400 hover:bg-amber-300 text-black shadow-xs'
                        : 'bg-white hover:bg-neutral-100 text-black'
                        }`}
                    >
                      <Sparkles className="w-3 h-3 text-black" />
                      <span>
                        {deployingId === banner.filename
                          ? 'Deploying...'
                          : activeHeroUrls.has(banner.url)
                            ? 'Active on Hero'
                            : 'Set as Hero'}
                      </span>
                    </button>
                  </div>
                </div>
              </div>
            ))}
          </div>
        </div>
      )}

      {/* Standalone Catalog Assets Tab */}
      {activeMainTab === 'assets' && (
        <div className="space-y-5">
          <div className="bg-neutral-900 border border-neutral-800 rounded-2xl p-4 flex flex-col sm:flex-row sm:items-center justify-between gap-3">
            <div>
              <h2 className="text-base font-black text-white uppercase tracking-tight font-display">
                Catalog Photographic Assets ({catalogAssets.length} Photographs)
              </h2>
              <p className="text-xs text-neutral-400 mt-0.5">
                Indexed directly from the local photography archive. Standout flagship models are automatically prioritized for campaign compositions.
              </p>
            </div>
            <div className="flex items-center gap-2">
              <span className="px-3 py-1 rounded-full bg-emerald-500/10 border border-emerald-500/30 text-emerald-400 text-xs font-bold">
                ✦ 4 Flagship Hero Selections
              </span>
            </div>
          </div>

          <div className="grid grid-cols-2 sm:grid-cols-3 md:grid-cols-4 lg:grid-cols-6 gap-4">
            {catalogAssets.map((asset, idx) => {
              const thumbUrl = `/assets/catalog_preview/thumb_${String(asset.index).padStart(2, '0')}.webp`;
              const isFlagship = [6, 10, 35, 39].includes(asset.index);

              return (
                <div
                  key={asset.id}
                  className={`group bg-neutral-900 rounded-2xl overflow-hidden border transition-all ${isFlagship ? 'border-amber-400/80 ring-1 ring-amber-400/40 shadow-lg' : 'border-neutral-800'
                    }`}
                >
                  <div className="relative aspect-3/4 bg-neutral-950 overflow-hidden">
                    <img
                      src={thumbUrl}
                      alt={asset.category}
                      className="w-full h-full object-cover group-hover:scale-105 transition-transform duration-500"
                      loading="lazy"
                    />
                    {isFlagship && (
                      <span className="absolute top-2 left-2 px-2 py-0.5 rounded-full text-[9px] font-black uppercase tracking-wider bg-amber-400 text-black shadow-md">
                        Flagship
                      </span>
                    )}
                    <span className="absolute bottom-2 right-2 px-1.5 py-0.5 rounded-md text-[9px] font-mono bg-black/80 text-neutral-300">
                      #{asset.index}
                    </span>
                  </div>
                  <div className="p-3">
                    <span className="text-[10px] font-bold text-neutral-400 uppercase tracking-wider block truncate">
                      {asset.category?.replace('_', ' ')}
                    </span>
                    <p className="text-[11px] font-mono text-neutral-500 mt-0.5">
                      {asset.width}×{asset.height}
                    </p>
                  </div>
                </div>
              );
            })}
          </div>
        </div>
      )}

      {/* 3. Custom Banner Designer & Uploader View */}
      {activeMainTab === 'custom' && (
        <div className="space-y-8">
          <div className="bg-neutral-900 border border-neutral-800 rounded-3xl p-6 sm:p-8 space-y-6">
            <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4 pb-4 border-b border-neutral-800">
              <div>
                <div className="inline-flex items-center gap-1.5 px-3 py-1 rounded-full bg-amber-400/10 border border-amber-400/30 text-amber-300 text-[10px] font-black uppercase tracking-widest font-display">
                  <Sparkles className="w-3.5 h-3.5" />
                  <span>Responsive Campaign Studio</span>
                </div>
                <h2 className="text-xl sm:text-2xl font-black text-white uppercase tracking-tight font-display mt-1">
                  Design & Upload Custom Hero Banner
                </h2>
                <p className="text-xs text-neutral-400 mt-1 max-w-2xl">
                  Upload custom aspect ratios tailored for laptop screens (16:9 or 21:9) and mobile viewports (4:5). Configure bespoke typography and deploy immediately as a storefront slide.
                </p>
              </div>

              <div className="flex items-center gap-2">
                <span className="text-xs font-bold text-neutral-400">Preview Device:</span>
                <div className="flex p-0.5 bg-black border border-neutral-800 rounded-xl">
                  <button
                    type="button"
                    onClick={() => setCustomPreviewDevice('desktop')}
                    className={`px-3 py-1.5 rounded-lg text-xs font-bold transition-all flex items-center gap-1.5 cursor-pointer ${customPreviewDevice === 'desktop' ? 'bg-amber-400 text-black font-black' : 'text-neutral-400 hover:text-white'
                      }`}
                  >
                    <Monitor className="w-3.5 h-3.5" />
                    <span>Laptop (16:9)</span>
                  </button>
                  <button
                    type="button"
                    onClick={() => setCustomPreviewDevice('mobile')}
                    className={`px-3 py-1.5 rounded-lg text-xs font-bold transition-all flex items-center gap-1.5 cursor-pointer ${customPreviewDevice === 'mobile' ? 'bg-amber-400 text-black font-black' : 'text-neutral-400 hover:text-white'
                      }`}
                  >
                    <Smartphone className="w-3.5 h-3.5" />
                    <span>Mobile (4:5)</span>
                  </button>
                </div>
              </div>
            </div>

            <form onSubmit={handleDeployCustomBanner} className="space-y-6">
              {/* Form Fields Grid */}
              <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
                {/* Left Column: Typography & Button Actions */}
                <div className="space-y-4">
                  <div>
                    <label className="text-xs font-bold text-neutral-300">Slide Headline *</label>
                    <input
                      type="text"
                      required
                      placeholder="e.g. ARCHITECTURAL DRAPE & FORM"
                      value={customBannerForm.title}
                      onChange={(e) => setCustomBannerForm({ ...customBannerForm, title: e.target.value })}
                      className="mt-1 w-full px-4 py-2.5 bg-neutral-950 border border-neutral-800 rounded-xl text-xs font-bold text-white focus:outline-hidden focus:border-amber-400"
                    />
                  </div>

                  <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                    <div>
                      <label className="text-xs font-bold text-neutral-300">Highlight Pill Badge</label>
                      <input
                        type="text"
                        placeholder="e.g. ATELIER EDITIONS 2026"
                        value={customBannerForm.eyebrow}
                        onChange={(e) => setCustomBannerForm({ ...customBannerForm, eyebrow: e.target.value })}
                        className="mt-1 w-full px-4 py-2.5 bg-neutral-950 border border-neutral-800 rounded-xl text-xs text-white focus:outline-hidden focus:border-amber-400"
                      />
                    </div>
                    <div>
                      <label className="text-xs font-bold text-neutral-300">Button CTA Label</label>
                      <input
                        type="text"
                        placeholder="e.g. EXPLORE COLLECTION"
                        value={customBannerForm.cta}
                        onChange={(e) => setCustomBannerForm({ ...customBannerForm, cta: e.target.value })}
                        className="mt-1 w-full px-4 py-2.5 bg-neutral-950 border border-neutral-800 rounded-xl text-xs font-bold text-white focus:outline-hidden focus:border-amber-400"
                      />
                    </div>
                  </div>

                  <div>
                    <label className="text-xs font-bold text-neutral-300">Button Click Destination</label>
                    <input
                      type="text"
                      placeholder="e.g. /collection/all or /product/polo-t-shirts"
                      value={customBannerForm.url}
                      onChange={(e) => setCustomBannerForm({ ...customBannerForm, url: e.target.value })}
                      className="mt-1 w-full px-4 py-2.5 bg-neutral-950 border border-neutral-800 rounded-xl text-xs text-white focus:outline-hidden focus:border-amber-400"
                    />
                  </div>

                </div>

                {/* Right Column: Dual Responsive Uploaders (Laptop & Mobile) */}
                <div className="space-y-4">
                  {/* Laptop Banner (16:9 / 21:9) */}
                  <div className="p-4 bg-neutral-950 border border-neutral-800 rounded-2xl space-y-2">
                    <div className="flex items-center justify-between">
                      <label className="text-xs font-black text-white flex items-center gap-1.5">
                        <Monitor className="w-3.5 h-3.5 text-amber-400" />
                        <span>Laptop / Desktop Banner (16:9 or 21:9 Landscape) *</span>
                      </label>
                      <span className="text-[9px] font-bold uppercase tracking-wider bg-neutral-800 text-neutral-400 px-2 py-0.5 rounded-sm">
                        1920x1080
                      </span>
                    </div>
                    <div className="flex gap-2">
                      <input
                        type="text"
                        required
                        placeholder="Image URL or upload from your laptop..."
                        value={customBannerForm.desktopUrl}
                        onChange={(e) => setCustomBannerForm({ ...customBannerForm, desktopUrl: e.target.value })}
                        className="flex-1 px-3 py-2 text-xs bg-neutral-900 border border-neutral-800 rounded-xl text-white focus:outline-hidden focus:border-amber-400"
                      />
                      <label className="cursor-pointer px-4 py-2 bg-amber-400 hover:bg-amber-300 text-black rounded-xl text-xs font-black transition-all shrink-0 flex items-center gap-1.5 shadow-md">
                        <Upload className="w-3.5 h-3.5" />
                        <span>{uploadingDesktop ? 'Uploading...' : 'Upload'}</span>
                        <input
                          type="file"
                          accept="image/*"
                          className="hidden"
                          disabled={uploadingDesktop}
                          onChange={(e) => e.target.files?.[0] && handleUploadCustomImage(e.target.files[0], 'desktop')}
                        />
                      </label>
                    </div>
                    {customBannerForm.desktopUrl && (
                      <div className="relative aspect-16/9 rounded-xl overflow-hidden bg-black border border-neutral-800">
                        <img loading="lazy" decoding="async"
                          src={customBannerForm.desktopUrl}
                          alt="Desktop Preview"
                          className="w-full h-full object-cover"
                          onError={(e) => {
                            e.currentTarget.onerror = null;
                            const found = catalogAssets.find(a => customBannerForm.desktopUrl?.includes(a.filename));
                            if (found) {
                              e.currentTarget.src = `/assets/catalog_preview/thumb_${String(found.index).padStart(2, '0')}.webp`;
                            }
                          }}
                        />
                      </div>
                    )}
                  </div>

                  {/* Mobile Banner (4:5) */}
                  <div className="p-4 bg-neutral-950 border border-neutral-800 rounded-2xl space-y-2">
                    <div className="flex items-center justify-between">
                      <label className="text-xs font-black text-white flex items-center gap-1.5">
                        <Smartphone className="w-3.5 h-3.5 text-amber-400" />
                        <span>Mobile Phone Banner (4:5 Portrait Frame)</span>
                      </label>
                      <span className="text-[9px] font-bold uppercase tracking-wider bg-neutral-800 text-neutral-400 px-2 py-0.5 rounded-sm">
                        1080x1350
                      </span>
                    </div>
                    <div className="flex gap-2">
                      <input
                        type="text"
                        placeholder="Image URL or upload 4:5 mobile file..."
                        value={customBannerForm.mobileUrl}
                        onChange={(e) => setCustomBannerForm({ ...customBannerForm, mobileUrl: e.target.value })}
                        className="flex-1 px-3 py-2 text-xs bg-neutral-900 border border-neutral-800 rounded-xl text-white focus:outline-hidden focus:border-amber-400"
                      />
                      <label className="cursor-pointer px-4 py-2 bg-amber-400 hover:bg-amber-300 text-black rounded-xl text-xs font-black transition-all shrink-0 flex items-center gap-1.5 shadow-md">
                        <Upload className="w-3.5 h-3.5" />
                        <span>{uploadingMobile ? 'Uploading...' : 'Upload'}</span>
                        <input
                          type="file"
                          accept="image/*"
                          className="hidden"
                          disabled={uploadingMobile}
                          onChange={(e) => e.target.files?.[0] && handleUploadCustomImage(e.target.files[0], 'mobile')}
                        />
                      </label>
                    </div>
                    {customBannerForm.mobileUrl ? (
                      <div className="relative h-28 aspect-4/5 rounded-xl overflow-hidden bg-black border border-neutral-800 mx-auto">
                        <img loading="lazy" decoding="async"
                          src={customBannerForm.mobileUrl}
                          alt="Mobile Preview"
                          className="w-full h-full object-cover"
                          onError={(e) => {
                            e.currentTarget.onerror = null;
                            const found = catalogAssets.find(a => customBannerForm.mobileUrl?.includes(a.filename));
                            if (found) {
                              e.currentTarget.src = `/assets/catalog_preview/thumb_${String(found.index).padStart(2, '0')}.webp`;
                            }
                          }}
                        />
                      </div>
                    ) : (
                      <p className="text-[10px] text-neutral-500 italic">
                        Optional: if left blank, your laptop banner will automatically adapt on mobile phones.
                      </p>
                    )}
                  </div>
                </div>
              </div>

              {/* Live Interactive Responsive Preview Card */}
              <div id="custom-banner-preview-box" className="p-4 bg-neutral-950 border border-neutral-800 rounded-2xl space-y-3">
                <div className="flex items-center justify-between">
                  <span className="text-xs font-black uppercase tracking-wider text-white flex items-center gap-2">
                    <Eye className="w-4 h-4 text-amber-400" />
                    <span>Live Preview: {customPreviewDevice === 'desktop' ? 'Laptop 16:9 Viewport' : 'Mobile 4:5 Viewport'}</span>
                  </span>
                  <span className="text-[10px] text-neutral-400">Renders identically on live storefront</span>
                </div>

                {!customBannerForm.desktopUrl && !customBannerForm.mobileUrl ? (
                  <div className="w-full aspect-16/9 max-h-[260px] rounded-2xl border-2 border-dashed border-neutral-800 bg-neutral-900/40 flex flex-col items-center justify-center p-6 text-center space-y-2">
                    <ImageIcon className="w-10 h-10 text-neutral-600 animate-pulse" />
                    <p className="text-sm font-bold text-neutral-300">No Image Selected Yet</p>
                    <p className="text-xs text-neutral-500 max-w-sm">
                      Click <strong>"Use Image"</strong> on any photograph in the catalog library below, or upload custom images above to view the live responsive preview here.
                    </p>
                  </div>
                ) : customPreviewDevice === 'desktop' ? (
                  <div className="relative w-full aspect-16/9 max-h-[360px] rounded-2xl overflow-hidden bg-black border border-neutral-800 shadow-2xl">
                    <img loading="lazy" decoding="async"
                      src={customBannerForm.desktopUrl}
                      alt="Desktop Banner"
                      className="w-full h-full object-cover"
                      onError={(e) => {
                        e.currentTarget.onerror = null;
                        const found = catalogAssets.find(a => customBannerForm.desktopUrl?.includes(a.filename));
                        if (found) {
                          e.currentTarget.src = `/assets/catalog_preview/thumb_${String(found.index).padStart(2, '0')}.webp`;
                        }
                      }}
                    />
                    <div className="absolute inset-0 bg-gradient-to-t from-black/80 via-black/20 to-transparent pointer-events-none" />
                    <div className="absolute bottom-6 left-6 right-6 flex items-end justify-between">
                      <div className="space-y-1.5 text-white">
                        {customBannerForm.eyebrow && (
                          <span className="inline-block px-2.5 py-0.5 rounded-full text-[9px] font-black bg-amber-400 text-black uppercase tracking-wider font-display">
                            {customBannerForm.eyebrow}
                          </span>
                        )}
                        <h3 className="text-xl sm:text-2xl font-black uppercase tracking-tight font-display">
                          {customBannerForm.title || 'ARCHITECTURAL DRAPE & FORM'}
                        </h3>
                      </div>
                      <span className="px-5 py-2 rounded-full bg-white text-black text-xs font-black uppercase tracking-wider shadow-lg">
                        {customBannerForm.cta || 'EXPLORE COLLECTION'}
                      </span>
                    </div>
                  </div>
                ) : (
                  <div className="relative w-64 aspect-4/5 rounded-[2rem] overflow-hidden bg-black border-4 border-neutral-800 shadow-2xl mx-auto">
                    <img loading="lazy" decoding="async"
                      src={customBannerForm.mobileUrl || customBannerForm.desktopUrl}
                      alt="Mobile Banner"
                      className="w-full h-full object-cover"
                      onError={(e) => {
                        e.currentTarget.onerror = null;
                        const targetUrl = customBannerForm.mobileUrl || customBannerForm.desktopUrl;
                        const found = catalogAssets.find(a => targetUrl?.includes(a.filename));
                        if (found) {
                          e.currentTarget.src = `/assets/catalog_preview/thumb_${String(found.index).padStart(2, '0')}.webp`;
                        }
                      }}
                    />
                    <div className="absolute inset-0 bg-gradient-to-t from-black/85 via-black/30 to-transparent pointer-events-none" />
                    <div className="absolute bottom-4 left-4 right-4 text-white space-y-1">
                      {customBannerForm.eyebrow && (
                        <span className="inline-block px-2 py-0.5 rounded-full text-[8px] font-black bg-amber-400 text-black uppercase tracking-wider font-display">
                          {customBannerForm.eyebrow}
                        </span>
                      )}
                      <h4 className="text-sm font-black uppercase tracking-tight font-display line-clamp-1">
                        {customBannerForm.title || 'ARCHITECTURAL DRAPE & FORM'}
                      </h4>
                      <span className="block text-center mt-2 w-full py-1.5 rounded-full bg-white text-black text-[10px] font-black uppercase tracking-wider shadow-sm">
                        {customBannerForm.cta || 'EXPLORE COLLECTION'}
                      </span>
                    </div>
                  </div>
                )}
              </div>

              {/* Action Bar */}
              <div className="flex items-center justify-end gap-3 pt-4 border-t border-neutral-800">
                <button
                  type="submit"
                  disabled={deployingId !== null || uploadingDesktop || uploadingMobile}
                  className="px-8 py-3 rounded-full bg-amber-400 hover:bg-amber-300 text-black font-black text-xs uppercase tracking-wider transition-all flex items-center gap-2 shadow-xl hover:scale-105 active:scale-95 cursor-pointer disabled:opacity-50"
                >
                  <Sparkles className="w-4 h-4 text-black" />
                  <span>Deploy Directly as Live Hero Slide</span>
                </button>
              </div>
            </form>
          </div>

          {/* Catalog Photographic Assets (Placed directly below custom banner designer for easy selection) */}
          <div className="space-y-5 pt-4 border-t border-neutral-800">
            <div className="bg-neutral-900 border border-neutral-800 rounded-2xl p-4 flex flex-col sm:flex-row sm:items-center justify-between gap-3">
              <div>
                <div className="inline-flex items-center gap-1.5 px-2.5 py-0.5 rounded-full bg-amber-400/10 border border-amber-400/30 text-amber-300 text-[10px] font-black uppercase tracking-wider mb-1 font-display">
                  <span>Photo Library</span>
                </div>
                <h3 className="text-base font-black text-white uppercase tracking-tight font-display">
                  Catalog Photographic Assets ({catalogAssets.length} Photographs)
                </h3>
                <p className="text-xs text-neutral-400 mt-0.5">
                  Click any apparel photograph below to instantly apply it to your custom banner design above.
                </p>
              </div>
              <div className="flex items-center gap-2">
                <span className="px-3 py-1 rounded-full bg-amber-400/10 border border-amber-400/30 text-amber-400 text-xs font-bold font-display">
                  ✦ Click to Select for Custom Banner
                </span>
              </div>
            </div>

            <div className="grid grid-cols-2 sm:grid-cols-3 md:grid-cols-4 lg:grid-cols-6 gap-4">
              {catalogAssets.map((asset) => {
                const thumbUrl = `/assets/catalog_preview/thumb_${String(asset.index).padStart(2, '0')}.webp`;
                const fullImgUrl = `/images/${asset.filename}`;
                const isSelected = customBannerForm.desktopUrl === fullImgUrl;
                const isFlagship = [6, 10, 35, 39].includes(asset.index);

                return (
                  <div
                    key={asset.id}
                    onClick={(e) => handleSelectCatalogAsset(asset, e)}
                    className={`group bg-neutral-900 rounded-2xl overflow-hidden border transition-all cursor-pointer hover:scale-[1.02] ${isSelected
                      ? 'border-amber-400 ring-2 ring-amber-400/60 shadow-xl'
                      : isFlagship
                        ? 'border-amber-400/80 ring-1 ring-amber-400/40 shadow-lg'
                        : 'border-neutral-800 hover:border-neutral-600'
                      }`}
                  >
                    <div className="relative aspect-3/4 bg-neutral-950 overflow-hidden">
                      <img
                        src={thumbUrl}
                        alt={asset.category}
                        className="w-full h-full object-cover group-hover:scale-105 transition-transform duration-500"
                        loading="lazy"
                      />
                      {isSelected && (
                        <div className="absolute inset-0 bg-amber-400/25 backdrop-blur-[1px] flex items-center justify-center">
                          <span className="px-2.5 py-1 rounded-full text-[10px] font-black uppercase tracking-wider bg-amber-400 text-black shadow-lg">
                            ✓ In Preview
                          </span>
                        </div>
                      )}
                      {!isSelected && isFlagship && (
                        <span className="absolute top-2 left-2 px-2 py-0.5 rounded-full text-[9px] font-black uppercase tracking-wider bg-amber-400 text-black shadow-md">
                          Flagship
                        </span>
                      )}
                      <span className="absolute bottom-2 right-2 px-1.5 py-0.5 rounded-md text-[9px] font-mono bg-black/80 text-neutral-300">
                        #{asset.index}
                      </span>
                    </div>
                    <div className="p-3 space-y-2">
                      <span className="text-[10px] font-bold text-neutral-300 uppercase tracking-wider block truncate group-hover:text-amber-400 transition-colors">
                        {asset.category?.replace('_', ' ')}
                      </span>
                      <button
                        type="button"
                        onClick={(e) => handleSelectCatalogAsset(asset, e)}
                        className={`w-full py-1.5 px-2 rounded-xl text-[10px] font-black uppercase tracking-wider flex items-center justify-center gap-1.5 transition-all cursor-pointer shadow-xs ${isSelected
                          ? 'bg-amber-400 text-black font-black'
                          : 'bg-neutral-800 hover:bg-amber-400 text-neutral-200 hover:text-black'
                          }`}
                      >
                        <Sparkles className="w-3 h-3" />
                        <span>{isSelected ? 'Selected' : 'Use Image'}</span>
                      </button>
                    </div>
                  </div>
                );
              })}
            </div>
          </div>
        </div>
      )}

      {/* Lightbox & Device Frame Modal */}
    </div>
  );
}

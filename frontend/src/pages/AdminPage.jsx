import React, { useState, useEffect, useLayoutEffect } from 'react';
import {
  ShieldCheck,
  Package,
  ShoppingCart,
  TrendingUp,
  Truck,
  Search,
  CheckCircle2,
  AlertCircle,
  LogOut,
  Plus,
  Edit2,
  Trash2,
  Layers,
  X,
  Sparkles,
  ExternalLink,
  ChevronRight,
  Ruler,
  Info,
  Boxes,
  AlertTriangle,
  History,
  RefreshCw,
  Sliders,
  Tag,
  Percent,
  Gift,
  Calendar,
  LayoutTemplate,
  ArrowUp,
  ArrowDown,
  ArrowRight,
  Eye,
  Image as ImageIcon,
  Printer,
  Users,
  RotateCcw,
  Star,
  Menu,
  Monitor,
  Smartphone,
  Upload,
  Wand2,
  PanelLeftClose,
  PanelLeftOpen,
} from 'lucide-react';
import { useShop } from '../context/ShopContext';
import { PREDEFINED_PARENT_CATEGORIES } from '../constants/categories';
import { API_BASE } from '../config/api';
import { buildUploadForm } from '../lib/imageUpload';
import {
  ADMIN_TOKEN_KEY,
  ADMIN_USER_KEY,
  getTokenExpiry,
  isTokenExpired,
  clearAdminSession,
  installAdminUnauthorizedHandler,
} from '../lib/adminSession';
import BannerStudio from '../components/BannerStudio';
import HomeStudio from '../components/HomeStudio';
import DeptBannersManager from '../components/DeptBannersManager';
import ProductEditor from '../components/ProductEditor';
import BrandLogo from '../components/BrandLogo';

class TabErrorBoundary extends React.Component {
  constructor(props) {
    super(props);
    this.state = { hasError: false, error: null };
  }
  static getDerivedStateFromError(error) {
    return { hasError: true, error };
  }
  componentDidCatch(error, errorInfo) {
    console.error('Tab rendering error:', error, errorInfo);
  }
  render() {
    if (this.state.hasError) {
      return (
        <div className="p-8 bg-neutral-900 border border-neutral-800 rounded-3xl text-center space-y-4">
          <div className="w-12 h-12 rounded-full bg-red-500/20 text-red-400 mx-auto flex items-center justify-center font-bold text-lg">
            !
          </div>
          <h3 className="text-lg font-bold text-white">Something went wrong rendering this tab</h3>
          <p className="text-xs text-neutral-400 max-w-md mx-auto">
            {this.state.error?.message || 'An unexpected rendering error occurred.'}
          </p>
          <button
            onClick={() => this.setState({ hasError: false, error: null })}
            className="px-5 py-2 bg-amber-400 hover:bg-amber-300 text-black font-bold text-xs rounded-xl cursor-pointer"
          >
            Try Again
          </button>
        </div>
      );
    }
    return this.props.children;
  }
}

export default function AdminPage() {
  const { refreshCatalog } = useShop();

  // Auth state
  // A stored token that has already expired is dropped on load, so the login card shows straight away.
  const [token, setToken] = useState(() => {
    const saved = localStorage.getItem(ADMIN_TOKEN_KEY) || '';
    if (saved && isTokenExpired(saved)) {
      clearAdminSession();
      return '';
    }
    return saved;
  });
  const [adminUser, setAdminUser] = useState(() => {
    try {
      if (!localStorage.getItem(ADMIN_TOKEN_KEY)) return null;
      const saved = localStorage.getItem(ADMIN_USER_KEY);
      return saved ? JSON.parse(saved) : null;
    } catch {
      return null;
    }
  });

  const [loginEmail, setLoginEmail] = useState('');
  const [loginPassword, setLoginPassword] = useState('');
  const [loginLoading, setLoginLoading] = useState(false);
  const [loginError, setLoginError] = useState('');

  // Active tab: 'analytics' | 'orders' | 'categories' | 'products' | 'inventory'
  const [activeTab, setActiveTab] = useState('analytics');
  const [isMobileSidebarOpen, setIsMobileSidebarOpen] = useState(false);
  // Desktop: sidebar can shrink to an icon rail. Remembered per browser.
  const [sidebarCollapsed, setSidebarCollapsed] = useState(() => {
    try { return localStorage.getItem('dss_admin_sidebar') === 'collapsed'; } catch { return false; }
  });
  const toggleSidebar = () => setSidebarCollapsed((v) => !v);
  useEffect(() => {
    try { localStorage.setItem('dss_admin_sidebar', sidebarCollapsed ? 'collapsed' : 'open'); } catch { /* ignore */ }
  }, [sidebarCollapsed]);
  useEffect(() => {
    const onKey = (e) => {
      if (!(e.ctrlKey || e.metaKey) || e.shiftKey || e.altKey || e.key.toLowerCase() !== 'b') return;
      const t = e.target;
      if (t && (t.isContentEditable || /^(INPUT|TEXTAREA|SELECT)$/.test(t.tagName))) return;
      e.preventDefault();
      setSidebarCollapsed((v) => !v);
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, []);

  // Data states
  const [analytics, setAnalytics] = useState(null);
  const [traffic, setTraffic] = useState(null);
  const [trafficDays, setTrafficDays] = useState(30);
  const [orders, setOrders] = useState([]);
  const [categories, setCategories] = useState([]);
  const [products, setProducts] = useState([]);
  const [inventoryOverview, setInventoryOverview] = useState(null);
  const [inventoryHistory, setInventoryHistory] = useState([]);
  const [inventoryHistoryTotal, setInventoryHistoryTotal] = useState(0);
  const [promotions, setPromotions] = useState([]);
  const [cmsSections, setCmsSections] = useState([]);
  const [shipments, setShipments] = useState([]);
  const [customers, setCustomers] = useState([]);
  const [returnRequests, setReturnRequests] = useState([]);
  const [customerReviews, setCustomerReviews] = useState([]);
  const [reviewsFilter, setReviewsFilter] = useState('all'); // 'all' | 'pending' | 'approved' | 'rejected'
  const [auditLogs, setAuditLogs] = useState([]);
  const [auditTotal, setAuditTotal] = useState(0);
  const [updatingReturnId, setUpdatingReturnId] = useState(null);
  const [updatingReviewId, setUpdatingReviewId] = useState(null);
  const [ordersSubView, setOrdersSubView] = useState('orders'); // 'orders' | 'shipments'
  const [isFulfillModalOpen, setIsFulfillModalOpen] = useState(false);
  const [fulfillingOrder, setFulfillingOrder] = useState(false);
  const [fulfillForm, setFulfillForm] = useState({
    orderNumber: '',
    courier: 'Shiprocket',
    weightGrams: 500,
    length: 25,
    breadth: 20,
    height: 5,
    pickupDate: '',
    pickupSlot: 'Morning (10:00 AM - 01:00 PM)',
  });
  const [isLabelModalOpen, setIsLabelModalOpen] = useState(false);
  const [activeLabelData, setActiveLabelData] = useState(null);
  const [isPickupModalOpen, setIsPickupModalOpen] = useState(false);
  const [activePickupAwb, setActivePickupAwb] = useState('');
  const [pickupForm, setPickupForm] = useState({
    pickupDate: '',
    pickupSlot: 'Morning (10:00 AM - 01:00 PM)',
  });
  const [schedulingPickup, setSchedulingPickup] = useState(false);
  const [loadingData, setLoadingData] = useState(false);

  // CMS Modals & Forms
  const [isCmsSectionModalOpen, setIsCmsSectionModalOpen] = useState(false);
  const [editingCmsSection, setEditingCmsSection] = useState(null);
  const [savingCmsSection, setSavingCmsSection] = useState(false);
  const [cmsSectionForm, setCmsSectionForm] = useState({
    section_key: '',
    title: '',
    subtitle: '',
    section_type: 'product_grid',
    sort_order: 1,
    is_active: true,
    starts_at: '',
    ends_at: '',
    selection_mode: 'tag',
    filter_tag: 'featured',
    category_slug: '',
    limit: 8,
    badge_text: '',
    cta_text: 'Explore Collection',
    cta_url: '/collection/all',
    duration_hours: 6,
    headline: '',
    desc: '',
    image_url: '',
  });

  const [isBannerModalOpen, setIsBannerModalOpen] = useState(false);
  const [bannerSection, setBannerSection] = useState(null);
  const [editingBanner, setEditingBanner] = useState(null);
  const [savingBanner, setSavingBanner] = useState(false);
  const [preMadeBanners, setPreMadeBanners] = useState([]);
  const [isPreMadePickerOpen, setIsPreMadePickerOpen] = useState(false);
  const [bannerPreviewMode, setBannerPreviewMode] = useState('desktop'); // 'desktop' | 'mobile'
  const [bannerForm, setBannerForm] = useState({
    title: '',
    subtitle: '',
    highlight_text: '',
    description: '',
    cta_text: 'EXPLORE COLLECTION',
    cta_url: '/collection/all',
    desktop_image_url: '',
    mobile_image_url: '',
    bg_gradient: 'from-neutral-950 via-neutral-900 to-neutral-950',
    sort_order: 1,
    is_active: true,
  });

  // Filter & Search
  const [orderFilter, setOrderFilter] = useState('all');
  const [productSearch, setProductSearch] = useState('');
  const [selectedCategoryFilter, setSelectedCategoryFilter] = useState('all');
  const [inventorySearch, setInventorySearch] = useState('');
  const [inventoryFilter, setInventoryFilter] = useState('all');
  const [promotionsSearch, setPromotionsSearch] = useState('');
  const [promotionsFilter, setPromotionsFilter] = useState('all');

  // Modals
  const [selectedOrderForCourier, setSelectedOrderForCourier] = useState(null);
  const [chosenCourier, setChosenCourier] = useState('Shiprocket');
  const [assigningCourier, setAssigningCourier] = useState(false);

  const [isCategoryModalOpen, setIsCategoryModalOpen] = useState(false);
  const [editingCategory, setEditingCategory] = useState(null);
  const [categoryForm, setCategoryForm] = useState({
    name: '',
    slug: '',
    description: '',
    imageUrl: '',
    isActive: true,
    parentCategories: [],
  });

  const [editingProduct, setEditingProduct] = useState(null);

  // Inventory adjustment modal
  const [isAdjustModalOpen, setIsAdjustModalOpen] = useState(false);
  const [selectedVariantForAdjust, setSelectedVariantForAdjust] = useState(null);
  const [adjustForm, setAdjustForm] = useState({ newStock: 0, reason: 'Physical cycle count correction' });
  const [adjustingStock, setAdjustingStock] = useState(false);

  // Promotions modal
  const [isPromoModalOpen, setIsPromoModalOpen] = useState(false);
  const [editingPromo, setEditingPromo] = useState(null);
  const [savingPromo, setSavingPromo] = useState(false);
  const [promoForm, setPromoForm] = useState({
    name: '',
    description: '',
    code: '',
    promoType: 'percentage',
    isAutomatic: false,
    isActive: true,
    priority: 10,
    isStackable: false,
    minCartValue: 0,
    minQuantity: 0,
    maxDiscountAmount: '',
    discountPercentage: '',
    discountAmount: '',
    bxgyBuyQty: 3,
    bxgyGetQty: 1,
    bxgyDiscountPercentage: 100,
    eligibleCategories: [],
    eligiblePaymentMethods: [],
    newCustomerOnly: false,
    totalUsageLimit: '',
    perCustomerUsageLimit: 1,
  });

  const [successToast, setSuccessToast] = useState('');
  const [uploadingImage, setUploadingImage] = useState(false);

  useEffect(() => {
    if (!token) return;
    // Check expiry on every tab switch before calling the API.
    if (isTokenExpired(token)) {
      handleSessionExpired();
      return;
    }
    fetchDashboardData();
  }, [token, activeTab, trafficDays]);

  // Load pre-generated banners library
  useEffect(() => {
    fetch('/assets/banners/banners_manifest.json')
      .then((r) => (r.ok ? r.json() : null))
      .then((data) => {
        if (data?.banners) setPreMadeBanners(data.banners);
      })
      .catch(() => {});
  }, []);

  // Lock background scroll when mobile sidebar drawer is open
  useEffect(() => {
    if (isMobileSidebarOpen) {
      document.body.style.overflow = 'hidden';
    } else {
      document.body.style.overflow = '';
    }
    return () => {
      document.body.style.overflow = '';
    };
  }, [isMobileSidebarOpen]);

  const showToast = (msg) => {
    setSuccessToast(msg);
    setTimeout(() => setSuccessToast(''), 3500);
  };

  const handleFileUpload = async (file, target, bucket = 'banners') => {
    if (!file) return;
    setUploadingImage(true);
    try {
      const formData = await buildUploadForm(file, bucket);

      const res = await fetch(`${API_BASE}/admin/upload`, {
        method: 'POST',
        headers: {
          Authorization: `Bearer ${token}`,
        },
        body: formData,
      });

      if (!res.ok) {
        throw new Error('Upload failed');
      }

      const data = await res.json();
      if (data.url) {
        if (target === 'category') {
          setCategoryForm((prev) => ({ ...prev, imageUrl: data.url }));
        } else if (target === 'banner' || target === 'banner_desktop') {
          setBannerForm((prev) => ({ ...prev, desktop_image_url: data.url }));
        } else if (target === 'banner_mobile') {
          setBannerForm((prev) => ({ ...prev, mobile_image_url: data.url }));
        }
        showToast('Image uploaded successfully to Supabase Storage!');
      }
    } catch (err) {
      console.error('Upload failed:', err);
      showToast('Image upload failed. Please try again.');
    } finally {
      setUploadingImage(false);
    }
  };


  const handleLogin = async (e) => {
    e.preventDefault();
    setLoginLoading(true);
    setLoginError('');

    try {
      const res = await fetch(`${API_BASE}/admin/login`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ email: loginEmail, password: loginPassword }),
      });

      if (!res.ok) {
        const err = await res.json().catch(() => ({}));
        throw new Error(err.message || 'Invalid admin credentials');
      }

      const data = await res.json();
      setToken(data.token);
      setAdminUser(data.admin);
      localStorage.setItem(ADMIN_TOKEN_KEY, data.token);
      localStorage.setItem(ADMIN_USER_KEY, JSON.stringify(data.admin));
      showToast('Welcome back to DSS Admin!');
    } catch (err) {
      setLoginError(err.message);
    } finally {
      setLoginLoading(false);
    }
  };

  const handleLogout = () => {
    setToken('');
    setAdminUser(null);
    clearAdminSession();
  };

  // Session ended by the server or by the clock: sign out and show the login card with a note.
  const handleSessionExpired = () => {
    clearAdminSession();
    setToken('');
    setAdminUser(null);
    setLoginError('Your session has expired. Please sign in again.');
    setIsMobileSidebarOpen(false);
  };

  // Any 401 from an admin API call (dashboard, studios, editors) signs the admin out.
  // Layout effect: it must be in place before the data-loading effects make their first call.
  useLayoutEffect(() => {
    if (!token) return undefined;
    return installAdminUnauthorizedHandler(handleSessionExpired);
  }, [token]);

  // Sign out exactly when the token expires, and re-check when the tab regains focus
  // (timers can be paused while a laptop sleeps) or another tab logs out.
  useEffect(() => {
    if (!token) return undefined;
    const check = () => {
      if (isTokenExpired(token)) handleSessionExpired();
    };
    check();
    const exp = getTokenExpiry(token);
    let timer;
    if (exp) {
      // setTimeout caps at ~24.8 days; longer waits are re-checked on focus.
      const wait = Math.min(Math.max(exp - Date.now() - 5000, 0), 2 ** 31 - 1);
      timer = setTimeout(check, wait);
    }
    const onVisible = () => {
      if (document.visibilityState === 'visible') check();
    };
    const onStorage = (e) => {
      if (e.key === ADMIN_TOKEN_KEY && !e.newValue) handleSessionExpired();
    };
    document.addEventListener('visibilitychange', onVisible);
    window.addEventListener('focus', check);
    window.addEventListener('storage', onStorage);
    return () => {
      clearTimeout(timer);
      document.removeEventListener('visibilitychange', onVisible);
      window.removeEventListener('focus', check);
      window.removeEventListener('storage', onStorage);
    };
  }, [token]);

  const fetchDashboardData = async () => {
    setLoadingData(true);
    const headers = { Authorization: `Bearer ${token}` };

    try {
      if (activeTab === 'analytics') {
        const [res, invRes] = await Promise.all([
          fetch(`${API_BASE}/admin/analytics`, { headers }),
          fetch(`${API_BASE}/admin/inventory/overview`, { headers }).catch(() => ({ ok: false })),
        ]);
        if (res.ok) setAnalytics(await res.json());
        if (invRes && invRes.ok) setInventoryOverview(await invRes.json());
      } else if (activeTab === 'traffic') {
        const res = await fetch(`${API_BASE}/admin/traffic?days=${trafficDays}`, { headers });
        if (res.ok) setTraffic(await res.json());
      } else if (activeTab === 'orders') {
        const [oRes, sRes] = await Promise.all([
          fetch(`${API_BASE}/admin/orders`, { headers }),
          fetch(`${API_BASE}/admin/shipments`, { headers }),
        ]);
        if (oRes.ok) setOrders(await oRes.json());
        if (sRes.ok) setShipments(await sRes.json());
      } else if (activeTab === 'categories') {
        const res = await fetch(`${API_BASE}/admin/categories`, { headers });
        if (res.ok) setCategories(await res.json());
      } else if (activeTab === 'products') {
        const [pRes, cRes] = await Promise.all([
          fetch(`${API_BASE}/admin/products`, { headers }),
          fetch(`${API_BASE}/admin/categories`, { headers }),
        ]);
        if (pRes.ok) setProducts(await pRes.json());
        if (cRes.ok) setCategories(await cRes.json());
      } else if (activeTab === 'inventory') {
        const [overviewRes, historyRes] = await Promise.all([
          fetch(`${API_BASE}/admin/inventory/overview`, { headers }),
          fetch(`${API_BASE}/admin/inventory/history?limit=50`, { headers }),
        ]);
        if (overviewRes.ok) setInventoryOverview(await overviewRes.json());
        if (historyRes.ok) {
          const histData = await historyRes.json();
          setInventoryHistory(histData.history || []);
          setInventoryHistoryTotal(histData.total || 0);
        }
      } else if (activeTab === 'promotions') {
        const [promosRes, catsRes] = await Promise.all([
          fetch(`${API_BASE}/admin/promotions`, { headers }),
          fetch(`${API_BASE}/admin/categories`, { headers }),
        ]);
        if (promosRes.ok) setPromotions(await promosRes.json());
        if (catsRes.ok) setCategories(await catsRes.json());
      } else if (activeTab === 'cms') {
        const res = await fetch(`${API_BASE}/admin/cms/sections`, { headers });
        if (res.ok) setCmsSections(await res.json());
      } else if (activeTab === 'customers') {
        const res = await fetch(`${API_BASE}/admin/customers`, { headers });
        let list = res.ok ? await res.json() : [];
        if (!list || list.length === 0) {
          list = extractCustomersFromOrders(orders);
        }
        setCustomers(list);
      } else if (activeTab === 'returns') {
        const res = await fetch(`${API_BASE}/admin/returns`, { headers });
        if (res.ok) setReturnRequests(await res.json());
      } else if (activeTab === 'reviews') {
        const res = await fetch(`${API_BASE}/admin/reviews`, { headers });
        if (res.ok) setCustomerReviews(await res.json());
      } else if (activeTab === 'audit-logs') {
        const res = await fetch(`${API_BASE}/admin/audit-logs?limit=100`, { headers });
        if (res.ok) {
          const data = await res.json();
          setAuditLogs(data.logs || []);
          setAuditTotal(data.total || 0);
        }
      }
    } catch (err) {
      console.error('Error fetching admin data', err);
    } finally {
      setLoadingData(false);
    }
  };

  /* ---------------- CUSTOMER & RETENTION ACTIONS ---------------- */

  // Extract unique customer purchasing profiles directly from orders (no register/login required)
  const extractCustomersFromOrders = (ordersList) => {
    if (!ordersList || !Array.isArray(ordersList)) return [];
    const map = new Map();
    for (const o of ordersList) {
      const addr = o.shippingAddress || o.shipping_address || {};
      const phone = addr.phone || o.customer_phone || '';
      const email = addr.email || o.customer_email || '';
      const key = phone || email || o.orderNumber || o.order_number;
      if (!key) continue;

      if (!map.has(key)) {
        map.set(key, {
          id: key,
          full_name: addr.fullName || addr.full_name || o.customer_name || 'Customer',
          phone: phone,
          email: email,
          city: addr.city || '',
          state: addr.state || '',
          order_count: 0,
          total_spent: 0,
          first_order_date: o.createdAt || o.created_at,
          last_order_date: o.createdAt || o.created_at,
          latest_order_number: o.orderNumber || o.order_number,
        });
      }

      const entry = map.get(key);
      entry.order_count += 1;
      entry.total_spent += Number(o.totalAmount || o.total_amount || 0);
      const oDate = new Date(o.createdAt || o.created_at || Date.now());
      if (oDate > new Date(entry.last_order_date)) {
        entry.last_order_date = o.createdAt || o.created_at;
        entry.latest_order_number = o.orderNumber || o.order_number;
      }
      if (oDate < new Date(entry.first_order_date)) {
        entry.first_order_date = o.createdAt || o.created_at;
      }
    }
    return Array.from(map.values()).sort(
      (a, b) => new Date(b.last_order_date).getTime() - new Date(a.last_order_date).getTime()
    );
  };

  const handleUpdateReturnStatus = async (id, status, notes = '') => {
    setUpdatingReturnId(id);
    try {
      const res = await fetch(`${API_BASE}/admin/returns/${id}/status`, {
        method: 'PATCH',
        headers: {
          'Content-Type': 'application/json',
          Authorization: `Bearer ${token}`,
        },
        body: JSON.stringify({ status, notes }),
      });
      if (res.ok) {
        showToast(`Return status updated to ${status}`);
        fetchDashboardData();
      } else {
        const err = await res.json();
        alert(err.message || 'Failed to update return status');
      }
    } catch (e) {
      alert(e.message || 'Error updating return status');
    } finally {
      setUpdatingReturnId(null);
    }
  };

  const handleUpdateReviewStatus = async (id, status) => {
    setUpdatingReviewId(id);
    try {
      const res = await fetch(`${API_BASE}/admin/reviews/${id}/status`, {
        method: 'PATCH',
        headers: {
          'Content-Type': 'application/json',
          Authorization: `Bearer ${token}`,
        },
        body: JSON.stringify({ status }),
      });
      if (res.ok) {
        showToast(`Review status updated to ${status}`);
        fetchDashboardData();
      } else {
        const err = await res.json();
        alert(err.message || 'Failed to update review status');
      }
    } catch (e) {
      alert(e.message || 'Error updating review status');
    } finally {
      setUpdatingReviewId(null);
    }
  };

  const handleDeleteReview = async (id) => {
    if (!window.confirm('Are you sure you want to permanently delete this review?')) return;
    setUpdatingReviewId(id);
    try {
      const res = await fetch(`${API_BASE}/admin/reviews/${id}`, {
        method: 'DELETE',
        headers: { Authorization: `Bearer ${token}` },
      });
      if (res.ok) {
        showToast('Review permanently deleted');
        setCustomerReviews((prev) => prev.filter((r) => r.id !== id));
        fetchDashboardData();
      } else {
        const err = await res.json().catch(() => ({}));
        alert(err.message || 'Failed to delete review');
      }
    } catch (e) {
      alert(e.message || 'Error deleting review');
    } finally {
      setUpdatingReviewId(null);
    }
  };

  /* ---------------- PROMOTIONS ACTIONS ---------------- */

  const openPromoModal = (promo = null) => {
    if (promo) {
      setEditingPromo(promo);
      setPromoForm({
        name: promo.name || '',
        description: promo.description || '',
        code: promo.code || '',
        promoType: promo.promoType || 'percentage',
        isAutomatic: Boolean(promo.isAutomatic),
        isActive: Boolean(promo.isActive),
        priority: promo.priority ?? 10,
        isStackable: Boolean(promo.isStackable),
        minCartValue: promo.minCartValue || 0,
        minQuantity: promo.minQuantity || 0,
        maxDiscountAmount: promo.maxDiscountAmount !== undefined && promo.maxDiscountAmount !== null ? promo.maxDiscountAmount : '',
        discountPercentage: promo.discountPercentage !== undefined && promo.discountPercentage !== null ? promo.discountPercentage : '',
        discountAmount: promo.discountAmount !== undefined && promo.discountAmount !== null ? promo.discountAmount : '',
        bxgyBuyQty: promo.bxgyBuyQty || 3,
        bxgyGetQty: promo.bxgyGetQty || 1,
        bxgyDiscountPercentage: promo.bxgyDiscountPercentage ?? 100,
        eligibleCategories: Array.isArray(promo.eligibleCategories) ? promo.eligibleCategories : [],
        eligiblePaymentMethods: Array.isArray(promo.eligiblePaymentMethods) ? promo.eligiblePaymentMethods : [],
        newCustomerOnly: Boolean(promo.newCustomerOnly),
        totalUsageLimit: promo.totalUsageLimit !== undefined && promo.totalUsageLimit !== null ? promo.totalUsageLimit : '',
        perCustomerUsageLimit: promo.perCustomerUsageLimit || 1,
      });
    } else {
      setEditingPromo(null);
      setPromoForm({
        name: '',
        description: '',
        code: '',
        promoType: 'percentage',
        isAutomatic: false,
        isActive: true,
        priority: 10,
        isStackable: false,
        minCartValue: 0,
        minQuantity: 0,
        maxDiscountAmount: '',
        discountPercentage: '',
        discountAmount: '',
        bxgyBuyQty: 3,
        bxgyGetQty: 1,
        bxgyDiscountPercentage: 100,
        eligibleCategories: [],
        eligiblePaymentMethods: [],
        newCustomerOnly: false,
        totalUsageLimit: '',
        perCustomerUsageLimit: 1,
      });
    }
    setIsPromoModalOpen(true);
  };

  const handleSavePromotion = async (e) => {
    e.preventDefault();
    setSavingPromo(true);

    const payload = {
      name: promoForm.name.trim(),
      description: promoForm.description.trim() || undefined,
      code: !promoForm.isAutomatic && promoForm.code ? promoForm.code.trim().toUpperCase() : undefined,
      promoType: promoForm.promoType,
      isAutomatic: Boolean(promoForm.isAutomatic),
      isActive: Boolean(promoForm.isActive),
      priority: Number(promoForm.priority) || 10,
      isStackable: Boolean(promoForm.isStackable),
      minCartValue: Number(promoForm.minCartValue) || 0,
      minQuantity: Number(promoForm.minQuantity) || 0,
      maxDiscountAmount: promoForm.maxDiscountAmount !== '' ? Number(promoForm.maxDiscountAmount) : undefined,
      discountPercentage: promoForm.discountPercentage !== '' ? Number(promoForm.discountPercentage) : undefined,
      discountAmount: promoForm.discountAmount !== '' ? Number(promoForm.discountAmount) : undefined,
      bxgyBuyQty: Number(promoForm.bxgyBuyQty) || 0,
      bxgyGetQty: Number(promoForm.bxgyGetQty) || 0,
      bxgyDiscountPercentage: Number(promoForm.bxgyDiscountPercentage) || 100,
      eligibleCategories: promoForm.eligibleCategories || [],
      eligiblePaymentMethods: promoForm.eligiblePaymentMethods || [],
      newCustomerOnly: Boolean(promoForm.newCustomerOnly),
      totalUsageLimit: promoForm.totalUsageLimit !== '' ? Number(promoForm.totalUsageLimit) : undefined,
      perCustomerUsageLimit: Number(promoForm.perCustomerUsageLimit) || 1,
    };

    try {
      const url = editingPromo
        ? `${API_BASE}/admin/promotions/${editingPromo.id}`
        : `${API_BASE}/admin/promotions`;
      const method = editingPromo ? 'PUT' : 'POST';

      const res = await fetch(url, {
        method,
        headers: {
          'Content-Type': 'application/json',
          Authorization: `Bearer ${token}`,
        },
        body: JSON.stringify(payload),
      });

      if (!res.ok) {
        const err = await res.json().catch(() => ({}));
        throw new Error(err.message || 'Failed to save promotion');
      }

      showToast(`Promotion "${payload.name}" saved!`);
      setIsPromoModalOpen(false);
      fetchDashboardData();
    } catch (err) {
      alert(err.message);
    } finally {
      setSavingPromo(false);
    }
  };

  const handleTogglePromoStatus = async (promo) => {
    try {
      const res = await fetch(`${API_BASE}/admin/promotions/${promo.id}`, {
        method: 'PUT',
        headers: {
          'Content-Type': 'application/json',
          Authorization: `Bearer ${token}`,
        },
        body: JSON.stringify({ isActive: !promo.isActive }),
      });

      if (res.ok) {
        showToast(`Promotion "${promo.name}" is now ${!promo.isActive ? 'Active' : 'Inactive'}.`);
        fetchDashboardData();
      }
    } catch (err) {
      alert(err.message);
    }
  };

  const handleDeletePromotion = async (id, name) => {
    if (!window.confirm(`Are you sure you want to delete promotion "${name}"?`)) return;

    try {
      const res = await fetch(`${API_BASE}/admin/promotions/${id}`, {
        method: 'DELETE',
        headers: { Authorization: `Bearer ${token}` },
      });

      if (res.ok) {
        showToast(`Promotion "${name}" deleted.`);
        fetchDashboardData();
      }
    } catch (err) {
      alert(err.message);
    }
  };

  /* ---------------- CMS HOMEPAGE ACTIONS ---------------- */

  const fetchCmsSections = async () => {
    try {
      const res = await fetch(`${API_BASE}/admin/cms/sections`, {
        headers: { Authorization: `Bearer ${token}` },
      });
      if (res.ok) {
        const data = await res.json();
        setCmsSections(data);
      }
    } catch (err) {
      console.error('Failed to fetch CMS sections:', err);
    }
  };

  const handleToggleSection = async (section) => {
    try {
      const res = await fetch(`${API_BASE}/admin/cms/sections/${section.id}`, {
        method: 'PUT',
        headers: {
          'Content-Type': 'application/json',
          Authorization: `Bearer ${token}`,
        },
        body: JSON.stringify({ is_active: !section.is_active }),
      });

      if (res.ok) {
        showToast(`Section "${section.title}" is now ${!section.is_active ? 'Active' : 'Disabled'}.`);
        fetchCmsSections();
      }
    } catch (err) {
      alert(err.message);
    }
  };

  const handleMoveSection = async (index, direction) => {
    const targetIndex = direction === 'up' ? index - 1 : index + 1;
    if (targetIndex < 0 || targetIndex >= cmsSections.length) return;

    const reordered = [...cmsSections];
    const temp = reordered[index];
    reordered[index] = reordered[targetIndex];
    reordered[targetIndex] = temp;

    const items = reordered.map((sec, idx) => ({
      id: sec.id,
      sort_order: idx + 1,
    }));

    setCmsSections(reordered);

    try {
      const res = await fetch(`${API_BASE}/admin/cms/sections/reorder`, {
        method: 'PATCH',
        headers: {
          'Content-Type': 'application/json',
          Authorization: `Bearer ${token}`,
        },
        body: JSON.stringify({ items }),
      });

      if (res.ok) {
        showToast('Homepage section sequence updated live.');
        fetchCmsSections();
      } else {
        fetchCmsSections();
      }
    } catch (err) {
      alert(err.message);
      fetchCmsSections();
    }
  };

  const openSectionModal = (section = null) => {
    if (section) {
      setEditingCmsSection(section);
      const cfg = section.display_config || {};
      setCmsSectionForm({
        section_key: section.section_key || '',
        title: section.title || '',
        subtitle: section.subtitle || '',
        section_type: section.section_type || 'product_grid',
        sort_order: section.sort_order || 1,
        is_active: Boolean(section.is_active),
        starts_at: section.starts_at ? new Date(section.starts_at).toISOString().slice(0, 16) : '',
        ends_at: section.ends_at ? new Date(section.ends_at).toISOString().slice(0, 16) : '',
        selection_mode: cfg.selection_mode || 'tag',
        filter_tag: cfg.filter_tag || 'featured',
        category_slug: cfg.category_slug || '',
        limit: cfg.limit || 8,
        badge_text: cfg.badge_text || '',
        cta_text: cfg.cta_text || 'Explore Collection',
        cta_url: cfg.cta_url || '/collection/all',
        duration_hours: cfg.duration_hours || 6,
        headline: cfg.headline || '',
        desc: cfg.desc || '',
        image_url: cfg.image_url || '',
      });
    } else {
      setEditingCmsSection(null);
      setCmsSectionForm({
        section_key: '',
        title: '',
        subtitle: '',
        section_type: 'product_grid',
        sort_order: cmsSections.length + 1,
        is_active: true,
        starts_at: '',
        ends_at: '',
        selection_mode: 'tag',
        filter_tag: 'featured',
        category_slug: '',
        limit: 8,
        badge_text: '',
        cta_text: 'Explore Collection',
        cta_url: '/collection/all',
        duration_hours: 6,
        headline: '',
        desc: '',
        image_url: '',
      });
    }
    setIsCmsSectionModalOpen(true);
  };

  const handleSaveSection = async (e) => {
    e.preventDefault();
    setSavingCmsSection(true);

    try {
      const display_config = {};
      if (cmsSectionForm.section_type === 'product_grid') {
        display_config.selection_mode = cmsSectionForm.selection_mode;
        display_config.limit = Number(cmsSectionForm.limit) || 8;
        if (cmsSectionForm.selection_mode === 'tag') {
          display_config.filter_tag = cmsSectionForm.filter_tag;
        } else if (cmsSectionForm.selection_mode === 'category') {
          display_config.category_slug = cmsSectionForm.category_slug;
        }
        display_config.badge_text = cmsSectionForm.badge_text;
        display_config.cta_text = cmsSectionForm.cta_text;
        display_config.cta_url = cmsSectionForm.cta_url;
      } else if (cmsSectionForm.section_type === 'deal_of_the_day') {
        display_config.badge_text = cmsSectionForm.badge_text || 'DEAL OF THE DAY';
        display_config.sub_badge = 'Extra 10% Off on Prepaid';
        display_config.duration_hours = Number(cmsSectionForm.duration_hours) || 6;
        display_config.cta_text = cmsSectionForm.cta_text || 'Grab Deal';
        display_config.cta_url = cmsSectionForm.cta_url || '/collection/top-sellers';
      } else if (cmsSectionForm.section_type === 'promo_banner') {
        display_config.badge_text = cmsSectionForm.badge_text || 'DSS SIGNATURE EDIT';
        display_config.headline = cmsSectionForm.headline;
        display_config.desc = cmsSectionForm.desc;
        display_config.image_url = cmsSectionForm.image_url;
        display_config.cta_text = cmsSectionForm.cta_text || 'Shop Now';
        display_config.cta_url = cmsSectionForm.cta_url || '/collection/all';
      }

      const payload = {
        title: cmsSectionForm.title,
        subtitle: cmsSectionForm.subtitle,
        section_type: cmsSectionForm.section_type,
        is_active: Boolean(cmsSectionForm.is_active),
        starts_at: cmsSectionForm.starts_at ? new Date(cmsSectionForm.starts_at).toISOString() : null,
        ends_at: cmsSectionForm.ends_at ? new Date(cmsSectionForm.ends_at).toISOString() : null,
        display_config,
      };

      if (!editingCmsSection) {
        payload.section_key = cmsSectionForm.section_key;
        payload.sort_order = Number(cmsSectionForm.sort_order) || cmsSections.length + 1;
      }

      const url = editingCmsSection
        ? `${API_BASE}/admin/cms/sections/${editingCmsSection.id}`
        : `${API_BASE}/admin/cms/sections`;

      const method = editingCmsSection ? 'PUT' : 'POST';

      const res = await fetch(url, {
        method,
        headers: {
          'Content-Type': 'application/json',
          Authorization: `Bearer ${token}`,
        },
        body: JSON.stringify(payload),
      });

      if (!res.ok) {
        const errData = await res.json().catch(() => ({}));
        throw new Error(errData.message || 'Failed to save section');
      }

      showToast(`Section "${cmsSectionForm.title}" saved successfully.`);
      setIsCmsSectionModalOpen(false);
      fetchCmsSections();
    } catch (err) {
      alert(err.message);
    } finally {
      setSavingCmsSection(false);
    }
  };

  const handleDeleteSection = async (id, title) => {
    if (!window.confirm(`Are you sure you want to delete section "${title}"? This cannot be undone.`)) return;

    try {
      const res = await fetch(`${API_BASE}/admin/cms/sections/${id}`, {
        method: 'DELETE',
        headers: { Authorization: `Bearer ${token}` },
      });

      if (res.ok) {
        showToast(`Section "${title}" deleted.`);
        fetchCmsSections();
      }
    } catch (err) {
      alert(err.message);
    }
  };

  const openBannerManager = (section) => {
    setBannerSection(section);
    setEditingBanner(null);
    setBannerForm({
      title: '',
      subtitle: '',
      highlight_text: 'ATELIER EDITIONS 2026',
      description: 'Heavyweight bio-washed combed cotton with modern relaxed silhouette.',
      cta_text: 'EXPLORE COLLECTION',
      cta_url: '/collection/all',
      desktop_image_url: '',
      mobile_image_url: '',
      bg_gradient: 'from-neutral-950 via-neutral-900 to-neutral-950',
      sort_order: (section.banners?.length || 0) + 1,
      is_active: true,
    });
    setIsBannerModalOpen(true);
  };

  const handleEditBanner = (b) => {
    setEditingBanner(b);
    setBannerForm({
      title: b.title || '',
      subtitle: b.subtitle || '',
      highlight_text: b.highlight_text || '',
      description: b.description || '',
      cta_text: b.cta_text || 'EXPLORE COLLECTION',
      cta_url: b.cta_url || '/collection/all',
      desktop_image_url: b.desktop_image_url || '',
      mobile_image_url: b.mobile_image_url || '',
      bg_gradient: b.bg_gradient || 'from-neutral-950 via-neutral-900 to-neutral-950',
      sort_order: b.sort_order || 1,
      is_active: b.is_active ?? true,
    });
  };

  const handleSelectPreMadeBanner = (pm) => {
    const desktopUrl = pm.url;
    let mobileUrl = pm.mobile_url;
    if (!mobileUrl) {
      if (pm.url.includes('/hero/')) {
        mobileUrl = pm.url.replace('/hero/', '/mobile/').replace('_16x9.webp', '_4x5.webp').replace('_21x9.webp', '_4x5.webp');
      } else if (pm.aspect === '4x5') {
        mobileUrl = pm.url;
      } else {
        mobileUrl = pm.url;
      }
    }

    setBannerForm((prev) => ({
      ...prev,
      title: pm.title || 'ARCHITECTURAL DRAPE & FORM',
      subtitle: pm.eyebrow || 'ATELIER EDITIONS 2026',
      highlight_text: pm.eyebrow || 'ATELIER EDITIONS 2026',
      cta_text: pm.cta || 'EXPLORE COLLECTION',
      cta_url: prev.cta_url || '/collection/all',
      desktop_image_url: desktopUrl,
      mobile_image_url: mobileUrl,
    }));
    setIsPreMadePickerOpen(false);
    showToast(`Loaded pre-generated template: ${pm.title || pm.filename}`);
  };

  const handleSaveBanner = async (e) => {
    e.preventDefault();
    if (!bannerSection) return;
    setSavingBanner(true);

    try {
      const payload = {
        section_id: bannerSection.id,
        title: bannerForm.title,
        subtitle: bannerForm.subtitle || null,
        highlight_text: bannerForm.highlight_text || null,
        description: bannerForm.description || null,
        cta_text: bannerForm.cta_text || 'EXPLORE COLLECTION',
        cta_url: bannerForm.cta_url || '/collection/all',
        desktop_image_url: bannerForm.desktop_image_url,
        mobile_image_url: bannerForm.mobile_image_url || null,
        bg_gradient: bannerForm.bg_gradient || 'from-neutral-950 via-neutral-900 to-neutral-950',
        sort_order: Number(bannerForm.sort_order) || 1,
        is_active: Boolean(bannerForm.is_active),
      };

      const url = editingBanner
        ? `${API_BASE}/admin/cms/banners/${editingBanner.id}`
        : `${API_BASE}/admin/cms/banners`;

      const method = editingBanner ? 'PUT' : 'POST';

      const res = await fetch(url, {
        method,
        headers: {
          'Content-Type': 'application/json',
          Authorization: `Bearer ${token}`,
        },
        body: JSON.stringify(payload),
      });

      if (!res.ok) {
        const errData = await res.json().catch(() => ({}));
        throw new Error(errData.message || 'Failed to save banner');
      }

      showToast(`Banner "${bannerForm.title}" saved successfully.`);
      setEditingBanner(null);
      setBannerForm({
        title: '',
        subtitle: '',
        highlight_text: 'ATELIER EDITIONS 2026',
        description: '',
        cta_text: 'EXPLORE COLLECTION',
        cta_url: '/collection/all',
        desktop_image_url: '',
        mobile_image_url: '',
        bg_gradient: 'from-neutral-950 via-neutral-900 to-neutral-950',
        sort_order: (bannerSection.banners?.length || 0) + 1,
        is_active: true,
      });

      const secRes = await fetch(`${API_BASE}/admin/cms/sections`, {
        headers: { Authorization: `Bearer ${token}` },
      });
      if (secRes.ok) {
        const updatedSections = await secRes.json();
        setCmsSections(updatedSections);
        const updatedSec = updatedSections.find((s) => s.id === bannerSection.id);
        if (updatedSec) setBannerSection(updatedSec);
      }
    } catch (err) {
      alert(err.message);
    } finally {
      setSavingBanner(false);
    }
  };

  const handleDeleteBanner = async (id) => {
    if (!window.confirm('Delete this banner slide?')) return;

    try {
      const res = await fetch(`${API_BASE}/admin/cms/banners/${id}`, {
        method: 'DELETE',
        headers: { Authorization: `Bearer ${token}` },
      });

      if (res.ok) {
        showToast('Banner deleted.');
        const secRes = await fetch(`${API_BASE}/admin/cms/sections`, {
          headers: { Authorization: `Bearer ${token}` },
        });
        if (secRes.ok) {
          const updatedSections = await secRes.json();
          setCmsSections(updatedSections);
          const updatedSec = updatedSections.find((s) => s.id === bannerSection.id);
          if (updatedSec) setBannerSection(updatedSec);
        }
      }
    } catch (err) {
      alert(err.message);
    }
  };

  /* ---------------- INVENTORY ADJUSTMENT ACTIONS ---------------- */

  const openAdjustModal = (variant) => {
    setSelectedVariantForAdjust(variant);
    setAdjustForm({
      newStock: variant.stockQuantity,
      reason: 'Physical cycle count correction',
    });
    setIsAdjustModalOpen(true);
  };

  const handleSaveStockAdjustment = async (e) => {
    e.preventDefault();
    if (!selectedVariantForAdjust) return;
    if (!adjustForm.reason.trim()) {
      alert('Please enter a valid reason for this stock adjustment.');
      return;
    }

    setAdjustingStock(true);
    try {
      const res = await fetch(`${API_BASE}/admin/inventory/adjust`, {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          Authorization: `Bearer ${token}`,
        },
        body: JSON.stringify({
          variantId: selectedVariantForAdjust.id,
          newStock: Number(adjustForm.newStock),
          reason: adjustForm.reason.trim(),
        }),
      });

      if (!res.ok) {
        const err = await res.json().catch(() => ({}));
        throw new Error(err.message || 'Failed to adjust inventory stock.');
      }

      const result = await res.json();
      showToast(`SKU ${result.sku} stock adjusted to ${result.newStock}!`);
      setIsAdjustModalOpen(false);
      fetchDashboardData();
      if (refreshCatalog) refreshCatalog();
    } catch (err) {
      alert(err.message);
    } finally {
      setAdjustingStock(false);
    }
  };

  const handleUpdateProductStatus = async (productId, status) => {
    try {
      const res = await fetch(`${API_BASE}/admin/products/${productId}/status`, {
        method: 'PATCH',
        headers: {
          'Content-Type': 'application/json',
          Authorization: `Bearer ${token}`,
        },
        body: JSON.stringify({ status }),
      });

      if (!res.ok) throw new Error('Failed to update product status');
      showToast(`Product status set to "${status}"!`);
      fetchDashboardData();
      if (refreshCatalog) refreshCatalog();
    } catch (err) {
      alert(err.message);
    }
  };

  /* ---------------- CATEGORY ACTIONS ---------------- */

  const openCategoryModal = (cat = null) => {
    if (cat) {
      setEditingCategory(cat);
      setCategoryForm({
        name: cat.name,
        slug: cat.slug,
        description: cat.description || '',
        imageUrl: cat.imageUrl || '',
        isActive: cat.isActive !== false,
        parentCategories: cat.parentCategories || [],
      });
    } else {
      setEditingCategory(null);
      setCategoryForm({
        name: '',
        slug: '',
        description: '',
        imageUrl: '',
        isActive: true,
        parentCategories: [],
      });
    }
    setIsCategoryModalOpen(true);
  };

  const handleSaveCategory = async (e) => {
    e.preventDefault();
    const headers = {
      'Content-Type': 'application/json',
      Authorization: `Bearer ${token}`,
    };

    try {
      if (editingCategory) {
        const res = await fetch(`${API_BASE}/admin/categories/${editingCategory.id}`, {
          method: 'PUT',
          headers,
          body: JSON.stringify(categoryForm),
        });
        if (!res.ok) throw new Error('Failed to update category');
        showToast(`Category "${categoryForm.name}" updated!`);
      } else {
        const res = await fetch(`${API_BASE}/admin/categories`, {
          method: 'POST',
          headers,
          body: JSON.stringify(categoryForm),
        });
        if (!res.ok) {
          const err = await res.json();
          throw new Error(err.message || 'Failed to create category');
        }
        showToast(`Category "${categoryForm.name}" created!`);
      }
      setIsCategoryModalOpen(false);
      fetchDashboardData();
      if (refreshCatalog) refreshCatalog();
    } catch (err) {
      alert(err.message);
    }
  };

  const handleDeleteCategory = async (id, name) => {
    if (!window.confirm(`Are you sure you want to delete category "${name}"?`)) return;

    try {
      const res = await fetch(`${API_BASE}/admin/categories/${id}`, {
        method: 'DELETE',
        headers: { Authorization: `Bearer ${token}` },
      });
      if (res.ok) {
        showToast(`Category "${name}" deleted.`);
        fetchDashboardData();
        if (refreshCatalog) refreshCatalog();
      }
    } catch (err) {
      alert(err.message);
    }
  };

  /* ---------------- PRODUCT ACTIONS ---------------- */

  const openProductEditor = (prod = null) => {
    setEditingProduct(prod);
    setActiveTab('product-editor');
  };

  const handleDeleteProduct = async (id, title) => {
    if (!window.confirm(`Are you sure you want to delete "${title}"?`)) return;

    try {
      const res = await fetch(`${API_BASE}/admin/products/${id}`, {
        method: 'DELETE',
        headers: { Authorization: `Bearer ${token}` },
      });
      if (res.ok) {
        showToast(`Product deleted.`);
        fetchDashboardData();
        if (refreshCatalog) refreshCatalog();
      }
    } catch (err) {
      alert(err.message);
    }
  };

  const handleToggleProductStock = async (product) => {
    const updatedState = !product.inStock;
    try {
      const res = await fetch(`${API_BASE}/admin/inventory/${product.id}`, {
        method: 'PATCH',
        headers: {
          'Content-Type': 'application/json',
          Authorization: `Bearer ${token}`,
        },
        body: JSON.stringify({ inStock: updatedState }),
      });

      if (res.ok) {
        setProducts((prev) =>
          prev.map((p) => (p.id === product.id ? { ...p, inStock: updatedState } : p)),
        );
        showToast(`${product.title.slice(0, 20)}... set to ${updatedState ? 'In Stock' : 'Out of Stock'}`);
        if (refreshCatalog) refreshCatalog();
      }
    } catch (err) {
      console.error(err);
    }
  };

  /* ---------------- ORDER STATUS UPDATE ---------------- */

  const handleUpdateOrderStatus = async (orderNumber, status) => {
    try {
      const res = await fetch(`${API_BASE}/admin/orders/${orderNumber}/status`, {
        method: 'PATCH',
        headers: {
          'Content-Type': 'application/json',
          Authorization: `Bearer ${token}`,
        },
        body: JSON.stringify({ status }),
      });

      if (!res.ok) throw new Error('Failed to update order status');

      showToast(`Order ${orderNumber} status updated to "${status}"!`);
      fetchDashboardData();
    } catch (err) {
      alert(`Error updating order status: ${err.message}`);
    }
  };

  /* ---------------- SHIPPING & FULFILLMENT HANDLERS ---------------- */

  const handleOpenFulfillModal = (order) => {
    const today = new Date().toISOString().split('T')[0];
    setFulfillForm({
      orderNumber: order.orderNumber,
      courier: 'Shiprocket',
      weightGrams: 500,
      length: 25,
      breadth: 20,
      height: 5,
      pickupDate: today,
      pickupSlot: 'Morning (10:00 AM - 01:00 PM)',
    });
    setIsFulfillModalOpen(true);
  };

  const handleFulfillOrderSubmit = async (e) => {
    e.preventDefault();
    setFulfillingOrder(true);
    try {
      const res = await fetch(`${API_BASE}/admin/shipments/fulfill`, {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          Authorization: `Bearer ${token}`,
        },
        body: JSON.stringify(fulfillForm),
      });

      if (!res.ok) {
        const err = await res.json().catch(() => ({}));
        throw new Error(err.message || 'Failed to fulfill order');
      }

      const data = await res.json();
      showToast(`Order ${fulfillForm.orderNumber} fulfilled via ${data.shipment?.courier}! AWB: ${data.shipment?.awbNumber}`);
      setIsFulfillModalOpen(false);
      fetchDashboardData();
    } catch (err) {
      alert(`Fulfillment Error: ${err.message}`);
    } finally {
      setFulfillingOrder(false);
    }
  };

  const handleViewShippingLabel = async (awbNumber) => {
    try {
      const res = await fetch(`${API_BASE}/admin/shipments/${awbNumber}/label`, {
        headers: { Authorization: `Bearer ${token}` },
      });
      if (!res.ok) throw new Error('Failed to retrieve shipping label');
      const data = await res.json();
      setActiveLabelData(data);
      setIsLabelModalOpen(true);
    } catch (err) {
      alert(`Label Retrieval Error: ${err.message}`);
    }
  };

  const handleOpenPickupModal = (awbNumber) => {
    setActivePickupAwb(awbNumber);
    setPickupForm({
      pickupDate: new Date().toISOString().split('T')[0],
      pickupSlot: 'Morning (10:00 AM - 01:00 PM)',
    });
    setIsPickupModalOpen(true);
  };

  const handleSchedulePickupSubmit = async (e) => {
    e.preventDefault();
    setSchedulingPickup(true);
    try {
      const res = await fetch(`${API_BASE}/admin/shipments/${activePickupAwb}/pickup`, {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          Authorization: `Bearer ${token}`,
        },
        body: JSON.stringify(pickupForm),
      });

      if (!res.ok) {
        const err = await res.json().catch(() => ({}));
        throw new Error(err.message || 'Failed to schedule pickup');
      }

      const data = await res.json();
      showToast(`Warehouse pickup scheduled for AWB ${activePickupAwb}! Token: ${data.pickupToken}`);
      setIsPickupModalOpen(false);
      fetchDashboardData();
    } catch (err) {
      alert(`Pickup Scheduling Error: ${err.message}`);
    } finally {
      setSchedulingPickup(false);
    }
  };

  // If not logged in, show secure login card
  if (!token) {
    return (
      <div className="min-h-[85vh] flex items-center justify-center px-4 py-12 bg-neutral-950 text-white">
        <div className="w-full max-w-md bg-neutral-900 border border-neutral-800 rounded-3xl p-8 shadow-2xl space-y-6">
          <div className="text-center space-y-2">
            <div className="flex justify-center mb-3">
              <BrandLogo
                variant="dark"
                className="h-20 w-auto drop-shadow-xl"
              />
            </div>
            <h2 className="text-2xl font-black tracking-tight mt-4">Admin Control Center</h2>
            <p className="text-xs text-neutral-400">
              Enter your authorized staff credentials from system environment
            </p>
          </div>

          <form onSubmit={handleLogin} className="space-y-4">
            <div>
              <label className="text-xs font-bold text-neutral-300">Admin Email</label>
              <input
                type="email"
                required
                value={loginEmail}
                onChange={(e) => setLoginEmail(e.target.value)}
                placeholder="admin@dsstextiles.in"
                className="mt-1 w-full px-4 py-3 bg-neutral-800 border border-neutral-700 rounded-2xl text-xs font-bold text-white focus:outline-hidden focus:border-amber-400"
              />
            </div>

            <div>
              <label className="text-xs font-bold text-neutral-300">Password</label>
              <input
                type="password"
                required
                value={loginPassword}
                onChange={(e) => setLoginPassword(e.target.value)}
                placeholder="••••••••"
                className="mt-1 w-full px-4 py-3 bg-neutral-800 border border-neutral-700 rounded-2xl text-xs font-bold text-white focus:outline-hidden focus:border-amber-400"
              />
            </div>

            {loginError && (
              <div className="p-3 bg-red-950/80 border border-red-800 text-red-200 text-xs font-bold rounded-2xl flex items-center gap-2">
                <AlertCircle className="w-4 h-4 shrink-0 text-red-400" />
                <span>{loginError}</span>
              </div>
            )}

            <button
              type="submit"
              disabled={loginLoading}
              className="w-full py-3.5 bg-amber-400 text-black font-black text-xs uppercase tracking-wider rounded-full hover:bg-amber-300 transition-all flex items-center justify-center gap-2 shadow-lg disabled:opacity-50"
            >
              {loginLoading ? 'Authenticating...' : 'Sign In to Admin Panel'}
            </button>

          </form>
        </div>
      </div>
    );
  }

  // Filtered views
  const filteredOrders = orders.filter((o) =>
    orderFilter === 'all' ? true : o.orderStatus === orderFilter,
  );

  const filteredProducts = products.filter((p) => {
    const matchesCat =
      selectedCategoryFilter === 'all' ? true : p.category === selectedCategoryFilter;
    const matchesSearch =
      p.title.toLowerCase().includes(productSearch.toLowerCase()) ||
      p.category.toLowerCase().includes(productSearch.toLowerCase()) ||
      (p.sku && p.sku.toLowerCase().includes(productSearch.toLowerCase()));
    return matchesCat && matchesSearch;
  });

  const filteredVariants = (inventoryOverview?.variants || []).filter((v) => {
    const q = (inventorySearch || '').toLowerCase();
    const matchesSearch =
      !q ||
      (v.sku && v.sku.toLowerCase().includes(q)) ||
      (v.productTitle && v.productTitle.toLowerCase().includes(q)) ||
      (v.size && v.size.toLowerCase().includes(q));

    if (!matchesSearch) return false;

    if (inventoryFilter === 'low_stock') {
      return v.stockQuantity > 0 && v.stockQuantity <= (v.lowStockThreshold || 5);
    }
    if (inventoryFilter === 'out_of_stock') {
      return v.stockQuantity === 0;
    }
    if (inventoryFilter === 'in_stock') {
      return v.stockQuantity > 0;
    }
    return true;
  });

  const filteredPromotions = promotions.filter((p) => {
    const q = (promotionsSearch || '').toLowerCase();
    const matchesSearch =
      !q ||
      p.name.toLowerCase().includes(q) ||
      (p.code && p.code.toLowerCase().includes(q)) ||
      p.promoType.toLowerCase().includes(q);

    if (!matchesSearch) return false;

    if (promotionsFilter === 'active') return p.isActive;
    if (promotionsFilter === 'inactive') return !p.isActive;
    if (promotionsFilter === 'automatic') return p.isAutomatic;
    if (promotionsFilter === 'coupon') return !p.isAutomatic && Boolean(p.code);

    return true;
  });

  // Authoritative variant low stock metrics synchronized across Revenue and Variant Inventory tabs
  const authoritativeLowStockCount = inventoryOverview?.lowStockCount !== undefined
    ? Number(inventoryOverview.lowStockCount)
    : Number(analytics?.overview?.inventoryHealth?.lowStockCount ?? 0);

  const authoritativeLowStockItems = (
    inventoryOverview?.variants?.filter(
      (v) => v.stockQuantity > 0 && v.stockQuantity <= (v.lowStockThreshold || 5)
    ) ||
    analytics?.overview?.inventoryHealth?.lowStockItems ||
    []
  );

  const navItems = [
    {
      id: 'analytics',
      label: 'Revenue',
      icon: TrendingUp,
      badge: null,
    },
    {
      id: 'traffic',
      label: 'Traffic',
      icon: Eye,
      badge: null,
    },
    {
      id: 'orders',
      label: 'Orders',
      icon: ShoppingCart,
      badge: null,
    },
    {
      id: 'categories',
      label: 'Categories',
      icon: Layers,
      badge: null,
    },
    {
      id: 'products',
      label: 'Products',
      icon: Package,
      badge: null,
    },
    {
      id: 'product-editor',
      label: editingProduct ? 'Edit Product' : 'Add Product',
      icon: Plus,
      badge: null,
    },
    {
      id: 'inventory',
      label: 'Variant Inventory',
      icon: Boxes,
      badge: authoritativeLowStockCount > 0 ? (
        <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded-full text-[10px] font-black bg-amber-500/20 text-amber-300 border border-amber-500/30">
          <span className="w-1.5 h-1.5 rounded-full bg-amber-400 animate-pulse" />
          {authoritativeLowStockCount}
        </span>
      ) : null,
    },
    {
      id: 'promotions',
      label: 'Promotions & Coupons',
      icon: Tag,
      badge: null,
    },
    {
      id: 'cms',
      label: 'Homepage CMS',
      icon: LayoutTemplate,
      badge: null,
    },
    {
      id: 'home-studio',
      label: 'Home Studio',
      icon: Wand2,
      badge: (
        <span className="inline-flex items-center px-1.5 py-0.5 rounded-full text-[9px] font-black bg-amber-500/20 text-amber-300 border border-amber-500/30">
          NEW
        </span>
      ),
    },
    {
      id: 'banner-studio',
      label: 'Banner Studio',
      icon: Sparkles,
      badge: (
        <span className="inline-flex items-center gap-1 px-1.5 py-0.5 rounded-full text-[9px] font-black bg-amber-500/20 text-amber-300 border border-amber-500/30">
          20
        </span>
      ),
    },
    {
      id: 'dept-banners',
      label: 'Department Banners',
      icon: ImageIcon,
      badge: null,
    },
    {
      id: 'customers',
      label: 'Customers',
      icon: Users,
      badge: null,
    },
    {
      id: 'returns',
      label: 'Returns',
      icon: RotateCcw,
      badge: analytics?.overview?.pendingReturns > 0 ? (
        <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded-full text-[10px] font-black bg-red-500/20 text-red-300 border border-red-500/30">
          <span className="w-1.5 h-1.5 rounded-full bg-red-500 animate-pulse" />
          {analytics.overview.pendingReturns}
        </span>
      ) : null,
    },
    {
      id: 'reviews',
      label: 'Reviews',
      icon: Star,
      badge: analytics?.overview?.pendingReviews > 0 ? (
        <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded-full text-[10px] font-black bg-amber-500/20 text-amber-300 border border-amber-500/30">
          <span className="w-1.5 h-1.5 rounded-full bg-amber-400 animate-pulse" />
          {analytics.overview.pendingReviews}
        </span>
      ) : null,
    },
  ];

  if (adminUser?.role === 'super_admin' || adminUser?.role === 'superadmin') {
    navItems.push({
      id: 'audit-logs',
      label: 'Audit Trail',
      icon: ShieldCheck,
      badge: null,
    });
  }

  const currentTabLabel = navItems.find((n) => n.id === activeTab)?.label || 'Dashboard';

  return (
    <div className="min-h-screen bg-neutral-950 flex flex-col md:flex-row">
      {/* Toast Notification */}
      {successToast && (
        <div className="fixed bottom-6 right-6 z-50 bg-black text-white px-5 py-3 rounded-full text-xs font-black shadow-2xl flex items-center gap-2 border border-neutral-800 animate-slideUp">
          <CheckCircle2 className="w-4 h-4 text-emerald-400" />
          <span>{successToast}</span>
        </div>
      )}

      {/* MOBILE TOP BAR (visible on < md screens) */}
      <div className="md:hidden bg-neutral-950/95 backdrop-blur-md text-white border-b border-neutral-800 px-4 py-3 flex items-center justify-between sticky top-0 z-40 shadow-xs">
        <div className="flex items-center gap-3 min-w-0">
          <button
            type="button"
            onClick={() => setIsMobileSidebarOpen(true)}
            className="p-2.5 rounded-xl bg-neutral-900 text-neutral-300 hover:text-white border border-neutral-800 focus:outline-hidden active:scale-95 transition-transform cursor-pointer"
            aria-label="Open sidebar"
          >
            <Menu className="w-5 h-5" />
          </button>
          <div className="flex items-center gap-2.5 min-w-0">
            <BrandLogo
              variant="dark"
              className="h-8 w-auto shrink-0 drop-shadow-sm"
            />
            <div className="flex items-center gap-1.5 min-w-0">
              <span className="text-[9px] font-black text-amber-400 bg-amber-950/80 border border-amber-800/60 px-2 py-0.5 rounded-full uppercase tracking-wider shrink-0">
                ADMIN
              </span>
              <span className="text-neutral-600 font-bold">•</span>
              <span className="text-xs font-black text-white truncate uppercase tracking-wider">
                {currentTabLabel}
              </span>
            </div>
          </div>
        </div>

        <div className="flex items-center gap-2 shrink-0">
          <button
            type="button"
            onClick={() => {
              setEditingProduct(null);
              setActiveTab('product-editor');
            }}
            className="px-3 py-1.5 rounded-xl bg-amber-400 hover:bg-amber-300 text-black font-black text-[11px] uppercase tracking-wider flex items-center gap-1 shadow-sm active:scale-95 transition-all cursor-pointer"
            title="Add New Product"
          >
            <Plus className="w-3.5 h-3.5 stroke-[3]" />
            <span>Add</span>
          </button>

          <button
            type="button"
            onClick={handleLogout}
            className="p-2 rounded-xl bg-neutral-900 text-neutral-400 hover:text-red-400 border border-neutral-800 transition-colors cursor-pointer"
            title="Logout"
          >
            <LogOut className="w-4 h-4" />
          </button>
        </div>
      </div>

      {/* MOBILE SIDEBAR BACKDROP */}
      {isMobileSidebarOpen && (
        <div
          className="fixed inset-0 bg-black/80 backdrop-blur-sm z-50 md:hidden transition-opacity duration-300 animate-fadeIn"
          onClick={() => setIsMobileSidebarOpen(false)}
          aria-hidden="true"
        />
      )}

      {/* SIDEBAR NAVIGATION (sticky vertical column on desktop, slide-over drawer on mobile) */}
      <aside
        className={`fixed inset-y-0 left-0 z-[60] w-72 sm:w-80 max-w-[85vw] h-[100dvh] bg-neutral-950 text-white border-r border-neutral-800 flex flex-col justify-between transition-[transform,width] duration-300 ease-out shadow-2xl ${
          isMobileSidebarOpen ? 'translate-x-0' : '-translate-x-full'
        } md:translate-x-0 md:sticky md:top-0 md:bottom-auto md:left-auto md:inset-auto md:h-screen md:max-h-screen ${sidebarCollapsed ? 'md:w-[76px]' : 'md:w-68 lg:w-72'} md:shrink-0 md:z-30 md:shadow-none`}
      >
        {/* Brand / Logo Header with High Contrast Surface */}
        <div className={`p-4 border-b border-neutral-800/90 ${sidebarCollapsed ? 'md:px-3' : ''}`}>
          <div className={`bg-neutral-900/90 border border-neutral-800 rounded-2xl p-3 flex items-center justify-between shadow-md ${sidebarCollapsed ? 'md:p-1.5 md:justify-center' : ''}`}>
            <div className="flex items-center gap-3 min-w-0">
              <button
                type="button"
                onClick={() => sidebarCollapsed && setSidebarCollapsed(false)}
                className={`shrink-0 rounded-full ${sidebarCollapsed ? 'md:cursor-pointer md:hover:ring-2 md:hover:ring-amber-400/70 transition-shadow' : 'cursor-default'}`}
                title={sidebarCollapsed ? 'Show sidebar (Ctrl+B)' : undefined}
                aria-label={sidebarCollapsed ? 'Show sidebar' : 'DSS'}
                tabIndex={sidebarCollapsed ? 0 : -1}
              >
                <BrandLogo
                  variant="dark"
                  className="h-10 w-auto shrink-0 drop-shadow-sm"
                />
              </button>
              <div className={`flex flex-col min-w-0 ${sidebarCollapsed ? 'md:hidden' : ''}`}>
                <span className="text-xs font-black text-white tracking-widest uppercase truncate">
                  DSS ADMIN
                </span>
                <div className="flex items-center gap-1.5 mt-0.5">
                  <span className="text-[9px] font-black text-amber-400 uppercase tracking-wider">
                    ATELIER ADMIN
                  </span>
                  <span className="w-1.5 h-1.5 rounded-full bg-emerald-400 animate-pulse" />
                </div>
              </div>
            </div>
            <button
              type="button"
              onClick={() => setIsMobileSidebarOpen(false)}
              className="md:hidden p-1.5 rounded-xl text-neutral-400 hover:text-white bg-neutral-800 border border-neutral-700 transition-colors cursor-pointer"
              aria-label="Close sidebar"
            >
              <X className="w-4 h-4" />
            </button>
            {!sidebarCollapsed && (
              <button
                type="button"
                onClick={toggleSidebar}
                className="hidden md:flex p-1.5 rounded-xl text-neutral-400 hover:text-amber-400 bg-neutral-800/70 hover:bg-neutral-800 border border-neutral-700 transition-colors cursor-pointer shrink-0"
                title="Hide sidebar (Ctrl+B)"
                aria-label="Hide sidebar"
              >
                <PanelLeftClose className="w-4 h-4" />
              </button>
            )}
          </div>
        </div>

        {/* Quick Add Product Featured Action */}
        <div className={`px-3.5 pt-3 pb-1 ${sidebarCollapsed ? 'md:px-3' : ''}`}>
          <button
            type="button"
            onClick={() => {
              setEditingProduct(null);
              setActiveTab('product-editor');
              setIsMobileSidebarOpen(false);
            }}
            title="Add New Product"
            className={`w-full py-2.5 px-3.5 ${sidebarCollapsed ? 'md:px-0' : ''} rounded-xl flex items-center justify-center gap-2 font-black text-xs uppercase tracking-wider transition-all shadow-md cursor-pointer ${
              activeTab === 'product-editor'
                ? 'bg-amber-400 text-neutral-950 shadow-amber-400/25 ring-2 ring-amber-300'
                : 'bg-gradient-to-r from-amber-400 to-amber-500 hover:from-amber-300 hover:to-amber-400 text-neutral-950 shadow-amber-400/15 active:scale-95'
            }`}
          >
            <Plus className="w-4 h-4 stroke-[3]" />
            <span className={sidebarCollapsed ? 'md:hidden' : ''}>Add New Product</span>
          </button>
        </div>

        {/* Vertical Navigation List with High Contrast */}
        <div className={`flex-1 overflow-y-auto overflow-x-hidden px-3.5 py-3 space-y-1 scrollbar-thin ${sidebarCollapsed ? 'md:px-3' : ''}`}>
          <div className={`px-2 pb-1.5 pt-1 ${sidebarCollapsed ? 'md:hidden' : ''}`}>
            <span className="text-[10px] font-black text-neutral-400 uppercase tracking-widest">
              MANAGEMENT CONSOLE
            </span>
          </div>
          {sidebarCollapsed && <div className="hidden md:block mx-2 mb-2 border-t border-neutral-800" />}
          {navItems.map((item) => {
            const isActive = activeTab === item.id;
            const Icon = item.icon;
            return (
              <button
                key={item.id}
                type="button"
                onClick={() => {
                  setActiveTab(item.id);
                  setIsMobileSidebarOpen(false);
                }}
                title={sidebarCollapsed ? item.label : undefined}
                aria-label={item.label}
                className={`relative w-full flex items-center justify-between px-3.5 py-2.5 ${sidebarCollapsed ? 'md:justify-center md:px-0' : ''} rounded-xl text-xs font-bold transition-all text-left group active:scale-[0.98] cursor-pointer ${
                  isActive
                    ? 'bg-amber-400 text-neutral-950 font-black shadow-md shadow-amber-400/20 border border-amber-300'
                    : 'text-neutral-300 hover:text-white hover:bg-neutral-900/90 border border-transparent hover:border-neutral-800'
                }`}
              >
                <div className="flex items-center gap-3 min-w-0">
                  <Icon
                    className={`w-4 h-4 shrink-0 transition-colors ${
                      isActive ? 'text-neutral-950 stroke-[2.5]' : 'text-neutral-400 group-hover:text-amber-400'
                    }`}
                  />
                  <span className={`truncate ${sidebarCollapsed ? 'md:hidden' : ''}`}>{item.label}</span>
                </div>
                {sidebarCollapsed ? (
                  <>
                    <span className="md:hidden">{item.badge}</span>
                    {item.badge && (
                      <span className="hidden md:block absolute top-1.5 right-2 w-2 h-2 rounded-full bg-amber-400 ring-2 ring-neutral-950" />
                    )}
                  </>
                ) : (
                  item.badge
                )}
              </button>
            );
          })}
        </div>

        {/* User Profile & Logout Bottom Section with Contrasting Card */}
        <div className={`p-4 border-t border-neutral-800/80 bg-neutral-950 shrink-0 safe-area-pb ${sidebarCollapsed ? 'md:px-3' : ''}`}>
          <div className={`flex items-center justify-between gap-3 p-3 rounded-2xl bg-neutral-900 border border-neutral-800 shadow-md ${sidebarCollapsed ? 'md:p-1.5 md:justify-center' : ''}`}>
            <div className={`min-w-0 flex-1 ${sidebarCollapsed ? 'md:hidden' : ''}`}>
              <span className="text-xs font-bold text-white block truncate">
                {adminUser?.email || 'admin@dsstextiles.in'}
              </span>
              <span className="text-[9px] font-black uppercase text-amber-400 tracking-wider">
                {adminUser?.role?.replace('_', ' ') || 'Super Admin'}
              </span>
            </div>
            <button
              type="button"
              onClick={handleLogout}
              className="p-2 rounded-xl bg-neutral-800 hover:bg-red-500/20 hover:text-red-400 hover:border-red-500/40 border border-neutral-700 text-neutral-300 transition-colors shrink-0 cursor-pointer"
              title="Logout"
            >
              <LogOut className="w-4 h-4" />
            </button>
          </div>
        </div>
      </aside>

      {/* MAIN CONTENT AREA */}
      <main className="flex-1 min-w-0 bg-neutral-50 min-h-screen flex flex-col pb-28 md:pb-20">
        {/* Desktop Top Header Bar */}
        <header className="hidden md:flex items-center justify-between px-8 py-4 bg-white border-b border-neutral-200 sticky top-0 z-30 shadow-xs">
          <div className="flex items-center gap-4 min-w-0">
          <button
            type="button"
            onClick={toggleSidebar}
            className="p-2.5 rounded-xl bg-neutral-100 hover:bg-amber-50 text-neutral-600 hover:text-amber-700 border border-neutral-200 hover:border-amber-200 transition-colors cursor-pointer shrink-0"
            title={sidebarCollapsed ? 'Show sidebar (Ctrl+B)' : 'Hide sidebar (Ctrl+B)'}
            aria-label={sidebarCollapsed ? 'Show sidebar' : 'Hide sidebar'}
            aria-expanded={!sidebarCollapsed}
          >
            {sidebarCollapsed ? <PanelLeftOpen className="w-4 h-4" /> : <PanelLeftClose className="w-4 h-4" />}
          </button>
          <div className="min-w-0">
            <div className="flex items-center gap-2">
              <span className="text-xs font-bold text-neutral-400 uppercase tracking-wider">DSS Admin</span>
              <span className="text-xs text-neutral-300">/</span>
              <span className="text-xs font-black text-neutral-900 uppercase tracking-wider">
                {currentTabLabel}
              </span>
            </div>
            <h1 className="text-xl font-black text-neutral-900 tracking-tight mt-0.5">
              {currentTabLabel}
            </h1>
          </div>
          </div>

          <div className="flex items-center gap-3">
            <div className="text-right">
              <span className="text-xs font-bold text-neutral-700 block">{adminUser?.email}</span>
              <span className="text-[9px] font-black uppercase text-amber-700 bg-amber-50 border border-amber-200 px-2 py-0.5 rounded-full inline-block">
                {adminUser?.role?.replace('_', ' ') || 'Super Admin'}
              </span>
            </div>
            <button
              type="button"
              onClick={handleLogout}
              className="px-3.5 py-2 rounded-xl bg-neutral-100 hover:bg-neutral-200 text-neutral-700 text-xs font-bold transition-colors flex items-center gap-1.5 cursor-pointer"
              title="Logout"
            >
              <LogOut className="w-3.5 h-3.5" />
              <span>Sign Out</span>
            </button>
          </div>
        </header>

        {/* Tab Content Container */}
        <div className="flex-1 max-w-7xl w-full mx-auto px-3.5 sm:px-6 lg:px-8 py-5 sm:py-8">
        {/* TAB: SITE TRAFFIC (daily visitors + add-to-carts) */}
        {activeTab === 'traffic' && (
          <div className="space-y-8 animate-fadeIn">
            <div className="flex flex-col sm:flex-row justify-between items-start sm:items-center gap-4">
              <div>
                <h3 className="text-xl font-black text-neutral-900 tracking-tight flex items-center gap-2">
                  <Eye className="w-5 h-5 text-neutral-800" />
                  <span>Site Traffic & Add-to-Carts</span>
                </h3>
                <p className="text-xs text-neutral-500 mt-0.5">
                  Unique visitors per day and how often each product is added to cart
                  {traffic?.range?.timeZone ? ` (days in ${traffic.range.timeZone})` : ''}. No IPs are stored.
                </p>
              </div>
              <div className="flex items-center gap-2">
                <div className="flex bg-neutral-100 rounded-full p-1" role="group" aria-label="Date range">
                  {[7, 30, 90].map((d) => (
                    <button
                      key={d}
                      onClick={() => setTrafficDays(d)}
                      aria-pressed={trafficDays === d}
                      className={`px-3 py-1.5 rounded-full text-xs font-bold transition-colors cursor-pointer ${
                        trafficDays === d ? 'bg-white text-neutral-900 shadow-xs' : 'text-neutral-500 hover:text-neutral-900'
                      }`}
                    >
                      {d} days
                    </button>
                  ))}
                </div>
                <button
                  onClick={fetchDashboardData}
                  disabled={loadingData}
                  className="px-4 py-2 bg-neutral-900 text-white rounded-full text-xs font-bold hover:bg-black transition-colors flex items-center gap-2 shadow-xs active:scale-95 cursor-pointer"
                >
                  <RefreshCw className={`w-3.5 h-3.5 ${loadingData ? 'animate-spin' : ''}`} />
                  <span>Refresh</span>
                </button>
              </div>
            </div>

            {!traffic && (
              <div className="bg-white p-8 rounded-3xl border border-neutral-200 text-sm text-neutral-500">
                {loadingData ? 'Loading traffic…' : 'No traffic data loaded yet.'}
              </div>
            )}

            {traffic && !traffic.trackingAvailable && (
              <div className="bg-amber-50 border border-amber-200 text-amber-900 p-4 rounded-2xl text-xs font-medium flex items-start gap-2">
                <AlertTriangle className="w-4 h-4 mt-0.5 shrink-0" />
                <span>
                  Traffic tracking isn't recording yet. Run the Supabase migration
                  <code className="mx-1 px-1 bg-amber-100 rounded">014_site_analytics.sql</code>
                  and make sure the API is connected to the database.
                </span>
              </div>
            )}

            {traffic && (
              <>
                <div className="grid grid-cols-2 lg:grid-cols-4 gap-4">
                  {[
                    { label: 'Visitors today', value: traffic.today?.visitors ?? 0, sub: `${traffic.today?.pageViews ?? 0} page views` },
                    { label: 'New visitors today', value: traffic.today?.newVisitors ?? 0, sub: 'First visit ever' },
                    { label: `Unique visitors (${traffic.range?.days ?? trafficDays}d)`, value: traffic.totals?.visitors ?? 0, sub: `${traffic.totals?.newVisitors ?? 0} new` },
                    { label: `Add-to-carts (${traffic.range?.days ?? trafficDays}d)`, value: traffic.totals?.cartAdds ?? 0, sub: `${traffic.totals?.cartUnits ?? 0} units` },
                  ].map((tile) => (
                    <div key={tile.label} className="bg-white p-5 sm:p-6 rounded-3xl border border-neutral-200 shadow-sm">
                      <p className="text-[10px] sm:text-xs font-bold text-neutral-400 uppercase tracking-wider">{tile.label}</p>
                      <h3 className="text-2xl font-black text-neutral-900 mt-1">{Number(tile.value).toLocaleString()}</h3>
                      <p className="text-[10px] text-neutral-500 font-medium mt-1.5">{tile.sub}</p>
                    </div>
                  ))}
                </div>

                {/* Daily unique visitors bar chart (single series, hover for details) */}
                {(() => {
                  const daily = traffic.daily || [];
                  const max = Math.max(1, ...daily.map((d) => d.visitors));
                  return (
                    <div className="bg-white p-5 sm:p-6 rounded-3xl border border-neutral-200 shadow-sm">
                      <div className="flex items-baseline justify-between mb-4">
                        <h4 className="text-sm font-black text-neutral-900">Unique visitors per day</h4>
                        <span className="text-[10px] font-bold text-neutral-400">Peak {max.toLocaleString()}</span>
                      </div>
                      <div className="relative h-44 flex items-end gap-[2px] border-b border-neutral-200" role="img" aria-label="Unique visitors per day">
                        {daily.map((d) => (
                          <div key={d.date} className="group relative flex-1 h-full flex items-end cursor-default">
                            <div
                              className="w-full rounded-t-[4px] bg-neutral-800 group-hover:bg-black transition-colors"
                              style={{ height: `${d.visitors > 0 ? Math.max(2, (d.visitors / max) * 100) : 0}%` }}
                            />
                            <div className="pointer-events-none absolute bottom-full left-1/2 -translate-x-1/2 mb-2 hidden group-hover:block z-10 whitespace-nowrap bg-neutral-900 text-white text-[10px] font-medium px-2.5 py-1.5 rounded-lg shadow-lg">
                              <div className="font-black">{d.date}</div>
                              <div>{d.visitors} visitors · {d.newVisitors} new</div>
                              <div>{d.pageViews} page views · {d.cartAdds} add-to-carts</div>
                            </div>
                          </div>
                        ))}
                      </div>
                      <div className="flex justify-between text-[10px] text-neutral-400 font-medium mt-1.5">
                        <span>{daily[0]?.date}</span>
                        <span>{daily[daily.length - 1]?.date}</span>
                      </div>
                    </div>
                  );
                })()}

                <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
                  {/* Top products by add-to-cart */}
                  <div className="bg-white rounded-3xl border border-neutral-200 shadow-sm overflow-hidden">
                    <div className="px-5 sm:px-6 py-4 border-b border-neutral-100">
                      <h4 className="text-sm font-black text-neutral-900">Add-to-carts by product</h4>
                    </div>
                    <div className="overflow-x-auto max-h-[480px]">
                      <table className="w-full text-xs">
                        <thead className="bg-neutral-50 text-neutral-500 uppercase text-[10px] tracking-wider sticky top-0">
                          <tr>
                            <th className="text-left px-5 py-2.5 font-bold">Product</th>
                            <th className="text-right px-3 py-2.5 font-bold">Adds</th>
                            <th className="text-right px-3 py-2.5 font-bold">Units</th>
                            <th className="text-right px-5 py-2.5 font-bold">Shoppers</th>
                          </tr>
                        </thead>
                        <tbody className="divide-y divide-neutral-100">
                          {(traffic.products || []).length === 0 && (
                            <tr>
                              <td colSpan={4} className="px-5 py-6 text-center text-neutral-400">No add-to-carts in this range yet.</td>
                            </tr>
                          )}
                          {(traffic.products || []).map((p) => (
                            <tr key={p.productId} className="hover:bg-neutral-50">
                              <td className="px-5 py-2.5 font-semibold text-neutral-900">{p.title}</td>
                              <td className="px-3 py-2.5 text-right font-black text-neutral-900">{p.adds}</td>
                              <td className="px-3 py-2.5 text-right text-neutral-600">{p.units}</td>
                              <td className="px-5 py-2.5 text-right text-neutral-600">{p.shoppers}</td>
                            </tr>
                          ))}
                        </tbody>
                      </table>
                    </div>
                  </div>

                  {/* Daily table (also the accessible view of the chart) */}
                  <div className="bg-white rounded-3xl border border-neutral-200 shadow-sm overflow-hidden">
                    <div className="px-5 sm:px-6 py-4 border-b border-neutral-100">
                      <h4 className="text-sm font-black text-neutral-900">Day by day</h4>
                    </div>
                    <div className="overflow-x-auto max-h-[480px]">
                      <table className="w-full text-xs">
                        <thead className="bg-neutral-50 text-neutral-500 uppercase text-[10px] tracking-wider sticky top-0">
                          <tr>
                            <th className="text-left px-5 py-2.5 font-bold">Date</th>
                            <th className="text-right px-3 py-2.5 font-bold">Visitors</th>
                            <th className="text-right px-3 py-2.5 font-bold">New</th>
                            <th className="text-right px-3 py-2.5 font-bold">Views</th>
                            <th className="text-right px-5 py-2.5 font-bold">Cart adds</th>
                          </tr>
                        </thead>
                        <tbody className="divide-y divide-neutral-100">
                          {[...(traffic.daily || [])].reverse().map((d) => (
                            <tr key={d.date} className="hover:bg-neutral-50">
                              <td className="px-5 py-2.5 font-semibold text-neutral-900">{d.date}</td>
                              <td className="px-3 py-2.5 text-right font-black text-neutral-900">{d.visitors}</td>
                              <td className="px-3 py-2.5 text-right text-neutral-600">{d.newVisitors}</td>
                              <td className="px-3 py-2.5 text-right text-neutral-600">{d.pageViews}</td>
                              <td className="px-5 py-2.5 text-right text-neutral-600">{d.cartAdds}</td>
                            </tr>
                          ))}
                        </tbody>
                      </table>
                    </div>
                  </div>
                </div>
              </>
            )}
          </div>
        )}

        {/* TAB 1: REVENUE & ANALYTICS */}
        {activeTab === 'analytics' && analytics && (
          <div className="space-y-8 animate-fadeIn">
            {/* Header + Refresh */}
            <div className="flex flex-col sm:flex-row justify-between items-start sm:items-center gap-4">
              <div>
                <h3 className="text-xl font-black text-neutral-900 tracking-tight flex items-center gap-2">
                  <TrendingUp className="w-5 h-5 text-neutral-800" />
                  <span>Revenue & Financial Performance</span>
                </h3>
                <p className="text-xs text-neutral-500 mt-0.5">
                  Authoritative D2C net revenue, multi-courier logistics distribution, and variant stock monitoring
                </p>
              </div>
              <button
                onClick={fetchDashboardData}
                disabled={loadingData}
                className="px-4 py-2 bg-neutral-900 text-white rounded-full text-xs font-bold hover:bg-black transition-colors flex items-center gap-2 shadow-xs active:scale-95 cursor-pointer"
              >
                <RefreshCw className={`w-3.5 h-3.5 ${loadingData ? 'animate-spin' : ''}`} />
                <span>Sync Performance</span>
              </button>
            </div>

            {/* Stat Cards */}
            <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
              <div className="bg-white p-6 rounded-3xl border border-neutral-200 shadow-sm flex items-center justify-between">
                <div>
                  <p className="text-xs font-bold text-neutral-400 uppercase tracking-wider">Net D2C Revenue</p>
                  <h3 className="text-2xl font-black text-neutral-900 mt-1">₹{(analytics.overview?.netRevenue ?? analytics.overview?.totalRevenue ?? 0).toLocaleString()}</h3>
                  <div className="text-[10px] text-neutral-500 font-medium mt-1.5 flex flex-wrap gap-1">
                    <span className="text-emerald-700 bg-emerald-50 px-1.5 py-0.5 rounded font-bold">
                      Gross: ₹{(analytics.overview?.grossRevenue ?? 0).toLocaleString()}
                    </span>
                    {(analytics.overview?.refundedRevenue ?? 0) > 0 && (
                      <span className="text-red-700 bg-red-50 px-1.5 py-0.5 rounded font-bold">
                        Refunds: -₹{(analytics.overview?.refundedRevenue ?? 0).toLocaleString()}
                      </span>
                    )}
                  </div>
                </div>
                <div className="w-12 h-12 rounded-2xl bg-amber-50 text-amber-700 flex items-center justify-center font-black text-lg">
                  ₹
                </div>
              </div>

              <div className="bg-white p-6 rounded-3xl border border-neutral-200 shadow-sm flex items-center justify-between">
                <div>
                  <p className="text-xs font-bold text-neutral-400 uppercase tracking-wider">Total Orders</p>
                  <h3 className="text-2xl font-black text-neutral-900 mt-1">{analytics.overview?.totalOrders ?? 0}</h3>
                  <div className="text-[10px] text-neutral-500 font-medium mt-1.5 flex gap-1">
                    <span className="text-blue-700 bg-blue-50 px-1.5 py-0.5 rounded font-bold">
                      {analytics.overview?.paidOrdersCount ?? 0} Paid
                    </span>
                    {(analytics.overview?.cancelledOrdersCount ?? 0) > 0 && (
                      <span className="text-neutral-600 bg-neutral-100 px-1.5 py-0.5 rounded font-bold">
                        {analytics.overview?.cancelledOrdersCount} Cancelled
                      </span>
                    )}
                  </div>
                </div>
                <div className="w-12 h-12 rounded-2xl bg-blue-50 text-blue-700 flex items-center justify-center">
                  <ShoppingCart className="w-6 h-6" />
                </div>
              </div>

              <div className="bg-white p-6 rounded-3xl border border-neutral-200 shadow-sm flex items-center justify-between">
                <div>
                  <p className="text-xs font-bold text-neutral-400 uppercase tracking-wider">Average Order Value</p>
                  <h3 className="text-2xl font-black text-neutral-900 mt-1">₹{analytics.overview?.averageOrderValue ?? 0}</h3>
                  <span className="text-[10px] font-bold text-neutral-500 mt-2 block">
                    Authoritative Net AOV
                  </span>
                </div>
                <div className="w-12 h-12 rounded-2xl bg-emerald-50 text-emerald-700 flex items-center justify-center">
                  <TrendingUp className="w-6 h-6" />
                </div>
              </div>

              <div className="bg-white p-6 rounded-3xl border border-neutral-200 shadow-sm flex items-center justify-between">
                <div>
                  <p className="text-xs font-bold text-neutral-400 uppercase tracking-wider">Customer Retention</p>
                  <h3 className="text-2xl font-black text-neutral-900 mt-1">{analytics.overview?.totalCustomers ?? 0}</h3>
                  <div className="text-[10px] text-neutral-500 font-medium mt-1.5 flex gap-1">
                    <span className="text-purple-700 bg-purple-50 px-1.5 py-0.5 rounded font-bold">
                      {analytics.overview?.pendingReturns ?? 0} Pending Returns
                    </span>
                  </div>
                </div>
                <div className="w-12 h-12 rounded-2xl bg-purple-50 text-purple-700 flex items-center justify-center">
                  <Users className="w-6 h-6" />
                </div>
              </div>
            </div>

            {/* Operational Health Strip */}
            <div className="bg-white p-5 rounded-3xl border border-neutral-200 shadow-sm grid grid-cols-2 md:grid-cols-4 gap-4">
              <div className="flex items-center gap-3">
                <div className="w-10 h-10 rounded-xl bg-neutral-100 flex items-center justify-center text-neutral-700">
                  <Package className="w-5 h-5" />
                </div>
                <div>
                  <p className="text-[10px] font-black uppercase text-neutral-400">Catalog Products</p>
                  <p className="text-base font-black text-neutral-900">
                    {analytics.overview?.inventoryHealth?.totalProducts ?? 0} Styles Active
                  </p>
                </div>
              </div>

              <div
                onClick={() => {
                  setActiveTab('inventory');
                  setInventoryFilter('low_stock');
                }}
                className="flex items-center gap-3 p-1 rounded-2xl transition-all cursor-pointer hover:bg-neutral-50 active:scale-95 group"
                title="Click to view and update low stock variants in Inventory"
              >
                <div className={`w-10 h-10 rounded-xl flex items-center justify-center transition-transform group-hover:scale-105 ${
                  authoritativeLowStockCount > 0 ? 'bg-amber-100 text-amber-800' : 'bg-emerald-100 text-emerald-800'
                }`}>
                  <AlertTriangle className="w-5 h-5" />
                </div>
                <div>
                  <p className="text-[10px] font-black uppercase text-neutral-400 flex items-center gap-1">
                    <span>Low Stock Alert</span>
                    <ArrowRight className="w-2.5 h-2.5 opacity-0 group-hover:opacity-100 transition-opacity text-amber-600" />
                  </p>
                  <p className="text-base font-black text-neutral-900">
                    {authoritativeLowStockCount} Variants Low
                  </p>
                </div>
              </div>

              <div className="flex items-center gap-3">
                <div className="w-10 h-10 rounded-xl bg-blue-100 flex items-center justify-center text-blue-800">
                  <Boxes className="w-5 h-5" />
                </div>
                <div>
                  <p className="text-[10px] font-black uppercase text-neutral-400">Garments Sold</p>
                  <p className="text-base font-black text-neutral-900">
                    {analytics.overview?.totalItemsSold ?? 0} Dispatched
                  </p>
                </div>
              </div>

              <div className="flex items-center gap-3">
                <div className="w-10 h-10 rounded-xl bg-amber-50 flex items-center justify-center text-amber-600">
                  <Star className="w-5 h-5" />
                </div>
                <div>
                  <p className="text-[10px] font-black uppercase text-neutral-400">Store Rating</p>
                  <p className="text-base font-black text-neutral-900">
                    {analytics.overview?.averageRating ?? '5.0'} ★ ({analytics.overview?.totalReviews ?? 0} reviews)
                  </p>
                </div>
              </div>
            </div>

            {/* Courier & Payment Split */}
            <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
              <div className="bg-white p-6 rounded-3xl border border-neutral-200 shadow-sm space-y-4">
                <h4 className="text-sm font-black text-neutral-900">Payment Gateway Distribution</h4>
                <div className="space-y-3 text-xs">
                  <div>
                    <div className="flex justify-between font-bold mb-1">
                      <span>Razorpay Online (UPI, Cards)</span>
                      <span>₹{analytics.paymentBreakdown?.razorpay?.amount} ({analytics.paymentBreakdown?.razorpay?.count} orders)</span>
                    </div>
                    <div className="w-full h-2.5 bg-neutral-100 rounded-full overflow-hidden">
                      <div className="h-full bg-emerald-500 rounded-full" style={{ width: '75%' }} />
                    </div>
                  </div>
                  <div>
                    <div className="flex justify-between font-bold mb-1">
                      <span>Cash on Delivery (COD)</span>
                      <span>₹{analytics.paymentBreakdown?.cod?.amount} ({analytics.paymentBreakdown?.cod?.count} orders)</span>
                    </div>
                    <div className="w-full h-2.5 bg-neutral-100 rounded-full overflow-hidden">
                      <div className="h-full bg-amber-500 rounded-full" style={{ width: '25%' }} />
                    </div>
                  </div>
                </div>
              </div>

              <div className="bg-white p-6 rounded-3xl border border-neutral-200 shadow-sm space-y-4">
                <h4 className="text-sm font-black text-neutral-900">Order Fulfillment Overview</h4>
                <div className="grid grid-cols-3 gap-3 text-center">
                  <div className="p-4 rounded-2xl bg-neutral-50 border border-neutral-100">
                    <p className="text-[10px] font-black uppercase text-neutral-400">Confirmed</p>
                    <p className="text-xl font-black text-neutral-900 mt-1">{analytics.ordersByStatus?.confirmed || 0}</p>
                  </div>
                  <div className="p-4 rounded-2xl bg-blue-50 border border-blue-100">
                    <p className="text-[10px] font-black uppercase text-blue-800">Shipped</p>
                    <p className="text-xl font-black text-blue-900 mt-1">{analytics.ordersByStatus?.dispatched || 0}</p>
                  </div>
                  <div className="p-4 rounded-2xl bg-emerald-50 border border-emerald-100">
                    <p className="text-[10px] font-black uppercase text-emerald-800">Delivered</p>
                    <p className="text-xl font-black text-emerald-900 mt-1">{analytics.ordersByStatus?.delivered || 0}</p>
                  </div>
                </div>
              </div>
            </div>

            {/* Home Page: Critical Low Stock Alerts & Quick Restock Section */}
            {authoritativeLowStockCount > 0 && (
              <div className="bg-white p-6 rounded-3xl border border-amber-300 shadow-sm space-y-4">
                <div className="flex flex-col sm:flex-row justify-between items-start sm:items-center gap-3 pb-3 border-b border-neutral-100">
                  <div className="flex items-center gap-3">
                    <div className="w-9 h-9 rounded-2xl bg-amber-100 text-amber-800 flex items-center justify-center shrink-0">
                      <AlertTriangle className="w-4 h-4 text-amber-600" />
                    </div>
                    <div>
                      <h4 className="text-sm font-black text-neutral-900">
                        Low Stock Alerts & Quick Restock ({authoritativeLowStockCount} Variants Low)
                      </h4>
                      <p className="text-xs text-neutral-500">
                        Garment sizes below safety thresholds. Adjust stock directly below to restore inventory.
                      </p>
                    </div>
                  </div>
                  <button
                    onClick={() => {
                      setActiveTab('inventory');
                      setInventoryFilter('low_stock');
                    }}
                    className="text-xs font-black text-amber-900 hover:text-black flex items-center gap-1 cursor-pointer bg-amber-50 hover:bg-amber-100 px-3 py-1.5 rounded-full transition-colors"
                  >
                    <span>View All {authoritativeLowStockCount} in Inventory</span>
                    <ArrowRight className="w-3.5 h-3.5" />
                  </button>
                </div>

                <div className="overflow-x-auto">
                  <table className="w-full text-left border-collapse text-xs">
                    <thead>
                      <tr className="bg-neutral-50 border-b border-neutral-100 text-neutral-400 font-black uppercase text-[10px] tracking-wider">
                        <th className="p-3">Garment / Title</th>
                        <th className="p-3">SKU</th>
                        <th className="p-3">Size / Color</th>
                        <th className="p-3">Current Stock</th>
                        <th className="p-3">Threshold</th>
                        <th className="p-3 text-right">Quick Restock</th>
                      </tr>
                    </thead>
                    <tbody className="divide-y divide-neutral-100 font-medium">
                      {authoritativeLowStockItems.slice(0, 8).map((item) => (
                          <tr key={item.id} className="hover:bg-amber-50/40 transition-colors">
                            <td className="p-3 font-bold text-neutral-900">
                              <span className="truncate max-w-[220px] block">
                                {item.productTitle || item.title || 'Apparel Item'}
                              </span>
                            </td>
                            <td className="p-3 font-mono text-neutral-500 text-[11px]">{item.sku}</td>
                            <td className="p-3">
                              <span className="px-2 py-0.5 rounded-md bg-neutral-100 text-neutral-700 font-bold text-[10px]">
                                {item.size} {item.color && item.color !== 'Standard' ? `• ${item.color}` : ''}
                              </span>
                            </td>
                            <td className="p-3">
                              <span className="px-2.5 py-0.5 rounded-full text-[10px] font-black bg-amber-100 text-amber-800">
                                {item.stockQuantity} units left
                              </span>
                            </td>
                            <td className="p-3 text-neutral-500 font-mono text-[11px]">
                              ≤ {item.lowStockThreshold || 5}
                            </td>
                            <td className="p-3 text-right">
                              <button
                                onClick={() => openAdjustModal(item)}
                                className="px-3.5 py-1 bg-neutral-900 hover:bg-black text-white text-[10px] font-bold rounded-full transition-all active:scale-95 shadow-xs cursor-pointer"
                              >
                                + Update Stock
                              </button>
                            </td>
                          </tr>
                        ))}
                    </tbody>
                  </table>
                </div>
              </div>
            )}
          </div>
        )}

        {/* TAB 2: ORDERS MANAGEMENT */}
        {activeTab === 'orders' && (
          <div className="space-y-6 animate-fadeIn">
            <div className="flex flex-col sm:flex-row justify-between items-start sm:items-center gap-4">
              <div>
                <h2 className="text-2xl font-black text-neutral-900">Orders & Fulfillment</h2>
                <p className="text-xs text-neutral-500">
                  Inspect customer purchases, assign courier logistics, print manifests & schedule pickups
                </p>
              </div>

              <div className="flex flex-wrap items-center gap-3">
                {/* View Switcher */}
                <div className="flex items-center bg-neutral-100 p-1 rounded-full text-xs font-bold border border-neutral-200">
                  <button
                    onClick={() => setOrdersSubView('orders')}
                    className={`px-3 py-1 rounded-full transition-all flex items-center gap-1.5 cursor-pointer ${
                      ordersSubView === 'orders' ? 'bg-black text-white font-black' : 'text-neutral-600 hover:text-black'
                    }`}
                  >
                    <ShoppingCart className="w-3.5 h-3.5" />
                    <span>Orders ({filteredOrders.length})</span>
                  </button>
                  <button
                    onClick={() => setOrdersSubView('shipments')}
                    className={`px-3 py-1 rounded-full transition-all flex items-center gap-1.5 cursor-pointer ${
                      ordersSubView === 'shipments' ? 'bg-black text-white font-black' : 'text-neutral-600 hover:text-black'
                    }`}
                  >
                    <Truck className="w-3.5 h-3.5" />
                    <span>Shipments ({shipments.length})</span>
                  </button>
                </div>

                {/* Status filter if on orders view */}
                {ordersSubView === 'orders' && (
                  <div className="flex items-center gap-1.5 bg-neutral-200/80 p-1 rounded-full text-xs font-bold">
                    {['all', 'confirmed', 'dispatched', 'delivered'].map((st) => (
                      <button
                        key={st}
                        onClick={() => setOrderFilter(st)}
                        className={`px-3 py-1 rounded-full capitalize transition-all cursor-pointer ${
                          orderFilter === st ? 'bg-black text-white font-black' : 'text-neutral-600 hover:text-black'
                        }`}
                      >
                        {st}
                      </button>
                    ))}
                  </div>
                )}
              </div>
            </div>

            {ordersSubView === 'orders' ? (
              <div className="bg-white rounded-3xl border border-neutral-200 shadow-sm overflow-hidden">
                <div className="overflow-x-auto">
                  <table className="w-full text-left text-xs">
                    <thead className="bg-neutral-50 border-b border-neutral-200 text-[10px] font-black uppercase text-neutral-500 tracking-wider">
                      <tr>
                        <th className="p-4">Order ID</th>
                        <th className="p-4">Customer</th>
                        <th className="p-4">Items</th>
                        <th className="p-4">Total</th>
                        <th className="p-4">Payment</th>
                        <th className="p-4">Fulfillment / Logistics</th>
                        <th className="p-4">Status</th>
                        <th className="p-4 text-right">Update</th>
                      </tr>
                    </thead>
                    <tbody className="divide-y divide-neutral-100 font-semibold text-neutral-800">
                      {filteredOrders.map((o) => (
                        <tr key={o.orderNumber} className="hover:bg-neutral-50/80 transition-colors">
                          <td className="p-4 font-black font-mono text-neutral-900">
                            {o.orderNumber}
                          </td>
                          <td className="p-4">
                            <p className="font-bold text-neutral-900">{o.shippingAddress?.fullName}</p>
                            <p className="text-[11px] text-neutral-500">{o.shippingAddress?.phone}</p>
                            <p className="text-[10px] text-neutral-400">{o.shippingAddress?.city}, {o.shippingAddress?.pincode}</p>
                          </td>
                          <td className="p-4">
                            <span className="font-bold">{o.items?.length || 1} item(s)</span>
                            <p className="text-[10px] text-neutral-500 truncate max-w-[150px]">
                              {o.items?.[0]?.title}
                            </p>
                          </td>
                          <td className="p-4 font-black text-neutral-900">
                            ₹{o.totalAmount}
                          </td>
                          <td className="p-4">
                            <span className={`inline-block px-2.5 py-0.5 rounded-full text-[10px] font-black uppercase ${
                              o.paymentStatus === 'paid'
                                ? 'bg-emerald-100 text-emerald-800'
                                : 'bg-amber-100 text-amber-800'
                            }`}>
                              {o.paymentMethod} • {o.paymentStatus}
                            </span>
                          </td>
                          <td className="p-4">
                            {o.awbNumber || o.courier ? (
                              <div className="space-y-1.5">
                                <div className="flex items-center gap-1.5">
                                  <span className={`inline-block px-2 py-0.5 rounded-full text-[10px] font-black ${
                                    o.courier === 'Delhivery' ? 'bg-purple-100 text-purple-900' : 'bg-blue-100 text-blue-900'
                                  }`}>
                                    {o.courier || 'Shiprocket'}
                                  </span>
                                  <a
                                    href={o.trackingUrl || '#'}
                                    target="_blank"
                                    rel="noreferrer"
                                    className="font-mono text-[11px] font-bold text-neutral-700 hover:text-black flex items-center gap-0.5 hover:underline"
                                  >
                                    {o.awbNumber}
                                    <ExternalLink className="w-2.5 h-2.5" />
                                  </a>
                                </div>
                                <div className="flex items-center gap-1">
                                  <button
                                    onClick={() => handleViewShippingLabel(o.awbNumber)}
                                    className="px-2 py-0.5 text-[10px] font-bold bg-neutral-100 hover:bg-neutral-200 text-neutral-700 rounded-md flex items-center gap-1 transition-colors cursor-pointer"
                                  >
                                    <Printer className="w-2.5 h-2.5" />
                                    <span>Label</span>
                                  </button>
                                  <button
                                    onClick={() => handleOpenPickupModal(o.awbNumber)}
                                    className="px-2 py-0.5 text-[10px] font-bold bg-neutral-100 hover:bg-neutral-200 text-neutral-700 rounded-md flex items-center gap-1 transition-colors cursor-pointer"
                                  >
                                    <Calendar className="w-2.5 h-2.5" />
                                    <span>Pickup</span>
                                  </button>
                                </div>
                              </div>
                            ) : (
                              <button
                                onClick={() => handleOpenFulfillModal(o)}
                                className="px-3 py-1.5 bg-black hover:bg-neutral-800 text-white rounded-full text-[11px] font-bold flex items-center gap-1.5 shadow-xs transition-colors cursor-pointer"
                              >
                                <Package className="w-3 h-3 text-amber-400" />
                                <span>Fulfill & Ship</span>
                              </button>
                            )}
                          </td>
                          <td className="p-4 capitalize">
                            <span className={`inline-block px-2.5 py-0.5 rounded-full text-[10px] font-bold ${
                              o.orderStatus === 'dispatched' ? 'bg-blue-100 text-blue-900' :
                              o.orderStatus === 'delivered' ? 'bg-emerald-100 text-emerald-900' :
                              'bg-neutral-100 text-neutral-800'
                            }`}>
                              {o.orderStatus === 'dispatched' ? 'Shipped' : o.orderStatus}
                            </span>
                          </td>
                          <td className="p-4 text-right">
                            <select
                              value={o.orderStatus}
                              onChange={(e) => handleUpdateOrderStatus(o.orderNumber, e.target.value)}
                              className="px-3 py-1.5 text-xs font-bold border border-neutral-300 rounded-full bg-white outline-hidden cursor-pointer hover:border-black transition-colors"
                            >
                              <option value="created">Created</option>
                              <option value="confirmed">Confirmed</option>
                              <option value="dispatched">Shipped</option>
                              <option value="delivered">Delivered</option>
                              <option value="cancelled">Cancelled</option>
                            </select>
                          </td>
                        </tr>
                      ))}
                    </tbody>
                  </table>
                </div>
              </div>
            ) : (
              <div className="bg-white rounded-3xl border border-neutral-200 shadow-sm overflow-hidden">
                <div className="overflow-x-auto">
                  <table className="w-full text-left text-xs">
                    <thead className="bg-neutral-50 border-b border-neutral-200 text-[10px] font-black uppercase text-neutral-500 tracking-wider">
                      <tr>
                        <th className="p-4">AWB & Courier</th>
                        <th className="p-4">Order ID</th>
                        <th className="p-4">Package Specs</th>
                        <th className="p-4">Pickup Schedule</th>
                        <th className="p-4">Status</th>
                        <th className="p-4 text-right">Actions</th>
                      </tr>
                    </thead>
                    <tbody className="divide-y divide-neutral-100 font-semibold text-neutral-800">
                      {shipments.length === 0 ? (
                        <tr>
                          <td colSpan="6" className="p-8 text-center text-neutral-400">
                            No shipments created yet. Fulfill confirmed orders to generate manifests and AWBs.
                          </td>
                        </tr>
                      ) : (
                        shipments.map((s) => (
                          <tr key={s.id || s.awb_number} className="hover:bg-neutral-50/80 transition-colors">
                            <td className="p-4">
                              <span className={`inline-block px-2 py-0.5 rounded-full text-[10px] font-black mb-1 ${
                                s.courier === 'Delhivery' ? 'bg-purple-100 text-purple-900' : 'bg-blue-100 text-blue-900'
                              }`}>
                                {s.courier}
                              </span>
                              <p className="font-mono font-black text-neutral-900">{s.awb_number}</p>
                            </td>
                            <td className="p-4">
                              <p className="font-mono font-bold text-neutral-900">{s.order_number}</p>
                              <p className="text-[10px] text-neutral-400">
                                {s.shipping_address?.city || 'Metro'}, {s.shipping_address?.pincode}
                              </p>
                            </td>
                            <td className="p-4">
                              <p className="font-bold text-neutral-900">{s.weight_grams}g</p>
                              <p className="text-[10px] text-neutral-500">{s.length_cm}x{s.breadth_cm}x{s.height_cm} cm</p>
                            </td>
                            <td className="p-4">
                              {s.pickup_scheduled_at ? (
                                <div>
                                  <p className="font-bold text-neutral-900">
                                    {new Date(s.pickup_scheduled_at).toLocaleDateString('en-IN', { month: 'short', day: 'numeric' })}
                                  </p>
                                  <p className="text-[10px] text-neutral-500">{s.pickup_slot || 'Standard'}</p>
                                  {s.pickup_token && (
                                    <span className="text-[9px] font-mono font-bold bg-neutral-100 px-1.5 py-0.5 rounded-sm text-neutral-600">
                                      {s.pickup_token}
                                    </span>
                                  )}
                                </div>
                              ) : (
                                <button
                                  onClick={() => handleOpenPickupModal(s.awb_number)}
                                  className="text-[10px] font-bold text-blue-600 hover:underline cursor-pointer"
                                >
                                  + Schedule Pickup
                                </button>
                              )}
                            </td>
                            <td className="p-4 capitalize">
                              <span className={`inline-block px-2.5 py-0.5 rounded-full text-[10px] font-bold ${
                                s.status === 'delivered' ? 'bg-emerald-100 text-emerald-900' :
                                s.status === 'in_transit' ? 'bg-blue-100 text-blue-900' :
                                s.status === 'pickup_scheduled' ? 'bg-amber-100 text-amber-900' :
                                'bg-neutral-100 text-neutral-800'
                              }`}>
                                {s.status?.replace('_', ' ')}
                              </span>
                            </td>
                            <td className="p-4 text-right">
                              <div className="flex items-center justify-end gap-1.5">
                                <button
                                  onClick={() => handleViewShippingLabel(s.awb_number)}
                                  className="px-2.5 py-1 text-xs font-bold bg-black text-white hover:bg-neutral-800 rounded-lg flex items-center gap-1 transition-colors cursor-pointer"
                                >
                                  <Printer className="w-3 h-3 text-amber-400" />
                                  <span>Label</span>
                                </button>
                                <a
                                  href={s.tracking_url}
                                  target="_blank"
                                  rel="noreferrer"
                                  className="p-1 bg-neutral-100 hover:bg-neutral-200 text-neutral-700 rounded-lg transition-colors cursor-pointer"
                                  title="Live Courier Tracking"
                                >
                                  <ExternalLink className="w-3.5 h-3.5" />
                                </a>
                              </div>
                            </td>
                          </tr>
                        ))
                      )}
                    </tbody>
                  </table>
                </div>
              </div>
            )}
          </div>
        )}

        {/* TAB 3: CATEGORY MANAGEMENT */}
        {activeTab === 'categories' && (
          <div className="space-y-6 animate-fadeIn">
            <div className="flex flex-col sm:flex-row justify-between items-start sm:items-center gap-4">
              <div>
                <h2 className="text-2xl font-black text-neutral-900">Category & Collection Management</h2>
                <p className="text-xs text-neutral-500">
                  Organise sarees, kurtas, kidswear and other categories, their descriptions and storefront banners
                </p>
              </div>

              <button
                onClick={() => openCategoryModal()}
                className="px-5 py-2.5 bg-black text-white text-xs font-black uppercase tracking-wider rounded-full hover:bg-neutral-800 transition-all flex items-center gap-2 shadow-md"
              >
                <Plus className="w-4 h-4" />
                <span>Add Category</span>
              </button>
            </div>

            <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-5">
              {categories.map((cat) => (
                <div key={cat.id} className="bg-white rounded-3xl border border-neutral-200 overflow-hidden shadow-sm flex flex-col justify-between">
                  <div>
                    {cat.imageUrl && (
                      <img loading="lazy" decoding="async" src={cat.imageUrl} alt={cat.name} className="w-full h-36 object-cover bg-neutral-100" />
                    )}
                    <div className="p-5 space-y-2">
                      <div className="flex items-center justify-between">
                        <h3 className="text-base font-black text-neutral-900">{cat.name}</h3>
                        <span className="text-[10px] font-mono bg-neutral-100 px-2 py-0.5 rounded-full text-neutral-600 font-bold">
                          {cat.slug}
                        </span>
                      </div>
                      <p className="text-xs text-neutral-500 line-clamp-2">{cat.description || 'No description provided.'}</p>
                      
                      {/* Predefined Navbar Groups Badges */}
                      <div className="pt-1">
                        <span className="text-[10px] font-black uppercase tracking-wider text-neutral-400 block mb-1">
                          Navbar Groups:
                        </span>
                        <div className="flex flex-wrap gap-1">
                          {cat.parentCategories && cat.parentCategories.length > 0 ? (
                            cat.parentCategories.map((pId) => {
                              const pCat = PREDEFINED_PARENT_CATEGORIES.find((p) => p.id === pId);
                              return (
                                <span
                                  key={pId}
                                  className={`text-[10px] font-bold px-2 py-0.5 rounded-full border ${
                                    pCat?.badgeColor || 'bg-neutral-100 text-neutral-700 border-neutral-200'
                                  }`}
                                >
                                  {pCat ? pCat.name : pId}
                                </span>
                              );
                            })
                          ) : (
                            <span className="text-[10px] font-semibold text-neutral-400 bg-neutral-100 px-2 py-0.5 rounded-full">
                              Unassigned
                            </span>
                          )}
                        </div>
                      </div>
                    </div>
                  </div>

                  <div className="px-5 py-3 border-t border-neutral-100 flex items-center justify-between bg-neutral-50/50">
                    <span className="text-xs font-bold text-neutral-600">
                      {cat.productCount || 0} active products
                    </span>
                    <div className="flex items-center gap-2">
                      <button
                        onClick={() => openCategoryModal(cat)}
                        className="p-1.5 rounded-full hover:bg-neutral-200 text-neutral-600 transition-colors"
                        title="Edit Category"
                      >
                        <Edit2 className="w-3.5 h-3.5" />
                      </button>
                      <button
                        onClick={() => handleDeleteCategory(cat.id, cat.name)}
                        className="p-1.5 rounded-full hover:bg-red-100 text-red-600 transition-colors"
                        title="Delete Category"
                      >
                        <Trash2 className="w-3.5 h-3.5" />
                      </button>
                    </div>
                  </div>
                </div>
              ))}
            </div>
          </div>
        )}

        {/* TAB 4: PRODUCTS & INVENTORY MANAGEMENT */}
        {activeTab === 'products' && (
          <div className="space-y-6 animate-fadeIn">
            <div className="flex flex-col sm:flex-row justify-between items-start sm:items-center gap-4">
              <div>
                <h2 className="text-2xl font-black text-neutral-900">Products & Inventory Management</h2>
                <p className="text-xs text-neutral-500">
                  Full control over garments, sizes, fabric specs, prices, and live stock reduction
                </p>
              </div>

              <button
                onClick={() => openProductEditor(null)}
                className="px-5 py-2.5 bg-black text-white text-xs font-black uppercase tracking-wider rounded-full hover:bg-neutral-800 transition-all flex items-center gap-2 shadow-md"
              >
                <Plus className="w-4 h-4" />
                <span>Add Clothing Product</span>
              </button>
            </div>

            {/* Filter Bar */}
            <div className="flex flex-col sm:flex-row gap-3">
              <div className="relative flex-1">
                <Search className="absolute left-3.5 top-2.5 w-4 h-4 text-neutral-400" />
                <input
                  type="text"
                  value={productSearch}
                  onChange={(e) => setProductSearch(e.target.value)}
                  placeholder="Search products by title, fabric or SKU..."
                  className="w-full pl-9 pr-4 py-2 text-xs border border-neutral-300 rounded-full font-bold focus:outline-hidden focus:border-black bg-white"
                />
              </div>

              <select
                value={selectedCategoryFilter}
                onChange={(e) => setSelectedCategoryFilter(e.target.value)}
                className="px-4 py-2 border border-neutral-300 rounded-full text-xs font-bold bg-white text-neutral-700 outline-hidden"
              >
                <option value="all">All Categories</option>
                {categories.map((c) => (
                  <option key={c.id} value={c.slug}>{c.name}</option>
                ))}
              </select>
            </div>

            {/* Products Table */}
            <div className="bg-white rounded-3xl border border-neutral-200 shadow-sm overflow-hidden">
              <div className="overflow-x-auto">
                <table className="w-full text-left text-xs">
                  <thead className="bg-neutral-50 border-b border-neutral-200 text-[10px] font-black uppercase text-neutral-500 tracking-wider">
                    <tr>
                      <th className="p-4">Product Details</th>
                      <th className="p-4">Category</th>
                      <th className="p-4">Fabric & Fit</th>
                      <th className="p-4">Price / MRP</th>
                      <th className="p-4">Stock Qty</th>
                      <th className="p-4">Status</th>
                      <th className="p-4">Availability</th>
                      <th className="p-4 text-right">Actions</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-neutral-100 font-semibold text-neutral-800">
                    {filteredProducts.map((p) => (
                      <tr key={p.id} className="hover:bg-neutral-50/80 transition-colors">
                        <td className="p-4 flex items-center gap-3">
                          {p.featuredImage && (
                            <img loading="lazy" decoding="async"
                              src={p.featuredImage}
                              alt={p.title}
                              className="w-12 h-14 object-cover rounded-xl bg-neutral-100 shrink-0"
                            />
                          )}
                          <div className="max-w-xs">
                            <h4 className="font-bold text-neutral-900 truncate">{p.title}</h4>
                            <span className="text-[10px] text-neutral-400 font-mono block">SKU: {p.sku || p.id}</span>
                            <div className="flex gap-1 mt-1">
                              {p.sizes?.slice(0, 4).map((s) => (
                                <span key={s} className="px-1.5 py-0.5 rounded-md bg-neutral-100 text-[9px] font-black">
                                  {s}
                                </span>
                              ))}
                            </div>
                          </div>
                        </td>
                        <td className="p-4 capitalize">
                          <span className="bg-neutral-100 px-2.5 py-1 rounded-full text-[10px] font-bold">
                            {p.category}
                          </span>
                        </td>
                        <td className="p-4">
                          <p className="text-[11px] font-bold text-neutral-900">{p.fabric || '100% Combed Cotton'}</p>
                          <p className="text-[10px] text-neutral-500">{p.fit || 'Oversized Fit'}</p>
                        </td>
                        <td className="p-4">
                          <span className="font-black text-neutral-900">₹{p.price}</span>
                          {p.originalPrice && (
                            <span className="text-[10px] text-neutral-400 line-through ml-1.5">
                              ₹{p.originalPrice}
                            </span>
                          )}
                        </td>
                        <td className="p-4 font-mono font-bold text-neutral-900">
                          <span className={`px-2 py-0.5 rounded-full text-xs font-black ${
                            p.stockQuantity <= 5 ? 'bg-red-100 text-red-800' : 'bg-neutral-100 text-neutral-900'
                          }`}>
                            {p.stockQuantity} units
                          </span>
                        </td>
                        <td className="p-4">
                          <select
                            value={p.status || 'published'}
                            onChange={(e) => handleUpdateProductStatus(p.id, e.target.value)}
                            className={`px-2.5 py-1 rounded-full text-[10px] font-black border uppercase tracking-wider outline-hidden cursor-pointer ${
                              p.status === 'published'
                                ? 'bg-emerald-50 text-emerald-800 border-emerald-300'
                                : p.status === 'draft'
                                ? 'bg-neutral-100 text-neutral-800 border-neutral-300'
                                : p.status === 'scheduled'
                                ? 'bg-purple-50 text-purple-800 border-purple-300'
                                : 'bg-red-50 text-red-800 border-red-300'
                            }`}
                          >
                            <option value="published">Published</option>
                            <option value="draft">Draft</option>
                            <option value="scheduled">Scheduled</option>
                            <option value="archived">Archived</option>
                          </select>
                        </td>
                        <td className="p-4">
                          <button
                            onClick={() => handleToggleProductStock(p)}
                            className={`px-3 py-1 rounded-full text-[10px] font-black transition-all ${
                              p.inStock !== false && p.stockQuantity > 0
                                ? 'bg-emerald-100 text-emerald-800 hover:bg-emerald-200'
                                : 'bg-red-100 text-red-800 hover:bg-red-200'
                            }`}
                          >
                            {p.inStock !== false && p.stockQuantity > 0 ? 'In Stock (Live)' : 'Out of Stock'}
                          </button>
                        </td>
                        <td className="p-4 text-right">
                          <div className="flex items-center justify-end gap-1.5">
                            <button
                              onClick={() => openProductEditor(p)}
                              className="p-1.5 rounded-full hover:bg-neutral-200 text-neutral-700 transition-colors"
                              title="Edit Product"
                            >
                              <Edit2 className="w-3.5 h-3.5" />
                            </button>
                            <button
                              onClick={() => handleDeleteProduct(p.id, p.title)}
                              className="p-1.5 rounded-full hover:bg-red-100 text-red-600 transition-colors"
                              title="Delete Product"
                            >
                              <Trash2 className="w-3.5 h-3.5" />
                            </button>
                          </div>
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            </div>
          </div>
        )}

        {/* TAB: DEDICATED PRODUCT EDITOR (SEPARATE PAGE) */}
        {activeTab === 'product-editor' && (
          <ProductEditor
            product={editingProduct}
            categories={categories}
            token={token}
            showToast={showToast}
            onSaveSuccess={() => {
              fetchDashboardData();
              if (refreshCatalog) refreshCatalog();
              setEditingProduct(null);
              setActiveTab('products');
            }}
            onCancel={() => {
              setEditingProduct(null);
              setActiveTab('products');
            }}
          />
        )}

        {/* TAB 6: PROMOTIONS & COUPONS ENGINE */}
        {activeTab === 'promotions' && (
          <div className="space-y-8 animate-fadeIn">
            {/* Header + Create Button */}
            <div className="flex flex-col sm:flex-row justify-between items-start sm:items-center gap-4">
              <div>
                <h3 className="text-xl font-black text-neutral-900 tracking-tight flex items-center gap-2">
                  <Tag className="w-5 h-5 text-neutral-800" />
                  <span>Promotions, Discounts & Coupons Engine</span>
                </h3>
                <p className="text-xs text-neutral-500 mt-0.5">
                  Manage database-driven promotions, BxGy logic, usage limits, and coupon abuse protection
                </p>
              </div>
              <div className="flex items-center gap-2">
                <button
                  onClick={fetchDashboardData}
                  disabled={loadingData}
                  className="p-2.5 bg-neutral-100 hover:bg-neutral-200 text-neutral-700 rounded-full transition-colors"
                  title="Refresh Promotions"
                >
                  <RefreshCw className={`w-4 h-4 ${loadingData ? 'animate-spin' : ''}`} />
                </button>
                <button
                  onClick={() => openPromoModal()}
                  className="px-4 py-2.5 bg-black hover:bg-neutral-800 text-white rounded-full text-xs font-black transition-all flex items-center gap-2 shadow-md active:scale-95"
                >
                  <Plus className="w-4 h-4" />
                  <span>Create Promotion</span>
                </button>
              </div>
            </div>

            {/* KPI Cards */}
            <div className="grid grid-cols-2 lg:grid-cols-4 gap-4">
              <div className="bg-white p-5 rounded-3xl border border-neutral-200/80 shadow-xs space-y-1">
                <div className="flex items-center justify-between text-neutral-400">
                  <span className="text-[11px] font-black uppercase tracking-wider">Total Campaigns</span>
                  <Tag className="w-4 h-4 text-neutral-500" />
                </div>
                <p className="text-2xl font-black text-neutral-900">{promotions.length}</p>
                <p className="text-[10px] text-neutral-400 font-medium">Configured promotions</p>
              </div>

              <div className="bg-white p-5 rounded-3xl border border-neutral-200/80 shadow-xs space-y-1">
                <div className="flex items-center justify-between text-neutral-400">
                  <span className="text-[11px] font-black uppercase tracking-wider text-emerald-800">Active Live</span>
                  <CheckCircle2 className="w-4 h-4 text-emerald-600" />
                </div>
                <p className="text-2xl font-black text-emerald-900">
                  {promotions.filter((p) => p.isActive).length}
                </p>
                <p className="text-[10px] text-neutral-400 font-medium">Currently applicable</p>
              </div>

              <div className="bg-white p-5 rounded-3xl border border-neutral-200/80 shadow-xs space-y-1">
                <div className="flex items-center justify-between text-neutral-400">
                  <span className="text-[11px] font-black uppercase tracking-wider">Automatic Rules</span>
                  <Sparkles className="w-4 h-4 text-amber-500" />
                </div>
                <p className="text-2xl font-black text-neutral-900">
                  {promotions.filter((p) => p.isAutomatic).length}
                </p>
                <p className="text-[10px] text-neutral-400 font-medium">No coupon code required</p>
              </div>

              <div className="bg-white p-5 rounded-3xl border border-neutral-200/80 shadow-xs space-y-1">
                <div className="flex items-center justify-between text-neutral-400">
                  <span className="text-[11px] font-black uppercase tracking-wider">Total Redemptions</span>
                  <TrendingUp className="w-4 h-4 text-neutral-600" />
                </div>
                <p className="text-2xl font-black text-neutral-900">
                  {promotions.reduce((sum, p) => sum + (p.currentUsageCount || 0), 0)}
                </p>
                <p className="text-[10px] text-neutral-400 font-medium">Customer redemptions</p>
              </div>
            </div>

            {/* Promotions Table */}
            <div className="bg-white rounded-3xl border border-neutral-200/80 shadow-xs overflow-hidden">
              <div className="p-5 border-b border-neutral-100 flex flex-col md:flex-row justify-between items-start md:items-center gap-4">
                <div>
                  <h4 className="text-sm font-black text-neutral-900">All Promotional Rules & Coupons</h4>
                  <p className="text-xs text-neutral-500 mt-0.5">Automated discounts and coupon codes evaluated centrally on the backend</p>
                </div>
                <div className="flex items-center gap-2 w-full md:w-auto">
                  {/* Search Input */}
                  <div className="relative flex-1 md:w-64">
                    <Search className="w-3.5 h-3.5 absolute left-3 top-1/2 -translate-y-1/2 text-neutral-400" />
                    <input
                      type="text"
                      value={promotionsSearch}
                      onChange={(e) => setPromotionsSearch(e.target.value)}
                      placeholder="Search name or code..."
                      className="w-full pl-8 pr-3 py-1.5 text-xs bg-neutral-50 border border-neutral-200 rounded-full font-medium outline-hidden focus:border-black"
                    />
                  </div>

                  {/* Filter Status */}
                  <select
                    value={promotionsFilter}
                    onChange={(e) => setPromotionsFilter(e.target.value)}
                    className="px-3 py-1.5 text-xs bg-neutral-50 border border-neutral-200 rounded-full font-bold outline-hidden focus:border-black"
                  >
                    <option value="all">All Promotions</option>
                    <option value="active">Active Only</option>
                    <option value="inactive">Inactive Only</option>
                    <option value="automatic">Automatic Only</option>
                    <option value="coupon">Coupon Codes Only</option>
                  </select>
                </div>
              </div>

              {/* Table */}
              <div className="overflow-x-auto">
                <table className="w-full text-left border-collapse text-xs">
                  <thead>
                    <tr className="bg-neutral-50/80 border-b border-neutral-100 text-neutral-400 font-black uppercase text-[10px] tracking-wider">
                      <th className="p-4">Promotion Name</th>
                      <th className="p-4">Trigger / Code</th>
                      <th className="p-4">Type & Benefit</th>
                      <th className="p-4">Conditions & Eligibility</th>
                      <th className="p-4">Usage / Limits</th>
                      <th className="p-4">Status</th>
                      <th className="p-4 text-right">Actions</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-neutral-100 font-medium">
                    {filteredPromotions.length === 0 ? (
                      <tr>
                        <td colSpan={7} className="p-8 text-center text-neutral-400">
                          No promotions found matching criteria.
                        </td>
                      </tr>
                    ) : (
                      filteredPromotions.map((p) => (
                        <tr key={p.id} className="hover:bg-neutral-50/60 transition-colors">
                          <td className="p-4 max-w-xs">
                            <p className="font-bold text-neutral-900 leading-snug">{p.name}</p>
                            <span className="text-[10px] text-neutral-400 block truncate" title={p.description}>
                              {p.description || '—'}
                            </span>
                          </td>
                          <td className="p-4">
                            {p.isAutomatic ? (
                              <span className="inline-flex items-center gap-1 px-2.5 py-1 rounded-full text-[10px] font-black bg-amber-100 text-amber-900">
                                <Sparkles className="w-3 h-3 text-amber-600" /> Automatic
                              </span>
                            ) : p.code ? (
                              <span className="font-mono font-black text-xs bg-neutral-900 text-white px-2.5 py-1 rounded-md tracking-wider">
                                {p.code}
                              </span>
                            ) : (
                              <span className="text-neutral-400">—</span>
                            )}
                          </td>
                          <td className="p-4">
                            <div className="space-y-0.5">
                              <span className="px-2 py-0.5 rounded-md bg-neutral-100 text-[10px] font-black uppercase tracking-wider text-neutral-800">
                                {p.promoType.replace('_', ' ')}
                              </span>
                              <p className="font-extrabold text-neutral-900 text-[11px]">
                                {p.promoType === 'percentage' && `${p.discountPercentage}% Off ${p.maxDiscountAmount ? `(Max ₹${p.maxDiscountAmount})` : ''}`}
                                {p.promoType === 'fixed_amount' && `Flat ₹${p.discountAmount} Off`}
                                {p.promoType === 'cart_value' && (p.discountAmount ? `Flat ₹${p.discountAmount} Off` : `${p.discountPercentage}% Off`)}
                                {p.promoType === 'bxgy' && `Buy ${p.bxgyBuyQty || 3} Get ${p.bxgyGetQty || 1} Free`}
                                {p.promoType === 'quantity_tier' && `Qty Tier: ${p.discountPercentage ? `${p.discountPercentage}% Off` : `₹${p.discountAmount} Off`}`}
                                {p.promoType === 'first_order' && `First Order: ₹${p.discountAmount || 0} Off`}
                                {p.promoType === 'payment_method' && `Payment Discount: ${p.discountPercentage ? `${p.discountPercentage}% Off` : `₹${p.discountAmount} Off`}`}
                                {p.promoType === 'category_discount' && `${p.discountPercentage}% Off Category`}
                                {p.promoType === 'product_discount' && `${p.discountPercentage}% Off Product`}
                              </p>
                            </div>
                          </td>
                          <td className="p-4 text-[11px] text-neutral-600 space-y-0.5">
                            {p.minCartValue > 0 && <p>Min Cart: <strong>₹{p.minCartValue}</strong></p>}
                            {p.minQuantity > 0 && <p>Min Qty: <strong>{p.minQuantity} items</strong></p>}
                            {p.newCustomerOnly && <p className="text-purple-700 font-bold">New Customers Only</p>}
                            {p.eligiblePaymentMethods?.length > 0 && (
                              <p className="text-blue-700 font-bold">{p.eligiblePaymentMethods.join(', ').toUpperCase()} Only</p>
                            )}
                            {p.minCartValue === 0 && p.minQuantity === 0 && !p.newCustomerOnly && (!p.eligiblePaymentMethods || p.eligiblePaymentMethods.length === 0) && (
                              <span className="text-neutral-400">No restrictions</span>
                            )}
                          </td>
                          <td className="p-4 font-mono text-[11px]">
                            <span className="font-bold text-neutral-900">{p.currentUsageCount || 0}</span>
                            <span className="text-neutral-400"> / {p.totalUsageLimit || '∞'}</span>
                            <span className="text-[10px] text-neutral-400 block font-sans">
                              (Max {p.perCustomerUsageLimit || 1}/user)
                            </span>
                          </td>
                          <td className="p-4">
                            <button
                              onClick={() => handleTogglePromoStatus(p)}
                              className={`px-3 py-1 rounded-full text-[10px] font-black transition-all ${
                                p.isActive
                                  ? 'bg-emerald-100 text-emerald-800 hover:bg-emerald-200'
                                  : 'bg-neutral-100 text-neutral-500 hover:bg-neutral-200'
                              }`}
                            >
                              {p.isActive ? 'Active' : 'Disabled'}
                            </button>
                          </td>
                          <td className="p-4 text-right">
                            <div className="flex items-center justify-end gap-1.5">
                              <button
                                onClick={() => openPromoModal(p)}
                                className="p-1.5 rounded-full hover:bg-neutral-200 text-neutral-700 transition-colors"
                                title="Edit Promotion"
                              >
                                <Edit2 className="w-3.5 h-3.5" />
                              </button>
                              <button
                                onClick={() => handleDeletePromotion(p.id, p.name)}
                                className="p-1.5 rounded-full hover:bg-red-100 text-red-600 transition-colors"
                                title="Delete Promotion"
                              >
                                <Trash2 className="w-3.5 h-3.5" />
                              </button>
                            </div>
                          </td>
                        </tr>
                      ))
                    )}
                  </tbody>
                </table>
              </div>
            </div>
          </div>
        )}

        {/* TAB 7: HOMEPAGE CMS & MERCHANDISING */}
        {activeTab === 'cms' && (
          <div className="space-y-8 animate-fadeIn">
            {/* Header + Action Buttons */}
            <div className="flex flex-col sm:flex-row justify-between items-start sm:items-center gap-4">
              <div>
                <h3 className="text-xl font-black text-neutral-900 tracking-tight flex items-center gap-2">
                  <LayoutTemplate className="w-5 h-5 text-neutral-800" />
                  <span>Homepage CMS & Visual Merchandising</span>
                </h3>
                <p className="text-xs text-neutral-500 mt-0.5">
                  Configure live sections, banners, promotional campaigns, and reorder homepage layout in real time
                </p>
              </div>
              <div className="flex items-center gap-2">
                <button
                  onClick={() => window.open('/', '_blank')}
                  className="px-4 py-2.5 bg-neutral-100 hover:bg-neutral-200 text-neutral-800 rounded-full text-xs font-bold transition-all flex items-center gap-1.5 shadow-2xs"
                >
                  <Eye className="w-3.5 h-3.5" />
                  <span>Live Storefront</span>
                </button>
                <button
                  onClick={fetchCmsSections}
                  disabled={loadingData}
                  className="p-2.5 bg-neutral-100 hover:bg-neutral-200 text-neutral-700 rounded-full transition-colors"
                  title="Refresh Sections"
                >
                  <RefreshCw className={`w-4 h-4 ${loadingData ? 'animate-spin' : ''}`} />
                </button>
                <button
                  onClick={() => openSectionModal()}
                  className="px-4 py-2.5 bg-black hover:bg-neutral-800 text-white rounded-full text-xs font-black transition-all flex items-center gap-2 shadow-md active:scale-95"
                >
                  <Plus className="w-4 h-4" />
                  <span>Create Section</span>
                </button>
              </div>
            </div>

            {/* KPI Cards */}
            <div className="grid grid-cols-2 lg:grid-cols-4 gap-4">
              <div className="bg-white p-5 rounded-3xl border border-neutral-200/80 shadow-xs space-y-1">
                <div className="flex items-center justify-between text-neutral-400">
                  <span className="text-[11px] font-black uppercase tracking-wider">Total Sections</span>
                  <Layers className="w-4 h-4 text-neutral-500" />
                </div>
                <p className="text-2xl font-black text-neutral-900">{cmsSections.length}</p>
                <p className="text-[10px] text-neutral-400 font-medium">Configured layout blocks</p>
              </div>

              <div className="bg-white p-5 rounded-3xl border border-neutral-200/80 shadow-xs space-y-1">
                <div className="flex items-center justify-between text-emerald-500">
                  <span className="text-[11px] font-black uppercase tracking-wider text-neutral-500">Active Sections</span>
                  <CheckCircle2 className="w-4 h-4" />
                </div>
                <p className="text-2xl font-black text-emerald-600">
                  {cmsSections.filter((s) => s.is_active).length}
                </p>
                <p className="text-[10px] text-neutral-400 font-medium">Currently visible to shoppers</p>
              </div>

              <div className="bg-white p-5 rounded-3xl border border-neutral-200/80 shadow-xs space-y-1">
                <div className="flex items-center justify-between text-neutral-400">
                  <span className="text-[11px] font-black uppercase tracking-wider">Hero & Promo Banners</span>
                  <ImageIcon className="w-4 h-4 text-neutral-500" />
                </div>
                <p className="text-2xl font-black text-neutral-900">
                  {cmsSections.reduce((acc, s) => acc + (s.banners?.length || 0), 0)}
                </p>
                <p className="text-[10px] text-neutral-400 font-medium">Media slides live</p>
              </div>

              <div className="bg-white p-5 rounded-3xl border border-neutral-200/80 shadow-xs space-y-1">
                <div className="flex items-center justify-between text-neutral-400">
                  <span className="text-[11px] font-black uppercase tracking-wider">Scheduled Campaigns</span>
                  <Calendar className="w-4 h-4 text-neutral-500" />
                </div>
                <p className="text-2xl font-black text-neutral-900">
                  {cmsSections.filter((s) => s.starts_at || s.ends_at).length}
                </p>
                <p className="text-[10px] text-neutral-400 font-medium">Time-windowed sections</p>
              </div>
            </div>

            {/* Sections Table & Reordering */}
            <div className="bg-white rounded-3xl border border-neutral-200/80 shadow-xs overflow-hidden">
              <div className="p-4 sm:p-5 border-b border-neutral-100 flex items-center justify-between">
                <div>
                  <h4 className="text-sm font-black text-neutral-900">Homepage Layout Sequence</h4>
                  <p className="text-xs text-neutral-400">Reorder with the arrow buttons to change display priority</p>
                </div>
                <span className="text-xs font-bold text-neutral-500 bg-neutral-100 px-3 py-1 rounded-full">
                  {cmsSections.length} Sections
                </span>
              </div>

              <div className="overflow-x-auto">
                <table className="w-full text-left text-xs">
                  <thead className="bg-neutral-50/70 border-b border-neutral-100 text-neutral-500 font-bold uppercase tracking-wider text-[10px]">
                    <tr>
                      <th className="p-4 w-24">Order</th>
                      <th className="p-4">Section Name & Key</th>
                      <th className="p-4">Type</th>
                      <th className="p-4">Dynamic Configuration</th>
                      <th className="p-4">Campaign Window</th>
                      <th className="p-4">Visibility</th>
                      <th className="p-4 text-right">Actions</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-neutral-100 text-neutral-700">
                    {cmsSections.length === 0 ? (
                      <tr>
                        <td colSpan={7} className="p-8 text-center text-neutral-400 font-semibold">
                          No sections configured. Click "Create Section" to add one.
                        </td>
                      </tr>
                    ) : (
                      cmsSections.map((sec, idx) => {
                        const cfg = sec.display_config || {};
                        const hasBanners = sec.section_type === 'hero_slider' || sec.section_type === 'promo_banner';
                        return (
                          <tr key={sec.id} className="hover:bg-neutral-50/60 transition-colors">
                            <td className="p-4">
                              <div className="flex items-center gap-1">
                                <span className="w-6 h-6 rounded-full bg-neutral-100 text-neutral-800 flex items-center justify-center font-black text-[11px]">
                                  {idx + 1}
                                </span>
                                <div className="flex flex-col gap-0.5">
                                  <button
                                    onClick={() => handleMoveSection(idx, 'up')}
                                    disabled={idx === 0}
                                    className={`p-1 rounded-sm hover:bg-neutral-200 transition-colors ${
                                      idx === 0 ? 'opacity-30 cursor-not-allowed' : 'text-neutral-800'
                                    }`}
                                    title="Move Up"
                                  >
                                    <ArrowUp className="w-3 h-3" />
                                  </button>
                                  <button
                                    onClick={() => handleMoveSection(idx, 'down')}
                                    disabled={idx === cmsSections.length - 1}
                                    className={`p-1 rounded-sm hover:bg-neutral-200 transition-colors ${
                                      idx === cmsSections.length - 1 ? 'opacity-30 cursor-not-allowed' : 'text-neutral-800'
                                    }`}
                                    title="Move Down"
                                  >
                                    <ArrowDown className="w-3 h-3" />
                                  </button>
                                </div>
                              </div>
                            </td>
                            <td className="p-4">
                              <div className="space-y-0.5 max-w-xs">
                                <p className="font-extrabold text-neutral-900 text-xs sm:text-sm">{sec.title}</p>
                                {sec.subtitle && (
                                  <p className="text-[11px] text-neutral-400 truncate">{sec.subtitle}</p>
                                )}
                                <span className="inline-block text-[10px] font-mono text-neutral-500 bg-neutral-100 px-2 py-0.5 rounded-sm">
                                  {sec.section_key}
                                </span>
                              </div>
                            </td>
                            <td className="p-4">
                              <span className="px-2.5 py-1 rounded-full text-[10px] font-black uppercase tracking-wider bg-neutral-100 text-neutral-800">
                                {sec.section_type.replace(/_/g, ' ')}
                              </span>
                            </td>
                            <td className="p-4">
                              <div className="text-[11px] space-y-0.5 text-neutral-600">
                                {sec.section_type === 'product_grid' && (
                                  <>
                                    <p>
                                      Mode: <strong className="text-neutral-900">{cfg.selection_mode || 'tag'}</strong>
                                      {cfg.filter_tag && ` (Tag: ${cfg.filter_tag})`}
                                    </p>
                                    <p className="text-[10px] text-neutral-400">Limit: {cfg.limit || 8} products</p>
                                  </>
                                )}
                                {sec.section_type === 'deal_of_the_day' && (
                                  <p>Badge: <strong className="text-neutral-900">{cfg.badge_text || 'Flash Deal'}</strong></p>
                                )}
                                {hasBanners && (
                                  <div className="flex items-center gap-1.5 mt-1">
                                    <span className="px-2 py-0.5 rounded-md bg-rose-50 text-rose-700 font-bold text-[10px]">
                                      {sec.banners?.length || 0} Slides
                                    </span>
                                    <button
                                      onClick={() => openBannerManager(sec)}
                                      className="px-2.5 py-0.5 rounded-full bg-neutral-900 text-white font-bold text-[10px] hover:bg-neutral-800 flex items-center gap-1"
                                    >
                                      <ImageIcon className="w-3 h-3" />
                                      <span>Manage</span>
                                    </button>
                                  </div>
                                )}
                                {!hasBanners && sec.section_type !== 'product_grid' && sec.section_type !== 'deal_of_the_day' && (
                                  <span className="text-neutral-400 italic">Dynamic preset</span>
                                )}
                              </div>
                            </td>
                            <td className="p-4">
                              {sec.starts_at || sec.ends_at ? (
                                <div className="text-[10px] font-mono text-neutral-500">
                                  {sec.starts_at && <p>From: {new Date(sec.starts_at).toLocaleDateString()}</p>}
                                  {sec.ends_at && <p>Until: {new Date(sec.ends_at).toLocaleDateString()}</p>}
                                </div>
                              ) : (
                                <span className="text-[10px] text-neutral-400 font-semibold">Always Active</span>
                              )}
                            </td>
                            <td className="p-4">
                              <button
                                onClick={() => handleToggleSection(sec)}
                                className={`px-3 py-1 rounded-full text-[10px] font-black transition-all ${
                                  sec.is_active
                                    ? 'bg-emerald-100 text-emerald-800 hover:bg-emerald-200'
                                    : 'bg-neutral-100 text-neutral-500 hover:bg-neutral-200'
                                }`}
                              >
                                {sec.is_active ? 'Active' : 'Disabled'}
                              </button>
                            </td>
                            <td className="p-4 text-right">
                              <div className="flex items-center justify-end gap-1.5">
                                {hasBanners && (
                                  <button
                                    onClick={() => openBannerManager(sec)}
                                    className="p-1.5 rounded-full hover:bg-neutral-200 text-neutral-700 transition-colors"
                                    title="Manage Banners"
                                  >
                                    <ImageIcon className="w-3.5 h-3.5" />
                                  </button>
                                )}
                                <button
                                  onClick={() => openSectionModal(sec)}
                                  className="p-1.5 rounded-full hover:bg-neutral-200 text-neutral-700 transition-colors"
                                  title="Edit Section"
                                >
                                  <Edit2 className="w-3.5 h-3.5" />
                                </button>
                                <button
                                  onClick={() => handleDeleteSection(sec.id, sec.title)}
                                  className="p-1.5 rounded-full hover:bg-red-100 text-red-600 transition-colors"
                                  title="Delete Section"
                                >
                                  <Trash2 className="w-3.5 h-3.5" />
                                </button>
                              </div>
                            </td>
                          </tr>
                        );
                      })
                    )}
                  </tbody>
                </table>
              </div>
            </div>
          </div>
        )}
        {activeTab === 'inventory' && (
          <div className="space-y-8 animate-fadeIn">
            {/* Header + Refresh */}
            <div className="flex flex-col sm:flex-row justify-between items-start sm:items-center gap-4">
              <div>
                <h3 className="text-xl font-black text-neutral-900 tracking-tight flex items-center gap-2">
                  <Boxes className="w-5 h-5 text-neutral-800" />
                  <span>Variant-Level Inventory & Stock Auditing</span>
                </h3>
                <p className="text-xs text-neutral-500 mt-0.5">
                  Real-time PostgreSQL variant stock levels, reservation states, and immutable audit logs
                </p>
              </div>
              <button
                onClick={fetchDashboardData}
                disabled={loadingData}
                className="px-4 py-2 bg-neutral-900 text-white rounded-full text-xs font-bold hover:bg-black transition-colors flex items-center gap-2 shadow-xs active:scale-95"
              >
                <RefreshCw className={`w-3.5 h-3.5 ${loadingData ? 'animate-spin' : ''}`} />
                <span>Sync Inventory</span>
              </button>
            </div>

            {/* KPI Cards */}
            <div className="grid grid-cols-2 lg:grid-cols-4 gap-4">
              <div className="bg-white p-5 rounded-3xl border border-neutral-200/80 shadow-xs space-y-1">
                <div className="flex items-center justify-between text-neutral-400">
                  <span className="text-[11px] font-black uppercase tracking-wider">Active Variants</span>
                  <Boxes className="w-4 h-4 text-neutral-500" />
                </div>
                <p className="text-2xl font-black text-neutral-900">
                  {inventoryOverview?.totalVariants || 0}
                </p>
                <p className="text-[10px] text-neutral-400 font-medium">Distinct SKU variants</p>
              </div>

              <div className={`p-5 rounded-3xl border shadow-xs space-y-1 ${
                (inventoryOverview?.lowStockCount || 0) > 0 ? 'bg-amber-50/60 border-amber-300' : 'bg-white border-neutral-200/80'
              }`}>
                <div className="flex items-center justify-between">
                  <span className={`text-[11px] font-black uppercase tracking-wider ${
                    (inventoryOverview?.lowStockCount || 0) > 0 ? 'text-amber-800' : 'text-neutral-400'
                  }`}>Low Stock Alerts</span>
                  <AlertTriangle className={`w-4 h-4 ${(inventoryOverview?.lowStockCount || 0) > 0 ? 'text-amber-600' : 'text-neutral-400'}`} />
                </div>
                <p className={`text-2xl font-black ${(inventoryOverview?.lowStockCount || 0) > 0 ? 'text-amber-900' : 'text-neutral-900'}`}>
                  {inventoryOverview?.lowStockCount || 0}
                </p>
                <p className="text-[10px] text-neutral-500 font-medium">At or below threshold</p>
              </div>

              <div className={`p-5 rounded-3xl border shadow-xs space-y-1 ${
                (inventoryOverview?.outOfStockCount || 0) > 0 ? 'bg-red-50/60 border-red-300' : 'bg-white border-neutral-200/80'
              }`}>
                <div className="flex items-center justify-between">
                  <span className={`text-[11px] font-black uppercase tracking-wider ${
                    (inventoryOverview?.outOfStockCount || 0) > 0 ? 'text-red-800' : 'text-neutral-400'
                  }`}>Out of Stock</span>
                  <AlertCircle className={`w-4 h-4 ${(inventoryOverview?.outOfStockCount || 0) > 0 ? 'text-red-600' : 'text-neutral-400'}`} />
                </div>
                <p className={`text-2xl font-black ${(inventoryOverview?.outOfStockCount || 0) > 0 ? 'text-red-900' : 'text-neutral-900'}`}>
                  {inventoryOverview?.outOfStockCount || 0}
                </p>
                <p className="text-[10px] text-neutral-500 font-medium">0 available units</p>
              </div>

              <div className="bg-white p-5 rounded-3xl border border-neutral-200/80 shadow-xs space-y-1">
                <div className="flex items-center justify-between text-neutral-400">
                  <span className="text-[11px] font-black uppercase tracking-wider">Inventory Valuation</span>
                  <TrendingUp className="w-4 h-4 text-emerald-600" />
                </div>
                <p className="text-2xl font-black text-neutral-900">
                  ₹{(inventoryOverview?.totalValuation || 0).toLocaleString('en-IN')}
                </p>
                <p className="text-[10px] text-neutral-400 font-medium">Total retail asset value</p>
              </div>
            </div>

            {/* Variant Stock Table */}
            <div className="bg-white rounded-3xl border border-neutral-200/80 shadow-xs overflow-hidden">
              <div className="p-5 border-b border-neutral-100 flex flex-col md:flex-row justify-between items-start md:items-center gap-4">
                <div>
                  <h4 className="text-sm font-black text-neutral-900">Variant Stock Inventory</h4>
                  <p className="text-xs text-neutral-500 mt-0.5">Manage stock units per size & color variant with direct audit tracking</p>
                </div>
                <div className="flex items-center gap-2 w-full md:w-auto">
                  {/* Search Input */}
                  <div className="relative flex-1 md:w-64">
                    <Search className="w-3.5 h-3.5 absolute left-3 top-1/2 -translate-y-1/2 text-neutral-400" />
                    <input
                      type="text"
                      value={inventorySearch}
                      onChange={(e) => setInventorySearch(e.target.value)}
                      placeholder="Search SKU or product..."
                      className="w-full pl-8 pr-3 py-1.5 text-xs bg-neutral-50 border border-neutral-200 rounded-full font-medium outline-hidden focus:border-black"
                    />
                  </div>

                  {/* Filter Status */}
                  <select
                    value={inventoryFilter}
                    onChange={(e) => setInventoryFilter(e.target.value)}
                    className="px-3 py-1.5 text-xs bg-neutral-50 border border-neutral-200 rounded-full font-bold outline-hidden focus:border-black"
                  >
                    <option value="all">All Stock Status</option>
                    <option value="low_stock">Low Stock (≤ Threshold)</option>
                    <option value="out_of_stock">Out of Stock (0)</option>
                    <option value="in_stock">In Stock (&gt; 0)</option>
                  </select>
                </div>
              </div>

              {/* Table */}
              <div className="overflow-x-auto">
                <table className="w-full text-left border-collapse text-xs">
                  <thead>
                    <tr className="bg-neutral-50/80 border-b border-neutral-100 text-neutral-400 font-black uppercase text-[10px] tracking-wider">
                      <th className="p-4">SKU Code</th>
                      <th className="p-4">Product</th>
                      <th className="p-4">Variant</th>
                      <th className="p-4">Price</th>
                      <th className="p-4">Available / Reserved / Total</th>
                      <th className="p-4">Stock Health</th>
                      <th className="p-4 text-right">Adjustment</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-neutral-100 font-medium">
                    {filteredVariants.length === 0 ? (
                      <tr>
                        <td colSpan={7} className="p-8 text-center text-neutral-400">
                          No variants found matching criteria.
                        </td>
                      </tr>
                    ) : (
                      filteredVariants.map((v) => {
                        const isOutOfStock = v.stockQuantity === 0;
                        const isLowStock = !isOutOfStock && v.stockQuantity <= (v.lowStockThreshold || 5);
                        return (
                          <tr key={v.id} className="hover:bg-neutral-50/60 transition-colors">
                            <td className="p-4">
                              <span className="font-mono font-bold text-neutral-900 bg-neutral-100 px-2 py-0.5 rounded-md">
                                {v.sku}
                              </span>
                            </td>
                            <td className="p-4">
                              <div className="flex items-center gap-3">
                                {v.featuredImage && (
                                  <img loading="lazy" decoding="async" src={v.featuredImage} alt={v.productTitle} className="w-10 h-10 object-cover rounded-xl border border-neutral-200 shrink-0" />
                                )}
                                <div>
                                  <p className="font-bold text-neutral-900 leading-snug">{v.productTitle}</p>
                                  <span className="text-[10px] text-neutral-400 font-mono">{v.productHandle}</span>
                                </div>
                              </div>
                            </td>
                            <td className="p-4">
                              <span className="px-2 py-1 rounded-md bg-neutral-100 font-black text-neutral-800 text-[11px]">
                                Size: {v.size} {v.color && v.color !== 'Standard' ? `• ${v.color}` : ''}
                              </span>
                            </td>
                            <td className="p-4 font-black text-neutral-900">
                              ₹{Number(v.price).toFixed(0)}
                            </td>
                            <td className="p-4">
                              <div className="flex items-center gap-1.5 font-mono">
                                <span className="font-bold text-neutral-900">{v.availableStock ?? v.stockQuantity}</span>
                                <span className="text-neutral-400">/</span>
                                <span className="text-amber-600">{v.reservedQuantity || 0} res</span>
                                <span className="text-neutral-400">/</span>
                                <span className="font-extrabold text-neutral-900">{v.stockQuantity} total</span>
                              </div>
                            </td>
                            <td className="p-4">
                              {isOutOfStock ? (
                                <span className="inline-flex items-center gap-1 px-2.5 py-0.5 rounded-full text-[10px] font-black bg-red-100 text-red-800">
                                  <AlertCircle className="w-3 h-3" /> Out of Stock
                                </span>
                              ) : isLowStock ? (
                                <span className="inline-flex items-center gap-1 px-2.5 py-0.5 rounded-full text-[10px] font-black bg-amber-100 text-amber-800">
                                  <AlertTriangle className="w-3 h-3" /> Low Stock ({v.stockQuantity})
                                </span>
                              ) : (
                                <span className="inline-flex items-center gap-1 px-2.5 py-0.5 rounded-full text-[10px] font-black bg-emerald-100 text-emerald-800">
                                  <CheckCircle2 className="w-3 h-3" /> Optimal Stock
                                </span>
                              )}
                            </td>
                            <td className="p-4 text-right">
                              <button
                                onClick={() => openAdjustModal(v)}
                                className="px-3 py-1.5 bg-neutral-900 hover:bg-black text-white text-[11px] font-black rounded-full transition-all flex items-center gap-1.5 ml-auto shadow-xs active:scale-95"
                              >
                                <Sliders className="w-3 h-3" />
                                <span>Adjust</span>
                              </button>
                            </td>
                          </tr>
                        );
                      })
                    )}
                  </tbody>
                </table>
              </div>
            </div>

            {/* Stock Movement Audit Log */}
            <div className="bg-white rounded-3xl border border-neutral-200/80 shadow-xs overflow-hidden">
              <div className="p-5 border-b border-neutral-100 flex items-center justify-between">
                <div>
                  <h4 className="text-sm font-black text-neutral-900 flex items-center gap-2">
                    <History className="w-4 h-4 text-neutral-700" />
                    <span>Stock Movement Audit Trail</span>
                  </h4>
                  <p className="text-xs text-neutral-500 mt-0.5">Immutable record of every inventory receipt, deduction, adjustment, and reservation</p>
                </div>
                <span className="text-xs font-mono font-bold text-neutral-400">
                  {inventoryHistoryTotal} Total Records
                </span>
              </div>

              <div className="overflow-x-auto">
                <table className="w-full text-left border-collapse text-xs">
                  <thead>
                    <tr className="bg-neutral-50/80 border-b border-neutral-100 text-neutral-400 font-black uppercase text-[10px] tracking-wider">
                      <th className="p-4">Timestamp</th>
                      <th className="p-4">Variant / SKU</th>
                      <th className="p-4">Action Type</th>
                      <th className="p-4">Change Delta</th>
                      <th className="p-4">Previous → New</th>
                      <th className="p-4">Reason</th>
                      <th className="p-4">Actor</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-neutral-100 font-medium">
                    {inventoryHistory.length === 0 ? (
                      <tr>
                        <td colSpan={7} className="p-8 text-center text-neutral-400">
                          No stock movement history recorded yet.
                        </td>
                      </tr>
                    ) : (
                      inventoryHistory.map((h) => {
                        const delta = Number(h.changeQuantity);
                        return (
                          <tr key={h.id} className="hover:bg-neutral-50/60 transition-colors">
                            <td className="p-4 font-mono text-neutral-500 whitespace-nowrap">
                              {new Date(h.createdAt).toLocaleDateString()} {new Date(h.createdAt).toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' })}
                            </td>
                            <td className="p-4">
                              <span className="font-mono font-bold text-neutral-900">{h.sku}</span>
                              <span className="text-[10px] text-neutral-400 block">{h.productTitle} ({h.size})</span>
                            </td>
                            <td className="p-4">
                              <span className="px-2 py-0.5 rounded-full text-[10px] font-bold bg-neutral-100 text-neutral-800 capitalize">
                                {h.actionType?.replace('_', ' ') || 'adjustment'}
                              </span>
                            </td>
                            <td className="p-4">
                              <span className={`px-2 py-0.5 rounded-full text-[11px] font-black ${
                                delta > 0 ? 'bg-emerald-100 text-emerald-800' : delta < 0 ? 'bg-red-100 text-red-800' : 'bg-neutral-100 text-neutral-700'
                              }`}>
                                {delta > 0 ? `+${delta}` : delta}
                              </span>
                            </td>
                            <td className="p-4 font-mono text-neutral-700">
                              {h.previousStock} → <strong className="text-neutral-900">{h.newStock}</strong>
                            </td>
                            <td className="p-4 text-neutral-700 max-w-xs truncate" title={h.reason}>
                              {h.reason || '—'}
                            </td>
                            <td className="p-4 text-neutral-500 font-mono text-[11px]">
                              {h.actorEmail || 'system'}
                            </td>
                          </tr>
                        );
                      })
                    )}
                  </tbody>
                </table>
              </div>
            </div>
          </div>
        )}

        {/* HOME STUDIO TAB: arrange and edit the storefront home page */}
        {activeTab === 'home-studio' && (
          <TabErrorBoundary>
            <HomeStudio token={token} showToast={showToast} />
          </TabErrorBoundary>
        )}

        {/* DEPARTMENT BANNERS TAB: the two photos at the top of the Men, Women and Kids pages */}
        {activeTab === 'dept-banners' && (
          <TabErrorBoundary>
            <DeptBannersManager token={token} showToast={showToast} />
          </TabErrorBoundary>
        )}

        {/* BANNER STUDIO TAB */}
        {activeTab === 'banner-studio' && (
          <div className="space-y-8 animate-fadeIn">
            <TabErrorBoundary>
              <BannerStudio
                token={token}
                cmsSections={cmsSections}
                onDeployHero={() => {
                  const headers = { Authorization: `Bearer ${token}` };
                  fetch(`${API_BASE}/admin/cms/sections`, { headers })
                    .then(r => r.ok ? r.json() : null)
                    .then(data => { if (data) setCmsSections(data); })
                    .catch(() => {});
                  showToast('Hero banner deployed successfully to storefront!');
                }}
              />
            </TabErrorBoundary>
          </div>
        )}

        {/* TAB 8: CUSTOMERS MANAGEMENT */}
        {activeTab === 'customers' && (() => {
          const displayCustomers = customers.length > 0 ? customers : extractCustomersFromOrders(orders);
          const totalCustomers = displayCustomers.length;
          const repeatCount = displayCustomers.filter((c) => Number(c.order_count || 0) > 1).length;
          const repeatRate = totalCustomers > 0 ? Math.round((repeatCount / totalCustomers) * 100) : 0;
          const totalLifetimeGMV = displayCustomers.reduce((acc, c) => acc + Number(c.total_spent || 0), 0);

          return (
            <div className="space-y-8 animate-fadeIn">
              <div className="flex flex-col sm:flex-row justify-between items-start sm:items-center gap-4">
                <div>
                  <h3 className="text-xl font-black text-neutral-900 tracking-tight flex items-center gap-2">
                    <Users className="w-5 h-5 text-neutral-800" />
                    <span>Customer Accounts & Retention</span>
                  </h3>
                  <p className="text-xs text-neutral-500 mt-0.5">
                    Customer purchasing profiles, delivery locations, order frequency, and lifetime spend extracted directly from orders
                  </p>
                </div>
                <button
                  onClick={fetchDashboardData}
                  disabled={loadingData}
                  className="px-4 py-2 bg-neutral-900 text-white rounded-full text-xs font-bold hover:bg-black transition-colors flex items-center gap-2 shadow-xs active:scale-95 cursor-pointer"
                >
                  <RefreshCw className={`w-3.5 h-3.5 ${loadingData ? 'animate-spin' : ''}`} />
                  <span>Sync Customers</span>
                </button>
              </div>

              {/* KPI Summary */}
              <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
                <div className="bg-white p-5 rounded-3xl border border-neutral-200 shadow-xs">
                  <p className="text-[10px] font-black uppercase text-neutral-400">Total Customers</p>
                  <h4 className="text-2xl font-black text-neutral-900 mt-1">{totalCustomers}</h4>
                  <p className="text-xs text-neutral-500 mt-1">Unique buyers from orders</p>
                </div>
                <div className="bg-white p-5 rounded-3xl border border-neutral-200 shadow-xs">
                  <p className="text-[10px] font-black uppercase text-neutral-400">Repeat Buyers</p>
                  <h4 className="text-2xl font-black text-emerald-700 mt-1">
                    {repeatCount} <span className="text-xs font-bold text-neutral-500 font-mono">({repeatRate}%)</span>
                  </h4>
                  <p className="text-xs text-neutral-500 mt-1">Customers with 2+ orders</p>
                </div>
                <div className="bg-white p-5 rounded-3xl border border-neutral-200 shadow-xs">
                  <p className="text-[10px] font-black uppercase text-neutral-400">Customer Lifetime GMV</p>
                  <h4 className="text-2xl font-black text-neutral-900 mt-1">
                    ₹{totalLifetimeGMV.toLocaleString()}
                  </h4>
                  <p className="text-xs text-neutral-500 mt-1">Across all confirmed customer orders</p>
                </div>
              </div>

              {/* Customers Table */}
              <div className="bg-white rounded-3xl border border-neutral-200/80 shadow-xs overflow-hidden">
                <div className="p-5 border-b border-neutral-100 flex items-center justify-between">
                  <h4 className="text-sm font-black text-neutral-900">Unique Buyer Roster (Extracted from Orders)</h4>
                  <span className="text-xs font-mono font-bold text-neutral-400">{totalCustomers} Profiles</span>
                </div>
                <div className="overflow-x-auto">
                  <table className="w-full text-left border-collapse text-xs">
                    <thead>
                      <tr className="bg-neutral-50/80 border-b border-neutral-100 text-neutral-400 font-black uppercase text-[10px] tracking-wider">
                        <th className="p-4">Customer</th>
                        <th className="p-4">Phone</th>
                        <th className="p-4">Location</th>
                        <th className="p-4">Recent Order</th>
                        <th className="p-4 text-center">Orders</th>
                        <th className="p-4 text-right">Lifetime Spent</th>
                      </tr>
                    </thead>
                    <tbody className="divide-y divide-neutral-100 font-medium">
                      {displayCustomers.length === 0 ? (
                        <tr>
                          <td colSpan={6} className="p-8 text-center text-neutral-400">
                            No customer orders placed yet.
                          </td>
                        </tr>
                      ) : (
                        displayCustomers.map((c, idx) => (
                          <tr key={c.id || c.phone || c.email || idx} className="hover:bg-neutral-50/60 transition-colors">
                            <td className="p-4">
                              <span className="font-bold text-neutral-900 block">{c.full_name || 'Customer'}</span>
                              {c.email && <span className="font-mono text-neutral-500 text-[11px]">{c.email}</span>}
                            </td>
                            <td className="p-4 font-mono text-neutral-700 font-bold">{c.phone || '—'}</td>
                            <td className="p-4">
                              <span className="font-semibold text-neutral-800 block">
                                {[c.city, c.state].filter(Boolean).join(', ') || '—'}
                              </span>
                            </td>
                            <td className="p-4">
                              <span className="font-mono text-neutral-700 text-xs block">
                                {c.last_order_date ? new Date(c.last_order_date).toLocaleDateString() : '—'}
                              </span>
                              {c.latest_order_number && (
                                <span className="font-mono text-[10px] text-amber-600 font-bold">
                                  {c.latest_order_number}
                                </span>
                              )}
                            </td>
                            <td className="p-4 text-center">
                              <span className="inline-block px-2.5 py-0.5 rounded-full text-xs font-black bg-neutral-100 text-neutral-900 font-mono">
                                {c.order_count || 1}
                              </span>
                            </td>
                            <td className="p-4 text-right font-black text-neutral-900">
                              ₹{Number(c.total_spent || 0).toLocaleString()}
                            </td>
                          </tr>
                        ))
                      )}
                    </tbody>
                  </table>
                </div>
              </div>
            </div>
          );
        })()}

        {/* TAB 9: RETURNS & EXCHANGES */}
        {activeTab === 'returns' && (
          <div className="space-y-8 animate-fadeIn">
            <div className="flex flex-col sm:flex-row justify-between items-start sm:items-center gap-4">
              <div>
                <h3 className="text-xl font-black text-neutral-900 tracking-tight flex items-center gap-2">
                  <RotateCcw className="w-5 h-5 text-neutral-800" />
                  <span>Returns & Reverse Logistics</span>
                </h3>
                <p className="text-xs text-neutral-500 mt-0.5">
                  Inspect customer return/exchange tickets, authorize reverse logistics, and update settlement status
                </p>
              </div>
              <button
                onClick={fetchDashboardData}
                disabled={loadingData}
                className="px-4 py-2 bg-neutral-900 text-white rounded-full text-xs font-bold hover:bg-black transition-colors flex items-center gap-2 shadow-xs active:scale-95"
              >
                <RefreshCw className={`w-3.5 h-3.5 ${loadingData ? 'animate-spin' : ''}`} />
                <span>Sync Returns</span>
              </button>
            </div>

            {/* KPI Cards */}
            <div className="grid grid-cols-2 sm:grid-cols-4 gap-4">
              <div className="bg-white p-5 rounded-3xl border border-neutral-200 shadow-xs">
                <p className="text-[10px] font-black uppercase text-amber-800">Pending Review</p>
                <h4 className="text-2xl font-black text-amber-900 mt-1">
                  {returnRequests.filter((r) => r.status === 'requested').length}
                </h4>
                <p className="text-xs text-neutral-500 mt-1">Awaiting decision</p>
              </div>
              <div className="bg-white p-5 rounded-3xl border border-neutral-200 shadow-xs">
                <p className="text-[10px] font-black uppercase text-blue-800">Approved</p>
                <h4 className="text-2xl font-black text-blue-900 mt-1">
                  {returnRequests.filter((r) => r.status === 'approved').length}
                </h4>
                <p className="text-xs text-neutral-500 mt-1">Pickup / Transit</p>
              </div>
              <div className="bg-white p-5 rounded-3xl border border-neutral-200 shadow-xs">
                <p className="text-[10px] font-black uppercase text-emerald-800">Completed</p>
                <h4 className="text-2xl font-black text-emerald-900 mt-1">
                  {returnRequests.filter((r) => r.status === 'completed').length}
                </h4>
                <p className="text-xs text-neutral-500 mt-1">Refunded / Exchanged</p>
              </div>
              <div className="bg-white p-5 rounded-3xl border border-neutral-200 shadow-xs">
                <p className="text-[10px] font-black uppercase text-neutral-400">Total Tickets</p>
                <h4 className="text-2xl font-black text-neutral-900 mt-1">{returnRequests.length}</h4>
                <p className="text-xs text-neutral-500 mt-1">Lifetime requests</p>
              </div>
            </div>

            {/* Returns Table */}
            <div className="bg-white rounded-3xl border border-neutral-200/80 shadow-xs overflow-hidden">
              <div className="p-5 border-b border-neutral-100 flex items-center justify-between">
                <h4 className="text-sm font-black text-neutral-900">Return Tickets</h4>
                <span className="text-xs font-mono font-bold text-neutral-400">{returnRequests.length} Requests</span>
              </div>
              <div className="overflow-x-auto">
                <table className="w-full text-left border-collapse text-xs">
                  <thead>
                    <tr className="bg-neutral-50/80 border-b border-neutral-100 text-neutral-400 font-black uppercase text-[10px] tracking-wider">
                      <th className="p-4">Ticket / Order</th>
                      <th className="p-4">Reason & Notes</th>
                      <th className="p-4">Refund Mode</th>
                      <th className="p-4">Requested At</th>
                      <th className="p-4">Status</th>
                      <th className="p-4 text-right">Actions</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-neutral-100 font-medium">
                    {returnRequests.length === 0 ? (
                      <tr>
                        <td colSpan={6} className="p-8 text-center text-neutral-400">
                          No return requests found.
                        </td>
                      </tr>
                    ) : (
                      returnRequests.map((r) => {
                        const isPending = r.status === 'requested';
                        const isApproved = r.status === 'approved';
                        const isUpdating = updatingReturnId === r.id;

                        return (
                          <tr key={r.id} className="hover:bg-neutral-50/60 transition-colors">
                            <td className="p-4">
                              <span className="font-mono font-bold text-neutral-900 block">{r.order_number || 'N/A'}</span>
                              <span className="text-[10px] text-neutral-400">Order ID: {r.order_id?.slice(0, 8)}...</span>
                            </td>
                            <td className="p-4 max-w-xs">
                              <span className="font-bold text-neutral-900 capitalize block">{r.reason}</span>
                              {r.details && (
                                <p className="text-[11px] text-neutral-600 line-clamp-2 mt-0.5">{r.details}</p>
                              )}
                            </td>
                            <td className="p-4">
                              <span className="px-2 py-0.5 rounded-full text-[10px] font-bold bg-neutral-100 text-neutral-800 uppercase">
                                {r.refund_mode?.replace('_', ' ') || 'original payment'}
                              </span>
                            </td>
                            <td className="p-4 font-mono text-neutral-500 whitespace-nowrap">
                              {new Date(r.created_at).toLocaleDateString()}
                            </td>
                            <td className="p-4">
                              {r.status === 'requested' && (
                                <span className="px-2.5 py-0.5 rounded-full text-[10px] font-black bg-amber-100 text-amber-800">
                                  Pending Review
                                </span>
                              )}
                              {r.status === 'approved' && (
                                <span className="px-2.5 py-0.5 rounded-full text-[10px] font-black bg-blue-100 text-blue-800">
                                  Approved
                                </span>
                              )}
                              {r.status === 'rejected' && (
                                <span className="px-2.5 py-0.5 rounded-full text-[10px] font-black bg-red-100 text-red-800">
                                  Rejected
                                </span>
                              )}
                              {r.status === 'completed' && (
                                <span className="px-2.5 py-0.5 rounded-full text-[10px] font-black bg-emerald-100 text-emerald-800">
                                  Completed
                                </span>
                              )}
                            </td>
                            <td className="p-4 text-right">
                              {isPending && (
                                <div className="flex items-center justify-end gap-1.5">
                                  <button
                                    onClick={() => handleUpdateReturnStatus(r.id, 'approved', 'Approved by Merchant')}
                                    disabled={isUpdating}
                                    className="px-2.5 py-1 bg-emerald-600 hover:bg-emerald-700 text-white text-[10px] font-black rounded-full transition-colors"
                                  >
                                    Approve
                                  </button>
                                  <button
                                    onClick={() => handleUpdateReturnStatus(r.id, 'rejected', 'Policy violation')}
                                    disabled={isUpdating}
                                    className="px-2.5 py-1 bg-neutral-200 hover:bg-red-100 hover:text-red-700 text-neutral-800 text-[10px] font-bold rounded-full transition-colors"
                                  >
                                    Reject
                                  </button>
                                </div>
                              )}
                              {isApproved && (
                                <button
                                  onClick={() => handleUpdateReturnStatus(r.id, 'completed', 'Inspection passed, refund issued')}
                                  disabled={isUpdating}
                                  className="px-2.5 py-1 bg-neutral-900 hover:bg-black text-white text-[10px] font-black rounded-full transition-colors"
                                >
                                  Complete Return
                                </button>
                              )}
                              {!isPending && !isApproved && (
                                <span className="text-[11px] text-neutral-400 font-mono">No action needed</span>
                              )}
                            </td>
                          </tr>
                        );
                      })
                    )}
                  </tbody>
                </table>
              </div>
            </div>
          </div>
        )}

        {/* TAB 10: PRODUCT REVIEWS MODERATION */}
        {activeTab === 'reviews' && (
          <div className="space-y-8 animate-fadeIn">
            <div className="flex flex-col sm:flex-row justify-between items-start sm:items-center gap-4">
              <div>
                <h3 className="text-xl font-black text-neutral-900 tracking-tight flex items-center gap-2">
                  <Star className="w-5 h-5 text-neutral-800" />
                  <span>Customer Reviews & Ratings Moderation</span>
                </h3>
                <p className="text-xs text-neutral-500 mt-0.5">
                  Moderate user submitted product ratings and testimonials before publishing to storefront
                </p>
              </div>
              <button
                onClick={fetchDashboardData}
                disabled={loadingData}
                className="px-4 py-2 bg-neutral-900 text-white rounded-full text-xs font-bold hover:bg-black transition-colors flex items-center gap-2 shadow-xs active:scale-95"
              >
                <RefreshCw className={`w-3.5 h-3.5 ${loadingData ? 'animate-spin' : ''}`} />
                <span>Sync Reviews</span>
              </button>
            </div>

            {/* KPI Cards */}
            <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
              <div className="bg-white p-5 rounded-3xl border border-neutral-200 shadow-xs">
                <p className="text-[10px] font-black uppercase text-amber-800">Pending Moderation</p>
                <h4 className="text-2xl font-black text-amber-900 mt-1">
                  {customerReviews.filter((rv) => rv.status === 'pending').length}
                </h4>
                <p className="text-xs text-neutral-500 mt-1">Awaiting editorial approval</p>
              </div>
              <div className="bg-white p-5 rounded-3xl border border-neutral-200 shadow-xs">
                <p className="text-[10px] font-black uppercase text-emerald-800">Published Live</p>
                <h4 className="text-2xl font-black text-emerald-900 mt-1">
                  {customerReviews.filter((rv) => rv.status === 'approved').length}
                </h4>
                <p className="text-xs text-neutral-500 mt-1">Live on storefront PDPs</p>
              </div>
              <div className="bg-white p-5 rounded-3xl border border-neutral-200 shadow-xs">
                <p className="text-[10px] font-black uppercase text-neutral-400">Total Reviews</p>
                <h4 className="text-2xl font-black text-neutral-900 mt-1">{customerReviews.length}</h4>
                <p className="text-xs text-neutral-500 mt-1">Total submitted testimonials</p>
              </div>
            </div>

            {/* Reviews Table */}
            <div className="bg-white rounded-3xl border border-neutral-200/80 shadow-xs overflow-hidden">
              <div className="p-5 border-b border-neutral-100 flex flex-col sm:flex-row items-start sm:items-center justify-between gap-3">
                <div className="flex items-center gap-3">
                  <h4 className="text-sm font-black text-neutral-900">Review Entries</h4>
                  <span className="text-xs font-mono font-bold text-neutral-400">
                    {customerReviews.length} Total
                  </span>
                </div>

                {/* Filter Pills */}
                <div className="flex items-center bg-neutral-100 p-1 rounded-full text-xs font-bold border border-neutral-200">
                  {['all', 'pending', 'approved', 'rejected'].map((st) => {
                    const count = st === 'all'
                      ? customerReviews.length
                      : customerReviews.filter((r) => r.status === st).length;
                    return (
                      <button
                        key={st}
                        onClick={() => setReviewsFilter(st)}
                        className={`px-3 py-1 rounded-full capitalize transition-all cursor-pointer ${
                          reviewsFilter === st
                            ? 'bg-black text-white font-black'
                            : 'text-neutral-600 hover:text-black'
                        }`}
                      >
                        {st} ({count})
                      </button>
                    );
                  })}
                </div>
              </div>
              <div className="overflow-x-auto">
                <table className="w-full text-left border-collapse text-xs">
                  <thead>
                    <tr className="bg-neutral-50/80 border-b border-neutral-100 text-neutral-400 font-black uppercase text-[10px] tracking-wider">
                      <th className="p-4">Product</th>
                      <th className="p-4">Customer</th>
                      <th className="p-4">Rating</th>
                      <th className="p-4">Feedback / Content</th>
                      <th className="p-4">Status</th>
                      <th className="p-4 text-right">Moderation Actions</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-neutral-100 font-medium">
                    {customerReviews.filter((rv) => {
                      if (reviewsFilter === 'pending') return rv.status === 'pending';
                      if (reviewsFilter === 'approved') return rv.status === 'approved';
                      if (reviewsFilter === 'rejected') return rv.status === 'rejected';
                      return true;
                    }).length === 0 ? (
                      <tr>
                        <td colSpan={6} className="p-8 text-center text-neutral-400">
                          {reviewsFilter === 'all'
                            ? 'No product reviews submitted yet.'
                            : `No reviews found in "${reviewsFilter}" status.`}
                        </td>
                      </tr>
                    ) : (
                      customerReviews
                        .filter((rv) => {
                          if (reviewsFilter === 'pending') return rv.status === 'pending';
                          if (reviewsFilter === 'approved') return rv.status === 'approved';
                          if (reviewsFilter === 'rejected') return rv.status === 'rejected';
                          return true;
                        })
                        .map((rv) => {
                          const isPending = rv.status === 'pending';
                          const isApproved = rv.status === 'approved';
                          const isUpdating = updatingReviewId === rv.id;
                          const isVerified = Boolean(rv.is_verified_purchase || rv.verified_purchase);

                          return (
                            <tr key={rv.id} className="hover:bg-neutral-50/60 transition-colors">
                              <td className="p-4">
                                <span className="font-bold text-neutral-900 block">{rv.product_title || 'Product'}</span>
                                <span className="text-[10px] text-neutral-400 font-mono">
                                  ID: {rv.product_id?.slice(0, 8)}...
                                </span>
                              </td>
                              <td className="p-4">
                                <span className="font-bold text-neutral-900 block">{rv.customer_name || 'Customer'}</span>
                                {isVerified ? (
                                  <span className="inline-flex items-center gap-1 text-[10px] font-bold text-emerald-700 bg-emerald-50 px-1.5 py-0.5 rounded mt-0.5">
                                    <CheckCircle2 className="w-3 h-3 text-emerald-600" /> Verified Buyer
                                  </span>
                                ) : (
                                  <span className="text-[10px] text-neutral-400">Public Reviewer</span>
                                )}
                              </td>
                              <td className="p-4 whitespace-nowrap">
                                <div className="flex items-center text-amber-500 font-bold">
                                  {Array.from({ length: 5 }).map((_, i) => (
                                    <Star
                                      key={i}
                                      className={`w-3.5 h-3.5 ${
                                        i < (rv.rating || 5)
                                          ? 'fill-amber-400 text-amber-400'
                                          : 'text-neutral-200'
                                      }`}
                                    />
                                  ))}
                                  <span className="ml-1 text-neutral-900 font-mono text-[11px]">{rv.rating}</span>
                                </div>
                              </td>
                              <td className="p-4 max-w-sm">
                                {rv.title && (
                                  <p className="font-bold text-neutral-900 text-xs mb-0.5">"{rv.title}"</p>
                                )}
                                <p className="text-neutral-700 line-clamp-3 leading-relaxed">
                                  {rv.comment || rv.review_text || 'No comment text provided'}
                                </p>
                                {rv.created_at && (
                                  <span className="text-[10px] text-neutral-400 mt-1 block font-mono">
                                    {new Date(rv.created_at).toLocaleDateString('en-IN', {
                                      day: 'numeric',
                                      month: 'short',
                                      year: 'numeric',
                                    })}
                                  </span>
                                )}
                              </td>
                              <td className="p-4">
                                {rv.status === 'pending' && (
                                  <span className="px-2.5 py-0.5 rounded-full text-[10px] font-black bg-amber-100 text-amber-800">
                                    Pending
                                  </span>
                                )}
                                {rv.status === 'approved' && (
                                  <span className="px-2.5 py-0.5 rounded-full text-[10px] font-black bg-emerald-100 text-emerald-800">
                                    Approved
                                  </span>
                                )}
                                {rv.status === 'rejected' && (
                                  <span className="px-2.5 py-0.5 rounded-full text-[10px] font-black bg-red-100 text-red-800">
                                    Rejected
                                  </span>
                                )}
                              </td>
                              <td className="p-4 text-right">
                                <div className="flex items-center justify-end gap-1.5">
                                  {isPending ? (
                                    <>
                                      <button
                                        onClick={() => handleUpdateReviewStatus(rv.id, 'approved')}
                                        disabled={isUpdating}
                                        className="px-2.5 py-1 bg-emerald-600 hover:bg-emerald-700 text-white text-[10px] font-black rounded-full transition-colors cursor-pointer"
                                      >
                                        Approve
                                      </button>
                                      <button
                                        onClick={() => handleUpdateReviewStatus(rv.id, 'rejected')}
                                        disabled={isUpdating}
                                        className="px-2.5 py-1 bg-neutral-200 hover:bg-red-100 hover:text-red-700 text-neutral-800 text-[10px] font-bold rounded-full transition-colors cursor-pointer"
                                      >
                                        Reject
                                      </button>
                                    </>
                                  ) : isApproved ? (
                                    <button
                                      onClick={() => handleUpdateReviewStatus(rv.id, 'rejected')}
                                      disabled={isUpdating}
                                      className="px-2.5 py-1 bg-neutral-100 hover:bg-neutral-200 text-neutral-700 text-[10px] font-bold rounded-full transition-colors cursor-pointer"
                                    >
                                      Unpublish
                                    </button>
                                  ) : (
                                    <button
                                      onClick={() => handleUpdateReviewStatus(rv.id, 'approved')}
                                      disabled={isUpdating}
                                      className="px-2.5 py-1 bg-neutral-900 hover:bg-black text-white text-[10px] font-bold rounded-full transition-colors cursor-pointer"
                                    >
                                      Approve
                                    </button>
                                  )}

                                  {/* Delete Review Button */}
                                  <button
                                    onClick={() => handleDeleteReview(rv.id)}
                                    disabled={isUpdating}
                                    title="Delete Review"
                                    className="p-1.5 text-neutral-400 hover:text-red-600 hover:bg-red-50 rounded-lg transition-colors cursor-pointer ml-1"
                                  >
                                    <Trash2 className="w-3.5 h-3.5" />
                                  </button>
                                </div>
                              </td>
                            </tr>
                          );
                        })
                    )}
                  </tbody>
                </table>
              </div>
            </div>
          </div>
        )}

        {/* TAB 11: AUDIT LOGS & SECURITY TRAIL */}
        {activeTab === 'audit-logs' && (
          <div className="space-y-8 animate-fadeIn">
            <div className="flex flex-col sm:flex-row justify-between items-start sm:items-center gap-4">
              <div>
                <h3 className="text-xl font-black text-neutral-900 tracking-tight flex items-center gap-2">
                  <ShieldCheck className="w-5 h-5 text-neutral-800" />
                  <span>Immutable System Audit Trail</span>
                </h3>
                <p className="text-xs text-neutral-500 mt-0.5">
                  Immutable record of administrative authentication, RBAC management, merchandising changes, and fulfillment actions
                </p>
              </div>
              <button
                onClick={fetchDashboardData}
                disabled={loadingData}
                className="px-4 py-2 bg-neutral-900 text-white rounded-full text-xs font-bold hover:bg-black transition-colors flex items-center gap-2 shadow-xs active:scale-95"
              >
                <RefreshCw className={`w-3.5 h-3.5 ${loadingData ? 'animate-spin' : ''}`} />
                <span>Sync Audit Logs</span>
              </button>
            </div>

            {/* Audit Logs Table */}
            <div className="bg-white rounded-3xl border border-neutral-200/80 shadow-xs overflow-hidden">
              <div className="p-5 border-b border-neutral-100 flex items-center justify-between">
                <h4 className="text-sm font-black text-neutral-900">Security Events & Operations Trail</h4>
                <span className="text-xs font-mono font-bold text-neutral-400">{auditTotal} Total Logged Events</span>
              </div>
              <div className="overflow-x-auto">
                <table className="w-full text-left border-collapse text-xs">
                  <thead>
                    <tr className="bg-neutral-50/80 border-b border-neutral-100 text-neutral-400 font-black uppercase text-[10px] tracking-wider">
                      <th className="p-4">Timestamp</th>
                      <th className="p-4">Actor / Role</th>
                      <th className="p-4">Action Event</th>
                      <th className="p-4">Target Entity</th>
                      <th className="p-4">Payload / Context</th>
                      <th className="p-4">IP Address</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-neutral-100 font-medium">
                    {auditLogs.length === 0 ? (
                      <tr>
                        <td colSpan={6} className="p-8 text-center text-neutral-400">
                          No audit events recorded yet.
                        </td>
                      </tr>
                    ) : (
                      auditLogs.map((log) => {
                        const isSuccess = log.action?.includes('SUCCESS') || log.action?.includes('CREATED');
                        const isFailure = log.action?.includes('FAIL') || log.action?.includes('REJECT');

                        return (
                          <tr key={log.id || Math.random()} className="hover:bg-neutral-50/60 transition-colors">
                            <td className="p-4 font-mono text-neutral-500 whitespace-nowrap">
                              {new Date(log.createdAt).toLocaleDateString()} {new Date(log.createdAt).toLocaleTimeString([], { hour: '2-digit', minute: '2-digit', second: '2-digit' })}
                            </td>
                            <td className="p-4">
                              <span className="font-bold text-neutral-900 block">{log.actorEmail}</span>
                              <span className="text-[10px] font-mono text-neutral-400 uppercase">{log.actorRole || 'super_admin'}</span>
                            </td>
                            <td className="p-4">
                              <span className={`px-2.5 py-0.5 rounded-full text-[10px] font-mono font-black ${
                                isFailure
                                  ? 'bg-red-100 text-red-800'
                                  : isSuccess
                                  ? 'bg-emerald-100 text-emerald-800'
                                  : 'bg-neutral-100 text-neutral-800'
                              }`}>
                                {log.action}
                              </span>
                            </td>
                            <td className="p-4 font-mono text-neutral-600">
                              <span className="capitalize font-bold text-neutral-800">{log.entityType}</span>
                              {log.entityId && (
                                <span className="text-[10px] text-neutral-400 block truncate max-w-[120px]">
                                  {log.entityId}
                                </span>
                              )}
                            </td>
                            <td className="p-4 max-w-xs truncate font-mono text-[11px] text-neutral-600">
                              {typeof log.details === 'object'
                                ? JSON.stringify(log.details)
                                : String(log.details || '—')}
                            </td>
                            <td className="p-4 font-mono text-neutral-400 text-[11px]">
                              {log.ipAddress || 'internal'}
                            </td>
                          </tr>
                        );
                      })
                    )}
                  </tbody>
                </table>
              </div>
            </div>
          </div>
        )}
        </div>
      </main>

      {/* CATEGORY ADD/EDIT MODAL */}
      {isCategoryModalOpen && (
        <div className="fixed inset-0 z-50 overflow-y-auto flex items-center justify-center p-4">
          <div className="fixed inset-0 bg-black/70 backdrop-blur-sm" onClick={() => setIsCategoryModalOpen(false)} />
          <div className="relative w-full max-w-md bg-white rounded-3xl shadow-2xl p-6 sm:p-7 z-10 border border-neutral-200 animate-scaleUp">
            <div className="flex items-center justify-between pb-3 border-b border-neutral-100">
              <h3 className="text-lg font-black text-neutral-900">
                {editingCategory ? 'Edit Category' : 'Create New Category'}
              </h3>
              <button
                onClick={() => setIsCategoryModalOpen(false)}
                className="p-1 rounded-full text-neutral-400 hover:text-black hover:bg-neutral-100 transition-colors"
              >
                <X className="w-5 h-5" />
              </button>
            </div>

            <form onSubmit={handleSaveCategory} className="mt-4 space-y-4">
              <div>
                <label className="text-xs font-bold text-neutral-700">Category Name *</label>
                <input
                  type="text"
                  required
                  value={categoryForm.name}
                  onChange={(e) => {
                    const newName = e.target.value;
                    setCategoryForm((prev) => ({
                      ...prev,
                      name: newName,
                      slug: editingCategory ? prev.slug : newName.toLowerCase().replace(/[^a-z0-9]+/g, '-').replace(/^-|-$/g, ''),
                    }));
                  }}
                  placeholder="e.g. Oversized T-Shirts"
                  className="mt-1 w-full px-4 py-2.5 text-xs border border-neutral-300 rounded-2xl outline-hidden focus:border-black font-bold"
                />
              </div>

              <div>
                <label className="text-xs font-bold text-neutral-700">Category Slug / URL Identifier *</label>
                <input
                  type="text"
                  required
                  value={categoryForm.slug}
                  onChange={(e) => setCategoryForm({ ...categoryForm, slug: e.target.value.toLowerCase().replace(/[^a-z0-9]+/g, '-') })}
                  placeholder="e.g. oversized-t-shirts"
                  className="mt-1 w-full px-4 py-2.5 text-xs border border-neutral-300 rounded-2xl outline-hidden focus:border-black font-mono font-bold"
                />
              </div>

              <div>
                <label className="text-xs font-bold text-neutral-700">Description</label>
                <textarea
                  value={categoryForm.description}
                  onChange={(e) => setCategoryForm({ ...categoryForm, description: e.target.value })}
                  rows={2}
                  placeholder="Describe this clothing collection..."
                  className="mt-1 w-full px-4 py-2 text-xs border border-neutral-300 rounded-2xl outline-hidden focus:border-black"
                />
              </div>

              <div>
                <label className="text-xs font-bold text-neutral-700">Banner / Image</label>
                <div className="flex gap-2 mt-1">
                  <input
                    type="url"
                    value={categoryForm.imageUrl}
                    onChange={(e) => setCategoryForm({ ...categoryForm, imageUrl: e.target.value })}
                    placeholder="Paste banner image URL or upload below..."
                    className="flex-1 px-4 py-2.5 text-xs border border-neutral-300 rounded-2xl outline-hidden focus:border-black"
                  />
                  <label className="cursor-pointer px-4 py-2.5 bg-neutral-900 text-white rounded-2xl text-[11px] font-bold flex items-center justify-center shrink-0 hover:bg-neutral-800 transition-colors shadow-xs">
                    {uploadingImage ? 'Uploading...' : '📁 Upload'}
                    <input
                      type="file"
                      accept="image/*"
                      className="hidden"
                      onChange={(e) => e.target.files?.[0] && handleFileUpload(e.target.files[0], 'category', 'banners')}
                      disabled={uploadingImage}
                    />
                  </label>
                </div>
                {categoryForm.imageUrl && (
                  <div className="mt-2.5 flex items-center gap-3 p-2 bg-neutral-50 rounded-2xl border border-neutral-200">
                    <img loading="lazy" decoding="async" src={categoryForm.imageUrl} alt="Category preview" className="w-14 h-14 object-cover rounded-xl border border-neutral-200" />
                    <div className="flex-1 min-w-0">
                      <p className="text-[11px] font-bold text-neutral-800 truncate">{categoryForm.imageUrl}</p>
                      <button
                        type="button"
                        onClick={() => setCategoryForm({ ...categoryForm, imageUrl: '' })}
                        className="text-[10px] text-red-600 hover:underline font-bold mt-0.5"
                      >
                        Remove image
                      </button>
                    </div>
                  </div>
                )}
              </div>

              {/* Assign Category to Predefined Navbar Categories */}
              <div className="pt-2 border-t border-neutral-100">
                <div className="flex items-center justify-between mb-1.5">
                  <label className="text-xs font-black text-neutral-800">
                    Navbar Departments
                  </label>
                  <span className="text-[10px] text-neutral-400 font-bold">Multi-select</span>
                </div>
                <p className="text-[11px] text-neutral-500 mb-2.5 leading-snug">
                  Select the navigation menus where this category should appear:
                </p>
                <div className="grid grid-cols-1 sm:grid-cols-2 gap-2">
                  {PREDEFINED_PARENT_CATEGORIES.map((pCat) => {
                    const isSelected = (categoryForm.parentCategories || []).includes(pCat.id);
                    return (
                      <button
                        key={pCat.id}
                        type="button"
                        onClick={() => {
                          const current = categoryForm.parentCategories || [];
                          const updated = isSelected
                            ? current.filter((id) => id !== pCat.id)
                            : [...current, pCat.id];
                          setCategoryForm({ ...categoryForm, parentCategories: updated });
                        }}
                        className={`p-2.5 rounded-2xl text-xs font-bold text-left border transition-all duration-200 flex items-center justify-between ${
                          isSelected
                            ? 'border-black bg-neutral-950 text-white shadow-xs'
                            : 'border-neutral-200 bg-neutral-50 text-neutral-700 hover:border-neutral-400'
                        }`}
                      >
                        <p className="leading-tight">{pCat.name}</p>
                        {isSelected ? (
                          <CheckCircle2 className="w-4 h-4 text-emerald-400 shrink-0 ml-1.5" />
                        ) : (
                          <div className="w-4 h-4 rounded-full border border-neutral-300 shrink-0 ml-1.5" />
                        )}
                      </button>
                    );
                  })}
                </div>
              </div>

              <div className="flex gap-3 pt-3">
                <button
                  type="button"
                  onClick={() => setIsCategoryModalOpen(false)}
                  className="px-5 py-2.5 border border-neutral-300 text-neutral-700 font-bold text-xs rounded-full hover:bg-neutral-100"
                >
                  Cancel
                </button>
                <button
                  type="submit"
                  className="flex-1 py-2.5 bg-black text-white font-black text-xs uppercase tracking-wider rounded-full hover:bg-neutral-800 shadow-md active:scale-95 transition-all"
                >
                  {editingCategory ? 'Update Category' : 'Create Category'}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      {/* PROMOTION CREATE / EDIT MODAL */}
      {isPromoModalOpen && (
        <div className="fixed inset-0 z-50 overflow-y-auto flex items-center justify-center p-4">
          <div className="fixed inset-0 bg-black/70 backdrop-blur-sm" onClick={() => setIsPromoModalOpen(false)} />
          <div className="relative w-full max-w-2xl bg-white rounded-3xl shadow-2xl p-6 sm:p-8 z-10 border border-neutral-200 animate-scaleUp max-h-[92vh] overflow-y-auto">
            <div className="flex items-center justify-between pb-3 border-b border-neutral-100">
              <div className="flex items-center gap-2">
                <Tag className="w-5 h-5 text-neutral-900" />
                <h3 className="text-lg font-black text-neutral-900">
                  {editingPromo ? 'Edit Promotion Campaign' : 'Create Promotion Campaign'}
                </h3>
              </div>
              <button
                onClick={() => setIsPromoModalOpen(false)}
                className="p-1 rounded-full text-neutral-400 hover:text-black hover:bg-neutral-100 transition-colors"
              >
                <X className="w-5 h-5" />
              </button>
            </div>

            <form onSubmit={handleSavePromotion} className="mt-5 space-y-5">
              {/* Basic Information */}
              <div className="space-y-3">
                <h4 className="text-xs font-black uppercase tracking-wider text-neutral-400">1. Basic Details</h4>
                <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                  <div>
                    <label className="text-xs font-bold text-neutral-700">Promotion Name *</label>
                    <input
                      type="text"
                      required
                      value={promoForm.name}
                      onChange={(e) => setPromoForm({ ...promoForm, name: e.target.value })}
                      placeholder="e.g. Summer Flat 15% Off"
                      className="mt-1 w-full px-4 py-2.5 text-xs border border-neutral-300 rounded-2xl font-bold outline-hidden focus:border-black"
                    />
                  </div>

                  <div>
                    <label className="text-xs font-bold text-neutral-700">Promotion Type *</label>
                    <select
                      value={promoForm.promoType}
                      onChange={(e) => setPromoForm({ ...promoForm, promoType: e.target.value })}
                      className="mt-1 w-full px-4 py-2.5 text-xs border border-neutral-300 rounded-2xl font-bold bg-white outline-hidden focus:border-black"
                    >
                      <option value="percentage">Percentage Discount (%)</option>
                      <option value="fixed_amount">Fixed Amount Discount (₹)</option>
                      <option value="bxgy">Buy X Get Y (e.g. Buy 3 Get 1 Free)</option>
                      <option value="cart_value">Cart Value Tiered Discount</option>
                      <option value="quantity_tier">Quantity-Based Tier Discount</option>
                      <option value="first_order">First Order Welcome Discount</option>
                      <option value="payment_method">Payment Method Discount (UPI/Card)</option>
                      <option value="category_discount">Category-Specific Discount</option>
                      <option value="product_discount">Product-Specific Discount</option>
                    </select>
                  </div>
                </div>

                <div>
                  <label className="text-xs font-bold text-neutral-700">Customer Description</label>
                  <input
                    type="text"
                    value={promoForm.description}
                    onChange={(e) => setPromoForm({ ...promoForm, description: e.target.value })}
                    placeholder="e.g. Extra 10% off on all oversized t-shirts automatically applied at checkout"
                    className="mt-1 w-full px-4 py-2 text-xs border border-neutral-300 rounded-2xl outline-hidden focus:border-black"
                  />
                </div>
              </div>

              {/* Trigger Method: Coupon Code vs Automatic */}
              <div className="p-4 bg-neutral-50 rounded-2xl border border-neutral-200 space-y-3">
                <h4 className="text-xs font-black uppercase tracking-wider text-neutral-900">2. Activation Trigger</h4>
                <div className="grid grid-cols-2 gap-3">
                  <label
                    onClick={() => setPromoForm({ ...promoForm, isAutomatic: false })}
                    className={`p-3 rounded-2xl border-2 cursor-pointer transition-all flex items-center justify-between ${
                      !promoForm.isAutomatic
                        ? 'border-black bg-white shadow-xs'
                        : 'border-neutral-200 bg-neutral-100/60 opacity-60'
                    }`}
                  >
                    <div>
                      <p className="text-xs font-black text-neutral-900">Coupon Code</p>
                      <p className="text-[10px] text-neutral-500">Customer enters promo code</p>
                    </div>
                    {!promoForm.isAutomatic ? (
                      <CheckCircle2 className="w-4 h-4 text-emerald-500" />
                    ) : (
                      <div className="w-4 h-4 rounded-full border border-neutral-300" />
                    )}
                  </label>

                  <label
                    onClick={() => setPromoForm({ ...promoForm, isAutomatic: true, code: '' })}
                    className={`p-3 rounded-2xl border-2 cursor-pointer transition-all flex items-center justify-between ${
                      promoForm.isAutomatic
                        ? 'border-black bg-white shadow-xs'
                        : 'border-neutral-200 bg-neutral-100/60 opacity-60'
                    }`}
                  >
                    <div>
                      <p className="text-xs font-black text-neutral-900">Automatic Rule</p>
                      <p className="text-[10px] text-neutral-500">Auto-applies when cart qualifies</p>
                    </div>
                    {promoForm.isAutomatic ? (
                      <CheckCircle2 className="w-4 h-4 text-emerald-500" />
                    ) : (
                      <div className="w-4 h-4 rounded-full border border-neutral-300" />
                    )}
                  </label>
                </div>

                {!promoForm.isAutomatic && (
                  <div>
                    <label className="text-xs font-bold text-neutral-700">Coupon Code Identifier *</label>
                    <input
                      type="text"
                      required={!promoForm.isAutomatic}
                      value={promoForm.code}
                      onChange={(e) => setPromoForm({ ...promoForm, code: e.target.value.toUpperCase().replace(/\s+/g, '') })}
                      placeholder="e.g. FESTIVE20, DBFREESHIP, FLAT100"
                      className="mt-1 w-full px-4 py-2.5 text-xs font-mono font-black border border-neutral-300 rounded-2xl outline-hidden focus:border-black uppercase tracking-wider bg-white"
                    />
                  </div>
                )}
              </div>

              {/* Benefit & Values */}
              <div className="p-4 bg-neutral-50 rounded-2xl border border-neutral-200 space-y-3">
                <h4 className="text-xs font-black uppercase tracking-wider text-neutral-900">3. Discount Benefit</h4>

                {/* Percentage Benefit */}
                {['percentage', 'cart_value', 'quantity_tier', 'category_discount', 'product_discount', 'payment_method'].includes(promoForm.promoType) && (
                  <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                    <div>
                      <label className="text-xs font-bold text-neutral-700">Discount Percentage (%)</label>
                      <input
                        type="number"
                        min={1}
                        max={100}
                        value={promoForm.discountPercentage}
                        onChange={(e) => setPromoForm({ ...promoForm, discountPercentage: e.target.value })}
                        placeholder="e.g. 15"
                        className="mt-1 w-full px-4 py-2 text-xs font-black border border-neutral-300 rounded-2xl bg-white outline-hidden focus:border-black"
                      />
                    </div>
                    <div>
                      <label className="text-xs font-bold text-neutral-700">Max Discount Cap (₹ Optional)</label>
                      <input
                        type="number"
                        min={0}
                        value={promoForm.maxDiscountAmount}
                        onChange={(e) => setPromoForm({ ...promoForm, maxDiscountAmount: e.target.value })}
                        placeholder="e.g. 500"
                        className="mt-1 w-full px-4 py-2 text-xs font-black border border-neutral-300 rounded-2xl bg-white outline-hidden focus:border-black"
                      />
                    </div>
                  </div>
                )}

                {/* Fixed Amount Benefit */}
                {['fixed_amount', 'first_order', 'cart_value'].includes(promoForm.promoType) && (
                  <div>
                    <label className="text-xs font-bold text-neutral-700">Flat Discount Amount (₹)</label>
                    <input
                      type="number"
                      min={1}
                      value={promoForm.discountAmount}
                      onChange={(e) => setPromoForm({ ...promoForm, discountAmount: e.target.value })}
                      placeholder="e.g. 150"
                      className="mt-1 w-full px-4 py-2 text-xs font-black border border-neutral-300 rounded-2xl bg-white outline-hidden focus:border-black"
                    />
                  </div>
                )}

                {/* Buy X Get Y Parameters */}
                {promoForm.promoType === 'bxgy' && (
                  <div className="grid grid-cols-3 gap-3">
                    <div>
                      <label className="text-xs font-bold text-neutral-700">Buy Items (X)</label>
                      <input
                        type="number"
                        min={1}
                        value={promoForm.bxgyBuyQty}
                        onChange={(e) => setPromoForm({ ...promoForm, bxgyBuyQty: Number(e.target.value) || 1 })}
                        placeholder="3"
                        className="mt-1 w-full px-4 py-2 text-xs font-black border border-neutral-300 rounded-2xl bg-white outline-hidden focus:border-black"
                      />
                    </div>
                    <div>
                      <label className="text-xs font-bold text-neutral-700">Get Items (Y)</label>
                      <input
                        type="number"
                        min={1}
                        value={promoForm.bxgyGetQty}
                        onChange={(e) => setPromoForm({ ...promoForm, bxgyGetQty: Number(e.target.value) || 1 })}
                        placeholder="1"
                        className="mt-1 w-full px-4 py-2 text-xs font-black border border-neutral-300 rounded-2xl bg-white outline-hidden focus:border-black"
                      />
                    </div>
                    <div>
                      <label className="text-xs font-bold text-neutral-700">Get Discount (%)</label>
                      <input
                        type="number"
                        min={1}
                        max={100}
                        value={promoForm.bxgyDiscountPercentage}
                        onChange={(e) => setPromoForm({ ...promoForm, bxgyDiscountPercentage: Number(e.target.value) || 100 })}
                        placeholder="100"
                        className="mt-1 w-full px-4 py-2 text-xs font-black border border-neutral-300 rounded-2xl bg-white outline-hidden focus:border-black"
                      />
                    </div>
                  </div>
                )}
              </div>

              {/* Conditions & Eligibility */}
              <div className="p-4 bg-neutral-50 rounded-2xl border border-neutral-200 space-y-3">
                <h4 className="text-xs font-black uppercase tracking-wider text-neutral-900">4. Conditions & Guardrails</h4>
                <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                  <div>
                    <label className="text-xs font-bold text-neutral-700">Minimum Cart Subtotal (₹)</label>
                    <input
                      type="number"
                      min={0}
                      value={promoForm.minCartValue}
                      onChange={(e) => setPromoForm({ ...promoForm, minCartValue: Number(e.target.value) || 0 })}
                      placeholder="0"
                      className="mt-1 w-full px-4 py-2 text-xs font-black border border-neutral-300 rounded-2xl bg-white outline-hidden focus:border-black"
                    />
                  </div>

                  <div>
                    <label className="text-xs font-bold text-neutral-700">Minimum Items Quantity</label>
                    <input
                      type="number"
                      min={0}
                      value={promoForm.minQuantity}
                      onChange={(e) => setPromoForm({ ...promoForm, minQuantity: Number(e.target.value) || 0 })}
                      placeholder="0"
                      className="mt-1 w-full px-4 py-2 text-xs font-black border border-neutral-300 rounded-2xl bg-white outline-hidden focus:border-black"
                    />
                  </div>
                </div>

                <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                  <div>
                    <label className="text-xs font-bold text-neutral-700">Total Campaign Usage Limit</label>
                    <input
                      type="number"
                      min={1}
                      value={promoForm.totalUsageLimit}
                      onChange={(e) => setPromoForm({ ...promoForm, totalUsageLimit: e.target.value })}
                      placeholder="Leave empty for unlimited"
                      className="mt-1 w-full px-4 py-2 text-xs font-medium border border-neutral-300 rounded-2xl bg-white outline-hidden focus:border-black"
                    />
                  </div>

                  <div>
                    <label className="text-xs font-bold text-neutral-700">Per-Customer Redemption Limit</label>
                    <input
                      type="number"
                      min={1}
                      value={promoForm.perCustomerUsageLimit}
                      onChange={(e) => setPromoForm({ ...promoForm, perCustomerUsageLimit: Number(e.target.value) || 1 })}
                      placeholder="1"
                      className="mt-1 w-full px-4 py-2 text-xs font-medium border border-neutral-300 rounded-2xl bg-white outline-hidden focus:border-black"
                    />
                  </div>
                </div>

                <div className="grid grid-cols-1 sm:grid-cols-3 gap-2.5 pt-2">
                  <label className="flex items-center gap-2 text-xs font-bold text-neutral-800 cursor-pointer">
                    <input
                      type="checkbox"
                      checked={promoForm.newCustomerOnly}
                      onChange={(e) => setPromoForm({ ...promoForm, newCustomerOnly: e.target.checked })}
                      className="w-4 h-4 rounded text-black focus:ring-black"
                    />
                    <span>First-Time Buyers Only</span>
                  </label>

                  <label className="flex items-center gap-2 text-xs font-bold text-neutral-800 cursor-pointer">
                    <input
                      type="checkbox"
                      checked={promoForm.isStackable}
                      onChange={(e) => setPromoForm({ ...promoForm, isStackable: e.target.checked })}
                      className="w-4 h-4 rounded text-black focus:ring-black"
                    />
                    <span>Allow Stackable Discounts</span>
                  </label>

                  <label className="flex items-center gap-2 text-xs font-bold text-neutral-800 cursor-pointer">
                    <input
                      type="checkbox"
                      checked={promoForm.isActive}
                      onChange={(e) => setPromoForm({ ...promoForm, isActive: e.target.checked })}
                      className="w-4 h-4 rounded text-black focus:ring-black"
                    />
                    <span>Active Immediately</span>
                  </label>
                </div>
              </div>

              {/* Action Buttons */}
              <div className="flex gap-3 pt-3 border-t border-neutral-100">
                <button
                  type="button"
                  onClick={() => setIsPromoModalOpen(false)}
                  className="px-6 py-2.5 border border-neutral-300 text-neutral-700 font-bold text-xs rounded-full hover:bg-neutral-100"
                >
                  Cancel
                </button>
                <button
                  type="submit"
                  disabled={savingPromo}
                  className="flex-1 py-2.5 bg-black text-white font-black text-xs uppercase tracking-wider rounded-full hover:bg-neutral-800 shadow-md active:scale-95 transition-all flex items-center justify-center gap-2"
                >
                  {savingPromo ? 'Saving Promotion...' : editingPromo ? 'Update Promotion' : 'Create Promotion'}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      {/* INVENTORY STOCK ADJUSTMENT MODAL */}
      {isAdjustModalOpen && selectedVariantForAdjust && (
        <div className="fixed inset-0 z-50 overflow-y-auto flex items-center justify-center p-4">
          <div className="fixed inset-0 bg-black/70 backdrop-blur-sm" onClick={() => setIsAdjustModalOpen(false)} />
          <div className="relative w-full max-w-md bg-white rounded-3xl shadow-2xl p-6 sm:p-7 z-10 border border-neutral-200 animate-scaleUp">
            <div className="flex items-center justify-between pb-3 border-b border-neutral-100">
              <div className="flex items-center gap-2">
                <Sliders className="w-5 h-5 text-neutral-900" />
                <h3 className="text-base font-black text-neutral-900">Adjust Variant Stock</h3>
              </div>
              <button
                onClick={() => setIsAdjustModalOpen(false)}
                className="p-1 rounded-full text-neutral-400 hover:text-black hover:bg-neutral-100 transition-colors"
              >
                <X className="w-5 h-5" />
              </button>
            </div>

            <form onSubmit={handleSaveStockAdjustment} className="mt-4 space-y-4">
              <div className="p-3 bg-neutral-50 rounded-2xl border border-neutral-200 space-y-1">
                <p className="text-xs font-bold text-neutral-900">{selectedVariantForAdjust.productTitle}</p>
                <div className="flex flex-wrap items-center gap-2 text-[11px]">
                  <span className="font-mono bg-white px-2 py-0.5 rounded border border-neutral-200 font-bold">{selectedVariantForAdjust.sku}</span>
                  <span className="text-neutral-500">Size: <strong>{selectedVariantForAdjust.size}</strong></span>
                  <span className="text-neutral-500">Current Stock: <strong>{selectedVariantForAdjust.stockQuantity}</strong> units</span>
                </div>
              </div>

              <div>
                <label className="text-xs font-bold text-neutral-700">New Physical Stock Quantity *</label>
                <div className="mt-1 flex items-center gap-3">
                  <input
                    type="number"
                    min={0}
                    required
                    value={adjustForm.newStock}
                    onChange={(e) => setAdjustForm({ ...adjustForm, newStock: Math.max(0, Number(e.target.value) || 0) })}
                    className="flex-1 px-4 py-2.5 text-sm font-black border border-neutral-300 rounded-2xl outline-hidden focus:border-black"
                  />
                  <div className={`px-3 py-2 rounded-2xl text-xs font-mono font-black ${
                    Number(adjustForm.newStock) - selectedVariantForAdjust.stockQuantity > 0
                      ? 'bg-emerald-100 text-emerald-800'
                      : Number(adjustForm.newStock) - selectedVariantForAdjust.stockQuantity < 0
                      ? 'bg-red-100 text-red-800'
                      : 'bg-neutral-100 text-neutral-700'
                  }`}>
                    {Number(adjustForm.newStock) - selectedVariantForAdjust.stockQuantity > 0 ? '+' : ''}
                    {Number(adjustForm.newStock) - selectedVariantForAdjust.stockQuantity} units
                  </div>
                </div>
              </div>

              <div>
                <label className="text-xs font-bold text-neutral-700">Adjustment Reason *</label>
                <select
                  value={adjustForm.reason}
                  onChange={(e) => setAdjustForm({ ...adjustForm, reason: e.target.value })}
                  className="mt-1 w-full px-4 py-2 text-xs font-bold border border-neutral-300 rounded-2xl bg-white outline-hidden focus:border-black"
                >
                  <option value="Physical cycle count correction">Physical cycle count correction</option>
                  <option value="Received new supplier batch shipment">Received new supplier batch shipment</option>
                  <option value="Damaged or defective inventory write-off">Damaged or defective inventory write-off</option>
                  <option value="Customer exchange or return restock">Customer exchange or return restock</option>
                  <option value="Manual stock audit discrepancy correction">Manual stock audit discrepancy correction</option>
                </select>
              </div>

              <div>
                <label className="text-xs font-bold text-neutral-700">Audit Notes (Optional)</label>
                <input
                  type="text"
                  placeholder="e.g. Shelf count verified by floor manager"
                  value={adjustForm.notes || ''}
                  onChange={(e) => setAdjustForm({ ...adjustForm, notes: e.target.value })}
                  className="mt-1 w-full px-4 py-2 text-xs border border-neutral-300 rounded-2xl outline-hidden focus:border-black"
                />
              </div>

              <div className="flex gap-3 pt-3">
                <button
                  type="button"
                  onClick={() => setIsAdjustModalOpen(false)}
                  className="px-5 py-2.5 border border-neutral-300 text-neutral-700 font-bold text-xs rounded-full hover:bg-neutral-100"
                >
                  Cancel
                </button>
                <button
                  type="submit"
                  disabled={adjustingStock}
                  className="flex-1 py-2.5 bg-black text-white font-black text-xs uppercase tracking-wider rounded-full hover:bg-neutral-800 shadow-md active:scale-95 transition-all flex items-center justify-center gap-2"
                >
                  {adjustingStock ? 'Recording Adjustment...' : 'Confirm Stock Adjustment'}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      {/* MODAL: CREATE / EDIT HOMEPAGE SECTION */}
      {isCmsSectionModalOpen && (
        <div className="fixed inset-0 z-50 flex items-center justify-center p-4">
          <div className="fixed inset-0 bg-black/70 backdrop-blur-sm" onClick={() => setIsCmsSectionModalOpen(false)} />
          <div className="relative bg-white rounded-3xl max-w-2xl w-full p-6 sm:p-8 max-h-[90vh] overflow-y-auto shadow-2xl space-y-6">
            <div className="flex items-center justify-between border-b border-neutral-100 pb-4">
              <div>
                <h3 className="text-lg font-black text-neutral-900">
                  {editingCmsSection ? 'Edit Homepage Section' : 'Create Homepage Section'}
                </h3>
                <p className="text-xs text-neutral-400">Configure layout behavior, tag filters, and scheduling</p>
              </div>
              <button
                onClick={() => setIsCmsSectionModalOpen(false)}
                className="p-2 hover:bg-neutral-100 rounded-full text-neutral-400 hover:text-black transition-colors"
              >
                <X className="w-5 h-5" />
              </button>
            </div>

            <form onSubmit={handleSaveSection} className="space-y-4">
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                <div>
                  <label className="text-xs font-bold text-neutral-700">Section Title *</label>
                  <input
                    type="text"
                    required
                    placeholder="e.g. Woven to be remembered"
                    value={cmsSectionForm.title}
                    onChange={(e) => setCmsSectionForm({ ...cmsSectionForm, title: e.target.value })}
                    className="mt-1 w-full px-4 py-2.5 text-xs border border-neutral-300 rounded-2xl outline-hidden focus:border-black font-bold"
                  />
                </div>
                <div>
                  <label className="text-xs font-bold text-neutral-700">Section Key *</label>
                  <input
                    type="text"
                    required
                    disabled={Boolean(editingCmsSection)}
                    placeholder="e.g. featured_collection"
                    value={cmsSectionForm.section_key}
                    onChange={(e) => setCmsSectionForm({ ...cmsSectionForm, section_key: e.target.value })}
                    className="mt-1 w-full px-4 py-2.5 text-xs border border-neutral-300 rounded-2xl outline-hidden focus:border-black font-mono disabled:bg-neutral-100 disabled:text-neutral-500"
                  />
                </div>
              </div>

              <div>
                <label className="text-xs font-bold text-neutral-700">Subtitle / Tagline (Optional)</label>
                <input
                  type="text"
                  placeholder="e.g. Spotlighted apparel picked by the DSS team."
                  value={cmsSectionForm.subtitle}
                  onChange={(e) => setCmsSectionForm({ ...cmsSectionForm, subtitle: e.target.value })}
                  className="mt-1 w-full px-4 py-2.5 text-xs border border-neutral-300 rounded-2xl outline-hidden focus:border-black"
                />
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                <div>
                  <label className="text-xs font-bold text-neutral-700">Section Type *</label>
                  <select
                    value={cmsSectionForm.section_type}
                    onChange={(e) => setCmsSectionForm({ ...cmsSectionForm, section_type: e.target.value })}
                    className="mt-1 w-full px-4 py-2.5 text-xs border border-neutral-300 rounded-2xl outline-hidden focus:border-black font-bold"
                  >
                    <option value="hero_slider">Hero Carousel Slider</option>
                    <option value="category_circles">Category Circles Bar</option>
                    <option value="deal_of_the_day">Deal of the Day (Countdown)</option>
                    <option value="product_grid">Curated Product Grid</option>
                    <option value="category_showcase">Category Showcase Cards</option>
                    <option value="promo_banner">Promotional Feature Banner</option>
                    <option value="retail_trust">Retail Quality & Trust Badges</option>
                    <option value="reviews">Customer Reviews</option>
                    <option value="faq_accordion">FAQ Accordion</option>
                  </select>
                </div>

                <div>
                  <label className="text-xs font-bold text-neutral-700">Sort Order</label>
                  <input
                    type="number"
                    min="1"
                    value={cmsSectionForm.sort_order}
                    onChange={(e) => setCmsSectionForm({ ...cmsSectionForm, sort_order: e.target.value })}
                    className="mt-1 w-full px-4 py-2.5 text-xs border border-neutral-300 rounded-2xl outline-hidden focus:border-black"
                  />
                </div>
              </div>

              {/* Conditional Display Config for Product Grids */}
              {cmsSectionForm.section_type === 'product_grid' && (
                <div className="p-4 bg-neutral-50 rounded-2xl border border-neutral-200/80 space-y-3">
                  <p className="text-xs font-black text-neutral-800 uppercase tracking-wider">Product Grid Configuration</p>
                  <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
                    <div>
                      <label className="text-[11px] font-bold text-neutral-600">Selection Mode</label>
                      <select
                        value={cmsSectionForm.selection_mode}
                        onChange={(e) => setCmsSectionForm({ ...cmsSectionForm, selection_mode: e.target.value })}
                        className="mt-1 w-full px-3 py-2 text-xs border border-neutral-300 rounded-xl bg-white"
                      >
                        <option value="tag">Filter by Tag</option>
                        <option value="category">Filter by Category</option>
                        <option value="category_tabs">Category Pill Tabs</option>
                      </select>
                    </div>

                    {cmsSectionForm.selection_mode === 'tag' && (
                      <div>
                        <label className="text-[11px] font-bold text-neutral-600">Tag Identifier</label>
                        <input
                          type="text"
                          placeholder="e.g. featured, bestseller"
                          value={cmsSectionForm.filter_tag}
                          onChange={(e) => setCmsSectionForm({ ...cmsSectionForm, filter_tag: e.target.value })}
                          className="mt-1 w-full px-3 py-2 text-xs border border-neutral-300 rounded-xl bg-white"
                        />
                      </div>
                    )}

                    {cmsSectionForm.selection_mode === 'category' && (
                      <div>
                        <label className="text-[11px] font-bold text-neutral-600">Category Slug</label>
                        <input
                          type="text"
                          placeholder="e.g. hoodies"
                          value={cmsSectionForm.category_slug}
                          onChange={(e) => setCmsSectionForm({ ...cmsSectionForm, category_slug: e.target.value })}
                          className="mt-1 w-full px-3 py-2 text-xs border border-neutral-300 rounded-xl bg-white"
                        />
                      </div>
                    )}

                    <div>
                      <label className="text-[11px] font-bold text-neutral-600">Display Limit</label>
                      <input
                        type="number"
                        min="2"
                        max="24"
                        value={cmsSectionForm.limit}
                        onChange={(e) => setCmsSectionForm({ ...cmsSectionForm, limit: e.target.value })}
                        className="mt-1 w-full px-3 py-2 text-xs border border-neutral-300 rounded-xl bg-white"
                      />
                    </div>
                  </div>

                  <div className="grid grid-cols-1 sm:grid-cols-3 gap-3 pt-2">
                    <div>
                      <label className="text-[11px] font-bold text-neutral-600">Badge Text</label>
                      <input
                        type="text"
                        placeholder="e.g. Featured Collection"
                        value={cmsSectionForm.badge_text}
                        onChange={(e) => setCmsSectionForm({ ...cmsSectionForm, badge_text: e.target.value })}
                        className="mt-1 w-full px-3 py-2 text-xs border border-neutral-300 rounded-xl bg-white"
                      />
                    </div>
                    <div>
                      <label className="text-[11px] font-bold text-neutral-600">CTA Text</label>
                      <input
                        type="text"
                        placeholder="e.g. Explore Collection"
                        value={cmsSectionForm.cta_text}
                        onChange={(e) => setCmsSectionForm({ ...cmsSectionForm, cta_text: e.target.value })}
                        className="mt-1 w-full px-3 py-2 text-xs border border-neutral-300 rounded-xl bg-white"
                      />
                    </div>
                    <div>
                      <label className="text-[11px] font-bold text-neutral-600">CTA URL</label>
                      <input
                        type="text"
                        placeholder="e.g. /collection/all"
                        value={cmsSectionForm.cta_url}
                        onChange={(e) => setCmsSectionForm({ ...cmsSectionForm, cta_url: e.target.value })}
                        className="mt-1 w-full px-3 py-2 text-xs border border-neutral-300 rounded-xl bg-white"
                      />
                    </div>
                  </div>
                </div>
              )}

              {/* Conditional Display Config for Deal of the Day */}
              {cmsSectionForm.section_type === 'deal_of_the_day' && (
                <div className="p-4 bg-neutral-50 rounded-2xl border border-neutral-200/80 space-y-3">
                  <p className="text-xs font-black text-neutral-800 uppercase tracking-wider">Flash Deal Settings</p>
                  <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
                    <div>
                      <label className="text-[11px] font-bold text-neutral-600">Badge Text</label>
                      <input
                        type="text"
                        placeholder="DEAL OF THE DAY"
                        value={cmsSectionForm.badge_text}
                        onChange={(e) => setCmsSectionForm({ ...cmsSectionForm, badge_text: e.target.value })}
                        className="mt-1 w-full px-3 py-2 text-xs border border-neutral-300 rounded-xl bg-white"
                      />
                    </div>
                    <div>
                      <label className="text-[11px] font-bold text-neutral-600">Duration (Hours)</label>
                      <input
                        type="number"
                        min="1"
                        max="72"
                        value={cmsSectionForm.duration_hours}
                        onChange={(e) => setCmsSectionForm({ ...cmsSectionForm, duration_hours: e.target.value })}
                        className="mt-1 w-full px-3 py-2 text-xs border border-neutral-300 rounded-xl bg-white"
                      />
                    </div>
                    <div>
                      <label className="text-[11px] font-bold text-neutral-600">Button CTA</label>
                      <input
                        type="text"
                        placeholder="Grab Deal"
                        value={cmsSectionForm.cta_text}
                        onChange={(e) => setCmsSectionForm({ ...cmsSectionForm, cta_text: e.target.value })}
                        className="mt-1 w-full px-3 py-2 text-xs border border-neutral-300 rounded-xl bg-white"
                      />
                    </div>
                  </div>
                </div>
              )}

              {/* Campaign Scheduling Window */}
              <div className="p-4 bg-neutral-50 rounded-2xl border border-neutral-200/80 space-y-3">
                <p className="text-xs font-black text-neutral-800 uppercase tracking-wider">Scheduled Campaign Window (Optional)</p>
                <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                  <div>
                    <label className="text-[11px] font-bold text-neutral-600">Starts At</label>
                    <input
                      type="datetime-local"
                      value={cmsSectionForm.starts_at}
                      onChange={(e) => setCmsSectionForm({ ...cmsSectionForm, starts_at: e.target.value })}
                      className="mt-1 w-full px-3 py-2 text-xs border border-neutral-300 rounded-xl bg-white font-mono"
                    />
                  </div>
                  <div>
                    <label className="text-[11px] font-bold text-neutral-600">Ends At</label>
                    <input
                      type="datetime-local"
                      value={cmsSectionForm.ends_at}
                      onChange={(e) => setCmsSectionForm({ ...cmsSectionForm, ends_at: e.target.value })}
                      className="mt-1 w-full px-3 py-2 text-xs border border-neutral-300 rounded-xl bg-white font-mono"
                    />
                  </div>
                </div>
              </div>

              {/* Visibility Checkbox */}
              <div className="flex items-center gap-2 pt-2">
                <input
                  type="checkbox"
                  id="cmsIsActive"
                  checked={cmsSectionForm.is_active}
                  onChange={(e) => setCmsSectionForm({ ...cmsSectionForm, is_active: e.target.checked })}
                  className="w-4 h-4 rounded-sm border-neutral-300 text-black focus:ring-0"
                />
                <label htmlFor="cmsIsActive" className="text-xs font-bold text-neutral-800 cursor-pointer">
                  Section Active (Immediately published on storefront)
                </label>
              </div>

              <div className="flex gap-3 pt-4 border-t border-neutral-100">
                <button
                  type="button"
                  onClick={() => setIsCmsSectionModalOpen(false)}
                  className="px-5 py-2.5 border border-neutral-300 text-neutral-700 font-bold text-xs rounded-full hover:bg-neutral-100"
                >
                  Cancel
                </button>
                <button
                  type="submit"
                  disabled={savingCmsSection}
                  className="flex-1 py-2.5 bg-black text-white font-black text-xs uppercase tracking-wider rounded-full hover:bg-neutral-800 shadow-md active:scale-95 transition-all flex items-center justify-center gap-2"
                >
                  {savingCmsSection ? 'Saving Section...' : 'Save Homepage Section'}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      {/* MODAL: MANAGE BANNERS & HERO SLIDES */}
      {isBannerModalOpen && bannerSection && (
        <div className="fixed inset-0 z-50 flex items-center justify-center p-4">
          <div className="fixed inset-0 bg-black/75 backdrop-blur-sm" onClick={() => setIsBannerModalOpen(false)} />
          <div className="relative bg-white rounded-3xl max-w-4xl w-full p-6 sm:p-8 max-h-[92vh] overflow-y-auto shadow-2xl space-y-6">
            <div className="flex items-center justify-between border-b border-neutral-100 pb-4">
              <div>
                <h3 className="text-lg font-black text-neutral-900 flex items-center gap-2">
                  <ImageIcon className="w-5 h-5 text-neutral-800" />
                  <span>Hero Slides & Responsive Banners: {bannerSection.title}</span>
                </h3>
                <p className="text-xs text-neutral-400">
                  Configure responsive aspect ratios for laptop (16:9/21:9) and mobile (4:5), or choose from studio templates
                </p>
              </div>
              <button
                onClick={() => setIsBannerModalOpen(false)}
                className="p-2 hover:bg-neutral-100 rounded-full text-neutral-400 hover:text-black transition-colors"
              >
                <X className="w-5 h-5" />
              </button>
            </div>

            {/* List of Existing Banners */}
            <div className="space-y-3">
              <div className="flex items-center justify-between">
                <h4 className="text-xs font-black uppercase tracking-wider text-neutral-800">
                  Active Slides in Showcase ({bannerSection.banners?.length || 0})
                </h4>
                <button
                  type="button"
                  onClick={() => setIsPreMadePickerOpen(true)}
                  className="px-3.5 py-1.5 bg-amber-400 hover:bg-amber-300 text-black font-black text-xs uppercase tracking-wider rounded-xl transition-all flex items-center gap-1.5 shadow-xs cursor-pointer active:scale-95"
                >
                  <Sparkles className="w-3.5 h-3.5" />
                  <span>Choose from Studio Library (20 Pre-Made)</span>
                </button>
              </div>

              {bannerSection.banners?.length === 0 ? (
                <div className="p-5 bg-neutral-50 rounded-2xl text-center text-xs text-neutral-400">
                  No slides in this showcase yet. Add a custom slide or choose from the pre-generated library below.
                </div>
              ) : (
                <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                  {bannerSection.banners.map((b) => (
                    <div
                      key={b.id}
                      className={`p-3 rounded-2xl border transition-all flex items-center gap-3 ${
                        editingBanner?.id === b.id
                          ? 'bg-amber-50/80 border-amber-400 shadow-sm'
                          : 'bg-neutral-50 border-neutral-200/80 hover:bg-neutral-100/60'
                      }`}
                    >
                      <div className="relative w-16 h-16 rounded-xl overflow-hidden bg-neutral-900 shrink-0">
                        <img loading="lazy" decoding="async"
                          src={b.desktop_image_url}
                          alt={b.title}
                          className="w-full h-full object-cover"
                        />
                        {b.mobile_image_url && (
                          <span className="absolute bottom-1 right-1 px-1 py-0.2 rounded text-[8px] font-black bg-black/90 text-amber-400 border border-neutral-700">
                            4:5
                          </span>
                        )}
                      </div>
                      <div className="flex-1 min-w-0">
                        <p className="font-extrabold text-xs text-neutral-900 truncate">{b.title}</p>
                        <p className="text-[10px] text-amber-600 font-black">{b.highlight_text}</p>
                        <p className="text-[10px] text-neutral-400 truncate mt-0.5">
                          CTA: {b.cta_text} ({b.cta_url})
                        </p>
                        <div className="flex items-center gap-2 mt-1 text-[9px] font-bold text-neutral-500">
                          <span className="px-1.5 py-0.5 bg-neutral-200 rounded-sm">Order: {b.sort_order}</span>
                          {b.mobile_image_url ? (
                            <span className="text-emerald-600 font-bold">✓ Laptop + Mobile</span>
                          ) : (
                            <span className="text-neutral-400">Laptop Only</span>
                          )}
                        </div>
                      </div>
                      <div className="flex items-center gap-1">
                        <button
                          type="button"
                          onClick={() => handleEditBanner(b)}
                          className="p-2 rounded-full hover:bg-neutral-200 text-neutral-700 transition-colors cursor-pointer"
                          title="Edit Slide"
                        >
                          <Edit2 className="w-3.5 h-3.5" />
                        </button>
                        <button
                          type="button"
                          onClick={() => handleDeleteBanner(b.id)}
                          className="p-2 rounded-full hover:bg-red-100 text-red-600 transition-colors cursor-pointer"
                          title="Delete Slide"
                        >
                          <Trash2 className="w-3.5 h-3.5" />
                        </button>
                      </div>
                    </div>
                  ))}
                </div>
              )}
            </div>

            {/* Form to Add / Edit Banner Slide */}
            <div className="p-5 sm:p-6 bg-neutral-50/90 rounded-3xl border border-neutral-200 space-y-5">
              <div className="flex items-center justify-between">
                <div>
                  <h4 className="text-sm font-black uppercase tracking-wider text-neutral-900 flex items-center gap-2">
                    <Sparkles className="w-4 h-4 text-amber-600" />
                    <span>{editingBanner ? 'Edit Banner Slide' : 'Design New Hero Slide'}</span>
                  </h4>
                  <p className="text-xs text-neutral-500 mt-0.5">
                    Upload responsive images for laptop and mobile, or design custom typography and badges
                  </p>
                </div>
                {editingBanner && (
                  <button
                    type="button"
                    onClick={() => {
                      setEditingBanner(null);
                      setBannerForm({
                        title: '',
                        subtitle: '',
                        highlight_text: 'ATELIER EDITIONS 2026',
                        description: '',
                        cta_text: 'EXPLORE COLLECTION',
                        cta_url: '/collection/all',
                        desktop_image_url: '',
                        mobile_image_url: '',
                        bg_gradient: 'from-neutral-950 via-neutral-900 to-neutral-950',
                        sort_order: (bannerSection.banners?.length || 0) + 1,
                        is_active: true,
                      });
                    }}
                    className="px-3 py-1.5 rounded-full text-xs font-bold text-neutral-600 hover:text-black hover:bg-neutral-200 transition-colors cursor-pointer"
                  >
                    Cancel Edit
                  </button>
                )}
              </div>

              <form onSubmit={handleSaveBanner} className="space-y-4">
                {/* 1. Typography & Messaging */}
                <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                  <div>
                    <label className="text-[11px] font-bold text-neutral-700">Slide Headline *</label>
                    <input
                      type="text"
                      required
                      placeholder="e.g. ARCHITECTURAL DRAPE & FORM"
                      value={bannerForm.title}
                      onChange={(e) => setBannerForm({ ...bannerForm, title: e.target.value })}
                      className="mt-1 w-full px-3.5 py-2 text-xs border border-neutral-300 rounded-xl bg-white font-bold text-neutral-900 focus:outline-hidden focus:border-amber-500"
                    />
                  </div>
                  <div>
                    <label className="text-[11px] font-bold text-neutral-700">Highlight Badge Pill</label>
                    <input
                      type="text"
                      placeholder="e.g. ATELIER EDITIONS 2026"
                      value={bannerForm.highlight_text}
                      onChange={(e) => setBannerForm({ ...bannerForm, highlight_text: e.target.value })}
                      className="mt-1 w-full px-3.5 py-2 text-xs border border-neutral-300 rounded-xl bg-white text-neutral-900 focus:outline-hidden focus:border-amber-500"
                    />
                  </div>
                </div>

                <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                  <div>
                    <label className="text-[11px] font-bold text-neutral-700">Subtitle / Drop Spec</label>
                    <input
                      type="text"
                      placeholder="e.g. Heavyweight 240+ GSM combed cotton"
                      value={bannerForm.subtitle}
                      onChange={(e) => setBannerForm({ ...bannerForm, subtitle: e.target.value })}
                      className="mt-1 w-full px-3.5 py-2 text-xs border border-neutral-300 rounded-xl bg-white text-neutral-900 focus:outline-hidden focus:border-amber-500"
                    />
                  </div>
                  <div>
                    <label className="text-[11px] font-bold text-neutral-700">Button CTA Label</label>
                    <input
                      type="text"
                      placeholder="e.g. EXPLORE COLLECTION"
                      value={bannerForm.cta_text}
                      onChange={(e) => setBannerForm({ ...bannerForm, cta_text: e.target.value })}
                      className="mt-1 w-full px-3.5 py-2 text-xs border border-neutral-300 rounded-xl bg-white font-bold text-neutral-900 focus:outline-hidden focus:border-amber-500"
                    />
                  </div>
                </div>

                <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                  <div>
                    <label className="text-[11px] font-bold text-neutral-700">Button Click Destination URL</label>
                    <input
                      type="text"
                      placeholder="e.g. /collection/all or /product/polo-t-shirts"
                      value={bannerForm.cta_url}
                      onChange={(e) => setBannerForm({ ...bannerForm, cta_url: e.target.value })}
                      className="mt-1 w-full px-3.5 py-2 text-xs border border-neutral-300 rounded-xl bg-white text-neutral-900 focus:outline-hidden focus:border-amber-500"
                    />
                  </div>
                  <div>
                    <label className="text-[11px] font-bold text-neutral-700">Slide Display Priority (Sort Order)</label>
                    <input
                      type="number"
                      min="1"
                      value={bannerForm.sort_order}
                      onChange={(e) => setBannerForm({ ...bannerForm, sort_order: parseInt(e.target.value, 10) || 1 })}
                      className="mt-1 w-full px-3.5 py-2 text-xs border border-neutral-300 rounded-xl bg-white text-neutral-900 focus:outline-hidden focus:border-amber-500"
                    />
                  </div>
                </div>

                {/* 2. Responsive Image Pair Section (Laptop vs Mobile) */}
                <div className="pt-2 border-t border-neutral-200">
                  <div className="flex items-center justify-between mb-3">
                    <div>
                      <span className="text-xs font-black uppercase tracking-wider text-neutral-900">
                        Responsive Media Assets (Laptop vs Mobile)
                      </span>
                      <p className="text-[11px] text-neutral-500">
                        Upload custom images from your laptop, or click "Browse Pre-Made" to pick a studio layout
                      </p>
                    </div>
                    <button
                      type="button"
                      onClick={() => setIsPreMadePickerOpen(true)}
                      className="px-3 py-1 bg-amber-400 hover:bg-amber-300 text-black text-[11px] font-black rounded-lg transition-colors flex items-center gap-1.5 cursor-pointer"
                    >
                      <Sparkles className="w-3 h-3" />
                      <span>Browse 20 Pre-Made</span>
                    </button>
                  </div>

                  <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                    {/* Laptop Image (16:9 / 21:9) */}
                    <div className="p-3.5 bg-white rounded-2xl border border-neutral-200 space-y-2">
                      <div className="flex items-center justify-between">
                        <label className="text-[11px] font-black text-neutral-800 flex items-center gap-1.5">
                          <Monitor className="w-3.5 h-3.5 text-neutral-600" />
                          <span>Laptop / Desktop (16:9 or 21:9) *</span>
                        </label>
                        <span className="text-[9px] font-bold uppercase tracking-wider bg-neutral-100 text-neutral-600 px-1.5 py-0.5 rounded-sm">
                          1920x1080
                        </span>
                      </div>
                      <div className="flex gap-2">
                        <input
                          type="text"
                          required
                          placeholder="Image URL or upload from laptop..."
                          value={bannerForm.desktop_image_url}
                          onChange={(e) => setBannerForm({ ...bannerForm, desktop_image_url: e.target.value })}
                          className="flex-1 px-3 py-2 text-xs border border-neutral-300 rounded-xl bg-neutral-50/50"
                        />
                        <label className="cursor-pointer px-3 py-2 bg-neutral-900 hover:bg-neutral-800 text-white rounded-xl text-xs font-bold transition-all shrink-0 flex items-center gap-1.5 shadow-xs">
                          <Upload className="w-3 h-3" />
                          <span>{uploadingImage ? '...' : 'Upload'}</span>
                          <input
                            type="file"
                            accept="image/*"
                            className="hidden"
                            disabled={uploadingImage}
                            onChange={(e) => {
                              if (e.target.files?.[0]) {
                                handleFileUpload(e.target.files[0], 'banner_desktop', 'banners');
                              }
                            }}
                          />
                        </label>
                      </div>
                      {bannerForm.desktop_image_url && (
                        <div className="relative aspect-16/9 rounded-xl overflow-hidden bg-black border border-neutral-200 group">
                          <img loading="lazy" decoding="async"
                            src={bannerForm.desktop_image_url}
                            alt="Laptop Preview"
                            className="w-full h-full object-cover"
                          />
                          <button
                            type="button"
                            onClick={() => setBannerForm({ ...bannerForm, desktop_image_url: '' })}
                            className="absolute top-2 right-2 p-1.5 rounded-full bg-black/80 hover:bg-red-600 text-white transition-all cursor-pointer shadow-md hover:scale-110 flex items-center justify-center"
                            title="Cancel & remove image"
                          >
                            <X className="w-3.5 h-3.5" />
                          </button>
                        </div>
                      )}
                    </div>

                    {/* Mobile Image (4:5) */}
                    <div className="p-3.5 bg-white rounded-2xl border border-neutral-200 space-y-2">
                      <div className="flex items-center justify-between">
                        <label className="text-[11px] font-black text-neutral-800 flex items-center gap-1.5">
                          <Smartphone className="w-3.5 h-3.5 text-neutral-600" />
                          <span>Mobile Phone (4:5 Portrait Frame)</span>
                        </label>
                        <span className="text-[9px] font-bold uppercase tracking-wider bg-neutral-100 text-neutral-600 px-1.5 py-0.5 rounded-sm">
                          1080x1350
                        </span>
                      </div>
                      <div className="flex gap-2">
                        <input
                          type="text"
                          placeholder="Image URL or upload 4:5 mobile file..."
                          value={bannerForm.mobile_image_url}
                          onChange={(e) => setBannerForm({ ...bannerForm, mobile_image_url: e.target.value })}
                          className="flex-1 px-3 py-2 text-xs border border-neutral-300 rounded-xl bg-neutral-50/50"
                        />
                        <label className="cursor-pointer px-3 py-2 bg-neutral-900 hover:bg-neutral-800 text-white rounded-xl text-xs font-bold transition-all shrink-0 flex items-center gap-1.5 shadow-xs">
                          <Upload className="w-3 h-3" />
                          <span>{uploadingImage ? '...' : 'Upload'}</span>
                          <input
                            type="file"
                            accept="image/*"
                            className="hidden"
                            disabled={uploadingImage}
                            onChange={(e) => {
                              if (e.target.files?.[0]) {
                                handleFileUpload(e.target.files[0], 'banner_mobile', 'banners');
                              }
                            }}
                          />
                        </label>
                      </div>
                      {bannerForm.mobile_image_url ? (
                        <div className="relative h-28 aspect-4/5 rounded-xl overflow-hidden bg-black border border-neutral-200 mx-auto group">
                          <img loading="lazy" decoding="async"
                            src={bannerForm.mobile_image_url}
                            alt="Mobile Preview"
                            className="w-full h-full object-cover"
                          />
                          <button
                            type="button"
                            onClick={() => setBannerForm({ ...bannerForm, mobile_image_url: '' })}
                            className="absolute top-1.5 right-1.5 p-1 rounded-full bg-black/80 hover:bg-red-600 text-white transition-all cursor-pointer shadow-md hover:scale-110 flex items-center justify-center"
                            title="Cancel & remove mobile image"
                          >
                            <X className="w-3 h-3" />
                          </button>
                        </div>
                      ) : (
                        <p className="text-[10px] text-neutral-400 italic pt-1">
                          Optional: if empty, the laptop banner will automatically adapt on mobile.
                        </p>
                      )}
                    </div>
                  </div>
                </div>

                {/* 3. Live Responsive Preview Box */}
                {(bannerForm.desktop_image_url || bannerForm.mobile_image_url) && (
                  <div className="pt-3 border-t border-neutral-200 space-y-2">
                    <div className="flex items-center justify-between">
                      <span className="text-xs font-bold text-neutral-700">Live Slide Preview</span>
                      <div className="flex p-0.5 bg-neutral-200 rounded-lg text-xs">
                        <button
                          type="button"
                          onClick={() => setBannerPreviewMode('desktop')}
                          className={`px-3 py-1 rounded-md text-[11px] font-bold transition-all flex items-center gap-1.5 cursor-pointer ${
                            bannerPreviewMode === 'desktop'
                              ? 'bg-white text-black shadow-xs font-black'
                              : 'text-neutral-600 hover:text-black'
                          }`}
                        >
                          <Monitor className="w-3.5 h-3.5" />
                          <span>Laptop (16:9)</span>
                        </button>
                        <button
                          type="button"
                          onClick={() => setBannerPreviewMode('mobile')}
                          className={`px-3 py-1 rounded-md text-[11px] font-bold transition-all flex items-center gap-1.5 cursor-pointer ${
                            bannerPreviewMode === 'mobile'
                              ? 'bg-white text-black shadow-xs font-black'
                              : 'text-neutral-600 hover:text-black'
                          }`}
                        >
                          <Smartphone className="w-3.5 h-3.5" />
                          <span>Mobile (4:5)</span>
                        </button>
                      </div>
                    </div>

                    {bannerPreviewMode === 'desktop' ? (
                      <div className="relative w-full aspect-16/9 rounded-2xl overflow-hidden bg-black border border-neutral-200 shadow-inner group">
                        <img loading="lazy" decoding="async"
                          src={bannerForm.desktop_image_url}
                          alt="Live Desktop Preview"
                          className="w-full h-full object-cover"
                        />
                        <button
                          type="button"
                          onClick={() => setBannerForm({ ...bannerForm, desktop_image_url: '' })}
                          className="absolute top-3 right-3 z-20 p-1.5 rounded-full bg-black/80 hover:bg-red-600 text-white transition-all cursor-pointer shadow-md hover:scale-110 flex items-center justify-center border border-white/20"
                          title="Remove desktop image"
                        >
                          <X className="w-3.5 h-3.5" />
                        </button>
                        <div className="absolute inset-0 bg-gradient-to-t from-black/80 via-black/20 to-transparent pointer-events-none" />
                        <div className="absolute bottom-4 left-4 right-4 flex items-end justify-between">
                          <div className="text-white space-y-1">
                            {bannerForm.highlight_text && (
                              <span className="inline-block px-2 py-0.5 rounded-full text-[9px] font-black bg-amber-400 text-black uppercase tracking-wider">
                                {bannerForm.highlight_text}
                              </span>
                            )}
                            <h3 className="text-sm sm:text-base font-black uppercase tracking-tight line-clamp-1">
                              {bannerForm.title}
                            </h3>
                            {bannerForm.subtitle && (
                              <p className="text-[11px] text-neutral-300 line-clamp-1">{bannerForm.subtitle}</p>
                            )}
                          </div>
                          <span className="px-3 py-1 rounded-full bg-white text-black text-[10px] font-black uppercase tracking-wider shrink-0 shadow-md">
                            {bannerForm.cta_text || 'EXPLORE COLLECTION'}
                          </span>
                        </div>
                      </div>
                    ) : (
                      <div className="relative w-56 aspect-4/5 rounded-2xl overflow-hidden bg-black border-2 border-neutral-800 shadow-xl mx-auto group">
                        <img loading="lazy" decoding="async"
                          src={bannerForm.mobile_image_url || bannerForm.desktop_image_url}
                          alt="Live Mobile Preview"
                          className="w-full h-full object-cover"
                        />
                        <button
                          type="button"
                          onClick={() => setBannerForm({ ...bannerForm, mobile_image_url: '' })}
                          className="absolute top-2.5 right-2.5 z-20 p-1.5 rounded-full bg-black/80 hover:bg-red-600 text-white transition-all cursor-pointer shadow-md hover:scale-110 flex items-center justify-center border border-white/20"
                          title="Remove mobile image"
                        >
                          <X className="w-3 h-3" />
                        </button>
                        <div className="absolute inset-0 bg-gradient-to-t from-black/85 via-black/30 to-transparent pointer-events-none" />
                        <div className="absolute bottom-3 left-3 right-3 text-white space-y-1">
                          {bannerForm.highlight_text && (
                            <span className="inline-block px-1.5 py-0.5 rounded-full text-[8px] font-black bg-amber-400 text-black uppercase tracking-wider">
                              {bannerForm.highlight_text}
                            </span>
                          )}
                          <h4 className="text-xs font-black uppercase tracking-tight line-clamp-1">
                            {bannerForm.title}
                          </h4>
                          <span className="block text-center mt-1 w-full py-1 rounded-full bg-white text-black text-[9px] font-black uppercase tracking-wider shadow-sm">
                            {bannerForm.cta_text || 'EXPLORE'}
                          </span>
                        </div>
                      </div>
                    )}
                  </div>
                )}

                <div className="flex justify-end gap-3 pt-3">
                  <button
                    type="submit"
                    disabled={savingBanner}
                    className="px-6 py-2.5 bg-black text-white font-black text-xs uppercase tracking-wider rounded-full hover:bg-neutral-800 shadow-md active:scale-95 transition-all flex items-center gap-2 cursor-pointer disabled:opacity-50"
                  >
                    <Plus className="w-3.5 h-3.5" />
                    <span>{savingBanner ? 'Saving...' : editingBanner ? 'Update Slide' : 'Add Slide to Hero Showcase'}</span>
                  </button>
                </div>
              </form>
            </div>
          </div>
        </div>
      )}

      {/* PRE-MADE BANNER PICKER MODAL */}
      {isPreMadePickerOpen && (
        <div className="fixed inset-0 z-60 flex items-center justify-center p-4 bg-black/80 backdrop-blur-sm animate-fadeIn">
          <div className="relative bg-neutral-900 border border-neutral-800 rounded-3xl max-w-4xl w-full p-6 max-h-[88vh] flex flex-col shadow-2xl text-white space-y-4">
            <div className="flex items-center justify-between pb-3 border-b border-neutral-800">
              <div className="flex items-center gap-2">
                <Sparkles className="w-5 h-5 text-amber-400" />
                <h3 className="text-base font-black uppercase tracking-tight">
                  Choose from Pre-Generated Studio Banners ({preMadeBanners.length})
                </h3>
              </div>
              <button
                type="button"
                onClick={() => setIsPreMadePickerOpen(false)}
                className="p-2 hover:bg-neutral-800 rounded-full text-neutral-400 hover:text-white transition-colors cursor-pointer"
              >
                <X className="w-5 h-5" />
              </button>
            </div>
            <p className="text-xs text-neutral-400">
              Select any pre-generated banner to automatically populate both Laptop (16:9/21:9) and Mobile (4:5) high-res images, typography, and CTA:
            </p>

            <div className="flex-1 overflow-y-auto grid grid-cols-1 sm:grid-cols-2 md:grid-cols-3 gap-4 pr-1">
              {preMadeBanners.map((pm, idx) => (
                <div
                  key={idx}
                  onClick={() => handleSelectPreMadeBanner(pm)}
                  className="group bg-neutral-950 border border-neutral-800 rounded-2xl p-2.5 hover:border-amber-400/70 transition-all cursor-pointer flex flex-col space-y-2 hover:scale-[1.02]"
                >
                  <div className="relative aspect-16/10 rounded-xl overflow-hidden bg-black">
                    <img
                      src={pm.url}
                      alt={pm.title}
                      className="w-full h-full object-cover transition-transform duration-300 group-hover:scale-105"
                      loading="lazy"
                    />
                    <span className="absolute top-2 left-2 px-1.5 py-0.5 rounded text-[9px] font-black bg-black/80 text-white border border-neutral-700">
                      {pm.aspect}
                    </span>
                    <span className="absolute top-2 right-2 px-1.5 py-0.5 rounded text-[9px] font-bold bg-amber-400 text-black">
                      {pm.template?.replace('_', ' ')}
                    </span>
                  </div>
                  <div>
                    <span className="text-[9px] font-black uppercase tracking-wider text-amber-400">
                      {pm.eyebrow || 'ATELIER 2026'}
                    </span>
                    <h4 className="text-xs font-black uppercase tracking-tight text-white line-clamp-1">
                      {pm.title || pm.filename}
                    </h4>
                    <p className="text-[10px] text-neutral-400 font-mono truncate">{pm.filename}</p>
                  </div>
                  <div className="pt-2 border-t border-neutral-900 flex items-center justify-between text-[11px] font-bold text-amber-400 group-hover:text-amber-300">
                    <span>Select Template</span>
                    <ChevronRight className="w-4 h-4 group-hover:translate-x-1 transition-transform" />
                  </div>
                </div>
              ))}
            </div>
          </div>
        </div>
      )}

      {/* MODAL 1: FULFILL ORDER & ASSIGN COURIER */}
      {isFulfillModalOpen && (
        <div className="fixed inset-0 z-50 flex items-center justify-center p-4 animate-fadeIn">
          <div className="fixed inset-0 bg-black/70 backdrop-blur-sm" onClick={() => setIsFulfillModalOpen(false)} />
          <div className="relative bg-white rounded-3xl max-w-lg w-full p-6 sm:p-8 max-h-[90vh] overflow-y-auto shadow-2xl space-y-6">
            <div className="flex items-center justify-between border-b border-neutral-100 pb-4">
              <div>
                <h3 className="text-xl font-black text-neutral-900 flex items-center gap-2">
                  <Package className="w-5 h-5 text-amber-500" />
                  <span>Fulfill Order {fulfillForm.orderNumber}</span>
                </h3>
                <p className="text-xs text-neutral-500">
                  Select courier logistics provider, package specifications and dispatch slot
                </p>
              </div>
              <button
                onClick={() => setIsFulfillModalOpen(false)}
                className="p-2 hover:bg-neutral-100 rounded-full text-neutral-400 hover:text-black transition-colors cursor-pointer"
              >
                <X className="w-5 h-5" />
              </button>
            </div>

            <form onSubmit={handleFulfillOrderSubmit} className="space-y-4">
              <div>
                <label className="block text-xs font-bold text-neutral-700 uppercase tracking-wider mb-2">
                  Logistics Carrier & Service
                </label>
                <div className="grid grid-cols-2 gap-3">
                  <button
                    type="button"
                    onClick={() => setFulfillForm({ ...fulfillForm, courier: 'Shiprocket' })}
                    className={`p-4 rounded-2xl border-2 text-left transition-all cursor-pointer ${
                      fulfillForm.courier === 'Shiprocket'
                        ? 'border-blue-600 bg-blue-50/50 text-blue-950 font-bold'
                        : 'border-neutral-200 hover:border-neutral-300'
                    }`}
                  >
                    <div className="flex items-center justify-between mb-1">
                      <span className="text-xs font-black">Shiprocket</span>
                      <span className="text-[10px] font-bold bg-blue-100 text-blue-900 px-2 py-0.5 rounded-full">Air Express</span>
                    </div>
                    <p className="text-[11px] text-neutral-500">Fast delivery across 24,000+ PINs</p>
                  </button>

                  <button
                    type="button"
                    onClick={() => setFulfillForm({ ...fulfillForm, courier: 'Delhivery' })}
                    className={`p-4 rounded-2xl border-2 text-left transition-all cursor-pointer ${
                      fulfillForm.courier === 'Delhivery'
                        ? 'border-purple-600 bg-purple-50/50 text-purple-950 font-bold'
                        : 'border-neutral-200 hover:border-neutral-300'
                    }`}
                  >
                    <div className="flex items-center justify-between mb-1">
                      <span className="text-xs font-black">Delhivery</span>
                      <span className="text-[10px] font-bold bg-purple-100 text-purple-900 px-2 py-0.5 rounded-full">Surface</span>
                    </div>
                    <p className="text-[11px] text-neutral-500">Pan-India heavy parcel logistics</p>
                  </button>
                </div>
              </div>

              <div className="grid grid-cols-2 gap-4">
                <div>
                  <label className="block text-xs font-bold text-neutral-700 uppercase tracking-wider mb-1">
                    Package Weight (Grams)
                  </label>
                  <input
                    type="number"
                    value={fulfillForm.weightGrams}
                    onChange={(e) => setFulfillForm({ ...fulfillForm, weightGrams: Number(e.target.value) })}
                    className="w-full px-4 py-2.5 rounded-xl border border-neutral-200 text-xs font-bold focus:border-black outline-hidden"
                    placeholder="500"
                    required
                  />
                </div>
                <div>
                  <label className="block text-xs font-bold text-neutral-700 uppercase tracking-wider mb-1">
                    Dimensions (L x W x H cm)
                  </label>
                  <div className="flex items-center gap-1.5">
                    <input
                      type="number"
                      value={fulfillForm.length}
                      onChange={(e) => setFulfillForm({ ...fulfillForm, length: Number(e.target.value) })}
                      className="w-1/3 px-2 py-2.5 rounded-xl border border-neutral-200 text-xs font-bold text-center"
                      placeholder="25"
                    />
                    <span className="text-neutral-400 text-xs">x</span>
                    <input
                      type="number"
                      value={fulfillForm.breadth}
                      onChange={(e) => setFulfillForm({ ...fulfillForm, breadth: Number(e.target.value) })}
                      className="w-1/3 px-2 py-2.5 rounded-xl border border-neutral-200 text-xs font-bold text-center"
                      placeholder="20"
                    />
                    <span className="text-neutral-400 text-xs">x</span>
                    <input
                      type="number"
                      value={fulfillForm.height}
                      onChange={(e) => setFulfillForm({ ...fulfillForm, height: Number(e.target.value) })}
                      className="w-1/3 px-2 py-2.5 rounded-xl border border-neutral-200 text-xs font-bold text-center"
                      placeholder="5"
                    />
                  </div>
                </div>
              </div>

              <div className="grid grid-cols-2 gap-4">
                <div>
                  <label className="block text-xs font-bold text-neutral-700 uppercase tracking-wider mb-1">
                    Pickup Date
                  </label>
                  <input
                    type="date"
                    value={fulfillForm.pickupDate}
                    onChange={(e) => setFulfillForm({ ...fulfillForm, pickupDate: e.target.value })}
                    className="w-full px-4 py-2.5 rounded-xl border border-neutral-200 text-xs font-bold focus:border-black outline-hidden"
                  />
                </div>
                <div>
                  <label className="block text-xs font-bold text-neutral-700 uppercase tracking-wider mb-1">
                    Pickup Slot
                  </label>
                  <select
                    value={fulfillForm.pickupSlot}
                    onChange={(e) => setFulfillForm({ ...fulfillForm, pickupSlot: e.target.value })}
                    className="w-full px-4 py-2.5 rounded-xl border border-neutral-200 text-xs font-bold focus:border-black outline-hidden cursor-pointer"
                  >
                    <option value="Morning (10:00 AM - 01:00 PM)">Morning (10:00 AM - 01:00 PM)</option>
                    <option value="Afternoon (02:00 PM - 06:00 PM)">Afternoon (02:00 PM - 06:00 PM)</option>
                  </select>
                </div>
              </div>

              <div className="bg-neutral-50 p-4 rounded-2xl border border-neutral-100 text-xs space-y-1">
                <div className="flex justify-between text-neutral-600">
                  <span>Warehouse Dispatch Origin:</span>
                  <span className="font-bold text-neutral-900">Coimbatore Hub, Tamil Nadu</span>
                </div>
                <div className="flex justify-between text-neutral-600">
                  <span>Shipping Manifest:</span>
                  <span className="font-bold text-neutral-900">Auto-generated with AWB barcode</span>
                </div>
              </div>

              <div className="flex justify-end gap-3 pt-2">
                <button
                  type="button"
                  onClick={() => setIsFulfillModalOpen(false)}
                  className="px-5 py-2.5 rounded-full border border-neutral-200 text-xs font-bold hover:bg-neutral-50 cursor-pointer"
                >
                  Cancel
                </button>
                <button
                  type="submit"
                  disabled={fulfillingOrder}
                  className="px-6 py-2.5 bg-black text-white font-black text-xs uppercase tracking-wider rounded-full hover:bg-neutral-800 shadow-md active:scale-95 transition-all flex items-center gap-2 cursor-pointer"
                >
                  <Truck className="w-3.5 h-3.5 text-amber-400" />
                  <span>{fulfillingOrder ? 'Allocating Courier...' : 'Generate AWB & Fulfill'}</span>
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      {/* MODAL 2: PRINTABLE SHIPPING LABEL */}
      {isLabelModalOpen && activeLabelData && (
        <div className="fixed inset-0 z-50 flex items-center justify-center p-4 animate-fadeIn">
          <div className="fixed inset-0 bg-black/70 backdrop-blur-sm" onClick={() => setIsLabelModalOpen(false)} />
          <div className="relative bg-white rounded-3xl max-w-xl w-full p-6 sm:p-8 max-h-[90vh] overflow-y-auto shadow-2xl space-y-6">
            <div className="flex items-center justify-between border-b border-neutral-100 pb-4">
              <div>
                <h3 className="text-xl font-black text-neutral-900 flex items-center gap-2">
                  <Printer className="w-5 h-5 text-amber-500" />
                  <span>Shipping Label & Manifest</span>
                </h3>
                <p className="text-xs text-neutral-500">
                  Print official packing manifest and shipping label for logistics handoff
                </p>
              </div>
              <button
                onClick={() => setIsLabelModalOpen(false)}
                className="p-2 hover:bg-neutral-100 rounded-full text-neutral-400 hover:text-black transition-colors cursor-pointer"
              >
                <X className="w-5 h-5" />
              </button>
            </div>

            {/* PRINTABLE LABEL CONTAINER */}
            <div id="printable-shipping-label" className="border-2 border-black rounded-xl p-5 bg-white text-neutral-900 font-sans space-y-4">
              {/* Header */}
              <div className="flex items-center justify-between border-b-2 border-black pb-3">
                <div>
                  <h4 className="text-lg font-black tracking-tight">DSS DUBAI SUNDAR</h4>
                  <p className="text-[10px] font-bold text-neutral-600 uppercase tracking-widest">Premium Retail Logistics</p>
                </div>
                <div className="text-right">
                  <span className="inline-block px-3 py-1 bg-black text-white text-xs font-black uppercase rounded-sm">
                    {activeLabelData.label?.courier || activeLabelData.courier || 'EXPRESS'}
                  </span>
                  <p className="text-[10px] font-mono font-bold mt-1">Air Cargo Priority</p>
                </div>
              </div>

              {/* Barcode representation */}
              <div className="py-2 text-center bg-neutral-50 border border-neutral-300 rounded-lg">
                <div className="font-mono text-3xl font-black tracking-[0.3em] select-none scale-y-125">
                  ||| | |||| | ||| |||| | ||
                </div>
                <p className="font-mono text-sm font-black tracking-wider mt-1">
                  AWB: {activeLabelData.awbNumber}
                </p>
              </div>

              {/* Delivery Address & Return Address Grid */}
              <div className="grid grid-cols-2 gap-4 border-y-2 border-black py-3 text-xs">
                <div className="space-y-1">
                  <p className="text-[10px] font-black uppercase tracking-wider text-neutral-500">SHIP TO (CONSIGNEE):</p>
                  <p className="font-black text-sm">{activeLabelData.label?.consignee?.name || 'Customer'}</p>
                  <p className="text-neutral-700 leading-tight">
                    {activeLabelData.label?.consignee?.address}
                  </p>
                  <p className="font-bold">
                    {activeLabelData.label?.consignee?.city}, {activeLabelData.label?.consignee?.state}
                  </p>
                  <p className="font-mono font-black text-sm">
                    PIN: {activeLabelData.label?.consignee?.pincode}
                  </p>
                  <p className="text-neutral-600 font-mono text-[11px]">
                    Phone: {activeLabelData.label?.consignee?.phone}
                  </p>
                </div>

                <div className="space-y-1 border-l-2 border-black pl-4">
                  <p className="text-[10px] font-black uppercase tracking-wider text-neutral-500">RETURN TO (SHIPPER):</p>
                  <p className="font-black text-xs">{activeLabelData.label?.shipper?.name || 'DSS Dubai Sundar, Rasipuram'}</p>
                  <p className="text-neutral-600 text-[11px] leading-tight">
                    {activeLabelData.label?.shipper?.address || 'Rasipuram'}
                  </p>
                  <p className="text-[11px]">
                    {activeLabelData.label?.shipper?.city || 'Rasipuram'}, {activeLabelData.label?.shipper?.state || 'Tamil Nadu'} - {activeLabelData.label?.shipper?.pincode || '637408'}
                  </p>
                  <p className="text-neutral-600 font-mono text-[11px]">Phone: +91 98765 43210</p>
                </div>
              </div>

              {/* Payment & Package Meta */}
              <div className="flex items-center justify-between bg-neutral-100 p-3 rounded-lg border border-neutral-300">
                <div>
                  <span className={`inline-block px-2.5 py-1 text-xs font-black uppercase rounded-sm ${
                    activeLabelData.label?.payment?.type?.includes('CASH')
                      ? 'bg-amber-400 text-black'
                      : 'bg-emerald-600 text-white'
                  }`}>
                    {activeLabelData.label?.payment?.type || 'PREPAID'}
                  </span>
                  {activeLabelData.label?.payment?.collectableAmount > 0 && (
                    <p className="text-xs font-black text-neutral-900 mt-1">
                      COLLECT: ₹{activeLabelData.label?.payment?.collectableAmount}
                    </p>
                  )}
                </div>

                <div className="text-right text-xs">
                  <p className="font-bold">Weight: {activeLabelData.weightGrams || 500}g</p>
                  <p className="text-neutral-500 text-[11px]">Dims: {activeLabelData.dimensions || '25x20x5 cm'}</p>
                  <p className="font-mono text-[10px] text-neutral-500">Order: {activeLabelData.orderNumber}</p>
                </div>
              </div>

              {/* Item Lines */}
              <div className="text-[11px] border-t border-neutral-300 pt-2 text-neutral-600">
                <span className="font-bold text-neutral-900">Contents: </span>
                <span>{activeLabelData.label?.package?.itemsDescription || 'Garments & Apparel'}</span>
              </div>
            </div>

            <div className="flex justify-between items-center pt-2">
              <span className="text-xs text-neutral-500 font-mono">
                Manifest Token: {activeLabelData.pickupToken || 'PENDING'}
              </span>
              <div className="flex gap-3">
                <button
                  type="button"
                  onClick={() => setIsLabelModalOpen(false)}
                  className="px-5 py-2.5 rounded-full border border-neutral-200 text-xs font-bold hover:bg-neutral-50 cursor-pointer"
                >
                  Close
                </button>
                <button
                  type="button"
                  onClick={() => window.print()}
                  className="px-6 py-2.5 bg-black text-white font-black text-xs uppercase tracking-wider rounded-full hover:bg-neutral-800 shadow-md active:scale-95 transition-all flex items-center gap-2 cursor-pointer"
                >
                  <Printer className="w-3.5 h-3.5 text-amber-400" />
                  <span>Print Label</span>
                </button>
              </div>
            </div>
          </div>
        </div>
      )}

      {/* MODAL 3: SCHEDULE WAREHOUSE PICKUP */}
      {isPickupModalOpen && (
        <div className="fixed inset-0 z-50 flex items-center justify-center p-4 animate-fadeIn">
          <div className="fixed inset-0 bg-black/70 backdrop-blur-sm" onClick={() => setIsPickupModalOpen(false)} />
          <div className="relative bg-white rounded-3xl max-w-md w-full p-6 sm:p-8 max-h-[90vh] overflow-y-auto shadow-2xl space-y-6">
            <div className="flex items-center justify-between border-b border-neutral-100 pb-4">
              <div>
                <h3 className="text-xl font-black text-neutral-900 flex items-center gap-2">
                  <Calendar className="w-5 h-5 text-amber-500" />
                  <span>Schedule Pickup</span>
                </h3>
                <p className="text-xs text-neutral-500 font-mono">
                  AWB: {activePickupAwb}
                </p>
              </div>
              <button
                onClick={() => setIsPickupModalOpen(false)}
                className="p-2 hover:bg-neutral-100 rounded-full text-neutral-400 hover:text-black transition-colors cursor-pointer"
              >
                <X className="w-5 h-5" />
              </button>
            </div>

            <form onSubmit={handleSchedulePickupSubmit} className="space-y-4">
              <div>
                <label className="block text-xs font-bold text-neutral-700 uppercase tracking-wider mb-1">
                  Pickup Date
                </label>
                <input
                  type="date"
                  value={pickupForm.pickupDate}
                  onChange={(e) => setPickupForm({ ...pickupForm, pickupDate: e.target.value })}
                  className="w-full px-4 py-2.5 rounded-xl border border-neutral-200 text-xs font-bold focus:border-black outline-hidden"
                  required
                />
              </div>

              <div>
                <label className="block text-xs font-bold text-neutral-700 uppercase tracking-wider mb-1">
                  Pickup Window
                </label>
                <select
                  value={pickupForm.pickupSlot}
                  onChange={(e) => setPickupForm({ ...pickupForm, pickupSlot: e.target.value })}
                  className="w-full px-4 py-2.5 rounded-xl border border-neutral-200 text-xs font-bold focus:border-black outline-hidden cursor-pointer"
                >
                  <option value="Morning (10:00 AM - 01:00 PM)">Morning (10:00 AM - 01:00 PM)</option>
                  <option value="Afternoon (02:00 PM - 06:00 PM)">Afternoon (02:00 PM - 06:00 PM)</option>
                </select>
              </div>

              <div className="p-4 rounded-2xl bg-amber-50/60 border border-amber-200/60 text-xs text-amber-900 space-y-1">
                <p className="font-bold flex items-center gap-1.5">
                  <Truck className="w-4 h-4 text-amber-600" />
                  Warehouse Handoff Instructions
                </p>
                <p className="text-[11px] text-amber-800">
                  Ensure the printed shipping label with clear AWB barcode is attached to the parcel before the courier agent arrives.
                </p>
              </div>

              <div className="flex justify-end gap-3 pt-2">
                <button
                  type="button"
                  onClick={() => setIsPickupModalOpen(false)}
                  className="px-5 py-2.5 rounded-full border border-neutral-200 text-xs font-bold hover:bg-neutral-50 cursor-pointer"
                >
                  Cancel
                </button>
                <button
                  type="submit"
                  disabled={schedulingPickup}
                  className="px-6 py-2.5 bg-black text-white font-black text-xs uppercase tracking-wider rounded-full hover:bg-neutral-800 shadow-md active:scale-95 transition-all flex items-center gap-2 cursor-pointer"
                >
                  <CheckCircle2 className="w-3.5 h-3.5 text-emerald-400" />
                  <span>{schedulingPickup ? 'Confirming...' : 'Confirm Pickup'}</span>
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      {/* STICKY MOBILE BOTTOM NAVIGATION BAR */}
      <nav className="md:hidden fixed bottom-0 left-0 right-0 z-40 bg-neutral-950/95 backdrop-blur-md border-t border-neutral-800/90 px-3 py-2 flex items-center justify-around shadow-2xl safe-area-pb">
        <button
          type="button"
          onClick={() => setActiveTab('analytics')}
          className={`flex flex-col items-center justify-center gap-1 py-1 px-3 rounded-xl transition-all cursor-pointer ${
            activeTab === 'analytics' ? 'text-amber-400 font-black' : 'text-neutral-400 hover:text-white'
          }`}
        >
          <TrendingUp className="w-5 h-5" />
          <span className="text-[10px] font-bold tracking-tight">Dashboard</span>
        </button>

        <button
          type="button"
          onClick={() => setActiveTab('orders')}
          className={`flex flex-col items-center justify-center gap-1 py-1 px-3 rounded-xl transition-all cursor-pointer relative ${
            activeTab === 'orders' ? 'text-amber-400 font-black' : 'text-neutral-400 hover:text-white'
          }`}
        >
          <ShoppingCart className="w-5 h-5" />
          <span className="text-[10px] font-bold tracking-tight">Orders</span>
          {orders.length > 0 && (
            <span className="absolute top-0 right-2 w-2 h-2 rounded-full bg-amber-400" />
          )}
        </button>

        {/* Prominent Quick-Add Button */}
        <button
          type="button"
          onClick={() => {
            setEditingProduct(null);
            setActiveTab('product-editor');
          }}
          className={`flex flex-col items-center justify-center gap-0.5 py-1.5 px-3.5 rounded-2xl transition-all shadow-lg cursor-pointer ${
            activeTab === 'product-editor'
              ? 'bg-amber-400 text-black font-black scale-105 shadow-amber-400/20'
              : 'bg-neutral-900 text-amber-400 hover:bg-neutral-800 border border-amber-400/40 active:scale-95'
          }`}
          title="Add Product"
        >
          <Plus className="w-5 h-5 stroke-[2.5]" />
          <span className="text-[9px] uppercase font-black tracking-wider">Add</span>
        </button>

        <button
          type="button"
          onClick={() => setActiveTab('products')}
          className={`flex flex-col items-center justify-center gap-1 py-1 px-3 rounded-xl transition-all cursor-pointer ${
            activeTab === 'products' ? 'text-amber-400 font-black' : 'text-neutral-400 hover:text-white'
          }`}
        >
          <Package className="w-5 h-5" />
          <span className="text-[10px] font-bold tracking-tight">Products</span>
        </button>

        <button
          type="button"
          onClick={() => setIsMobileSidebarOpen(true)}
          className={`flex flex-col items-center justify-center gap-1 py-1 px-3 rounded-xl transition-all cursor-pointer ${
            isMobileSidebarOpen ? 'text-amber-400 font-black' : 'text-neutral-400 hover:text-white'
          }`}
          aria-label="Open all navigation menu"
        >
          <Menu className="w-5 h-5" />
          <span className="text-[10px] font-bold tracking-tight">Menu</span>
        </button>
      </nav>

    </div>
  );
}

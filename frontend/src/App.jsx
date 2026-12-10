import React, { useEffect, useState, useCallback, useRef, lazy, Suspense } from 'react';
import { ShopProvider, useShop } from './context/ShopContext';
import Header from './components/Header';
import Footer from './components/Footer';
import MobileNav from './components/MobileNav';
import SearchModal from './components/SearchModal';
import CartDrawer from './components/CartDrawer';
import CartToast from './components/CartToast';
import SareeIntro, { INTRO_SESSION_KEY } from './components/SareeIntro';
import { ThemeProvider } from './context/ThemeContext';
import useRevealOnScroll from './lib/useRevealOnScroll';
import { trackPageView } from './lib/shopPulse';

import HomePage from './pages/HomePage';

// Route-level code splitting: only the homepage ships in the initial bundle.
// Every other page (especially the ~300 KB admin dashboard) is fetched on demand.
const loadCollectionPage = () => import('./pages/CollectionPage');
const loadProductDetailPage = () => import('./pages/ProductDetailPage');
const CollectionPage = lazy(loadCollectionPage);
const ProductDetailPage = lazy(loadProductDetailPage);
const DepartmentPage = lazy(() => import('./pages/DepartmentPage'));
const TrackOrderPage = lazy(() => import('./pages/TrackOrderPage'));
const WishlistPage = lazy(() => import('./pages/WishlistPage'));
const AboutUsPage = lazy(() => import('./pages/AboutUsPage'));
const ContactUsPage = lazy(() => import('./pages/ContactUsPage'));
const AdminPage = lazy(() => import('./pages/AdminPage'));
const CheckoutPage = lazy(() => import('./pages/CheckoutPage'));

// Warm the most-visited secondary routes once the browser is idle, so the
// first click on a product or collection doesn't wait on a network round trip.
function prefetchCommonRoutes() {
  const run = () => {
    loadCollectionPage().catch(() => {});
    loadProductDetailPage().catch(() => {});
  };
  if (typeof window === 'undefined') return;
  if ('requestIdleCallback' in window) {
    window.requestIdleCallback(run, { timeout: 4000 });
  } else {
    setTimeout(run, 2500);
  }
}

function PageFallback() {
  return (
    <div className="min-h-[60vh] flex items-center justify-center" aria-busy="true" aria-live="polite">
      <div className="w-10 h-10 rounded-full border-2 border-neutral-200 border-t-red-600 animate-spin" />
    </div>
  );
}

// Silk-saree reveal: once per session on the homepage, or forced with ?intro=1
function shouldShowIntro() {
  if (typeof window === 'undefined') return false;
  try {
    const forced = new URLSearchParams(window.location.search).get('intro');
    if (forced === '1' || forced === 'true') return true;
    return !sessionStorage.getItem(INTRO_SESSION_KEY);
  } catch {
    return false;
  }
}

function MainContent() {
  const { currentView, navigate } = useShop();
  const [showIntro, setShowIntro] = useState(shouldShowIntro);
  const handleIntroComplete = useCallback(() => setShowIntro(false), []);
  // Lets the homepage hero hold its headline until the silk has been drawn away
  const introOn = showIntro && currentView.page === 'home';
  if (typeof window !== 'undefined') {
    if (introOn) window.__dsIntro = window.__dsIntro === 'done' ? 'done' : 'pending';
    else if (window.__dsIntro === 'pending') window.__dsIntro = 'done';
  }
  useEffect(() => {
    if (!introOn) document.documentElement.classList.remove('ds-pre-intro');
  }, [introOn]);
  const navigateRef = useRef(navigate);
  navigateRef.current = navigate;

  // QA helper: window.__replayIntro() plays the reveal again
  useEffect(() => {
    window.__replayIntro = () => {
      try {
        sessionStorage.removeItem(INTRO_SESSION_KEY);
      } catch {
        // ignore
      }
      window.__dsIntro = undefined;
      navigateRef.current('home');
      setShowIntro(true);
    };
    return () => {
      delete window.__replayIntro;
    };
  }, []);

  // Declared before the admin early-return so the hook order stays stable.
  useEffect(() => {
    prefetchCommonRoutes();
  }, []);

  // Count a storefront page view on load and on every in-app navigation (not the admin panel).
  useEffect(() => {
    if (currentView.page !== 'admin') trackPageView();
  }, [currentView.page, currentView.param]);

  useRevealOnScroll(currentView);

  if (currentView.page === 'admin') {
    return (
      <Suspense fallback={<PageFallback />}>
        <AdminPage />
      </Suspense>
    );
  }

  const renderView = () => {
    switch (currentView.page) {
      case 'home':
        return <HomePage />;
      case 'checkout':
        return <CheckoutPage />;
      case 'department':
        return <DepartmentPage key={currentView.param} departmentId={currentView.param} />;
      case 'collection':
        return <CollectionPage key={currentView.param || 'all'} collectionSlug={currentView.param} />;
      case 'product':
        return <ProductDetailPage key={currentView.param || 'pdp'} productHandle={currentView.param} />;
      case 'track-order':
        return <TrackOrderPage />;
      case 'wishlist':
        return <WishlistPage />;
      case 'about-us':
        return <AboutUsPage />;
      case 'contact-us':
        return <ContactUsPage />;
      default:
        return <HomePage />;
    }
  };

  return (
    <div className="min-h-screen flex flex-col">
      {introOn && <SareeIntro onComplete={handleIntroComplete} />}
      <Header />
      <main className="flex-1">
        <Suspense fallback={<PageFallback />}>{renderView()}</Suspense>
      </main>
      <Footer />
      <MobileNav />
      <SearchModal />
      <CartDrawer />
      <CartToast />
    </div>
  );
}

function ThemedApp() {
  const { currentView } = useShop();
  return (
    <ThemeProvider enabled={currentView.page !== 'admin'}>
      <MainContent />
    </ThemeProvider>
  );
}

export default function App() {
  return (
    <ShopProvider>
      <ThemedApp />
    </ShopProvider>
  );
}

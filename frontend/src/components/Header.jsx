import React, { useEffect, useRef, useState } from 'react';
import { Search, Heart, ShoppingBag, Menu, X, Truck } from 'lucide-react';
import { useShop } from '../context/ShopContext';
import { useTheme } from '../context/ThemeContext';
import { DEPARTMENTS, categoriesForDepartment, deptColor } from '../lib/departments';

function ThemeSwatches({ className = 'ds-swatches' }) {
  const { theme, setTheme, themes } = useTheme();
  return (
    <div className={className} role="group" aria-label="Choose a theme">
      {themes.map((t) => (
        <button
          key={t.id}
          type="button"
          className={`ds-swatch ${theme === t.id ? 'is-on' : ''}`}
          title={t.name}
          aria-label={`${t.name} theme`}
          aria-pressed={theme === t.id}
          onClick={(e) => setTheme(t.id, e)}
          style={{ background: `conic-gradient(${t.swatch[0]} 0 50%, ${t.swatch[1]} 0 75%, ${t.swatch[2]} 0)` }}
        />
      ))}
    </div>
  );
}

export default function Header() {
  const { navigate, currentView, collections, storeInfo, totalCartCount, wishlist, setIsCartOpen, setIsSearchOpen } =
    useShop();
  const { theme, setTheme, themes } = useTheme();
  const [scrolled, setScrolled] = useState(false);
  const [menuOpen, setMenuOpen] = useState(false);
  const [menuDept, setMenuDept] = useState('women');
  // The desktop mega menu opens on hover/focus; after picking a link we hide it
  // until the pointer leaves the nav (or moves to another department), so it
  // doesn't stay open on the new page. The page change scrolls to the top and
  // the header resizes, which fires a stray mouseleave right after the click,
  // so leave events in the first moments after closing are ignored.
  const [megaClosed, setMegaClosed] = useState(null);
  const closedAt = useRef(0);
  const reopenMega = () => {
    if (megaClosed && Date.now() - closedAt.current > 600) setMegaClosed(null);
  };

  useEffect(() => {
    const onScroll = () => setScrolled(window.scrollY > 8);
    onScroll();
    window.addEventListener('scroll', onScroll, { passive: true });
    return () => window.removeEventListener('scroll', onScroll);
  }, []);

  useEffect(() => {
    document.body.style.overflow = menuOpen ? 'hidden' : '';
    return () => {
      document.body.style.overflow = '';
    };
  }, [menuOpen]);

  const go = (page, param) => {
    setMenuOpen(false);
    const item = document.activeElement?.closest?.('.ds-nav__item');
    setMegaClosed(item?.dataset.dept || 'all');
    closedAt.current = Date.now();
    if (document.activeElement instanceof HTMLElement) document.activeElement.blur();
    navigate(page, param);
  };

  const activeDept = currentView.page === 'department' ? currentView.param : null;
  const announcements = storeInfo?.announcements || [];

  return (
    <>
      <div className="ds-announce" role="note">
        <div className="ds-announce__track">
          {[...announcements, ...announcements].map((a, i) => (
            <span key={i}>{a}</span>
          ))}
        </div>
      </div>

      <header className={`ds-header ${scrolled ? 'is-scrolled' : ''}`}>
        <div className="ds-wrap ds-header__row">
          <button type="button" className="ds-icon-btn ds-burger" aria-label="Open menu" onClick={() => setMenuOpen(true)}>
            <Menu />
          </button>

          <button type="button" className="ds-logo" onClick={() => go('home')} aria-label="DSS Dubai Sundar home">
            <img src="/dss-logo-192.png" alt="" width="52" height="52" />
            <span>
              <b>DSS</b>
              <small>Dubai Sundar · Rasipuram</small>
            </span>
          </button>

          <nav className={`ds-nav ${megaClosed ? 'is-mega-closed' : ''}`} aria-label="Departments" onMouseLeave={reopenMega}>
            {DEPARTMENTS.map((d) => {
              const cats = categoriesForDepartment(collections, d.id);
              return (
                <div
                  className="ds-nav__item"
                  key={d.id}
                  data-dept={d.id}
                  style={{ '--c': deptColor(d.id) }}
                  onMouseEnter={() => megaClosed && megaClosed !== d.id && reopenMega()}
                >
                  <button
                    type="button"
                    className={`ds-nav__link ${activeDept === d.id ? 'is-on' : ''}`}
                    onClick={() => go('department', d.id)}
                    aria-haspopup="true"
                  >
                    {d.name}
                  </button>
                  {cats.length > 0 && (
                    <div className="ds-mega">
                      <div>
                        <p className="ds-kicker" style={{ margin: '0 0 10px', color: deptColor(d.id) }}>
                          Shop {d.name.toLowerCase()} by category
                        </p>
                        <div className="ds-mega__grid">
                          {cats.map((c) => (
                            <button type="button" key={c.slug} className="ds-mega__cat" onClick={() => go('collection', c.slug)}>
                              {c.imageUrl ? <img src={c.imageUrl} alt="" loading="lazy" /> : null}
                              {c.name}
                            </button>
                          ))}
                          <button type="button" className="ds-mega__cat" onClick={() => go('collection', 'group-' + d.id)}>
                            <span style={{ fontWeight: 800, color: deptColor(d.id) }}>View all {d.name.toLowerCase()} →</span>
                          </button>
                        </div>
                      </div>
                      <button type="button" className="ds-mega__feature" style={{ '--c': deptColor(d.id) }} onClick={() => go('department', d.id)}>
                        <img src={d.hero} alt="" loading="lazy" />
                        <span>The {d.name} store</span>
                      </button>
                    </div>
                  )}
                </div>
              );
            })}
            <div className="ds-nav__item">
              <button
                type="button"
                className={`ds-nav__link ${currentView.page === 'collection' && currentView.param === 'group-festive' ? 'is-on' : ''}`}
                onClick={() => go('collection', 'group-festive')}
              >
                Festive
              </button>
            </div>
            <div className="ds-nav__item">
              <button
                type="button"
                className={`ds-nav__link ${currentView.page === 'collection' && currentView.param === 'new-arrivals' ? 'is-on' : ''}`}
                onClick={() => go('collection', 'new-arrivals')}
              >
                New in
              </button>
            </div>
          </nav>

          <span className="ds-header__sp" />

          <button type="button" className="ds-icon-btn" aria-label="Search" onClick={() => setIsSearchOpen(true)}>
            <Search />
          </button>
          <button type="button" className="ds-icon-btn hidden sm:grid" aria-label="Track order" onClick={() => go('track-order')}>
            <Truck />
          </button>
          <button type="button" className="ds-icon-btn" aria-label="Wishlist" onClick={() => go('wishlist')}>
            <Heart />
            {wishlist.length > 0 && <span className="ds-badge">{wishlist.length}</span>}
          </button>
          <button type="button" className="ds-icon-btn" aria-label="Bag" onClick={() => setIsCartOpen(true)}>
            <ShoppingBag />
            {totalCartCount > 0 && (
              <span key={totalCartCount} className="ds-badge animate-cart-pop">
                {totalCartCount}
              </span>
            )}
          </button>

          <ThemeSwatches />
        </div>
      </header>

      {menuOpen && (
        <div className="ds-drawer-menu" role="dialog" aria-modal="true" aria-label="Menu">
          <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
            <button type="button" className="ds-logo" onClick={() => go('home')}>
              <img src="/dss-logo-192.png" alt="" width="44" height="44" />
              <span>
                <b>DSS</b>
                <small>Dubai Sundar · Rasipuram</small>
              </span>
            </button>
            <button type="button" className="ds-icon-btn" aria-label="Close menu" onClick={() => setMenuOpen(false)}>
              <X />
            </button>
          </div>

          <div className="ds-drawer-menu__tabs">
            {DEPARTMENTS.map((d) => (
              <button
                type="button"
                key={d.id}
                className={`ds-chip ${menuDept === d.id ? 'is-on' : ''}`}
                onClick={() => setMenuDept(d.id)}
              >
                {d.name}
              </button>
            ))}
          </div>

          <div className="ds-drawer-menu__list">
            {categoriesForDepartment(collections, menuDept).map((c) => (
              <button
                type="button"
                key={c.slug}
                onClick={() => go('collection', c.slug)}
                style={{ background: 'var(--ds-surface)', border: 0, borderRadius: 'var(--ds-radius-sm)', padding: 10, textAlign: 'left', color: 'var(--ds-ink)', cursor: 'pointer' }}
              >
                {c.imageUrl && <img loading="lazy" decoding="async" src={c.imageUrl} alt="" style={{ width: '100%', aspectRatio: '4/5', objectFit: 'cover', borderRadius: 10 }} />}
                <b style={{ display: 'block', marginTop: 8, fontSize: 15 }}>{c.name}</b>
              </button>
            ))}
          </div>
          <button type="button" className="ds-btn" style={{ width: '100%', marginTop: 16 }} onClick={() => go('department', menuDept)}>
            Shop all {menuDept}
          </button>

          <div className="ds-drawer-menu__links">
            <button type="button" onClick={() => go('collection', 'group-festive')}>Festive & wedding</button>
            <button type="button" onClick={() => go('collection', 'new-arrivals')}>New arrivals</button>
            <button type="button" onClick={() => go('track-order')}>Track order</button>
            <button type="button" onClick={() => go('about-us')}>About DSS</button>
            <button type="button" onClick={() => go('contact-us')}>Contact</button>
          </div>

          <p className="ds-kicker" style={{ marginTop: 24 }}>Theme</p>
          <div style={{ display: 'flex', gap: 8, flexWrap: 'wrap', marginTop: 10 }}>
            {themes.map((t) => (
              <button type="button" key={t.id} className={`ds-chip ${theme === t.id ? 'is-on' : ''}`} onClick={(e) => setTheme(t.id, e)}>
                <i style={{ width: 14, height: 14, borderRadius: '50%', background: `conic-gradient(${t.swatch[0]} 0 50%, ${t.swatch[1]} 0 75%, ${t.swatch[2]} 0)` }} />
                {t.name}
              </button>
            ))}
          </div>
        </div>
      )}
    </>
  );
}

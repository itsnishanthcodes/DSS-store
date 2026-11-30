import React, { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import {
  ArrowDown,
  ArrowUp,
  Award,
  Banknote,
  Check,
  ChevronDown,
  Copy,
  ExternalLink,
  Eye,
  EyeOff,
  Gift,
  GripVertical,
  Heart,
  ImagePlus,
  Images,
  Layers,
  Link2,
  Loader2,
  Lock,
  Maximize2,
  Monitor,
  Phone,
  Plus,
  RefreshCw,
  RotateCcw,
  Ruler,
  Scissors,
  Search,
  ShieldCheck,
  Smartphone,
  Sparkles,
  Store,
  Trash2,
  Truck,
  Upload,
  Wand2,
  X,
} from 'lucide-react';
import { useShop } from '../context/ShopContext';
import { API_BASE } from '../config/api';
import { buildUploadForm } from '../lib/imageUpload';
import { DEPARTMENTS } from '../lib/departments';
import {
  HOME_DEFAULTS,
  HOME_SECTIONS,
  SECTION_BY_ID,
  DEFAULT_ORDER,
  SOURCE_MODES,
  PROMISE_ICONS,
  HOME_STUDIO_VERSION,
  pickProducts,
  emptyStudio,
} from '../lib/homeStudio';

/* ---------------------------------------------------------------------------
   Home Studio: arrange and edit every section of the storefront home page,
   with a live preview. Saved settings fall back to the built-in content for
   anything left empty.
--------------------------------------------------------------------------- */

const STUDIO_MSG = 'dss-home-studio';
const MONTHS = ['Jan', 'Feb', 'Mar', 'Apr', 'May', 'Jun', 'Jul', 'Aug', 'Sep', 'Oct', 'Nov', 'Dec'];
const ICONS = { banknote: Banknote, refresh: RefreshCw, truck: Truck, ruler: Ruler, gift: Gift, shield: ShieldCheck, heart: Heart, sparkles: Sparkles, store: Store, scissors: Scissors, phone: Phone, award: Award };
const BASE_TAGS = [
  { id: 'featured', label: 'Featured' },
  { id: 'festive', label: 'Festive & wedding' },
  { id: 'new-arrival', label: 'New arrival' },
  { id: 'bestseller', label: 'Best seller' },
];
const BUILT_IN_IMAGES = [
  'occasion-wedding', 'occasion-seemantham', 'occasion-naming', 'occasion-pongal', 'occasion-deepavali', 'occasion-temple',
  'weave-kanchipuram', 'weave-chettinad', 'weave-banarasi', 'weave-chanderi', 'weave-handloom', 'weave-organza',
  'door-men', 'door-women', 'door-kids',
].map((n) => `/assets/home/${n}.webp`).concat([
  '/assets/banners/dss/banner-family-4x5.webp',
  '/assets/banners/dss/banner-festive-4x5.webp',
  '/assets/banners/dss/banner-family-16x9.webp',
  '/assets/banners/dss/banner-festive-16x9.webp',
]);
const PAGES = [
  { value: 'home', label: 'Home' },
  { value: 'about-us', label: 'Our story' },
  { value: 'contact-us', label: 'Store details' },
  { value: 'track-order', label: 'Track order' },
];

const clone = (v) => JSON.parse(JSON.stringify(v));
const uid = () => Math.random().toString(36).slice(2, 9);

function normalize(config) {
  const base = emptyStudio();
  if (!config || typeof config !== 'object') return base;
  const known = new Set(DEFAULT_ORDER);
  const order = Array.isArray(config.order) ? config.order.filter((id) => known.has(id)) : [];
  DEFAULT_ORDER.forEach((id) => !order.includes(id) && order.push(id));
  return {
    version: HOME_STUDIO_VERSION,
    order,
    hidden: Array.isArray(config.hidden) ? config.hidden.filter((id) => known.has(id)) : [],
    sections: config.sections && typeof config.sections === 'object' ? clone(config.sections) : {},
  };
}

function timeAgo(iso) {
  if (!iso) return null;
  const s = Math.max(0, (Date.now() - new Date(iso).getTime()) / 1000);
  if (s < 60) return 'just now';
  if (s < 3600) return `${Math.round(s / 60)} min ago`;
  if (s < 86400) return `${Math.round(s / 3600)} h ago`;
  return new Date(iso).toLocaleDateString('en-IN', { day: 'numeric', month: 'short' });
}

/* =========================================================================
   Main component
========================================================================= */
export default function HomeStudio({ token, showToast }) {
  const { products = [], collections = [] } = useShop();
  const [draft, setDraft] = useState(() => emptyStudio());
  const [savedJson, setSavedJson] = useState(() => JSON.stringify(emptyStudio()));
  const [meta, setMeta] = useState({ updatedAt: null, storage: 'none' });
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);
  const [loadError, setLoadError] = useState('');
  const [active, setActive] = useState('occasions');
  const [fullPreview, setFullPreview] = useState(false);
  const editorRef = useRef(null);
  const select = (id) => {
    setActive(id);
    if (window.innerWidth < 1024) setTimeout(() => editorRef.current?.scrollIntoView({ behavior: 'smooth', block: 'start' }), 50);
  };

  const dirty = JSON.stringify(draft) !== savedJson;
  const headers = useMemo(() => ({ Authorization: `Bearer ${token}` }), [token]);

  const load = useCallback(async () => {
    setLoading(true);
    setLoadError('');
    try {
      const res = await fetch(`${API_BASE}/admin/cms/home-studio`, { headers });
      if (!res.ok) throw new Error(res.status === 401 ? 'Your session has expired. Sign in again.' : `The server answered ${res.status}.`);
      const data = await res.json();
      const next = normalize(data?.config);
      setDraft(next);
      setSavedJson(JSON.stringify(next));
      setMeta({ updatedAt: data?.updatedAt || null, storage: data?.storage || 'none' });
    } catch (err) {
      setLoadError(err.message || 'Could not load the home page settings.');
    } finally {
      setLoading(false);
    }
  }, [headers]);

  useEffect(() => {
    load();
  }, [load]);

  useEffect(() => {
    if (!dirty) return undefined;
    const warn = (e) => {
      e.preventDefault();
      e.returnValue = '';
    };
    window.addEventListener('beforeunload', warn);
    return () => window.removeEventListener('beforeunload', warn);
  }, [dirty]);

  const save = async () => {
    setSaving(true);
    try {
      const res = await fetch(`${API_BASE}/admin/cms/home-studio`, {
        method: 'PUT',
        headers: { ...headers, 'Content-Type': 'application/json' },
        body: JSON.stringify({ config: draft }),
      });
      if (!res.ok) {
        const body = await res.json().catch(() => ({}));
        throw new Error(body?.message || `The server answered ${res.status}.`);
      }
      const data = await res.json();
      const next = normalize(data?.config);
      setDraft(next);
      setSavedJson(JSON.stringify(next));
      setMeta({ updatedAt: data?.updatedAt || new Date().toISOString(), storage: data?.storage || 'none' });
      showToast?.('Home page published. Shoppers see it on their next visit.');
    } catch (err) {
      showToast?.(`Could not save: ${err.message}`);
    } finally {
      setSaving(false);
    }
  };

  const discard = () => setDraft(JSON.parse(savedJson));

  /* ---- draft helpers ---- */
  const value = (id, key) => {
    const own = draft.sections?.[id];
    return own && own[key] !== undefined ? own[key] : HOME_DEFAULTS[id]?.[key];
  };
  const setValue = (id, key, v) =>
    setDraft((d) => ({ ...d, sections: { ...d.sections, [id]: { ...(d.sections[id] || {}), [key]: v } } }));
  const resetSection = (id) =>
    setDraft((d) => {
      const sections = { ...d.sections };
      delete sections[id];
      return { ...d, sections };
    });
  const toggleHidden = (id) =>
    setDraft((d) => ({ ...d, hidden: d.hidden.includes(id) ? d.hidden.filter((x) => x !== id) : [...d.hidden, id] }));
  const move = (id, dir) =>
    setDraft((d) => {
      const order = [...d.order];
      const i = order.indexOf(id);
      const j = i + dir;
      if (i < 0 || j < 0 || j >= order.length) return d;
      [order[i], order[j]] = [order[j], order[i]];
      return { ...d, order };
    });
  const reorder = (from, to) =>
    setDraft((d) => {
      if (from === to) return d;
      const order = d.order.filter((x) => x !== from);
      const at = order.indexOf(to);
      order.splice(at < 0 ? order.length : at, 0, from);
      return { ...d, order };
    });
  const restoreAll = () => {
    if (window.confirm('Put every section back to the built-in content and order? You can still discard before saving.')) {
      setDraft(emptyStudio());
    }
  };

  const customised = Object.keys(draft.sections || {}).filter((k) => Object.keys(draft.sections[k] || {}).length);
  const shownCount = DEFAULT_ORDER.length - draft.hidden.length + 1;
  const section = SECTION_BY_ID[active];

  const tagOptions = useMemo(() => {
    const seen = new Map(BASE_TAGS.map((t) => [t.id, t.label]));
    products.forEach((p) => (p.tags || []).forEach((t) => {
      const id = String(t).trim();
      if (id && !id.startsWith('dept:') && !seen.has(id)) seen.set(id, id);
    }));
    return [...seen.entries()].map(([id, label]) => ({ id, label }));
  }, [products]);

  const ctx = { products, collections, tagOptions, token, showToast, value, setValue };

  if (loading) {
    return (
      <div className="flex items-center justify-center py-32 text-neutral-400 gap-3 text-sm font-bold">
        <Loader2 className="w-5 h-5 animate-spin" /> Opening Home Studio...
      </div>
    );
  }

  return (
    <div className="space-y-6 animate-fadeIn">
      {/* ---------- Title bar ---------- */}
      <div className="relative overflow-hidden rounded-3xl bg-neutral-950 text-white p-6 sm:p-8">
        <div
          aria-hidden="true"
          className="absolute inset-0 opacity-[0.07]"
          style={{
            backgroundImage:
              'radial-gradient(circle at 20px 20px, #fbbf24 1.4px, transparent 1.6px), radial-gradient(circle at 0 0, transparent 13px, #fbbf24 13.5px, transparent 14.5px)',
            backgroundSize: '40px 40px',
          }}
        />
        <div aria-hidden="true" className="absolute -right-24 -top-24 w-72 h-72 rounded-full bg-amber-400/20 blur-3xl" />
        <div className="relative flex flex-col xl:flex-row xl:items-end justify-between gap-6">
          <div className="max-w-2xl">
            <p className="inline-flex items-center gap-2 text-[11px] font-black uppercase tracking-[0.2em] text-amber-400">
              <Wand2 className="w-3.5 h-3.5" /> Home Studio
            </p>
            <h2 className="mt-2 text-2xl sm:text-3xl font-black tracking-tight">Design the home page your shoppers see</h2>
            <p className="mt-2 text-sm text-neutral-400 leading-relaxed">
              Drag sections into order, hide what you do not need, and write your own headings, occasions, weaves and
              promises. Anything you leave empty keeps the built-in DSS content.
            </p>
          </div>
          <div className="flex flex-wrap items-center gap-2.5">
            <StatusPill dirty={dirty} saving={saving} updatedAt={meta.updatedAt} />
            <a
              href="/"
              target="_blank"
              rel="noreferrer"
              className="inline-flex items-center gap-2 px-4 py-2.5 rounded-2xl bg-white/10 hover:bg-white/15 text-xs font-black transition"
            >
              <ExternalLink className="w-4 h-4" /> Storefront
            </a>
            <button
              type="button"
              onClick={discard}
              disabled={!dirty || saving}
              className="inline-flex items-center gap-2 px-4 py-2.5 rounded-2xl bg-white/10 hover:bg-white/15 text-xs font-black transition disabled:opacity-40 disabled:cursor-not-allowed"
            >
              <RotateCcw className="w-4 h-4" /> Discard
            </button>
            <button
              type="button"
              onClick={save}
              disabled={!dirty || saving}
              className="inline-flex items-center gap-2 px-5 py-2.5 rounded-2xl bg-amber-400 hover:bg-amber-300 text-neutral-950 text-xs font-black shadow-lg shadow-amber-500/20 transition disabled:opacity-40 disabled:cursor-not-allowed"
            >
              {saving ? <Loader2 className="w-4 h-4 animate-spin" /> : <Check className="w-4 h-4" />} Save and publish
            </button>
          </div>
        </div>
        <div className="relative mt-6 grid grid-cols-2 lg:grid-cols-4 gap-3">
          <Stat label="Sections shown" value={`${shownCount} of ${DEFAULT_ORDER.length + 1}`} />
          <Stat label="Your own content" value={customised.length ? `${customised.length} section${customised.length > 1 ? 's' : ''}` : 'Built-in only'} />
          <Stat label="Products in catalog" value={products.length} />
          <Stat label="Last published" value={timeAgo(meta.updatedAt) || 'Not yet'} />
        </div>
      </div>

      {loadError && (
        <div className="flex items-center justify-between gap-4 rounded-2xl border border-red-200 bg-red-50 px-5 py-3 text-xs font-bold text-red-700">
          <span>{loadError}</span>
          <button type="button" onClick={load} className="px-3 py-1.5 rounded-xl bg-white border border-red-200 hover:bg-red-100">
            Try again
          </button>
        </div>
      )}
      {meta.storage === 'file' && (
        <div className="flex items-start gap-3 rounded-2xl border border-amber-200 bg-amber-50 px-5 py-3 text-xs text-amber-900">
          <Lock className="w-4 h-4 mt-0.5 shrink-0" />
          <span>
            <b>Saved on this computer only.</b> The database is not connected, so settings are kept in the backend's
            storage folder. Connect the database to publish them for everyone.
          </span>
        </div>
      )}

      {/* ---------- Workspace ---------- */}
      <div className="grid grid-cols-1 lg:grid-cols-[300px_minmax(0,1fr)] 2xl:grid-cols-[300px_minmax(0,1fr)_390px] gap-6 items-start">
        <Outline
          draft={draft}
          active={active}
          setActive={select}
          toggleHidden={toggleHidden}
          move={move}
          reorder={reorder}
          customised={customised}
          restoreAll={restoreAll}
        />

        <div className="min-w-0 space-y-5 scroll-mt-24" ref={editorRef}>
          {section && (
            <SectionEditor
              key={active}
              section={section}
              hidden={draft.hidden.includes(section.id)}
              customised={customised.includes(section.id)}
              toggleHidden={() => toggleHidden(section.id)}
              reset={() => resetSection(section.id)}
              ctx={ctx}
              openPreview={() => setFullPreview(true)}
            />
          )}
        </div>

        <div className="hidden 2xl:block sticky top-24">
          <PhonePreview draft={draft} active={active} onExpand={() => setFullPreview(true)} />
        </div>
      </div>

      {fullPreview && <FullPreview draft={draft} active={active} onClose={() => setFullPreview(false)} />}
    </div>
  );
}

/* =========================================================================
   Title bar bits
========================================================================= */
function Stat({ label, value }) {
  return (
    <div className="rounded-2xl bg-white/[0.06] border border-white/10 px-4 py-3">
      <p className="text-[10px] font-black uppercase tracking-wider text-neutral-400">{label}</p>
      <p className="mt-1 text-base font-black">{value}</p>
    </div>
  );
}

function StatusPill({ dirty, saving, updatedAt }) {
  if (saving) {
    return (
      <span className="inline-flex items-center gap-2 px-3 py-2 rounded-full bg-white/10 text-[11px] font-black">
        <Loader2 className="w-3.5 h-3.5 animate-spin" /> Publishing
      </span>
    );
  }
  if (dirty) {
    return (
      <span className="inline-flex items-center gap-2 px-3 py-2 rounded-full bg-amber-400/15 text-amber-300 text-[11px] font-black">
        <span className="w-2 h-2 rounded-full bg-amber-400 animate-pulse" /> Unsaved changes
      </span>
    );
  }
  return (
    <span className="inline-flex items-center gap-2 px-3 py-2 rounded-full bg-emerald-400/10 text-emerald-300 text-[11px] font-black">
      <span className="w-2 h-2 rounded-full bg-emerald-400" /> {updatedAt ? 'Published' : 'Built-in content'}
    </span>
  );
}

/* =========================================================================
   Outline: order, show and hide
========================================================================= */
function Outline({ draft, active, setActive, toggleHidden, move, reorder, customised, restoreAll }) {
  const [dragId, setDragId] = useState(null);
  const [overId, setOverId] = useState(null);

  return (
    <aside className="lg:sticky lg:top-24 bg-white rounded-3xl border border-neutral-200 shadow-sm overflow-hidden">
      <div className="px-5 pt-5 pb-3 flex items-center justify-between">
        <div>
          <h3 className="text-sm font-black text-neutral-900 flex items-center gap-2">
            <Layers className="w-4 h-4 text-amber-500" /> Page outline
          </h3>
          <p className="text-[11px] text-neutral-400 mt-0.5">Drag to reorder. The eye shows or hides.</p>
        </div>
      </div>

      <ol className="px-3 pb-3 space-y-1 max-h-[calc(100vh-260px)] overflow-y-auto">
        <OutlineRow
          index={0}
          section={SECTION_BY_ID.hero}
          active={active === 'hero'}
          onSelect={() => setActive('hero')}
          customised={customised.includes('hero')}
          fixed
        />
        {draft.order.map((id, i) => {
          const s = SECTION_BY_ID[id];
          if (!s) return null;
          return (
            <OutlineRow
              key={id}
              index={i + 1}
              section={s}
              active={active === id}
              hidden={draft.hidden.includes(id)}
              customised={customised.includes(id)}
              onSelect={() => setActive(id)}
              onToggle={() => toggleHidden(id)}
              onUp={i > 0 ? () => move(id, -1) : null}
              onDown={i < draft.order.length - 1 ? () => move(id, 1) : null}
              dragging={dragId === id}
              over={overId === id && dragId && dragId !== id}
              dragProps={{
                draggable: true,
                onDragStart: (e) => {
                  setDragId(id);
                  e.dataTransfer.effectAllowed = 'move';
                  e.dataTransfer.setData('text/plain', id);
                },
                onDragOver: (e) => {
                  e.preventDefault();
                  if (overId !== id) setOverId(id);
                },
                onDrop: (e) => {
                  e.preventDefault();
                  const from = e.dataTransfer.getData('text/plain') || dragId;
                  if (from) reorder(from, id);
                  setDragId(null);
                  setOverId(null);
                },
                onDragEnd: () => {
                  setDragId(null);
                  setOverId(null);
                },
              }}
            />
          );
        })}
      </ol>

      <div className="border-t border-neutral-100 px-5 py-3 flex items-center justify-between">
        <span className="text-[11px] text-neutral-400">
          <span className="inline-block w-1.5 h-1.5 rounded-full bg-amber-400 mr-1.5 align-middle" /> your own content
        </span>
        <button type="button" onClick={restoreAll} className="text-[11px] font-black text-neutral-500 hover:text-red-600 inline-flex items-center gap-1">
          <RotateCcw className="w-3 h-3" /> Restore all
        </button>
      </div>
    </aside>
  );
}

function OutlineRow({ index, section, active, hidden, customised, fixed, onSelect, onToggle, onUp, onDown, dragging, over, dragProps = {} }) {
  return (
    <li
      {...dragProps}
      className={`group relative flex items-center gap-2 rounded-2xl pl-1.5 pr-2 py-2 transition-all ${
        active ? 'bg-neutral-950 text-white shadow-md' : 'hover:bg-neutral-50 text-neutral-800'
      } ${dragging ? 'opacity-40' : ''} ${over ? 'ring-2 ring-amber-400 ring-offset-2' : ''}`}
    >
      <span className={`w-5 flex justify-center ${fixed ? '' : 'cursor-grab active:cursor-grabbing'} ${active ? 'text-neutral-500' : 'text-neutral-300'}`}>
        {fixed ? <Lock className="w-3.5 h-3.5" /> : <GripVertical className="w-4 h-4" />}
      </span>
      <button type="button" onClick={onSelect} className="flex-1 min-w-0 text-left flex items-center gap-2.5">
        <span
          className={`shrink-0 w-7 h-7 rounded-xl grid place-items-center text-[10px] font-black ${
            active ? 'bg-amber-400 text-neutral-950' : hidden ? 'bg-neutral-100 text-neutral-300' : 'bg-neutral-100 text-neutral-500'
          }`}
        >
          {String(index + 1).padStart(2, '0')}
        </span>
        <span className="min-w-0">
          <span className={`block text-xs font-black truncate ${hidden ? 'line-through decoration-2 opacity-50' : ''}`}>
            {section.label}
            {customised && <span className="inline-block w-1.5 h-1.5 rounded-full bg-amber-400 ml-1.5 align-middle" />}
          </span>
          <span className={`block text-[10px] truncate ${active ? 'text-neutral-400' : 'text-neutral-400'}`}>
            {fixed ? 'Always first' : hidden ? 'Hidden from shoppers' : section.blurb}
          </span>
        </span>
      </button>
      {!fixed && (
        <span className="flex items-center gap-0.5">
          <span className="flex lg:hidden lg:group-hover:flex items-center">
            <IconBtn label="Move up" onClick={onUp} active={active}>
              <ArrowUp className="w-3.5 h-3.5" />
            </IconBtn>
            <IconBtn label="Move down" onClick={onDown} active={active}>
              <ArrowDown className="w-3.5 h-3.5" />
            </IconBtn>
          </span>
          <IconBtn label={hidden ? 'Show section' : 'Hide section'} onClick={onToggle} active={active}>
            {hidden ? <EyeOff className="w-3.5 h-3.5" /> : <Eye className="w-3.5 h-3.5" />}
          </IconBtn>
        </span>
      )}
    </li>
  );
}

function IconBtn({ label, onClick, children, active }) {
  return (
    <button
      type="button"
      aria-label={label}
      title={label}
      onClick={onClick || undefined}
      disabled={!onClick}
      className={`w-7 h-7 grid place-items-center rounded-lg transition disabled:opacity-25 disabled:cursor-not-allowed ${
        active ? 'hover:bg-white/15 text-neutral-300' : 'hover:bg-neutral-200/70 text-neutral-500'
      }`}
    >
      {children}
    </button>
  );
}

/* =========================================================================
   Section editor
========================================================================= */
function SectionEditor({ section, hidden, customised, toggleHidden, reset, ctx, openPreview }) {
  const { value, setValue } = ctx;
  const id = section.id;

  return (
    <>
      <div className="bg-white rounded-3xl border border-neutral-200 shadow-sm p-6 sm:p-7">
        <div className="flex flex-col sm:flex-row sm:items-start justify-between gap-4">
          <div className="min-w-0">
            <p className="text-[10px] font-black uppercase tracking-[0.18em] text-amber-600">Editing section</p>
            <h3 className="mt-1 text-xl font-black text-neutral-900 tracking-tight">{section.label}</h3>
            <p className="mt-1 text-xs text-neutral-500 leading-relaxed">{section.blurb}</p>
          </div>
          <div className="flex items-center gap-2 shrink-0">
            <button
              type="button"
              onClick={openPreview}
              className="2xl:hidden inline-flex items-center gap-1.5 px-3.5 py-2 rounded-2xl border border-neutral-200 text-xs font-black text-neutral-700 hover:bg-neutral-50"
            >
              <Eye className="w-3.5 h-3.5" /> Preview
            </button>
            {customised && (
              <button
                type="button"
                onClick={reset}
                className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-2xl border border-neutral-200 text-xs font-black text-neutral-700 hover:bg-neutral-50"
              >
                <RotateCcw className="w-3.5 h-3.5" /> Use built-in
              </button>
            )}
            {!section.fixed && <Switch on={!hidden} onChange={toggleHidden} label={hidden ? 'Hidden' : 'Shown'} />}
          </div>
        </div>
        {hidden && (
          <p className="mt-4 rounded-2xl bg-neutral-100 px-4 py-2.5 text-xs font-bold text-neutral-500 flex items-center gap-2">
            <EyeOff className="w-3.5 h-3.5" /> Shoppers will not see this section. Your edits are kept.
          </p>
        )}
        {section.note && (
          <p className="mt-4 rounded-2xl bg-amber-50 border border-amber-100 px-4 py-2.5 text-xs text-amber-900">{section.note}</p>
        )}
      </div>

      {section.fields.length > 0 && (
        <Card title="Text" icon={Sparkles} hint="Leave a box empty to keep the built-in words, shown in grey.">
          {section.fields.some((f) => ['kicker', 'title', 'script'].includes(f.key)) && (
            <HeadingPreview kicker={value(id, 'kicker')} title={value(id, 'title')} script={value(id, 'script')} />
          )}
          <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
            {section.fields.map((f) => (
              <div key={f.key} className={f.type === 'textarea' || f.type === 'image' ? 'md:col-span-2' : ''}>
                <Field field={f} sectionId={id} value={ownValue(ctx, id, f.key)} fallback={HOME_DEFAULTS[id]?.[f.key]} onChange={(v) => setValue(id, f.key, v)} ctx={ctx} />
              </div>
            ))}
          </div>
        </Card>
      )}

      {section.source && <SourceEditor section={section} ctx={ctx} />}

      {section.list && <ListEditor section={section} ctx={ctx} />}
    </>
  );
}

/* what the admin typed for this section (undefined when untouched) */
function ownValue(ctx, id, key) {
  const v = ctx.value(id, key);
  return v === HOME_DEFAULTS[id]?.[key] ? undefined : v;
}

function HeadingPreview({ kicker, title, script }) {
  return (
    <div className="mb-5 rounded-2xl bg-[#fbf7ef] border border-[#eadfca] px-5 py-4">
      <p className="text-[10px] font-black uppercase tracking-[0.2em] text-[#a3772c]">{kicker}</p>
      <p className="mt-1 text-2xl text-neutral-900" style={{ fontFamily: "'Cormorant Garamond', 'Playfair Display', Georgia, serif", fontWeight: 600 }}>
        {title}{' '}
        <span className="text-[#9b1c2c]" style={{ fontFamily: "'Allura', cursive", fontWeight: 400, fontSize: '1.25em' }}>
          {script}
        </span>
      </p>
    </div>
  );
}

function Card({ title, icon: Icon, hint, right, children }) {
  return (
    <section className="bg-white rounded-3xl border border-neutral-200 shadow-sm p-6 sm:p-7">
      <div className="flex items-start justify-between gap-3 pb-4 mb-5 border-b border-neutral-100">
        <div>
          <h4 className="text-sm font-black uppercase tracking-wider text-neutral-900 flex items-center gap-2">
            {Icon && <Icon className="w-4 h-4 text-amber-500" />} {title}
          </h4>
          {hint && <p className="mt-1 text-xs text-neutral-500">{hint}</p>}
        </div>
        {right}
      </div>
      {children}
    </section>
  );
}

function Switch({ on, onChange, label }) {
  return (
    <button
      type="button"
      role="switch"
      aria-checked={on}
      onClick={onChange}
      className={`inline-flex items-center gap-2.5 pl-1.5 pr-3.5 py-1.5 rounded-2xl text-xs font-black transition ${
        on ? 'bg-emerald-50 text-emerald-700 border border-emerald-200' : 'bg-neutral-100 text-neutral-500 border border-neutral-200'
      }`}
    >
      <span className={`relative w-9 h-5 rounded-full transition ${on ? 'bg-emerald-500' : 'bg-neutral-300'}`}>
        <span className={`absolute top-0.5 w-4 h-4 rounded-full bg-white shadow transition-all ${on ? 'left-[18px]' : 'left-0.5'}`} />
      </span>
      {label}
    </button>
  );
}

/* =========================================================================
   Fields
========================================================================= */
const inputCls =
  'w-full px-4 py-2.5 text-sm border border-neutral-300 rounded-2xl outline-hidden focus:border-black focus:ring-4 focus:ring-black/5 transition bg-white placeholder:text-neutral-400';

function Label({ field, length }) {
  return (
    <div className="flex items-end justify-between mb-1.5">
      <label className="text-xs font-bold text-neutral-700">{field.label}</label>
      {field.max && length !== undefined && (
        <span className={`text-[10px] font-bold tabular-nums ${length > field.max ? 'text-red-500' : 'text-neutral-300'}`}>
          {length}/{field.max}
        </span>
      )}
    </div>
  );
}

function Field({ field, value, fallback, onChange, ctx }) {
  const hint = field.hint && <p className="mt-1.5 text-[11px] text-neutral-400">{field.hint}</p>;
  switch (field.type) {
    case 'text':
      return (
        <div>
          <Label field={field} length={(value ?? '').length} />
          <input className={inputCls} value={value ?? ''} placeholder={fallback || ''} maxLength={(field.max || 200) + 40} onChange={(e) => onChange(e.target.value)} />
          {hint}
        </div>
      );
    case 'textarea':
      return (
        <div>
          <Label field={field} length={(value ?? '').length} />
          <textarea className={`${inputCls} min-h-[92px] leading-relaxed`} value={value ?? ''} placeholder={fallback || ''} maxLength={(field.max || 400) + 80} onChange={(e) => onChange(e.target.value)} />
          {hint}
        </div>
      );
    case 'image':
      return (
        <div>
          <Label field={field} />
          <ImageField value={value ?? fallback ?? ''} onChange={onChange} ctx={ctx} />
          {hint}
        </div>
      );
    case 'link':
      return (
        <div>
          <Label field={field} />
          <LinkField value={value ?? fallback} onChange={onChange} ctx={ctx} />
        </div>
      );
    case 'months':
      return (
        <div>
          <Label field={field} />
          <div className="grid grid-cols-6 gap-1.5">
            {MONTHS.map((m, i) => {
              const list = Array.isArray(value ?? fallback) ? value ?? fallback : [];
              const on = list.includes(i);
              return (
                <button
                  type="button"
                  key={m}
                  onClick={() => onChange(on ? list.filter((x) => x !== i) : [...list, i].sort((a, b) => a - b))}
                  className={`py-1.5 rounded-xl text-[11px] font-black border transition ${on ? 'bg-neutral-950 text-amber-300 border-neutral-950' : 'bg-white border-neutral-200 text-neutral-500 hover:border-neutral-400'}`}
                >
                  {m}
                </button>
              );
            })}
          </div>
        </div>
      );
    case 'icon':
      return (
        <div>
          <Label field={field} />
          <div className="flex flex-wrap gap-1.5">
            {PROMISE_ICONS.map((name) => {
              const Icon = ICONS[name] || Sparkles;
              const on = (value ?? fallback) === name;
              return (
                <button
                  type="button"
                  key={name}
                  aria-label={name}
                  title={name}
                  onClick={() => onChange(name)}
                  className={`w-10 h-10 grid place-items-center rounded-2xl border transition ${on ? 'bg-neutral-950 text-amber-300 border-neutral-950 shadow' : 'bg-white border-neutral-200 text-neutral-500 hover:border-neutral-400'}`}
                >
                  <Icon className="w-4 h-4" />
                </button>
              );
            })}
          </div>
        </div>
      );
    case 'dept': {
      const d = DEPARTMENTS.find((x) => x.id === (value ?? fallback));
      return (
        <div>
          <Label field={field} />
          <div className="px-4 py-2.5 rounded-2xl bg-neutral-100 text-sm font-black text-neutral-700">{d?.name || value || fallback}</div>
        </div>
      );
    }
    default:
      return null;
  }
}

/* ---------- Image picker ---------- */
function ImageField({ value, onChange, ctx }) {
  const [uploading, setUploading] = useState(false);
  const [library, setLibrary] = useState(false);
  const [urlMode, setUrlMode] = useState(false);
  const fileRef = useRef(null);

  const upload = async (file) => {
    if (!file) return;
    setUploading(true);
    try {
      const fd = await buildUploadForm(file, 'banners');
      const res = await fetch(`${API_BASE}/admin/upload`, { method: 'POST', headers: { Authorization: `Bearer ${ctx.token}` }, body: fd });
      const data = await res.json().catch(() => ({}));
      if (!res.ok || !data.url) throw new Error(data?.message || 'Upload failed');
      onChange(data.url);
      ctx.showToast?.('Photo uploaded.');
    } catch (err) {
      ctx.showToast?.(`Upload failed: ${err.message}`);
    } finally {
      setUploading(false);
    }
  };

  return (
    <div
      className="flex flex-col sm:flex-row gap-4 p-3 rounded-3xl border border-dashed border-neutral-300 bg-neutral-50/60"
      onDragOver={(e) => e.preventDefault()}
      onDrop={(e) => {
        e.preventDefault();
        upload(e.dataTransfer.files?.[0]);
      }}
    >
      <div className="relative w-full sm:w-32 aspect-[4/5] shrink-0 overflow-hidden bg-white border border-neutral-200" style={{ borderRadius: '999px 999px 18px 18px' }}>
        {value ? (
          <img loading="lazy" decoding="async" src={value} alt="" className="w-full h-full object-cover" />
        ) : (
          <div className="w-full h-full grid place-items-center text-neutral-300">
            <ImagePlus className="w-7 h-7" />
          </div>
        )}
        {uploading && (
          <div className="absolute inset-0 grid place-items-center bg-white/70">
            <Loader2 className="w-6 h-6 animate-spin text-neutral-700" />
          </div>
        )}
      </div>
      <div className="flex-1 min-w-0 flex flex-col justify-center gap-2.5">
        <div className="flex flex-wrap gap-2">
          <button type="button" onClick={() => fileRef.current?.click()} className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-2xl bg-neutral-950 text-white text-xs font-black hover:bg-neutral-800">
            <Upload className="w-3.5 h-3.5" /> Upload
          </button>
          <button type="button" onClick={() => setLibrary(true)} className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-2xl border border-neutral-300 bg-white text-xs font-black text-neutral-800 hover:border-neutral-500">
            <Images className="w-3.5 h-3.5" /> Library
          </button>
          <button type="button" onClick={() => setUrlMode((v) => !v)} className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-2xl border border-neutral-300 bg-white text-xs font-black text-neutral-800 hover:border-neutral-500">
            <Link2 className="w-3.5 h-3.5" /> Link
          </button>
          {value && (
            <button type="button" onClick={() => onChange('')} className="inline-flex items-center gap-1.5 px-3 py-2 rounded-2xl text-xs font-black text-neutral-400 hover:text-red-600">
              <Trash2 className="w-3.5 h-3.5" /> Remove
            </button>
          )}
        </div>
        {urlMode && <input className={inputCls} placeholder="https://..." value={value} onChange={(e) => onChange(e.target.value.trim())} />}
        <p className="text-[11px] text-neutral-400">Drop a photo here, or pick one already in the store. JPG, PNG or WebP under 5 MB.</p>
        <input ref={fileRef} type="file" accept="image/jpeg,image/png,image/webp,image/avif" className="hidden" onChange={(e) => upload(e.target.files?.[0])} />
      </div>
      {library && (
        <LibraryModal
          products={ctx.products}
          current={value}
          onPick={(url) => {
            onChange(url);
            setLibrary(false);
          }}
          onClose={() => setLibrary(false)}
        />
      )}
    </div>
  );
}

function LibraryModal({ products, current, onPick, onClose }) {
  const [tab, setTab] = useState('store');
  const [q, setQ] = useState('');
  const productImages = useMemo(() => {
    const out = [];
    const seen = new Set();
    products.forEach((p) =>
      (p.images || []).forEach((src, i) => {
        if (src && !seen.has(src)) {
          seen.add(src);
          out.push({ src, label: `${p.title}${i ? ` (${i + 1})` : ''}` });
        }
      })
    );
    return out;
  }, [products]);
  const items = tab === 'store'
    ? BUILT_IN_IMAGES.map((src) => ({ src, label: src.split('/').pop().replace('.webp', '').replace(/-/g, ' ') }))
    : productImages;
  const shown = items.filter((x) => !q || x.label.toLowerCase().includes(q.toLowerCase()));

  useEffect(() => {
    const onKey = (e) => e.key === 'Escape' && onClose();
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [onClose]);

  return (
    <div className="fixed inset-0 z-[90] flex items-center justify-center p-4 bg-neutral-950/60 backdrop-blur-sm" onClick={onClose}>
      <div className="w-full max-w-4xl max-h-[86vh] bg-white rounded-3xl shadow-2xl flex flex-col overflow-hidden" onClick={(e) => e.stopPropagation()} role="dialog" aria-label="Photo library">
        <div className="flex items-center justify-between gap-4 px-6 py-4 border-b border-neutral-100">
          <div className="flex items-center gap-1 p-1 rounded-2xl bg-neutral-100">
            {[
              ['store', 'Section photos'],
              ['products', `Product photos (${productImages.length})`],
            ].map(([id, label]) => (
              <button type="button" key={id} onClick={() => setTab(id)} className={`px-4 py-2 rounded-xl text-xs font-black transition ${tab === id ? 'bg-white shadow text-neutral-900' : 'text-neutral-500'}`}>
                {label}
              </button>
            ))}
          </div>
          <div className="flex items-center gap-2">
            <div className="relative">
              <Search className="w-4 h-4 absolute left-3 top-1/2 -translate-y-1/2 text-neutral-400" />
              <input className="pl-9 pr-3 py-2 text-xs border border-neutral-200 rounded-2xl outline-hidden focus:border-black w-48" placeholder="Search" value={q} onChange={(e) => setQ(e.target.value)} />
            </div>
            <button type="button" onClick={onClose} aria-label="Close" className="w-9 h-9 grid place-items-center rounded-2xl hover:bg-neutral-100">
              <X className="w-4 h-4" />
            </button>
          </div>
        </div>
        <div className="p-6 overflow-y-auto grid grid-cols-3 sm:grid-cols-4 md:grid-cols-5 gap-3">
          {shown.map((it) => (
            <button
              type="button"
              key={it.src}
              onClick={() => onPick(it.src)}
              className={`group text-left rounded-2xl overflow-hidden border-2 transition ${current === it.src ? 'border-amber-400' : 'border-transparent hover:border-neutral-300'}`}
            >
              <div className="aspect-[4/5] bg-neutral-100 overflow-hidden">
                <img src={it.src} alt="" loading="lazy" className="w-full h-full object-cover transition duration-500 group-hover:scale-105" />
              </div>
              <p className="px-2 py-1.5 text-[10px] font-bold text-neutral-600 truncate capitalize">{it.label}</p>
            </button>
          ))}
          {shown.length === 0 && <p className="col-span-full py-16 text-center text-sm text-neutral-400">No photos match.</p>}
        </div>
      </div>
    </div>
  );
}

/* ---------- Link picker ---------- */
function LinkField({ value, onChange, ctx }) {
  const v = value && value.type ? value : { type: 'collection', value: 'all' };
  const options = useMemo(() => {
    if (v.type === 'collection') {
      return [
        { value: 'all', label: 'All products' },
        ...DEPARTMENTS.map((d) => ({ value: `group-${d.id}`, label: `All ${d.name}` })),
        { value: 'group-festive', label: 'All festive' },
        ...ctx.collections.map((c) => ({ value: c.slug, label: c.name })),
      ];
    }
    if (v.type === 'department') return DEPARTMENTS.map((d) => ({ value: d.id, label: d.name }));
    if (v.type === 'product') return ctx.products.map((p) => ({ value: p.handle, label: p.title }));
    return PAGES;
  }, [v.type, ctx.collections, ctx.products]);
  const known = options.some((o) => o.value === v.value);

  return (
    <div className="grid grid-cols-[130px_minmax(0,1fr)] gap-2">
      <select
        className={inputCls}
        value={v.type}
        onChange={(e) => {
          const type = e.target.value;
          const first = type === 'collection' ? 'all' : type === 'department' ? DEPARTMENTS[0].id : type === 'product' ? ctx.products[0]?.handle || '' : 'home';
          onChange({ type, value: first });
        }}
      >
        <option value="collection">Category</option>
        <option value="department">Department</option>
        <option value="product">Product</option>
        <option value="page">Page</option>
      </select>
      <select className={inputCls} value={v.value || ''} onChange={(e) => onChange({ type: v.type, value: e.target.value })}>
        {!known && v.value && <option value={v.value}>{v.value} (not in catalog)</option>}
        {options.map((o) => (
          <option key={o.value} value={o.value}>
            {o.label}
          </option>
        ))}
      </select>
    </div>
  );
}

/* =========================================================================
   Product source
========================================================================= */
function SourceEditor({ section, ctx }) {
  const id = section.id;
  const src = { ...HOME_DEFAULTS[id].source, ...(ctx.value(id, 'source') || {}) };
  const set = (patch) => ctx.setValue(id, 'source', { ...src, ...patch });
  const picked = useMemo(() => pickProducts(src, ctx.products, ctx.collections), [src, ctx.products, ctx.collections]);
  const tagCount = (t) => ctx.products.filter((p) => (p.tags || []).includes(t)).length;
  const fellBack = (src.mode === 'tag' || src.mode === 'category') && picked.length > 0 &&
    !picked.some((p) => (src.mode === 'tag' ? (p.tags || []).includes(src.tag) : p.category === src.category));

  return (
    <Card title={section.source.label} icon={Store} hint="Choose how this section fills itself. It updates as you add products.">
      <div className="grid grid-cols-2 gap-2">
        {section.source.modes.map((m) => {
          const on = src.mode === m;
          return (
            <button
              type="button"
              key={m}
              onClick={() => set({ mode: m })}
              className={`text-left p-3.5 rounded-2xl border-2 transition ${on ? 'border-neutral-950 bg-neutral-950 text-white shadow-md' : 'border-neutral-200 hover:border-neutral-400 bg-white'}`}
            >
              <span className="block text-xs font-black">{SOURCE_MODES[m].label}</span>
              <span className={`block mt-1 text-[10px] leading-snug ${on ? 'text-neutral-400' : 'text-neutral-400'}`}>{SOURCE_MODES[m].hint}</span>
            </button>
          );
        })}
      </div>

      <div className="mt-5 space-y-4">
        {src.mode === 'tag' && (
          <div>
            <p className="text-xs font-bold text-neutral-700 mb-2">Tag</p>
            <div className="flex flex-wrap gap-2">
              {ctx.tagOptions.map((t) => (
                <button
                  type="button"
                  key={t.id}
                  onClick={() => set({ tag: t.id })}
                  className={`inline-flex items-center gap-2 px-3.5 py-2 rounded-2xl text-xs font-black border transition ${src.tag === t.id ? 'bg-amber-400 border-amber-400 text-neutral-950' : 'bg-white border-neutral-200 text-neutral-600 hover:border-neutral-400'}`}
                >
                  {t.label}
                  <span className={`px-1.5 rounded-md text-[10px] ${src.tag === t.id ? 'bg-neutral-950/10' : 'bg-neutral-100'}`}>{tagCount(t.id)}</span>
                </button>
              ))}
            </div>
            <p className="mt-2 text-[11px] text-neutral-400">Tick these tags on any product under Products, Storefront Section Tags.</p>
          </div>
        )}
        {src.mode === 'category' && (
          <div className="max-w-sm">
            <p className="text-xs font-bold text-neutral-700 mb-2">Category</p>
            <select className={inputCls} value={src.category || ''} onChange={(e) => set({ category: e.target.value })}>
              <option value="">Choose a category</option>
              {ctx.collections.map((c) => (
                <option key={c.slug} value={c.slug}>
                  {c.name}
                </option>
              ))}
            </select>
          </div>
        )}
        {src.mode === 'manual' && <ProductPicker ids={src.productIds || []} onChange={(productIds) => set({ productIds })} products={ctx.products} />}
        {src.mode !== 'manual' && (
          <div className="max-w-sm">
            <div className="flex items-center justify-between mb-2">
              <p className="text-xs font-bold text-neutral-700">How many</p>
              <span className="text-xs font-black tabular-nums">{src.limit}</span>
            </div>
            <input type="range" min={3} max={id === 'trending' ? 16 : 20} value={src.limit} onChange={(e) => set({ limit: Number(e.target.value) })} className="w-full accent-neutral-950" />
          </div>
        )}
      </div>

      <div className="mt-6 pt-5 border-t border-neutral-100">
        <div className="flex items-center justify-between mb-3">
          <p className="text-xs font-black text-neutral-900">Shoppers will see {picked.length} piece{picked.length === 1 ? '' : 's'}</p>
          {fellBack && <span className="text-[10px] font-black px-2 py-1 rounded-lg bg-amber-50 text-amber-700">Nothing matches yet, showing newest</span>}
        </div>
        <div className="flex gap-2.5 overflow-x-auto pb-2">
          {picked.map((p) => (
            <div key={p.id} className="w-20 shrink-0">
              <div className="aspect-[4/5] rounded-2xl overflow-hidden bg-neutral-100 border border-neutral-200">
                {p.images?.[0] && <img src={p.images[0]} alt="" className="w-full h-full object-cover" loading="lazy" />}
              </div>
              <p className="mt-1 text-[10px] font-bold text-neutral-600 truncate">{p.title}</p>
            </div>
          ))}
          {picked.length === 0 && <p className="text-xs text-neutral-400 py-6">Add products to the catalog to fill this section.</p>}
        </div>
      </div>
    </Card>
  );
}

function ProductPicker({ ids, onChange, products }) {
  const [q, setQ] = useState('');
  const byId = useMemo(() => new Map(products.map((p) => [String(p.id), p])), [products]);
  const chosen = ids.map((id) => byId.get(String(id))).filter(Boolean);
  const results = products
    .filter((p) => !ids.map(String).includes(String(p.id)))
    .filter((p) => !q || `${p.title} ${p.category} ${(p.tags || []).join(' ')}`.toLowerCase().includes(q.toLowerCase()))
    .slice(0, 30);
  const moveAt = (i, dir) => {
    const next = [...ids];
    const j = i + dir;
    if (j < 0 || j >= next.length) return;
    [next[i], next[j]] = [next[j], next[i]];
    onChange(next);
  };

  return (
    <div className="grid grid-cols-1 gap-4">
      <div className="rounded-2xl border border-neutral-200 p-3 order-2">
        <div className="relative mb-3">
          <Search className="w-4 h-4 absolute left-3 top-1/2 -translate-y-1/2 text-neutral-400" />
          <input className={`${inputCls} pl-9`} placeholder="Search by name, category or tag" value={q} onChange={(e) => setQ(e.target.value)} />
        </div>
        <div className="max-h-72 overflow-y-auto grid grid-cols-1 sm:grid-cols-2 gap-1">
          {results.map((p) => (
            <button type="button" key={p.id} onClick={() => onChange([...ids, p.id])} className="w-full flex items-center gap-3 p-1.5 rounded-xl hover:bg-neutral-50 text-left group">
              <img src={p.images?.[0]} alt="" className="w-10 h-12 rounded-lg object-cover bg-neutral-100" loading="lazy" />
              <span className="flex-1 min-w-0">
                <span className="block text-xs font-black text-neutral-900 truncate">{p.title}</span>
                <span className="block text-[10px] text-neutral-400 truncate">
                  {p.category} · ₹{Number(p.price || 0).toLocaleString('en-IN')}
                </span>
              </span>
              <Plus className="w-4 h-4 text-neutral-300 group-hover:text-neutral-900" />
            </button>
          ))}
          {results.length === 0 && <p className="text-xs text-neutral-400 text-center py-8">No more products match.</p>}
        </div>
      </div>
      <div className="rounded-2xl border-2 border-dashed border-neutral-200 p-3 order-1">
        <p className="text-xs font-black text-neutral-900 mb-2 px-1">In this order ({chosen.length})</p>
        <div className="max-h-[332px] overflow-y-auto space-y-1">
          {chosen.map((p, i) => (
            <div key={p.id} className="flex items-center gap-2 p-1.5 rounded-xl bg-neutral-50">
              <span className="w-5 text-center text-[10px] font-black text-neutral-400">{i + 1}</span>
              <img loading="lazy" decoding="async" src={p.images?.[0]} alt="" className="w-9 h-11 rounded-lg object-cover bg-neutral-100" />
              <span className="flex-1 min-w-0 text-xs font-black text-neutral-900 truncate">{p.title}</span>
              <IconBtn label="Move up" onClick={i > 0 ? () => moveAt(i, -1) : null}>
                <ArrowUp className="w-3.5 h-3.5" />
              </IconBtn>
              <IconBtn label="Move down" onClick={i < chosen.length - 1 ? () => moveAt(i, 1) : null}>
                <ArrowDown className="w-3.5 h-3.5" />
              </IconBtn>
              <IconBtn label="Remove" onClick={() => onChange(ids.filter((x) => String(x) !== String(p.id)))}>
                <X className="w-3.5 h-3.5" />
              </IconBtn>
            </div>
          ))}
          {chosen.length === 0 && <p className="text-xs text-neutral-400 text-center py-10">Pick pieces from the left.</p>}
        </div>
      </div>
    </div>
  );
}

/* =========================================================================
   Repeating items (occasions, weaves, promises, ...)
========================================================================= */
function ListEditor({ section, ctx }) {
  const id = section.id;
  const L = section.list;
  const items = ctx.value(id, L.key) || [];
  const [open, setOpen] = useState(null);
  const setItems = (next) => ctx.setValue(id, L.key, next);
  const update = (i, key, v) => setItems(items.map((it, j) => (j === i ? { ...it, [key]: v } : it)));
  const moveItem = (i, dir) => {
    const j = i + dir;
    if (j < 0 || j >= items.length) return;
    const next = [...items];
    [next[i], next[j]] = [next[j], next[i]];
    setItems(next);
    setOpen(j);
  };
  const canAdd = !L.fixedCount && items.length < (L.max || 12);
  const canRemove = !L.fixedCount && items.length > (L.min ?? 0);

  return (
    <Card
      title={L.label}
      icon={Layers}
      hint={L.fixedCount ? 'One card for each department.' : `${items.length} of up to ${L.max}. Drag the arrows to change the order.`}
      right={
        canAdd && (
          <button
            type="button"
            onClick={() => {
              setItems([...items, { id: uid(), ...clone(L.blank) }]);
              setOpen(items.length);
            }}
            className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-2xl bg-neutral-950 text-white text-xs font-black hover:bg-neutral-800 shrink-0"
          >
            <Plus className="w-3.5 h-3.5" /> Add
          </button>
        )
      }
    >
      <div className="space-y-2.5">
        {items.map((it, i) => {
          const isOpen = open === i;
          const title = it[L.itemName] || it.name || it.title || `Item ${i + 1}`;
          const thumb = it.image;
          const Icon = it.icon ? ICONS[it.icon] : null;
          return (
            <div key={it.id || i} className={`rounded-2xl border transition ${isOpen ? 'border-neutral-900 shadow-md' : 'border-neutral-200 hover:border-neutral-300'}`}>
              <div className="flex items-center gap-3 p-2.5">
                <button type="button" onClick={() => setOpen(isOpen ? null : i)} className="flex-1 min-w-0 flex items-center gap-3 text-left">
                  {L.fields.some((f) => f.type === 'image') ? (
                    <span className="w-11 h-12 shrink-0 overflow-hidden bg-neutral-100 border border-neutral-200" style={{ borderRadius: '999px 999px 8px 8px' }}>
                      {thumb && <img loading="lazy" decoding="async" src={thumb} alt="" className="w-full h-full object-cover" />}
                    </span>
                  ) : Icon ? (
                    <span className="w-10 h-10 shrink-0 rounded-2xl bg-neutral-950 text-amber-300 grid place-items-center">
                      <Icon className="w-4 h-4" />
                    </span>
                  ) : (
                    <span className="w-8 h-8 shrink-0 rounded-xl bg-neutral-100 text-neutral-500 grid place-items-center text-[10px] font-black">{String(i + 1).padStart(2, '0')}</span>
                  )}
                  <span className="min-w-0">
                    <span className="block text-sm font-black text-neutral-900 truncate">{title}</span>
                    <span className="block text-[11px] text-neutral-400 truncate">{it.line || it.from || it.text || it.note || it.a || ''}</span>
                  </span>
                </button>
                <span className="flex items-center">
                  <IconBtn label="Move up" onClick={i > 0 ? () => moveItem(i, -1) : null}>
                    <ArrowUp className="w-3.5 h-3.5" />
                  </IconBtn>
                  <IconBtn label="Move down" onClick={i < items.length - 1 ? () => moveItem(i, 1) : null}>
                    <ArrowDown className="w-3.5 h-3.5" />
                  </IconBtn>
                  {canAdd && (
                    <IconBtn label="Duplicate" onClick={() => setItems([...items.slice(0, i + 1), { ...clone(it), id: uid() }, ...items.slice(i + 1)])}>
                      <Copy className="w-3.5 h-3.5" />
                    </IconBtn>
                  )}
                  {canRemove && (
                    <IconBtn
                      label="Delete"
                      onClick={() => {
                        if (window.confirm(`Remove "${title}"?`)) {
                          setItems(items.filter((_, j) => j !== i));
                          setOpen(null);
                        }
                      }}
                    >
                      <Trash2 className="w-3.5 h-3.5" />
                    </IconBtn>
                  )}
                  <IconBtn label={isOpen ? 'Collapse' : 'Edit'} onClick={() => setOpen(isOpen ? null : i)}>
                    <ChevronDown className={`w-4 h-4 transition ${isOpen ? 'rotate-180' : ''}`} />
                  </IconBtn>
                </span>
              </div>
              {isOpen && (
                <div className="px-4 pb-4 pt-2 border-t border-neutral-100 grid grid-cols-1 md:grid-cols-2 gap-4">
                  {L.fields.map((f) => (
                    <div key={f.key} className={['textarea', 'image', 'link', 'months', 'icon'].includes(f.type) ? 'md:col-span-2' : ''}>
                      <Field field={f} value={it[f.key]} fallback={undefined} onChange={(v) => update(i, f.key, v)} ctx={ctx} />
                    </div>
                  ))}
                </div>
              )}
            </div>
          );
        })}
        {items.length === 0 && <p className="text-xs text-neutral-400 text-center py-8">Nothing here yet. The section is skipped until you add one.</p>}
      </div>
    </Card>
  );
}

/* =========================================================================
   Live preview
========================================================================= */
function usePreviewBridge(draft, active) {
  const frame = useRef(null);
  const ready = useRef(false);
  const post = useCallback((msg) => {
    const w = frame.current?.contentWindow;
    if (w && ready.current) w.postMessage({ source: STUDIO_MSG, ...msg }, window.location.origin);
  }, []);

  useEffect(() => {
    const onMsg = (e) => {
      if (e.origin !== window.location.origin || e.source !== frame.current?.contentWindow) return;
      if (e.data?.source === STUDIO_MSG && e.data.type === 'ready') {
        ready.current = true;
        post({ type: 'draft', config: draft });
        // twice: the page settles (fonts, scroll animations) during the first second
        setTimeout(() => post({ type: 'focus', id: active }), 600);
        setTimeout(() => post({ type: 'focus', id: active }), 1600);
      }
    };
    window.addEventListener('message', onMsg);
    return () => window.removeEventListener('message', onMsg);
  }, [draft, active, post]);

  useEffect(() => {
    const t = setTimeout(() => post({ type: 'draft', config: draft }), 120);
    return () => clearTimeout(t);
  }, [draft, post]);

  useEffect(() => {
    const t = setTimeout(() => post({ type: 'focus', id: active }), 250);
    return () => clearTimeout(t);
  }, [active, post]);

  return frame;
}

const previewSrc = () => {
  try {
    sessionStorage.setItem('dss_intro_seen', '1');
  } catch {
    /* private mode */
  }
  return '/?studio=1';
};

function PhonePreview({ draft, active, onExpand }) {
  const frame = usePreviewBridge(draft, active);
  const W = 390;
  const scale = 0.86;
  return (
    <div className="bg-white rounded-3xl border border-neutral-200 shadow-sm p-4">
      <div className="flex items-center justify-between px-1 pb-3">
        <p className="text-xs font-black text-neutral-900 flex items-center gap-2">
          <span className="relative flex w-2 h-2">
            <span className="absolute inline-flex w-full h-full rounded-full bg-emerald-400 opacity-75 animate-ping" />
            <span className="relative inline-flex w-2 h-2 rounded-full bg-emerald-500" />
          </span>
          Live preview
        </p>
        <button type="button" onClick={onExpand} className="inline-flex items-center gap-1.5 text-[11px] font-black text-neutral-500 hover:text-neutral-900">
          <Maximize2 className="w-3.5 h-3.5" /> Full size
        </button>
      </div>
      <div className="mx-auto rounded-[38px] bg-neutral-950 p-2.5 shadow-xl" style={{ width: W * scale + 20 }}>
        <div className="relative overflow-hidden rounded-[30px] bg-white" style={{ width: W * scale, height: 720 }}>
          <iframe
            ref={frame}
            title="Home page preview"
            src={previewSrc()}
            style={{ width: W, height: 720 / scale, transform: `scale(${scale})`, transformOrigin: '0 0', border: 0 }}
          />
        </div>
      </div>
      <p className="mt-3 text-center text-[10px] text-neutral-400">Your changes show here before you publish.</p>
    </div>
  );
}

function FullPreview({ draft, active, onClose }) {
  const frame = usePreviewBridge(draft, active);
  const [device, setDevice] = useState('desktop');
  useEffect(() => {
    const onKey = (e) => e.key === 'Escape' && onClose();
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [onClose]);
  return (
    <div className="fixed inset-0 z-[80] bg-neutral-950/80 backdrop-blur-sm flex flex-col" role="dialog" aria-label="Home page preview">
      <div className="flex items-center justify-between gap-4 px-5 py-3 text-white">
        <p className="text-sm font-black flex items-center gap-2">
          <Eye className="w-4 h-4 text-amber-400" /> Preview, not yet published
        </p>
        <div className="flex items-center gap-1 p-1 rounded-2xl bg-white/10">
          {[
            ['desktop', Monitor, 'Desktop'],
            ['phone', Smartphone, 'Phone'],
          ].map(([id, Icon, label]) => (
            <button type="button" key={id} onClick={() => setDevice(id)} className={`inline-flex items-center gap-1.5 px-3.5 py-1.5 rounded-xl text-xs font-black transition ${device === id ? 'bg-white text-neutral-950' : 'text-neutral-300'}`}>
              <Icon className="w-3.5 h-3.5" /> {label}
            </button>
          ))}
        </div>
        <button type="button" onClick={onClose} className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-2xl bg-white/10 hover:bg-white/20 text-xs font-black">
          <X className="w-4 h-4" /> Close
        </button>
      </div>
      <div className="flex-1 min-h-0 flex justify-center px-5 pb-5">
        <iframe
          ref={frame}
          title="Home page preview, full size"
          src={previewSrc()}
          className="h-full bg-white rounded-2xl shadow-2xl transition-all duration-500"
          style={{ width: device === 'phone' ? 390 : '100%', border: 0 }}
        />
      </div>
    </div>
  );
}

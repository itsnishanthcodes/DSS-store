import React, { useEffect, useMemo, useRef, useState } from 'react';
import { AlertTriangle, Check, ExternalLink, ImagePlus, Loader2, RotateCcw, Save, Trash2, Upload } from 'lucide-react';
import { useShop } from '../context/ShopContext';
import { API_BASE } from '../config/api';
import { buildUploadForm } from '../lib/imageUpload';
import { DEPARTMENTS, productDepartment } from '../lib/departments';
import { BANNER_SLOTS, BUILT_IN_BANNERS, emptyBanners, normalizeBanners, primeDeptBanners } from '../lib/deptBanners';

/* ---------------------------------------------------------------------------
   Department banners: the two photos in the top banner of the Men, Women and
   Kids pages. Upload, replace or remove each one, preview the banner, then save.
--------------------------------------------------------------------------- */

const ACCEPT = ['image/jpeg', 'image/png', 'image/webp', 'image/avif'];
const MAX_PICK_MB = 15; // before the browser shrinks it
const MAX_UPLOAD_MB = 5; // what the server accepts after shrinking
const MIN_SIDE = 600; // smaller photos look soft on large screens
// The storefront's default (heritage) colours, so the preview looks like the live banner.
const DEPT_BG = { men: '#2c3e5c', women: '#8c1c24', kids: '#9a6a2a' };

function readSize(file) {
  return new Promise((resolve) => {
    const url = URL.createObjectURL(file);
    const img = new Image();
    img.onload = () => {
      resolve({ w: img.naturalWidth, h: img.naturalHeight });
      URL.revokeObjectURL(url);
    };
    img.onerror = () => {
      resolve(null);
      URL.revokeObjectURL(url);
    };
    img.src = url;
  });
}

function timeAgo(iso) {
  if (!iso) return null;
  const s = Math.max(0, (Date.now() - new Date(iso).getTime()) / 1000);
  if (s < 60) return 'just now';
  if (s < 3600) return `${Math.round(s / 60)} min ago`;
  if (s < 86400) return `${Math.round(s / 3600)} h ago`;
  return new Date(iso).toLocaleDateString('en-IN', { day: 'numeric', month: 'short' });
}

export default function DeptBannersManager({ token, showToast }) {
  const { products = [], collections = [] } = useShop();
  const [draft, setDraft] = useState(emptyBanners);
  const [saved, setSaved] = useState(emptyBanners);
  const [meta, setMeta] = useState({ updatedAt: null, storage: 'none' });
  const [loading, setLoading] = useState(true);
  const [loadError, setLoadError] = useState('');
  const [saving, setSaving] = useState(false);
  const headers = useMemo(() => ({ Authorization: `Bearer ${token}` }), [token]);
  const dirty = JSON.stringify(draft) !== JSON.stringify(saved);

  // What each slot shows today when no photo is set: the newest product photo, then the built-in one.
  const fallbacks = useMemo(() => {
    const out = {};
    for (const d of DEPARTMENTS) {
      // Same order as the department page's default "featured" sort: best sellers first.
      const art = products
        .filter((p) => productDepartment(p, collections) === d.id)
        .sort((a, b) => Number((b.tags || []).includes('bestseller')) - Number((a.tags || []).includes('bestseller')))
        .slice(0, 2).map((p) => p.images?.[0]).filter(Boolean);
      out[d.id] = [0, 1].map((i) =>
        art[i] ? { url: art[i], label: 'Newest product photo' } : { url: BUILT_IN_BANNERS[d.id][i], label: 'Built-in photo' },
      );
    }
    return out;
  }, [products, collections]);

  const load = async () => {
    setLoading(true);
    setLoadError('');
    try {
      const res = await fetch(`${API_BASE}/admin/cms/dept-banners`, { headers });
      const data = await res.json().catch(() => ({}));
      if (!res.ok) throw new Error(data?.message || `Could not load (HTTP ${res.status})`);
      const b = normalizeBanners(data.banners);
      setDraft(b);
      setSaved(b);
      setMeta({ updatedAt: data.updatedAt || null, storage: data.storage || 'none' });
    } catch (err) {
      setLoadError(err.message || 'Could not load the department banners.');
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    load();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [token]);

  useEffect(() => {
    if (!dirty) return undefined;
    const warn = (e) => {
      e.preventDefault();
      e.returnValue = '';
    };
    window.addEventListener('beforeunload', warn);
    return () => window.removeEventListener('beforeunload', warn);
  }, [dirty]);

  const setSlot = (dept, i, url) => setDraft((d) => ({ ...d, [dept]: d[dept].map((v, j) => (j === i ? url : v)) }));

  const save = async () => {
    setSaving(true);
    try {
      const res = await fetch(`${API_BASE}/admin/cms/dept-banners`, {
        method: 'PUT',
        headers: { ...headers, 'Content-Type': 'application/json' },
        body: JSON.stringify({ banners: draft }),
      });
      const data = await res.json().catch(() => ({}));
      if (res.status === 403) throw new Error('Your admin role cannot change banners. Ask a super admin or marketing manager.');
      if (!res.ok) throw new Error(data?.message || `Save failed (HTTP ${res.status})`);
      const b = normalizeBanners(data.banners);
      setDraft(b);
      setSaved(b);
      setMeta({ updatedAt: data.updatedAt || new Date().toISOString(), storage: data.storage || meta.storage });
      primeDeptBanners(b);
      showToast?.('Department banners saved. The Men, Women and Kids pages now show them.');
    } catch (err) {
      showToast?.(`Could not save: ${err.message}`);
    } finally {
      setSaving(false);
    }
  };

  if (loading) {
    return (
      <div className="flex items-center justify-center py-32 text-neutral-400 gap-3 text-sm font-bold">
        <Loader2 className="w-5 h-5 animate-spin" /> Loading department banners...
      </div>
    );
  }

  return (
    <div className="space-y-6 animate-fadeIn">
      <div className="rounded-3xl bg-neutral-950 text-white p-6 sm:p-8 flex flex-col xl:flex-row xl:items-end justify-between gap-6">
        <div className="max-w-2xl">
          <h2 className="text-2xl sm:text-3xl font-black tracking-tight">Department banners</h2>
          <p className="mt-2 text-sm text-neutral-400 leading-relaxed">
            Choose the two photos at the top of the Men, Women and Kids pages. A slot left empty shows the newest product
            photo from that department, or a built-in DSS photo if there are no products yet.
          </p>
        </div>
        <div className="flex flex-wrap items-center gap-2.5">
          <span className={`inline-flex items-center gap-1.5 px-3 py-2 rounded-2xl text-xs font-black ${dirty ? 'bg-amber-400/15 text-amber-300' : 'bg-white/10 text-neutral-300'}`}>
            {dirty ? 'Unsaved changes' : meta.updatedAt ? <><Check className="w-3.5 h-3.5" /> Saved {timeAgo(meta.updatedAt)}</> : 'Nothing saved yet'}
          </span>
          <button
            type="button"
            onClick={() => setDraft(saved)}
            disabled={!dirty || saving}
            className="inline-flex items-center gap-2 px-4 py-2.5 rounded-2xl bg-white/10 hover:bg-white/15 text-xs font-black transition disabled:opacity-40 disabled:cursor-not-allowed"
          >
            <RotateCcw className="w-4 h-4" /> Discard
          </button>
          <button
            type="button"
            onClick={save}
            disabled={!dirty || saving}
            className="inline-flex items-center gap-2 px-5 py-2.5 rounded-2xl bg-amber-400 text-neutral-950 hover:bg-amber-300 text-xs font-black transition disabled:opacity-40 disabled:cursor-not-allowed"
          >
            {saving ? <Loader2 className="w-4 h-4 animate-spin" /> : <Save className="w-4 h-4" />} Save changes
          </button>
        </div>
      </div>

      {loadError && (
        <div className="flex items-start gap-3 rounded-2xl border border-red-200 bg-red-50 p-4 text-sm text-red-700">
          <AlertTriangle className="w-5 h-5 shrink-0" />
          <div className="flex-1">
            <p className="font-black">The saved banners could not be loaded.</p>
            <p className="mt-0.5">{loadError} Saving now would replace them, so try again first.</p>
          </div>
          <button type="button" onClick={load} className="px-3 py-1.5 rounded-xl bg-red-600 text-white text-xs font-black">
            Try again
          </button>
        </div>
      )}

      {meta.storage === 'file' && (
        <p className="rounded-2xl border border-amber-200 bg-amber-50 px-4 py-3 text-xs font-bold text-amber-800">
          The server has no database connected, so these banners are kept in a local file on the server. They will be lost when it restarts on a new machine.
        </p>
      )}

      {DEPARTMENTS.map((d) => (
        <section key={d.id} className="rounded-3xl bg-white border border-neutral-200 p-5 sm:p-6">
          <div className="flex flex-wrap items-center justify-between gap-3">
            <h3 className="text-lg font-black text-neutral-900">{d.name}</h3>
            <a href={`/${d.id}`} target="_blank" rel="noreferrer" className="inline-flex items-center gap-1.5 text-xs font-black text-neutral-500 hover:text-neutral-900">
              <ExternalLink className="w-3.5 h-3.5" /> Open the {d.name} page
            </a>
          </div>
          <div className="mt-5 grid gap-6 lg:grid-cols-[minmax(0,0.9fr)_minmax(0,1.1fr)] items-start">
            <BannerPreview dept={d} slots={draft[d.id].map((v, i) => v || fallbacks[d.id][i].url)} />
            <div className="grid gap-4 sm:grid-cols-2">
              {BANNER_SLOTS.map((label, i) => (
                <SlotEditor
                  key={label}
                  label={label}
                  value={draft[d.id][i]}
                  fallback={fallbacks[d.id][i]}
                  token={token}
                  showToast={showToast}
                  onChange={(url) => setSlot(d.id, i, url)}
                />
              ))}
            </div>
          </div>
        </section>
      ))}
    </div>
  );
}

/* A small copy of the live banner: department colour, title and the two arched photos. */
function BannerPreview({ dept, slots }) {
  return (
    <div className="relative overflow-hidden rounded-2xl aspect-[16/10] text-white" style={{ background: DEPT_BG[dept.id] }} aria-label={`Preview of the ${dept.name} banner`}>
      <div className="absolute inset-0 opacity-[0.08]" style={{ backgroundImage: 'repeating-linear-gradient(115deg, #fff 0 2px, transparent 2px 10px)' }} />
      <div className="absolute left-[6%] top-1/2 -translate-y-1/2 w-[40%]">
        <p className="text-[10px] font-bold opacity-80">Home / {dept.name}</p>
        <p className="mt-1 font-black leading-none" style={{ fontSize: 'clamp(26px, 4vw, 44px)' }}>{dept.name}</p>
        <p className="mt-2 text-[10px] leading-snug opacity-85 line-clamp-3">{dept.blurb}</p>
      </div>
      <div className="absolute right-0 top-0 bottom-0 w-1/2">
        {slots.map((src, i) => (
          <span
            key={i}
            className="absolute bottom-[10%] w-[44%] aspect-[3/4.2] overflow-hidden bg-white/10 shadow-xl"
            style={{ borderRadius: '999px 999px 8px 8px', [i ? 'right' : 'left']: '4%', transform: `translateY(${i ? 6 : -6}%)`, outline: '1px solid rgba(255,230,180,0.6)', outlineOffset: '-4px' }}
          >
            {src && <img src={src} alt="" className="w-full h-full object-cover" loading="lazy" decoding="async" />}
          </span>
        ))}
      </div>
    </div>
  );
}

function SlotEditor({ label, value, fallback, token, showToast, onChange }) {
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState('');
  const [note, setNote] = useState('');
  const [over, setOver] = useState(false);
  const fileRef = useRef(null);
  const shown = value || fallback.url;

  const upload = async (file) => {
    setError('');
    setNote('');
    if (!file) return;
    if (!ACCEPT.includes(file.type)) {
      setError('Use a JPG, PNG, WebP or AVIF photo.');
      return;
    }
    if (file.size > MAX_PICK_MB * 1024 * 1024) {
      setError(`This photo is ${(file.size / 1048576).toFixed(1)} MB. Choose one under ${MAX_PICK_MB} MB.`);
      return;
    }
    setBusy(true);
    try {
      const size = await readSize(file);
      if (!size) throw new Error('This file could not be opened as an image.');
      const fd = await buildUploadForm(file, 'banners'); // shrinks to WebP (1600px + 600px copy)
      const main = fd.get('file');
      if (main && main.size > MAX_UPLOAD_MB * 1024 * 1024) {
        throw new Error(`Even after shrinking, this photo is over ${MAX_UPLOAD_MB} MB. Export it at a lower resolution.`);
      }
      const res = await fetch(`${API_BASE}/admin/upload`, { method: 'POST', headers: { Authorization: `Bearer ${token}` }, body: fd });
      const data = await res.json().catch(() => ({}));
      if (!res.ok || !data.url) throw new Error(data?.message || `Upload failed (HTTP ${res.status})`);
      onChange(data.url);
      if (Math.min(size.w, size.h) < MIN_SIDE) setNote(`This photo is only ${size.w} × ${size.h} px, so it may look soft on large screens.`);
      else if (size.w > size.h) setNote('This photo is landscape. The banner shows a tall arch, so its sides will be cropped.');
      showToast?.(`${label} uploaded. Save changes to publish it.`);
    } catch (err) {
      setError(err.message || 'Upload failed.');
    } finally {
      setBusy(false);
    }
  };

  return (
    <div
      className={`rounded-2xl border p-3 transition ${over ? 'border-amber-500 bg-amber-50' : 'border-neutral-200 bg-neutral-50/60'}`}
      onDragOver={(e) => {
        e.preventDefault();
        setOver(true);
      }}
      onDragLeave={() => setOver(false)}
      onDrop={(e) => {
        e.preventDefault();
        setOver(false);
        upload(e.dataTransfer.files?.[0]);
      }}
    >
      <div className="flex items-center justify-between gap-2">
        <p className="text-sm font-black text-neutral-900">{label}</p>
        <span className={`px-2 py-0.5 rounded-full text-[10px] font-black ${value ? 'bg-emerald-100 text-emerald-700' : 'bg-neutral-200 text-neutral-600'}`}>
          {value ? 'Your photo' : fallback.label}
        </span>
      </div>
      <div className="relative mt-3 mx-auto w-full max-w-[200px] aspect-[3/4.2] overflow-hidden bg-white border border-neutral-200" style={{ borderRadius: '999px 999px 12px 12px' }}>
        {shown ? (
          <img src={shown} alt={`${label} preview`} className={`w-full h-full object-cover ${value ? '' : 'opacity-60 grayscale-[30%]'}`} loading="lazy" decoding="async" />
        ) : (
          <div className="w-full h-full grid place-items-center text-neutral-300">
            <ImagePlus className="w-7 h-7" />
          </div>
        )}
        {busy && (
          <div className="absolute inset-0 grid place-items-center bg-white/75">
            <Loader2 className="w-6 h-6 animate-spin text-neutral-700" />
          </div>
        )}
      </div>
      <div className="mt-3 flex flex-wrap justify-center gap-2">
        <button
          type="button"
          disabled={busy}
          onClick={() => fileRef.current?.click()}
          className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-2xl bg-neutral-950 text-white text-xs font-black hover:bg-neutral-800 disabled:opacity-50"
        >
          <Upload className="w-3.5 h-3.5" /> {value ? 'Replace' : 'Upload'}
        </button>
        {value && (
          <button
            type="button"
            disabled={busy}
            onClick={() => {
              onChange('');
              setNote('');
              setError('');
            }}
            className="inline-flex items-center gap-1.5 px-3 py-2 rounded-2xl border border-neutral-300 bg-white text-xs font-black text-neutral-600 hover:text-red-600 hover:border-red-300"
          >
            <Trash2 className="w-3.5 h-3.5" /> Remove
          </button>
        )}
      </div>
      {error && <p role="alert" className="mt-2 text-[11px] font-bold text-red-600 text-center">{error}</p>}
      {note && !error && <p className="mt-2 text-[11px] font-bold text-amber-700 text-center">{note}</p>}
      <p className="mt-2 text-[11px] text-neutral-400 text-center">Tall photos work best (3:4, at least 900 × 1200 px). JPG, PNG, WebP or AVIF up to {MAX_PICK_MB} MB, or drop one here.</p>
      <input
        ref={fileRef}
        type="file"
        accept={ACCEPT.join(',')}
        className="hidden"
        onChange={(e) => {
          upload(e.target.files?.[0]);
          e.target.value = '';
        }}
      />
    </div>
  );
}

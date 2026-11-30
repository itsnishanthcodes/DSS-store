// Home Studio: what the admin can change on the home page.
//
// The admin saves one settings object (see the backend `cms/home-studio`
// endpoints). Anything the admin has not filled in falls back to the content
// below, so the home page never goes blank, before or after the sample
// catalog is removed.

import { OCCASIONS, WEAVES, FESTIVALS, SILK_CARE } from './heritage';

export const HOME_STUDIO_VERSION = 1;

const link = (type, value) => ({ type, value });

/* ---------------------------------------------------------------------------
   Built-in content (the fallback for every section)
--------------------------------------------------------------------------- */
export const HOME_DEFAULTS = {
  hero: {
    kicker: 'DSS Dubai Sundar, Rasipuram',
    title: 'Woven for every',
    script: 'generation',
    lead: "From the bride's Kanchipuram silk to the groom's kara veshti and the little one's first pattu pavadai. A family textile store from Rasipuram, now open online.",
    doors: [
      { id: 'men', dept: 'men', image: '/assets/home/door-men.webp', line: 'Shirts, kurtas, veshtis' },
      { id: 'women', dept: 'women', image: '/assets/home/door-women.webp', line: 'Sarees, kurtis, lehengas' },
      { id: 'kids', dept: 'kids', image: '/assets/home/door-kids.webp', line: 'Frocks, sets, babywear' },
    ],
  },
  walkthrough: {
    kicker: 'From the loom',
    title: 'From thread to',
    script: 'wardrobe',
  },
  occasions: {
    kicker: "Dressed for life's moments",
    title: 'For every',
    script: 'occasion',
    lead: 'Families come to us for the days they will remember. Here is what we keep ready for each one.',
    items: OCCASIONS.map((o) => ({ id: o.id, name: o.name, line: o.line, image: o.img, link: link(o.to[0], o.to[1]) })),
  },
  categories: {
    kicker: 'Follow the thread',
    title: 'Shop by',
    script: 'category',
  },
  weaves: {
    kicker: 'Know your weave',
    title: 'The story in',
    script: 'every thread',
    items: WEAVES.map((w) => ({ id: w.id, name: w.name, from: w.from, image: w.img, feel: w.feel, best: w.best, care: w.care, link: link('product', w.product) })),
  },
  signatures: {
    kicker: 'DSS signatures',
    title: 'Woven to be',
    script: 'remembered',
    source: { mode: 'tag', tag: 'featured', category: '', productIds: [], limit: 10 },
  },
  festive: {
    kicker: 'Festivals through the year',
    title: 'A season for',
    script: 'every silk',
    source: { mode: 'tag', tag: 'festive', category: '', productIds: [], limit: 10 },
    calendar: FESTIVALS.map((f, i) => ({ id: `f${i}`, month: f.month, when: f.when, name: f.name, note: f.note, months: f.months })),
  },
  trending: {
    kicker: 'Fresh on the shelves',
    title: 'Trending',
    script: 'this week',
    source: { mode: 'latest', tag: 'new-arrival', category: '', productIds: [], limit: 8 },
  },
  banners: {},
  promises: {
    items: [
      { id: 'p1', icon: 'banknote', title: 'Honest prices', text: 'Bought straight from weavers and mills. Cash on delivery across India.' },
      { id: 'p2', icon: 'refresh', title: '7-day exchange', text: 'Wrong size? We pick it up from your doorstep.' },
      { id: 'p3', icon: 'truck', title: 'Ships in a day', text: 'Packed in Rasipuram, at your door in 1 to 5 days.' },
      { id: 'p4', icon: 'ruler', title: 'Every age, every size', text: 'From a newborn jhabla to 3XL, with a size chart on every piece.' },
    ],
  },
  heritage: {
    kicker: 'Our emblem',
    title: 'A name you can',
    script: 'trust',
    text: "Our seal carries the store's full name, Dubai Sundar Rasipuram, inside a ring like the border of a temple saree. It is the same promise on every bag that leaves our counter.",
    careTitle: 'Keep your silk for',
    careScript: 'generations',
    care: SILK_CARE.map(([title, text], i) => ({ id: `c${i}`, title, text })),
  },
  stories: {
    reviewsTitle: 'From our',
    reviewsScript: 'families',
    faqTitle: 'Questions',
    faqs: [
      { id: 'q1', q: 'Do you have sizes for kids and babies?', a: 'Yes. Kids sizes go by age, from newborn up to 12 years, and every product page shows its size chart.' },
      { id: 'q2', q: 'How long does delivery take?', a: 'Orders leave our store within one working day. Tamil Nadu usually gets them in 1 to 2 days, metros in 2 to 3 days and the rest of India in 3 to 5 days.' },
      { id: 'q3', q: 'Is cash on delivery available?', a: 'Yes, on almost every serviceable pin code in India. Pay by cash or UPI when your parcel arrives.' },
      { id: 'q4', q: 'Can I exchange a size?', a: 'Yes. Ask within 7 days for a doorstep exchange. Sarees and fabrics must be unused, with tags.' },
      { id: 'q5', q: 'Can I see the sarees in person?', a: 'Of course. Visit our store in Rasipuram, or message us on WhatsApp for a video call of the collection.' },
    ],
  },
  visit: {
    kicker: 'Visit the store',
    title: 'Come see us in',
    script: 'Rasipuram',
    text: 'Touch the silk, try the fit and pick the colour in person. Our team will help the whole family shop together.',
    image: '/assets/banners/dss/banner-family-4x5.webp',
  },
  newsletter: {
    kicker: 'Letters from the store',
    title: 'New arrivals,',
    script: 'first',
    text: 'One message a week. Aadi offers and festive silks before anyone else.',
  },
};

/* ---------------------------------------------------------------------------
   Section registry: drives both the storefront order and the admin editor
--------------------------------------------------------------------------- */
const heading = [
  { key: 'kicker', label: 'Small heading', type: 'text', max: 60 },
  { key: 'title', label: 'Title', type: 'text', max: 60 },
  { key: 'script', label: 'Highlighted words', type: 'text', max: 40, hint: 'Shown in the gold script font after the title.' },
];

export const PROMISE_ICONS = ['banknote', 'refresh', 'truck', 'ruler', 'gift', 'shield', 'heart', 'sparkles', 'store', 'scissors', 'phone', 'award'];

export const HOME_SECTIONS = [
  {
    id: 'hero',
    label: 'Welcome',
    blurb: 'The first screen: title, intro and the Men, Women and Kids entrance cards.',
    fixed: true,
    fields: [...heading, { key: 'lead', label: 'Intro text', type: 'textarea', max: 320 }],
    list: {
      key: 'doors',
      label: 'Entrance cards',
      itemName: 'line',
      fixedCount: true,
      fields: [
        { key: 'dept', label: 'Department', type: 'dept', readOnly: true },
        { key: 'image', label: 'Photo', type: 'image', hint: 'A garment on a plain background works best.' },
        { key: 'line', label: 'Line under the name', type: 'text', max: 60 },
      ],
    },
  },
  {
    id: 'walkthrough',
    label: 'From thread to wardrobe',
    blurb: 'The animated loom story that plays as customers scroll.',
    fields: heading,
  },
  {
    id: 'occasions',
    label: 'For every occasion',
    blurb: 'Arched photo cards for weddings, festivals and family functions.',
    fields: [...heading, { key: 'lead', label: 'Intro text', type: 'textarea', max: 240 }],
    list: {
      key: 'items',
      label: 'Occasion cards',
      itemName: 'name',
      min: 1,
      max: 9,
      blank: { name: 'New occasion', line: '', image: '', link: link('collection', 'all') },
      fields: [
        { key: 'name', label: 'Name', type: 'text', max: 40 },
        { key: 'line', label: 'Description', type: 'textarea', max: 160 },
        { key: 'image', label: 'Photo', type: 'image' },
        { key: 'link', label: 'Opens', type: 'link' },
      ],
    },
  },
  {
    id: 'categories',
    label: 'Shop by category',
    blurb: 'The curving path of category bubbles. It lists the categories you create.',
    fields: heading,
    note: 'Categories, their photos and their order come from the Categories tab.',
  },
  {
    id: 'weaves',
    label: 'The story in every thread',
    blurb: 'The weave guide: fabric close-ups with feel, best use and care.',
    fields: heading,
    list: {
      key: 'items',
      label: 'Weaves',
      itemName: 'name',
      min: 1,
      max: 10,
      blank: { name: 'New weave', from: '', image: '', feel: '', best: '', care: '', link: link('collection', 'all') },
      fields: [
        { key: 'name', label: 'Weave name', type: 'text', max: 40 },
        { key: 'from', label: 'Where it comes from', type: 'text', max: 60 },
        { key: 'image', label: 'Fabric close-up', type: 'image' },
        { key: 'feel', label: 'How it feels', type: 'textarea', max: 220 },
        { key: 'best', label: 'Best for', type: 'text', max: 80 },
        { key: 'care', label: 'Care', type: 'text', max: 80 },
        { key: 'link', label: 'Button opens', type: 'link' },
      ],
    },
  },
  {
    id: 'signatures',
    label: 'Woven to be remembered',
    blurb: 'The curved carousel of signature pieces.',
    fields: heading,
    source: { label: 'Which products to show', modes: ['tag', 'category', 'manual', 'latest'] },
  },
  {
    id: 'festive',
    label: 'Festive season band',
    blurb: 'The dark festive band with the festival calendar and a moving film of products.',
    fields: heading,
    source: { label: 'Products in the film strip', modes: ['tag', 'category', 'manual', 'latest'] },
    list: {
      key: 'calendar',
      label: 'Festival calendar',
      itemName: 'name',
      min: 1,
      max: 12,
      blank: { month: '', when: '', name: 'New festival', note: '', months: [] },
      fields: [
        { key: 'name', label: 'Festival', type: 'text', max: 40 },
        { key: 'month', label: 'Tamil month', type: 'text', max: 20 },
        { key: 'when', label: 'When (shown)', type: 'text', max: 24 },
        { key: 'note', label: 'Note', type: 'textarea', max: 140 },
        { key: 'months', label: 'Highlight as "This season" in', type: 'months' },
      ],
    },
  },
  {
    id: 'trending',
    label: 'Trending this week',
    blurb: 'A product grid with Men, Women and Kids tabs.',
    fields: heading,
    source: { label: 'Which products to show', modes: ['latest', 'tag', 'category', 'manual'] },
  },
  {
    id: 'banners',
    label: 'Offer banners',
    blurb: 'Banners from the Homepage CMS and Banner Studio tabs.',
    fields: [],
    note: 'Banner images and links are managed in Homepage CMS and Banner Studio.',
  },
  {
    id: 'promises',
    label: 'Our promise',
    blurb: 'Four short promises with icons.',
    fields: [],
    list: {
      key: 'items',
      label: 'Promises',
      itemName: 'title',
      min: 1,
      max: 6,
      blank: { icon: 'sparkles', title: 'New promise', text: '' },
      fields: [
        { key: 'icon', label: 'Icon', type: 'icon' },
        { key: 'title', label: 'Title', type: 'text', max: 40 },
        { key: 'text', label: 'Text', type: 'textarea', max: 140 },
      ],
    },
  },
  {
    id: 'heritage',
    label: 'Emblem and silk care',
    blurb: 'The store emblem story and the silk care steps.',
    fields: [
      ...heading,
      { key: 'text', label: 'Emblem story', type: 'textarea', max: 400 },
      { key: 'careTitle', label: 'Care title', type: 'text', max: 60 },
      { key: 'careScript', label: 'Care highlighted words', type: 'text', max: 40 },
    ],
    list: {
      key: 'care',
      label: 'Care steps',
      itemName: 'title',
      min: 1,
      max: 8,
      blank: { title: 'New step', text: '' },
      fields: [
        { key: 'title', label: 'Step', type: 'text', max: 60 },
        { key: 'text', label: 'Detail', type: 'textarea', max: 180 },
      ],
    },
  },
  {
    id: 'stories',
    label: 'Reviews and questions',
    blurb: 'Customer reviews beside the frequently asked questions.',
    fields: [
      { key: 'reviewsTitle', label: 'Reviews title', type: 'text', max: 40 },
      { key: 'reviewsScript', label: 'Reviews highlighted words', type: 'text', max: 40 },
      { key: 'faqTitle', label: 'Questions title', type: 'text', max: 40 },
    ],
    note: 'Reviews appear automatically once customers rate their orders, and you approve them in the Reviews tab.',
    list: {
      key: 'faqs',
      label: 'Questions',
      itemName: 'q',
      min: 0,
      max: 12,
      blank: { q: 'New question', a: '' },
      fields: [
        { key: 'q', label: 'Question', type: 'text', max: 120 },
        { key: 'a', label: 'Answer', type: 'textarea', max: 400 },
      ],
    },
  },
  {
    id: 'visit',
    label: 'Visit the store',
    blurb: 'An invitation to the Rasipuram store with a photo.',
    fields: [...heading, { key: 'text', label: 'Text', type: 'textarea', max: 260 }, { key: 'image', label: 'Photo', type: 'image' }],
  },
  {
    id: 'newsletter',
    label: 'Newsletter',
    blurb: 'The email sign-up at the bottom of the page.',
    fields: [...heading, { key: 'text', label: 'Text', type: 'textarea', max: 200 }],
  },
];

export const SECTION_BY_ID = Object.fromEntries(HOME_SECTIONS.map((s) => [s.id, s]));
export const DEFAULT_ORDER = HOME_SECTIONS.filter((s) => !s.fixed).map((s) => s.id);

export const SOURCE_MODES = {
  tag: { label: 'By tag', hint: 'Products carrying a tag you pick in the product form.' },
  category: { label: 'By category', hint: 'Everything in one category.' },
  manual: { label: 'Hand-picked', hint: 'Choose the exact pieces and their order.' },
  latest: { label: 'Newest first', hint: 'The most recently added products.' },
};

/* ---------------------------------------------------------------------------
   Merge saved settings over the defaults
--------------------------------------------------------------------------- */
const isObj = (v) => v && typeof v === 'object' && !Array.isArray(v);

export function emptyStudio() {
  return { version: HOME_STUDIO_VERSION, order: [...DEFAULT_ORDER], hidden: [], sections: {} };
}

export function resolveHome(saved) {
  const s = isObj(saved) ? saved : {};
  const known = new Set(DEFAULT_ORDER);
  const order = Array.isArray(s.order) ? s.order.filter((id) => known.has(id)) : [];
  DEFAULT_ORDER.forEach((id) => {
    if (!order.includes(id)) order.push(id);
  });
  const hidden = new Set(Array.isArray(s.hidden) ? s.hidden.filter((id) => known.has(id)) : []);
  const sections = {};
  Object.keys(HOME_DEFAULTS).forEach((id) => {
    const base = HOME_DEFAULTS[id];
    const over = isObj(s.sections?.[id]) ? s.sections[id] : {};
    const out = { ...base };
    Object.entries(over).forEach(([k, v]) => {
      if (v === undefined || v === null) return;
      if (typeof v === 'string' && !v.trim()) return; // blank text keeps the built-in copy
      if (Array.isArray(v) && Array.isArray(base[k]) && v.length === 0 && k !== 'faqs') return;
      if (isObj(v) && isObj(base[k])) out[k] = { ...base[k], ...v };
      else out[k] = v;
    });
    sections[id] = out;
  });
  return { order, hidden, sections };
}

/* Pick the products a section's source asks for. Falls back to the newest
   products when the chosen tag or category has nothing yet. */
const norm = (t) => String(t || '').toLowerCase().replace(/[-_\s]+/g, '');

export function pickProducts(source, products, collections = []) {
  const src = { mode: 'latest', limit: 8, ...(source || {}) };
  const limit = Math.max(1, Math.min(24, Number(src.limit) || 8));
  const list = Array.isArray(products) ? products : [];
  let out = [];
  if (src.mode === 'manual') {
    const byId = new Map(list.map((p) => [String(p.id), p]));
    out = (src.productIds || []).map((id) => byId.get(String(id))).filter(Boolean);
    return out.slice(0, 24);
  }
  if (src.mode === 'tag' && src.tag) {
    const t = norm(src.tag);
    out = list.filter((p) => (p.tags || []).some((x) => norm(x) === t));
    if (norm(src.tag) === 'festive') {
      const festSlugs = collections.filter((c) => (c.parentCategories || []).includes('festive')).map((c) => c.slug);
      list.forEach((p) => {
        if (festSlugs.includes(p.category) && !out.includes(p)) out.push(p);
      });
    }
  } else if (src.mode === 'category' && src.category) {
    out = list.filter((p) => p.category === src.category);
  }
  if (src.mode === 'latest' || out.length === 0) {
    out = [...list].sort((a, b) => new Date(b.createdAt || b.publishedAt || 0) - new Date(a.createdAt || a.publishedAt || 0));
  }
  return out.slice(0, limit);
}

/* Turn a saved link into navigate(page, param) arguments */
export function linkTarget(l) {
  if (!l || !l.type) return ['collection', 'all'];
  if (l.type === 'page') return [l.value || 'home', null];
  return [l.type, l.value || (l.type === 'collection' ? 'all' : null)];
}

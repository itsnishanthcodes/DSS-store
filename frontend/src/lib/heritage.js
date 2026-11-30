// Cultural content for the storefront: life occasions, weave guide,
// the Tamil festival calendar and silk care. Edit freely; every section reads from here.


/* Life's auspicious moments: what families come to a textile shop for */
export const OCCASIONS = [
  {
    id: 'wedding',
    name: 'Wedding',
    line: 'Kanchipuram silk for the bride, kara veshti and silk kurta for the groom.',
    img: '/assets/home/occasion-wedding.webp',
    to: ['collection', 'sarees'],
  },
  {
    id: 'seemantham',
    name: 'Seemantham',
    line: 'Soft, light silks for the mother-to-be, in auspicious greens and pinks.',
    img: '/assets/home/occasion-seemantham.webp',
    to: ['collection', 'sarees'],
  },
  {
    id: 'naming',
    name: 'Naming ceremony',
    line: 'Muslin jhablas and soft cotton sets, gentle on newborn skin.',
    img: '/assets/home/occasion-naming.webp',
    to: ['collection', 'babywear'],
  },
  {
    id: 'pongal',
    name: 'Pongal',
    line: 'New veshtis, cotton sarees and pattu pavadai for the harvest morning.',
    img: '/assets/home/occasion-pongal.webp',
    to: ['collection', 'group-festive'],
  },
  {
    id: 'deepavali',
    name: 'Deepavali',
    line: 'New clothes for everyone at home, from grandparents to the little ones.',
    img: '/assets/home/occasion-deepavali.webp',
    to: ['collection', 'group-festive'],
  },
  {
    id: 'kovil',
    name: 'Temple visit',
    line: 'Gold-border veshtis with angavastram and simple cotton sarees.',
    img: '/assets/home/occasion-temple.webp',
    to: ['collection', 'veshtis'],
  },
];

/* Know your weave: short, honest notes on each fabric */
export const WEAVES = [
  {
    id: 'kanchipuram',
    name: 'Kanchipuram silk',
    from: 'Kanchipuram, Tamil Nadu',
    img: '/assets/home/weave-kanchipuram.webp',
    feel: 'Heavy mulberry silk woven with zari. The border and body are often woven separately and interlocked by hand.',
    best: 'Weddings and big family functions',
    care: 'Dry clean. Store wrapped in muslin.',
    match: ['kanchipuram', 'mulberry'],
    product: 'kanchipuram-silk-saree',
  },
  {
    id: 'chettinad',
    name: 'Chettinad cotton',
    from: 'Karaikudi, Tamil Nadu',
    img: '/assets/home/weave-chettinad.webp',
    feel: 'Crisp, breathable cotton in bold checks and stripes with contrast borders.',
    best: 'Daily wear, office and summer',
    care: 'Gentle hand wash in cold water. Dry in shade.',
    match: ['chettinad'],
    product: 'soft-cotton-daily-saree',
  },
  {
    id: 'banarasi',
    name: 'Banarasi silk',
    from: 'Varanasi, Uttar Pradesh',
    img: '/assets/home/weave-banarasi.webp',
    feel: 'Rich brocade with gold and silver zari motifs that sit raised on the silk.',
    best: 'Bridal and reception wear',
    care: 'Dry clean only. Refold every few months.',
    match: ['banarasi', 'katan'],
    product: 'banarasi-bridal-saree',
  },
  {
    id: 'chanderi',
    name: 'Chanderi',
    from: 'Chanderi, Madhya Pradesh',
    img: '/assets/home/weave-chanderi.webp',
    feel: 'Light, sheer silk-cotton with a soft shine and small woven buttis.',
    best: 'Festive day functions',
    care: 'Dry clean or gentle hand wash.',
    match: ['chanderi'],
    product: 'chanderi-lehenga-set',
  },
  {
    id: 'handloom',
    name: 'Handloom cotton',
    from: 'Weaving clusters across Tamil Nadu',
    img: '/assets/home/weave-handloom.webp',
    feel: 'Woven on hand-operated looms, so every piece has small, honest irregularities.',
    best: 'Shirts and kurtas for long, warm days',
    care: 'Wash separately the first time. Warm iron.',
    match: ['handloom', 'linen', 'khadi'],
    product: 'indigo-handloom-shirt',
  },
  {
    id: 'organza',
    name: 'Organza',
    from: 'Modern looms',
    img: '/assets/home/weave-organza.webp',
    feel: 'Sheer and crisp, holds its shape and takes delicate floral prints beautifully.',
    best: 'Receptions, parties and evening functions',
    care: 'Dry clean. Steam, do not press hard.',
    match: ['organza'],
    product: 'organza-floral-saree',
  },
];

export function weaveFor(product) {
  const hay = `${product?.fabric || ''} ${product?.title || ''}`.toLowerCase();
  return WEAVES.find((w) => w.match.some((m) => hay.includes(m))) || null;
}

/* Tamil festival calendar, mapped to the usual Gregorian months (0 = January) */
export const FESTIVALS = [
  { month: 'Thai', when: 'Jan to Feb', name: 'Pongal', note: 'New veshtis and sarees for the harvest festival. Wedding season begins.', months: [0, 1] },
  { month: 'Chithirai', when: 'Apr to May', name: 'Tamil New Year', note: 'Fresh cottons and silks to start the year.', months: [3, 4] },
  { month: 'Aadi', when: 'Jul to Aug', name: 'Aadi offers', note: 'The season for the best prices on sarees and dress materials.', months: [6] },
  { month: 'Aavani', when: 'Aug to Sep', name: 'Wedding muhurtham', note: 'Bridal silks, veshti sets and family matching colours.', months: [7, 8] },
  { month: 'Aippasi', when: 'Oct to Nov', name: 'Deepavali', note: 'New clothes for the whole family.', months: [9] },
  { month: 'Karthigai', when: 'Nov to Dec', name: 'Karthigai Deepam', note: 'Silk for the lamp festival and the winter weddings.', months: [10, 11] },
];

export function currentFestivalIndex(date = new Date()) {
  const m = date.getMonth();
  const i = FESTIVALS.findIndex((f) => f.months.includes(m));
  if (i >= 0) return i;
  const next = FESTIVALS.findIndex((f) => f.months[0] > m);
  return next >= 0 ? next : 0;
}

export const SILK_CARE = [
  ['Dry clean the first time', 'Silk and zari keep their colour and shine longer with a professional first wash.'],
  ['Wrap it in cotton', 'Store sarees in a soft cotton or muslin cloth. Plastic traps moisture.'],
  ['Refold every few months', 'Fold along new lines so the zari does not crack at the creases.'],
  ['Keep perfume away', 'Spray perfume before you drape, never on the silk itself.'],
];

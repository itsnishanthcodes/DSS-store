// Cultural content for the storefront: Tamil labels, life occasions, weave guide,
// the Tamil festival calendar and silk care. Edit freely; every section reads from here.

export const TA = {
  welcome: 'வணக்கம்',
  men: 'ஆண்கள்',
  women: 'பெண்கள்',
  kids: 'குழந்தைகள்',
  silk: 'பட்டு',
  cotton: 'பருத்தி',
  handloom: 'கைத்தறி',
  weave: 'நெசவு',
  family: 'குடும்பம்',
  festival: 'விழா',
  occasions: 'சுப நிகழ்ச்சிகள்',
  tradition: 'பாரம்பரியம்',
  care: 'பராமரிப்பு',
  promise: 'வாக்குறுதி',
  come: 'வாங்க',
  thanks: 'நன்றி, மீண்டும் வருக',
  bag: 'உங்கள் பை',
  saved: 'பிடித்தவை',
  track: 'உங்கள் ஆர்டர்',
  checkout: 'பணம் செலுத்த',
  collection: 'தொகுப்பு',
  story: 'எங்கள் கதை',
  new: 'புதியவை',
};

export const DEPT_TA = { men: TA.men, women: TA.women, kids: TA.kids };

/* Life's auspicious moments: what families come to a textile shop for */
export const OCCASIONS = [
  {
    id: 'wedding',
    ta: 'திருமணம்',
    name: 'Wedding',
    line: 'Kanchipuram silk for the bride, kara veshti and silk kurta for the groom.',
    img: '/seed/banarasi-bridal-saree.webp',
    to: ['collection', 'sarees'],
  },
  {
    id: 'seemantham',
    ta: 'சீமந்தம்',
    name: 'Seemantham',
    line: 'Soft, light silks for the mother-to-be, in auspicious greens and pinks.',
    img: '/seed/organza-floral-saree.webp',
    to: ['collection', 'sarees'],
  },
  {
    id: 'naming',
    ta: 'பெயர் சூட்டு விழா',
    name: 'Naming ceremony',
    line: 'Muslin jhablas and soft cotton sets, gentle on newborn skin.',
    img: '/seed/newborn-jhabla-set.webp',
    to: ['collection', 'babywear'],
  },
  {
    id: 'pongal',
    ta: 'பொங்கல்',
    name: 'Pongal',
    line: 'New veshtis, cotton sarees and pattu pavadai for the harvest morning.',
    img: '/seed/silk-pattu-pavadai.webp',
    to: ['collection', 'group-festive'],
  },
  {
    id: 'deepavali',
    ta: 'தீபாவளி',
    name: 'Deepavali',
    line: 'New clothes for everyone at home, from grandparents to the little ones.',
    img: '/seed/silk-blend-wedding-kurta.webp',
    to: ['collection', 'group-festive'],
  },
  {
    id: 'kovil',
    ta: 'கோவில்',
    name: 'Temple visit',
    line: 'Gold-border veshtis with angavastram and simple cotton sarees.',
    img: '/seed/gold-border-cotton-veshti.webp',
    to: ['collection', 'veshtis'],
  },
];

/* Know your weave: short, honest notes on each fabric */
export const WEAVES = [
  {
    id: 'kanchipuram',
    name: 'Kanchipuram silk',
    ta: 'காஞ்சிபுரம் பட்டு',
    from: 'Kanchipuram, Tamil Nadu',
    img: '/seed/kanchipuram-silk-saree-fabric.webp',
    feel: 'Heavy mulberry silk woven with zari. The border and body are often woven separately and interlocked by hand.',
    best: 'Weddings and big family functions',
    care: 'Dry clean. Store wrapped in muslin.',
    match: ['kanchipuram', 'mulberry'],
    product: 'kanchipuram-silk-saree',
  },
  {
    id: 'chettinad',
    name: 'Chettinad cotton',
    ta: 'செட்டிநாடு பருத்தி',
    from: 'Karaikudi, Tamil Nadu',
    img: '/seed/soft-cotton-daily-saree-fabric.webp',
    feel: 'Crisp, breathable cotton in bold checks and stripes with contrast borders.',
    best: 'Daily wear, office and summer',
    care: 'Gentle hand wash in cold water. Dry in shade.',
    match: ['chettinad'],
    product: 'soft-cotton-daily-saree',
  },
  {
    id: 'banarasi',
    name: 'Banarasi silk',
    ta: 'பனாரசி பட்டு',
    from: 'Varanasi, Uttar Pradesh',
    img: '/seed/banarasi-bridal-saree-fabric.webp',
    feel: 'Rich brocade with gold and silver zari motifs that sit raised on the silk.',
    best: 'Bridal and reception wear',
    care: 'Dry clean only. Refold every few months.',
    match: ['banarasi', 'katan'],
    product: 'banarasi-bridal-saree',
  },
  {
    id: 'chanderi',
    name: 'Chanderi',
    ta: 'சந்தேரி',
    from: 'Chanderi, Madhya Pradesh',
    img: '/seed/chanderi-lehenga-set-fabric.webp',
    feel: 'Light, sheer silk-cotton with a soft shine and small woven buttis.',
    best: 'Festive day functions',
    care: 'Dry clean or gentle hand wash.',
    match: ['chanderi'],
    product: 'chanderi-lehenga-set',
  },
  {
    id: 'handloom',
    name: 'Handloom cotton',
    ta: 'கைத்தறி பருத்தி',
    from: 'Weaving clusters across Tamil Nadu',
    img: '/seed/indigo-handloom-shirt-fabric.webp',
    feel: 'Woven on hand-operated looms, so every piece has small, honest irregularities.',
    best: 'Shirts and kurtas for long, warm days',
    care: 'Wash separately the first time. Warm iron.',
    match: ['handloom', 'linen', 'khadi'],
    product: 'indigo-handloom-shirt',
  },
  {
    id: 'organza',
    name: 'Organza',
    ta: 'ஆர்கன்சா',
    from: 'Modern looms',
    img: '/seed/organza-floral-saree-fabric.webp',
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
  { ta: 'தை', month: 'Thai', when: 'Jan to Feb', name: 'Pongal', note: 'New veshtis and sarees for the harvest festival. Wedding season begins.', months: [0, 1] },
  { ta: 'சித்திரை', month: 'Chithirai', when: 'Apr to May', name: 'Tamil New Year', note: 'Fresh cottons and silks to start the year.', months: [3, 4] },
  { ta: 'ஆடி', month: 'Aadi', when: 'Jul to Aug', name: 'Aadi offers', note: 'The season for the best prices on sarees and dress materials.', months: [6] },
  { ta: 'ஆவணி', month: 'Aavani', when: 'Aug to Sep', name: 'Wedding muhurtham', note: 'Bridal silks, veshti sets and family matching colours.', months: [7, 8] },
  { ta: 'ஐப்பசி', month: 'Aippasi', when: 'Oct to Nov', name: 'Deepavali', note: 'New clothes for the whole family.', months: [9] },
  { ta: 'கார்த்திகை', month: 'Karthigai', when: 'Nov to Dec', name: 'Karthigai Deepam', note: 'Silk for the lamp festival and the winter weddings.', months: [10, 11] },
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

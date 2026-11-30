// Men / Women / Kids helpers. A product's department comes from a `dept:<id>` tag
// (set in the admin product editor) or, failing that, from its category's
// "Navbar Departments" in the admin category editor.
export const DEPARTMENTS = [
  {
    id: 'men',
    name: 'Men',
    cssVar: '--ds-men',
    blurb: 'Handloom shirts, linen kurtas and gold-border veshtis, cut for comfort.',
    hero: '/assets/home/door-men.webp',
    occasions: ['Daily wear', 'Office', 'Festive', 'Wedding'],
  },
  {
    id: 'women',
    name: 'Women',
    cssVar: '--ds-women',
    blurb: 'Kanchipuram silks, block-print kurtis and lehengas for every occasion.',
    hero: '/assets/home/door-women.webp',
    occasions: ['Daily wear', 'Office', 'Festive', 'Wedding'],
  },
  {
    id: 'kids',
    name: 'Kids',
    cssVar: '--ds-kids',
    blurb: 'Twirl frocks, pattu pavadai and soft cotton sets, sized by age.',
    hero: '/assets/home/door-kids.webp',
    occasions: ['Play', 'School', 'Festive', 'Birthday'],
  },
];

export const DEPT_IDS = DEPARTMENTS.map((d) => d.id);
export const getDepartment = (id) => DEPARTMENTS.find((d) => d.id === id) || null;
export const deptColor = (id) => (getDepartment(id) ? `var(${getDepartment(id).cssVar})` : 'var(--ds-accent)');

export function productDepartment(product, collections = []) {
  if (!product) return null;
  if (product.department && DEPT_IDS.includes(product.department)) return product.department;
  const tag = (product.tags || []).find((t) => typeof t === 'string' && t.toLowerCase().startsWith('dept:'));
  if (tag) {
    const id = tag.slice(5).toLowerCase();
    if (DEPT_IDS.includes(id)) return id;
  }
  const cat = collections.find((c) => c.slug === product.category);
  const fromCat = (cat?.parentCategories || []).find((p) => DEPT_IDS.includes(p));
  return fromCat || null;
}

export function categoriesForDepartment(collections, deptId) {
  return collections.filter((c) => (c.parentCategories || []).includes(deptId));
}

export const SIZE_PRESETS = {
  men: ['S', 'M', 'L', 'XL', '2XL', '3XL'],
  women: ['XS', 'S', 'M', 'L', 'XL', '2XL'],
  kids: ['0-6M', '1-2Y', '3-4Y', '5-6Y', '7-8Y', '9-10Y', '11-12Y'],
  baby: ['0-3M', '3-6M', '6-12M', '12-18M'],
  free: ['Free Size'],
};

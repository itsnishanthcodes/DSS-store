// Seeded demo catalog for DSS. Generated; replace with real data once the database is connected.
/* eslint-disable */
export const SEED_CATEGORIES: any[] = [
  {
    "id": "seed-cat-01",
    "name": "Shirts",
    "slug": "mens-shirts",
    "description": "Handloom and cotton shirts for office and weekends.",
    "imageUrl": "/seed/cat-mens-shirts.webp",
    "isActive": true,
    "sortOrder": 0,
    "parentCategories": [
      "men"
    ]
  },
  {
    "id": "seed-cat-02",
    "name": "T-Shirts",
    "slug": "mens-tshirts",
    "description": "Soft everyday cotton tees.",
    "imageUrl": "/seed/cat-mens-tshirts.webp",
    "isActive": true,
    "sortOrder": 1,
    "parentCategories": [
      "men",
      "newarrivals"
    ]
  },
  {
    "id": "seed-cat-03",
    "name": "Kurtas",
    "slug": "mens-kurtas",
    "description": "Linen and silk-blend kurtas for festivals.",
    "imageUrl": "/seed/cat-mens-kurtas.webp",
    "isActive": true,
    "sortOrder": 2,
    "parentCategories": [
      "men",
      "festive"
    ]
  },
  {
    "id": "seed-cat-04",
    "name": "Trousers & Jeans",
    "slug": "mens-trousers",
    "description": "Chinos, formal trousers and denim.",
    "imageUrl": "/seed/cat-mens-trousers.webp",
    "isActive": true,
    "sortOrder": 3,
    "parentCategories": [
      "men"
    ]
  },
  {
    "id": "seed-cat-05",
    "name": "Dhotis & Veshtis",
    "slug": "veshtis",
    "description": "Pure cotton veshtis with zari borders.",
    "imageUrl": "/seed/cat-veshtis.webp",
    "isActive": true,
    "sortOrder": 4,
    "parentCategories": [
      "men",
      "festive"
    ]
  },
  {
    "id": "seed-cat-06",
    "name": "Sarees",
    "slug": "sarees",
    "description": "Kanchipuram silk, cotton and soft silk sarees.",
    "imageUrl": "/seed/cat-sarees.webp",
    "isActive": true,
    "sortOrder": 5,
    "parentCategories": [
      "women",
      "festive"
    ]
  },
  {
    "id": "seed-cat-07",
    "name": "Kurtis",
    "slug": "kurtis",
    "description": "Block-print, rayon and cotton kurtis.",
    "imageUrl": "/seed/cat-kurtis.webp",
    "isActive": true,
    "sortOrder": 6,
    "parentCategories": [
      "women",
      "newarrivals"
    ]
  },
  {
    "id": "seed-cat-08",
    "name": "Salwar Sets",
    "slug": "salwar-sets",
    "description": "Churidar and salwar sets with dupatta.",
    "imageUrl": "/seed/cat-salwar-sets.webp",
    "isActive": true,
    "sortOrder": 7,
    "parentCategories": [
      "women"
    ]
  },
  {
    "id": "seed-cat-09",
    "name": "Lehengas",
    "slug": "lehengas",
    "description": "Chanderi and silk lehengas for weddings.",
    "imageUrl": "/seed/cat-lehengas.webp",
    "isActive": true,
    "sortOrder": 8,
    "parentCategories": [
      "women",
      "festive"
    ]
  },
  {
    "id": "seed-cat-10",
    "name": "Tops & Dresses",
    "slug": "womens-dresses",
    "description": "Easy western dresses and tops.",
    "imageUrl": "/seed/cat-womens-dresses.webp",
    "isActive": true,
    "sortOrder": 9,
    "parentCategories": [
      "women",
      "newarrivals"
    ]
  },
  {
    "id": "seed-cat-11",
    "name": "Frocks",
    "slug": "girls-frocks",
    "description": "Twirl frocks for parties and play.",
    "imageUrl": "/seed/cat-girls-frocks.webp",
    "isActive": true,
    "sortOrder": 10,
    "parentCategories": [
      "kids"
    ]
  },
  {
    "id": "seed-cat-12",
    "name": "Boys Sets",
    "slug": "boys-sets",
    "description": "Tee and shorts sets for everyday.",
    "imageUrl": "/seed/cat-boys-sets.webp",
    "isActive": true,
    "sortOrder": 11,
    "parentCategories": [
      "kids",
      "newarrivals"
    ]
  },
  {
    "id": "seed-cat-13",
    "name": "Kids Ethnic",
    "slug": "kids-ethnic",
    "description": "Pattu pavadai and kurta sets for little ones.",
    "imageUrl": "/seed/cat-kids-ethnic.webp",
    "isActive": true,
    "sortOrder": 12,
    "parentCategories": [
      "kids",
      "festive"
    ]
  },
  {
    "id": "seed-cat-14",
    "name": "Babywear",
    "slug": "babywear",
    "description": "Soft cotton rompers and sets for babies.",
    "imageUrl": "/seed/cat-babywear.webp",
    "isActive": true,
    "sortOrder": 13,
    "parentCategories": [
      "kids"
    ]
  }
];

export const SEED_PRODUCTS: any[] = [
  {
    "id": "seed-001",
    "title": "Indigo Handloom Shirt",
    "handle": "indigo-handloom-shirt",
    "description": "A breathable shirt cut for all-day comfort, with a neat collar and even stitching. Easy to dress up for office or down for weekends.",
    "category": "mens-shirts",
    "department": "men",
    "price": 899,
    "originalPrice": 1299,
    "discountPercentage": 31,
    "images": [
      "/seed/indigo-handloom-shirt.webp",
      "/seed/indigo-handloom-shirt-fabric.webp"
    ],
    "featuredImage": "/seed/indigo-handloom-shirt.webp",
    "sizes": [
      "S",
      "M",
      "L",
      "XL",
      "2XL",
      "3XL"
    ],
    "colors": [
      "Indigo",
      "White"
    ],
    "fabric": "100% Handloom Cotton",
    "fit": "Regular Fit",
    "careInstructions": "Machine wash cold with like colours. Do not bleach. Dry in shade. Warm iron.",
    "stockQuantity": 67,
    "sizeStock": {
      "S": 6,
      "M": 9,
      "L": 12,
      "XL": 15,
      "2XL": 18,
      "3XL": 7
    },
    "inStock": true,
    "sku": "DSS-1001",
    "tags": [
      "bestseller",
      "featured",
      "dept:men"
    ],
    "vendor": "DSS",
    "status": "published",
    "rating": 0,
    "reviewCount": 0,
    "createdAt": "2026-11-27T10:00:00.000Z",
    "updatedAt": "2026-11-27T10:00:00.000Z"
  },
  {
    "id": "seed-002",
    "title": "Classic White Formal Shirt",
    "handle": "classic-white-formal-shirt",
    "description": "A breathable shirt cut for all-day comfort, with a neat collar and even stitching. Easy to dress up for office or down for weekends.",
    "category": "mens-shirts",
    "department": "men",
    "price": 799,
    "originalPrice": 999,
    "discountPercentage": 20,
    "images": [
      "/seed/classic-white-formal-shirt.webp",
      "/seed/classic-white-formal-shirt-fabric.webp"
    ],
    "featuredImage": "/seed/classic-white-formal-shirt.webp",
    "sizes": [
      "S",
      "M",
      "L",
      "XL",
      "2XL",
      "3XL"
    ],
    "colors": [
      "White",
      "Sky Blue"
    ],
    "fabric": "Cotton Poplin",
    "fit": "Slim Fit",
    "careInstructions": "Machine wash cold with like colours. Do not bleach. Dry in shade. Warm iron.",
    "stockQuantity": 73,
    "sizeStock": {
      "S": 7,
      "M": 10,
      "L": 13,
      "XL": 16,
      "2XL": 19,
      "3XL": 8
    },
    "inStock": true,
    "sku": "DSS-1002",
    "tags": [
      "new-arrival",
      "dept:men"
    ],
    "vendor": "DSS",
    "status": "published",
    "rating": 0,
    "reviewCount": 0,
    "createdAt": "2026-11-26T10:00:00.000Z",
    "updatedAt": "2026-11-27T10:00:00.000Z"
  },
  {
    "id": "seed-003",
    "title": "Checked Weekend Shirt",
    "handle": "checked-weekend-shirt",
    "description": "A breathable shirt cut for all-day comfort, with a neat collar and even stitching. Easy to dress up for office or down for weekends.",
    "category": "mens-shirts",
    "department": "men",
    "price": 849,
    "originalPrice": 1199,
    "discountPercentage": 29,
    "images": [
      "/seed/checked-weekend-shirt.webp",
      "/seed/checked-weekend-shirt-fabric.webp"
    ],
    "featuredImage": "/seed/checked-weekend-shirt.webp",
    "sizes": [
      "S",
      "M",
      "L",
      "XL",
      "2XL",
      "3XL"
    ],
    "colors": [
      "Maroon",
      "Olive"
    ],
    "fabric": "Yarn-dyed Cotton",
    "fit": "Regular Fit",
    "careInstructions": "Machine wash cold with like colours. Do not bleach. Dry in shade. Warm iron.",
    "stockQuantity": 65,
    "sizeStock": {
      "S": 8,
      "M": 11,
      "L": 14,
      "XL": 17,
      "2XL": 6,
      "3XL": 9
    },
    "inStock": true,
    "sku": "DSS-1003",
    "tags": [
      "dept:men"
    ],
    "vendor": "DSS",
    "status": "published",
    "rating": 0,
    "reviewCount": 0,
    "createdAt": "2026-11-25T10:00:00.000Z",
    "updatedAt": "2026-11-27T10:00:00.000Z"
  },
  {
    "id": "seed-004",
    "title": "Everyday Crew Tee",
    "handle": "everyday-crew-tee",
    "description": "Soft, durable cotton that keeps its shape wash after wash. A daily essential in colours that go with everything.",
    "category": "mens-tshirts",
    "department": "men",
    "price": 399,
    "originalPrice": 499,
    "discountPercentage": 20,
    "images": [
      "/seed/everyday-crew-tee.webp",
      "/seed/everyday-crew-tee-fabric.webp"
    ],
    "featuredImage": "/seed/everyday-crew-tee.webp",
    "sizes": [
      "S",
      "M",
      "L",
      "XL",
      "2XL",
      "3XL"
    ],
    "colors": [
      "Bottle Green",
      "Black",
      "Navy"
    ],
    "fabric": "100% Cotton, 180 GSM",
    "fit": "Regular Fit",
    "careInstructions": "Machine wash cold with like colours. Do not bleach. Dry in shade. Warm iron.",
    "stockQuantity": 71,
    "sizeStock": {
      "S": 9,
      "M": 12,
      "L": 15,
      "XL": 18,
      "2XL": 7,
      "3XL": 10
    },
    "inStock": true,
    "sku": "DSS-1004",
    "tags": [
      "new-arrival",
      "dept:men"
    ],
    "vendor": "DSS",
    "status": "published",
    "rating": 0,
    "reviewCount": 0,
    "createdAt": "2026-11-24T10:00:00.000Z",
    "updatedAt": "2026-11-27T10:00:00.000Z"
  },
  {
    "id": "seed-005",
    "title": "Striped Polo Tee",
    "handle": "striped-polo-tee",
    "description": "Soft, durable cotton that keeps its shape wash after wash. A daily essential in colours that go with everything.",
    "category": "mens-tshirts",
    "department": "men",
    "price": 549,
    "originalPrice": 699,
    "discountPercentage": 21,
    "images": [
      "/seed/striped-polo-tee.webp",
      "/seed/striped-polo-tee-fabric.webp"
    ],
    "featuredImage": "/seed/striped-polo-tee.webp",
    "sizes": [
      "S",
      "M",
      "L",
      "XL",
      "2XL",
      "3XL"
    ],
    "colors": [
      "Charcoal",
      "Navy"
    ],
    "fabric": "Cotton Pique",
    "fit": "Regular Fit",
    "careInstructions": "Machine wash cold with like colours. Do not bleach. Dry in shade. Warm iron.",
    "stockQuantity": 77,
    "sizeStock": {
      "S": 10,
      "M": 13,
      "L": 16,
      "XL": 19,
      "2XL": 8,
      "3XL": 11
    },
    "inStock": true,
    "sku": "DSS-1005",
    "tags": [
      "dept:men"
    ],
    "vendor": "DSS",
    "status": "published",
    "rating": 0,
    "reviewCount": 0,
    "createdAt": "2026-11-23T10:00:00.000Z",
    "updatedAt": "2026-11-27T10:00:00.000Z"
  },
  {
    "id": "seed-006",
    "title": "Linen Festive Kurta",
    "handle": "linen-festive-kurta",
    "description": "Made for festivals, functions and family visits. Comfortable through long days, with fine detailing at the placket and hem.",
    "category": "mens-kurtas",
    "department": "men",
    "price": 1199,
    "originalPrice": 1499,
    "discountPercentage": 20,
    "images": [
      "/seed/linen-festive-kurta.webp",
      "/seed/linen-festive-kurta-fabric.webp"
    ],
    "featuredImage": "/seed/linen-festive-kurta.webp",
    "sizes": [
      "S",
      "M",
      "L",
      "XL",
      "2XL",
      "3XL"
    ],
    "colors": [
      "Sand",
      "Ivory"
    ],
    "fabric": "Pure Linen",
    "fit": "Regular Fit",
    "careInstructions": "Machine wash cold with like colours. Do not bleach. Dry in shade. Warm iron.",
    "stockQuantity": 69,
    "sizeStock": {
      "S": 11,
      "M": 14,
      "L": 17,
      "XL": 6,
      "2XL": 9,
      "3XL": 12
    },
    "inStock": true,
    "sku": "DSS-1006",
    "tags": [
      "featured",
      "festive",
      "dept:men"
    ],
    "vendor": "DSS",
    "status": "published",
    "rating": 0,
    "reviewCount": 0,
    "createdAt": "2026-11-22T10:00:00.000Z",
    "updatedAt": "2026-11-27T10:00:00.000Z"
  },
  {
    "id": "seed-007",
    "title": "Silk Blend Wedding Kurta",
    "handle": "silk-blend-wedding-kurta",
    "description": "Made for festivals, functions and family visits. Comfortable through long days, with fine detailing at the placket and hem.",
    "category": "mens-kurtas",
    "department": "men",
    "price": 1899,
    "originalPrice": 2499,
    "discountPercentage": 24,
    "images": [
      "/seed/silk-blend-wedding-kurta.webp",
      "/seed/silk-blend-wedding-kurta-fabric.webp"
    ],
    "featuredImage": "/seed/silk-blend-wedding-kurta.webp",
    "sizes": [
      "S",
      "M",
      "L",
      "XL",
      "2XL",
      "3XL"
    ],
    "colors": [
      "Maroon",
      "Gold"
    ],
    "fabric": "Art Silk Blend",
    "fit": "Regular Fit",
    "careInstructions": "Dry clean only. Store folded in a muslin cloth, away from direct sunlight.",
    "stockQuantity": 75,
    "sizeStock": {
      "S": 12,
      "M": 15,
      "L": 18,
      "XL": 7,
      "2XL": 10,
      "3XL": 13
    },
    "inStock": true,
    "sku": "DSS-1007",
    "tags": [
      "festive",
      "bestseller",
      "dept:men"
    ],
    "vendor": "DSS",
    "status": "published",
    "rating": 0,
    "reviewCount": 0,
    "createdAt": "2026-11-21T10:00:00.000Z",
    "updatedAt": "2026-11-27T10:00:00.000Z"
  },
  {
    "id": "seed-008",
    "title": "Stretch Cotton Chinos",
    "handle": "stretch-cotton-chinos",
    "description": "Smart trousers with a little stretch for comfort. Pairs with shirts, tees and kurtas alike.",
    "category": "mens-trousers",
    "department": "men",
    "price": 999,
    "originalPrice": 1299,
    "discountPercentage": 23,
    "images": [
      "/seed/stretch-cotton-chinos.webp",
      "/seed/stretch-cotton-chinos-fabric.webp"
    ],
    "featuredImage": "/seed/stretch-cotton-chinos.webp",
    "sizes": [
      "28",
      "30",
      "32",
      "34",
      "36",
      "38"
    ],
    "colors": [
      "Khaki",
      "Navy"
    ],
    "fabric": "Cotton Twill with Stretch",
    "fit": "Slim Fit",
    "careInstructions": "Machine wash cold with like colours. Do not bleach. Dry in shade. Warm iron.",
    "stockQuantity": 81,
    "sizeStock": {
      "28": 13,
      "30": 16,
      "32": 19,
      "34": 8,
      "36": 11,
      "38": 14
    },
    "inStock": true,
    "sku": "DSS-1008",
    "tags": [
      "dept:men"
    ],
    "vendor": "DSS",
    "status": "published",
    "rating": 0,
    "reviewCount": 0,
    "createdAt": "2026-11-20T10:00:00.000Z",
    "updatedAt": "2026-11-27T10:00:00.000Z"
  },
  {
    "id": "seed-009",
    "title": "Gold Border Cotton Veshti",
    "handle": "gold-border-cotton-veshti",
    "description": "Traditional veshti woven in soft cotton with a rich zari border. Pre-washed and ready to wear for poojas, weddings and festivals.",
    "category": "veshtis",
    "department": "men",
    "price": 549,
    "originalPrice": 699,
    "discountPercentage": 21,
    "images": [
      "/seed/gold-border-cotton-veshti.webp",
      "/seed/gold-border-cotton-veshti-fabric.webp"
    ],
    "featuredImage": "/seed/gold-border-cotton-veshti.webp",
    "sizes": [
      "Free Size"
    ],
    "colors": [
      "White & Gold"
    ],
    "fabric": "100% Cotton",
    "fit": "Free Size, 4 m",
    "careInstructions": "Machine wash cold with like colours. Do not bleach. Dry in shade. Warm iron.",
    "stockQuantity": 14,
    "sizeStock": {
      "Free Size": 14
    },
    "inStock": true,
    "sku": "DSS-1009",
    "tags": [
      "bestseller",
      "festive",
      "dept:men"
    ],
    "vendor": "DSS",
    "status": "published",
    "rating": 0,
    "reviewCount": 0,
    "createdAt": "2026-11-19T10:00:00.000Z",
    "updatedAt": "2026-11-27T10:00:00.000Z"
  },
  {
    "id": "seed-010",
    "title": "Silk Kara Veshti Set",
    "handle": "silk-kara-veshti-set",
    "description": "Traditional veshti woven in soft cotton with a rich zari border. Pre-washed and ready to wear for poojas, weddings and festivals.",
    "category": "veshtis",
    "department": "men",
    "price": 1299,
    "originalPrice": 1599,
    "discountPercentage": 19,
    "images": [
      "/seed/silk-kara-veshti-set.webp",
      "/seed/silk-kara-veshti-set-fabric.webp"
    ],
    "featuredImage": "/seed/silk-kara-veshti-set.webp",
    "sizes": [
      "Free Size"
    ],
    "colors": [
      "Cream & Red"
    ],
    "fabric": "Silk Cotton",
    "fit": "Free Size, 4 m with angavastram",
    "careInstructions": "Dry clean only. Store folded in a muslin cloth, away from direct sunlight.",
    "stockQuantity": 15,
    "sizeStock": {
      "Free Size": 15
    },
    "inStock": true,
    "sku": "DSS-1010",
    "tags": [
      "festive",
      "dept:men"
    ],
    "vendor": "DSS",
    "status": "published",
    "rating": 0,
    "reviewCount": 0,
    "createdAt": "2026-11-18T10:00:00.000Z",
    "updatedAt": "2026-11-27T10:00:00.000Z"
  },
  {
    "id": "seed-011",
    "title": "Kanchipuram Silk Saree",
    "handle": "kanchipuram-silk-saree",
    "description": "Woven with care and finished with a contrast border and pallu. Comes with an unstitched blouse piece.",
    "category": "sarees",
    "department": "women",
    "price": 4999,
    "originalPrice": 6499,
    "discountPercentage": 23,
    "images": [
      "/seed/kanchipuram-silk-saree.webp",
      "/seed/kanchipuram-silk-saree-fabric.webp"
    ],
    "featuredImage": "/seed/kanchipuram-silk-saree.webp",
    "sizes": [
      "Free Size"
    ],
    "colors": [
      "Ruby Red",
      "Royal Blue",
      "Emerald"
    ],
    "fabric": "Pure Mulberry Silk with Zari",
    "fit": "Free Size, 5.5 m + 0.8 m blouse",
    "careInstructions": "Dry clean only. Store folded in a muslin cloth, away from direct sunlight.",
    "stockQuantity": 16,
    "sizeStock": {
      "Free Size": 16
    },
    "inStock": true,
    "sku": "DSS-1011",
    "tags": [
      "featured",
      "bestseller",
      "festive",
      "dept:women"
    ],
    "vendor": "DSS",
    "status": "published",
    "rating": 0,
    "reviewCount": 0,
    "createdAt": "2026-11-17T10:00:00.000Z",
    "updatedAt": "2026-11-27T10:00:00.000Z"
  },
  {
    "id": "seed-012",
    "title": "Soft Cotton Daily Saree",
    "handle": "soft-cotton-daily-saree",
    "description": "Woven with care and finished with a contrast border and pallu. Comes with an unstitched blouse piece.",
    "category": "sarees",
    "department": "women",
    "price": 1299,
    "originalPrice": 1599,
    "discountPercentage": 19,
    "images": [
      "/seed/soft-cotton-daily-saree.webp",
      "/seed/soft-cotton-daily-saree-fabric.webp"
    ],
    "featuredImage": "/seed/soft-cotton-daily-saree.webp",
    "sizes": [
      "Free Size"
    ],
    "colors": [
      "Teal",
      "Mustard"
    ],
    "fabric": "Chettinad Cotton",
    "fit": "Free Size, 5.5 m + 0.8 m blouse",
    "careInstructions": "Machine wash cold with like colours. Do not bleach. Dry in shade. Warm iron.",
    "stockQuantity": 17,
    "sizeStock": {
      "Free Size": 17
    },
    "inStock": true,
    "sku": "DSS-1012",
    "tags": [
      "new-arrival",
      "dept:women"
    ],
    "vendor": "DSS",
    "status": "published",
    "rating": 0,
    "reviewCount": 0,
    "createdAt": "2026-11-16T10:00:00.000Z",
    "updatedAt": "2026-11-27T10:00:00.000Z"
  },
  {
    "id": "seed-013",
    "title": "Banarasi Bridal Saree",
    "handle": "banarasi-bridal-saree",
    "description": "Woven with care and finished with a contrast border and pallu. Comes with an unstitched blouse piece.",
    "category": "sarees",
    "department": "women",
    "price": 7499,
    "originalPrice": 9999,
    "discountPercentage": 25,
    "images": [
      "/seed/banarasi-bridal-saree.webp",
      "/seed/banarasi-bridal-saree-fabric.webp"
    ],
    "featuredImage": "/seed/banarasi-bridal-saree.webp",
    "sizes": [
      "Free Size"
    ],
    "colors": [
      "Wine",
      "Gold"
    ],
    "fabric": "Banarasi Katan Silk",
    "fit": "Free Size, 6.3 m with blouse",
    "careInstructions": "Dry clean only. Store folded in a muslin cloth, away from direct sunlight.",
    "stockQuantity": 18,
    "sizeStock": {
      "Free Size": 18
    },
    "inStock": true,
    "sku": "DSS-1013",
    "tags": [
      "festive",
      "dept:women"
    ],
    "vendor": "DSS",
    "status": "published",
    "rating": 0,
    "reviewCount": 0,
    "createdAt": "2026-11-15T10:00:00.000Z",
    "updatedAt": "2026-11-27T10:00:00.000Z"
  },
  {
    "id": "seed-014",
    "title": "Organza Floral Saree",
    "handle": "organza-floral-saree",
    "description": "Woven with care and finished with a contrast border and pallu. Comes with an unstitched blouse piece.",
    "category": "sarees",
    "department": "women",
    "price": 2499,
    "originalPrice": 3299,
    "discountPercentage": 24,
    "images": [
      "/seed/organza-floral-saree.webp",
      "/seed/organza-floral-saree-fabric.webp"
    ],
    "featuredImage": "/seed/organza-floral-saree.webp",
    "sizes": [
      "Free Size"
    ],
    "colors": [
      "Blush Pink",
      "Mint"
    ],
    "fabric": "Organza",
    "fit": "Free Size, 5.5 m + 0.8 m blouse",
    "careInstructions": "Machine wash cold with like colours. Do not bleach. Dry in shade. Warm iron.",
    "stockQuantity": 19,
    "sizeStock": {
      "Free Size": 19
    },
    "inStock": true,
    "sku": "DSS-1014",
    "tags": [
      "new-arrival",
      "featured",
      "dept:women"
    ],
    "vendor": "DSS",
    "status": "published",
    "rating": 0,
    "reviewCount": 0,
    "createdAt": "2026-11-14T10:00:00.000Z",
    "updatedAt": "2026-11-27T10:00:00.000Z"
  },
  {
    "id": "seed-015",
    "title": "Block-print Cotton Kurti",
    "handle": "block-print-cotton-kurti",
    "description": "An easy kurti for college, office or outings. Pair with leggings, palazzos or jeans.",
    "category": "kurtis",
    "department": "women",
    "price": 749,
    "originalPrice": 999,
    "discountPercentage": 25,
    "images": [
      "/seed/block-print-cotton-kurti.webp",
      "/seed/block-print-cotton-kurti-fabric.webp"
    ],
    "featuredImage": "/seed/block-print-cotton-kurti.webp",
    "sizes": [
      "XS",
      "S",
      "M",
      "L",
      "XL",
      "2XL"
    ],
    "colors": [
      "Mustard",
      "Indigo"
    ],
    "fabric": "Hand Block-printed Cotton",
    "fit": "A-line",
    "careInstructions": "Machine wash cold with like colours. Do not bleach. Dry in shade. Warm iron.",
    "stockQuantity": 67,
    "sizeStock": {
      "XS": 6,
      "S": 9,
      "M": 12,
      "L": 15,
      "XL": 18,
      "2XL": 7
    },
    "inStock": true,
    "sku": "DSS-1015",
    "tags": [
      "bestseller",
      "new-arrival",
      "dept:women"
    ],
    "vendor": "DSS",
    "status": "published",
    "rating": 0,
    "reviewCount": 0,
    "createdAt": "2026-11-13T10:00:00.000Z",
    "updatedAt": "2026-11-27T10:00:00.000Z"
  },
  {
    "id": "seed-016",
    "title": "Rayon Striped Kurti",
    "handle": "rayon-striped-kurti",
    "description": "An easy kurti for college, office or outings. Pair with leggings, palazzos or jeans.",
    "category": "kurtis",
    "department": "women",
    "price": 699,
    "originalPrice": 899,
    "discountPercentage": 22,
    "images": [
      "/seed/rayon-striped-kurti.webp",
      "/seed/rayon-striped-kurti-fabric.webp"
    ],
    "featuredImage": "/seed/rayon-striped-kurti.webp",
    "sizes": [
      "XS",
      "S",
      "M",
      "L",
      "XL",
      "2XL"
    ],
    "colors": [
      "Blue",
      "Black"
    ],
    "fabric": "Rayon",
    "fit": "Straight Fit",
    "careInstructions": "Machine wash cold with like colours. Do not bleach. Dry in shade. Warm iron.",
    "stockQuantity": 73,
    "sizeStock": {
      "XS": 7,
      "S": 10,
      "M": 13,
      "L": 16,
      "XL": 19,
      "2XL": 8
    },
    "inStock": true,
    "sku": "DSS-1016",
    "tags": [
      "dept:women"
    ],
    "vendor": "DSS",
    "status": "published",
    "rating": 0,
    "reviewCount": 0,
    "createdAt": "2026-11-12T10:00:00.000Z",
    "updatedAt": "2026-11-27T10:00:00.000Z"
  },
  {
    "id": "seed-017",
    "title": "Anarkali Floral Kurti",
    "handle": "anarkali-floral-kurti",
    "description": "An easy kurti for college, office or outings. Pair with leggings, palazzos or jeans.",
    "category": "kurtis",
    "department": "women",
    "price": 1099,
    "originalPrice": 1399,
    "discountPercentage": 21,
    "images": [
      "/seed/anarkali-floral-kurti.webp",
      "/seed/anarkali-floral-kurti-fabric.webp"
    ],
    "featuredImage": "/seed/anarkali-floral-kurti.webp",
    "sizes": [
      "XS",
      "S",
      "M",
      "L",
      "XL",
      "2XL"
    ],
    "colors": [
      "Peacock Blue"
    ],
    "fabric": "Cotton Mul",
    "fit": "Flared",
    "careInstructions": "Machine wash cold with like colours. Do not bleach. Dry in shade. Warm iron.",
    "stockQuantity": 65,
    "sizeStock": {
      "XS": 8,
      "S": 11,
      "M": 14,
      "L": 17,
      "XL": 6,
      "2XL": 9
    },
    "inStock": true,
    "sku": "DSS-1017",
    "tags": [
      "featured",
      "dept:women"
    ],
    "vendor": "DSS",
    "status": "published",
    "rating": 0,
    "reviewCount": 0,
    "createdAt": "2026-11-11T10:00:00.000Z",
    "updatedAt": "2026-11-27T10:00:00.000Z"
  },
  {
    "id": "seed-018",
    "title": "Churidar Salwar Set",
    "handle": "churidar-salwar-set",
    "description": "A complete set with kurta, bottom and dupatta, ready for festivals and family functions.",
    "category": "salwar-sets",
    "department": "women",
    "price": 1499,
    "originalPrice": 1999,
    "discountPercentage": 25,
    "images": [
      "/seed/churidar-salwar-set.webp",
      "/seed/churidar-salwar-set-fabric.webp"
    ],
    "featuredImage": "/seed/churidar-salwar-set.webp",
    "sizes": [
      "XS",
      "S",
      "M",
      "L",
      "XL",
      "2XL"
    ],
    "colors": [
      "Teal",
      "Wine"
    ],
    "fabric": "Cotton Silk",
    "fit": "Regular Fit, with dupatta",
    "careInstructions": "Dry clean only. Store folded in a muslin cloth, away from direct sunlight.",
    "stockQuantity": 71,
    "sizeStock": {
      "XS": 9,
      "S": 12,
      "M": 15,
      "L": 18,
      "XL": 7,
      "2XL": 10
    },
    "inStock": true,
    "sku": "DSS-1018",
    "tags": [
      "festive",
      "dept:women"
    ],
    "vendor": "DSS",
    "status": "published",
    "rating": 0,
    "reviewCount": 0,
    "createdAt": "2026-11-10T10:00:00.000Z",
    "updatedAt": "2026-11-27T10:00:00.000Z"
  },
  {
    "id": "seed-019",
    "title": "Chanderi Lehenga Set",
    "handle": "chanderi-lehenga-set",
    "description": "A flared, twirl-ready lehenga with a rich border, made for weddings and celebrations.",
    "category": "lehengas",
    "department": "women",
    "price": 3499,
    "originalPrice": 4299,
    "discountPercentage": 19,
    "images": [
      "/seed/chanderi-lehenga-set.webp",
      "/seed/chanderi-lehenga-set-fabric.webp"
    ],
    "featuredImage": "/seed/chanderi-lehenga-set.webp",
    "sizes": [
      "XS",
      "S",
      "M",
      "L",
      "XL",
      "2XL"
    ],
    "colors": [
      "Purple",
      "Pink"
    ],
    "fabric": "Chanderi Silk",
    "fit": "Flared, semi-stitched",
    "careInstructions": "Dry clean only. Store folded in a muslin cloth, away from direct sunlight.",
    "stockQuantity": 77,
    "sizeStock": {
      "XS": 10,
      "S": 13,
      "M": 16,
      "L": 19,
      "XL": 8,
      "2XL": 11
    },
    "inStock": true,
    "sku": "DSS-1019",
    "tags": [
      "featured",
      "festive",
      "dept:women"
    ],
    "vendor": "DSS",
    "status": "published",
    "rating": 0,
    "reviewCount": 0,
    "createdAt": "2026-11-09T10:00:00.000Z",
    "updatedAt": "2026-11-27T10:00:00.000Z"
  },
  {
    "id": "seed-020",
    "title": "Wrap Midi Dress",
    "handle": "wrap-midi-dress",
    "description": "A light, flowing dress that moves with you. Made for brunches, outings and holidays.",
    "category": "womens-dresses",
    "department": "women",
    "price": 999,
    "originalPrice": 1299,
    "discountPercentage": 23,
    "images": [
      "/seed/wrap-midi-dress.webp",
      "/seed/wrap-midi-dress-fabric.webp"
    ],
    "featuredImage": "/seed/wrap-midi-dress.webp",
    "sizes": [
      "XS",
      "S",
      "M",
      "L",
      "XL",
      "2XL"
    ],
    "colors": [
      "Coral",
      "Sage"
    ],
    "fabric": "Viscose Crepe",
    "fit": "Relaxed Fit",
    "careInstructions": "Machine wash cold with like colours. Do not bleach. Dry in shade. Warm iron.",
    "stockQuantity": 69,
    "sizeStock": {
      "XS": 11,
      "S": 14,
      "M": 17,
      "L": 6,
      "XL": 9,
      "2XL": 12
    },
    "inStock": true,
    "sku": "DSS-1020",
    "tags": [
      "new-arrival",
      "dept:women"
    ],
    "vendor": "DSS",
    "status": "published",
    "rating": 0,
    "reviewCount": 0,
    "createdAt": "2026-11-08T10:00:00.000Z",
    "updatedAt": "2026-11-27T10:00:00.000Z"
  },
  {
    "id": "seed-021",
    "title": "Twirl Party Frock",
    "handle": "twirl-party-frock",
    "description": "A twirl-ready frock with soft lining that is kind to young skin. Made for parties and play.",
    "category": "girls-frocks",
    "department": "kids",
    "price": 599,
    "originalPrice": 799,
    "discountPercentage": 25,
    "images": [
      "/seed/twirl-party-frock.webp",
      "/seed/twirl-party-frock-fabric.webp"
    ],
    "featuredImage": "/seed/twirl-party-frock.webp",
    "sizes": [
      "0-6M",
      "1-2Y",
      "3-4Y",
      "5-6Y",
      "7-8Y",
      "9-10Y",
      "11-12Y"
    ],
    "colors": [
      "Pink",
      "Lilac"
    ],
    "fabric": "Cotton with Net Layer",
    "fit": "Flared",
    "careInstructions": "Machine wash cold with like colours. Do not bleach. Dry in shade. Warm iron.",
    "stockQuantity": 91,
    "sizeStock": {
      "0-6M": 12,
      "1-2Y": 15,
      "3-4Y": 18,
      "5-6Y": 7,
      "7-8Y": 10,
      "9-10Y": 13,
      "11-12Y": 16
    },
    "inStock": true,
    "sku": "DSS-1021",
    "tags": [
      "bestseller",
      "featured",
      "dept:kids"
    ],
    "vendor": "DSS",
    "status": "published",
    "rating": 0,
    "reviewCount": 0,
    "createdAt": "2026-11-27T10:00:00.000Z",
    "updatedAt": "2026-11-27T10:00:00.000Z"
  },
  {
    "id": "seed-022",
    "title": "Cotton Sun Frock",
    "handle": "cotton-sun-frock",
    "description": "A twirl-ready frock with soft lining that is kind to young skin. Made for parties and play.",
    "category": "girls-frocks",
    "department": "kids",
    "price": 399,
    "originalPrice": 549,
    "discountPercentage": 27,
    "images": [
      "/seed/cotton-sun-frock.webp",
      "/seed/cotton-sun-frock-fabric.webp"
    ],
    "featuredImage": "/seed/cotton-sun-frock.webp",
    "sizes": [
      "0-6M",
      "1-2Y",
      "3-4Y",
      "5-6Y",
      "7-8Y",
      "9-10Y",
      "11-12Y"
    ],
    "colors": [
      "Mint",
      "Yellow"
    ],
    "fabric": "100% Cotton",
    "fit": "Regular Fit",
    "careInstructions": "Machine wash cold with like colours. Do not bleach. Dry in shade. Warm iron.",
    "stockQuantity": 98,
    "sizeStock": {
      "0-6M": 13,
      "1-2Y": 16,
      "3-4Y": 19,
      "5-6Y": 8,
      "7-8Y": 11,
      "9-10Y": 14,
      "11-12Y": 17
    },
    "inStock": true,
    "sku": "DSS-1022",
    "tags": [
      "new-arrival",
      "dept:kids"
    ],
    "vendor": "DSS",
    "status": "published",
    "rating": 0,
    "reviewCount": 0,
    "createdAt": "2026-11-26T10:00:00.000Z",
    "updatedAt": "2026-11-27T10:00:00.000Z"
  },
  {
    "id": "seed-023",
    "title": "Floral Birthday Frock",
    "handle": "floral-birthday-frock",
    "description": "A twirl-ready frock with soft lining that is kind to young skin. Made for parties and play.",
    "category": "girls-frocks",
    "department": "kids",
    "price": 749,
    "originalPrice": 999,
    "discountPercentage": 25,
    "images": [
      "/seed/floral-birthday-frock.webp",
      "/seed/floral-birthday-frock-fabric.webp"
    ],
    "featuredImage": "/seed/floral-birthday-frock.webp",
    "sizes": [
      "0-6M",
      "1-2Y",
      "3-4Y",
      "5-6Y",
      "7-8Y",
      "9-10Y",
      "11-12Y"
    ],
    "colors": [
      "Yellow",
      "Peach"
    ],
    "fabric": "Satin with Cotton Lining",
    "fit": "Flared",
    "careInstructions": "Machine wash cold with like colours. Do not bleach. Dry in shade. Warm iron.",
    "stockQuantity": 91,
    "sizeStock": {
      "0-6M": 14,
      "1-2Y": 17,
      "3-4Y": 6,
      "5-6Y": 9,
      "7-8Y": 12,
      "9-10Y": 15,
      "11-12Y": 18
    },
    "inStock": true,
    "sku": "DSS-1023",
    "tags": [
      "dept:kids"
    ],
    "vendor": "DSS",
    "status": "published",
    "rating": 0,
    "reviewCount": 0,
    "createdAt": "2026-11-25T10:00:00.000Z",
    "updatedAt": "2026-11-27T10:00:00.000Z"
  },
  {
    "id": "seed-024",
    "title": "Tee and Shorts Set",
    "handle": "tee-and-shorts-set",
    "description": "A soft, stretchy set that keeps up with busy days at school and play.",
    "category": "boys-sets",
    "department": "kids",
    "price": 449,
    "originalPrice": 599,
    "discountPercentage": 25,
    "images": [
      "/seed/tee-and-shorts-set.webp",
      "/seed/tee-and-shorts-set-fabric.webp"
    ],
    "featuredImage": "/seed/tee-and-shorts-set.webp",
    "sizes": [
      "0-6M",
      "1-2Y",
      "3-4Y",
      "5-6Y",
      "7-8Y",
      "9-10Y",
      "11-12Y"
    ],
    "colors": [
      "Blue",
      "Red"
    ],
    "fabric": "100% Cotton",
    "fit": "Regular Fit",
    "careInstructions": "Machine wash cold with like colours. Do not bleach. Dry in shade. Warm iron.",
    "stockQuantity": 98,
    "sizeStock": {
      "0-6M": 15,
      "1-2Y": 18,
      "3-4Y": 7,
      "5-6Y": 10,
      "7-8Y": 13,
      "9-10Y": 16,
      "11-12Y": 19
    },
    "inStock": true,
    "sku": "DSS-1024",
    "tags": [
      "new-arrival",
      "bestseller",
      "dept:kids"
    ],
    "vendor": "DSS",
    "status": "published",
    "rating": 0,
    "reviewCount": 0,
    "createdAt": "2026-11-24T10:00:00.000Z",
    "updatedAt": "2026-11-27T10:00:00.000Z"
  },
  {
    "id": "seed-025",
    "title": "Dino Print Play Set",
    "handle": "dino-print-play-set",
    "description": "A soft, stretchy set that keeps up with busy days at school and play.",
    "category": "boys-sets",
    "department": "kids",
    "price": 499,
    "originalPrice": 649,
    "discountPercentage": 23,
    "images": [
      "/seed/dino-print-play-set.webp",
      "/seed/dino-print-play-set-fabric.webp"
    ],
    "featuredImage": "/seed/dino-print-play-set.webp",
    "sizes": [
      "0-6M",
      "1-2Y",
      "3-4Y",
      "5-6Y",
      "7-8Y",
      "9-10Y",
      "11-12Y"
    ],
    "colors": [
      "Green"
    ],
    "fabric": "Cotton Jersey",
    "fit": "Regular Fit",
    "careInstructions": "Machine wash cold with like colours. Do not bleach. Dry in shade. Warm iron.",
    "stockQuantity": 91,
    "sizeStock": {
      "0-6M": 16,
      "1-2Y": 19,
      "3-4Y": 8,
      "5-6Y": 11,
      "7-8Y": 14,
      "9-10Y": 17,
      "11-12Y": 6
    },
    "inStock": true,
    "sku": "DSS-1025",
    "tags": [
      "dept:kids"
    ],
    "vendor": "DSS",
    "status": "published",
    "rating": 0,
    "reviewCount": 0,
    "createdAt": "2026-11-23T10:00:00.000Z",
    "updatedAt": "2026-11-27T10:00:00.000Z"
  },
  {
    "id": "seed-026",
    "title": "Boys Kurta Pyjama Set",
    "handle": "boys-kurta-pyjama-set",
    "description": "Made for festivals, functions and family visits. Comfortable through long days, with fine detailing at the placket and hem.",
    "category": "kids-ethnic",
    "department": "kids",
    "price": 799,
    "originalPrice": 999,
    "discountPercentage": 20,
    "images": [
      "/seed/boys-kurta-pyjama-set.webp",
      "/seed/boys-kurta-pyjama-set-fabric.webp"
    ],
    "featuredImage": "/seed/boys-kurta-pyjama-set.webp",
    "sizes": [
      "0-6M",
      "1-2Y",
      "3-4Y",
      "5-6Y",
      "7-8Y",
      "9-10Y",
      "11-12Y"
    ],
    "colors": [
      "Mustard",
      "Cream"
    ],
    "fabric": "Cotton Silk",
    "fit": "Regular Fit",
    "careInstructions": "Dry clean only. Store folded in a muslin cloth, away from direct sunlight.",
    "stockQuantity": 84,
    "sizeStock": {
      "0-6M": 17,
      "1-2Y": 6,
      "3-4Y": 9,
      "5-6Y": 12,
      "7-8Y": 15,
      "9-10Y": 18,
      "11-12Y": 7
    },
    "inStock": true,
    "sku": "DSS-1026",
    "tags": [
      "festive",
      "featured",
      "dept:kids"
    ],
    "vendor": "DSS",
    "status": "published",
    "rating": 0,
    "reviewCount": 0,
    "createdAt": "2026-11-22T10:00:00.000Z",
    "updatedAt": "2026-11-27T10:00:00.000Z"
  },
  {
    "id": "seed-027",
    "title": "Silk Pattu Pavadai",
    "handle": "silk-pattu-pavadai",
    "description": "A flared, twirl-ready lehenga with a rich border, made for weddings and celebrations.",
    "category": "kids-ethnic",
    "department": "kids",
    "price": 1199,
    "originalPrice": 1499,
    "discountPercentage": 20,
    "images": [
      "/seed/silk-pattu-pavadai.webp",
      "/seed/silk-pattu-pavadai-fabric.webp"
    ],
    "featuredImage": "/seed/silk-pattu-pavadai.webp",
    "sizes": [
      "0-6M",
      "1-2Y",
      "3-4Y",
      "5-6Y",
      "7-8Y",
      "9-10Y",
      "11-12Y"
    ],
    "colors": [
      "Orange & Green",
      "Pink & Gold"
    ],
    "fabric": "Art Silk with Zari",
    "fit": "Flared",
    "careInstructions": "Dry clean only. Store folded in a muslin cloth, away from direct sunlight.",
    "stockQuantity": 91,
    "sizeStock": {
      "0-6M": 18,
      "1-2Y": 7,
      "3-4Y": 10,
      "5-6Y": 13,
      "7-8Y": 16,
      "9-10Y": 19,
      "11-12Y": 8
    },
    "inStock": true,
    "sku": "DSS-1027",
    "tags": [
      "festive",
      "bestseller",
      "dept:kids"
    ],
    "vendor": "DSS",
    "status": "published",
    "rating": 0,
    "reviewCount": 0,
    "createdAt": "2026-11-21T10:00:00.000Z",
    "updatedAt": "2026-11-27T10:00:00.000Z"
  },
  {
    "id": "seed-028",
    "title": "Baby Cotton Romper",
    "handle": "baby-cotton-romper",
    "description": "Gentle on newborn skin, with easy snaps for quick changes.",
    "category": "babywear",
    "department": "kids",
    "price": 399,
    "originalPrice": 499,
    "discountPercentage": 20,
    "images": [
      "/seed/baby-cotton-romper.webp",
      "/seed/baby-cotton-romper-fabric.webp"
    ],
    "featuredImage": "/seed/baby-cotton-romper.webp",
    "sizes": [
      "0-3M",
      "3-6M",
      "6-12M",
      "12-18M"
    ],
    "colors": [
      "Mint",
      "Peach"
    ],
    "fabric": "Organic Cotton",
    "fit": "Snap Buttons",
    "careInstructions": "Machine wash cold with like colours. Do not bleach. Dry in shade. Warm iron.",
    "stockQuantity": 52,
    "sizeStock": {
      "0-3M": 19,
      "3-6M": 8,
      "6-12M": 11,
      "12-18M": 14
    },
    "inStock": true,
    "sku": "DSS-1028",
    "tags": [
      "new-arrival",
      "dept:kids"
    ],
    "vendor": "DSS",
    "status": "published",
    "rating": 0,
    "reviewCount": 0,
    "createdAt": "2026-11-20T10:00:00.000Z",
    "updatedAt": "2026-11-27T10:00:00.000Z"
  },
  {
    "id": "seed-029",
    "title": "Newborn Jhabla Set",
    "handle": "newborn-jhabla-set",
    "description": "Gentle on newborn skin, with easy snaps for quick changes.",
    "category": "babywear",
    "department": "kids",
    "price": 349,
    "originalPrice": 449,
    "discountPercentage": 22,
    "images": [
      "/seed/newborn-jhabla-set.webp",
      "/seed/newborn-jhabla-set-fabric.webp"
    ],
    "featuredImage": "/seed/newborn-jhabla-set.webp",
    "sizes": [
      "0-3M",
      "3-6M",
      "6-12M",
      "12-18M"
    ],
    "colors": [
      "Pink",
      "White"
    ],
    "fabric": "Soft Muslin Cotton",
    "fit": "Relaxed Fit",
    "careInstructions": "Machine wash cold with like colours. Do not bleach. Dry in shade. Warm iron.",
    "stockQuantity": 42,
    "sizeStock": {
      "0-3M": 6,
      "3-6M": 9,
      "6-12M": 12,
      "12-18M": 15
    },
    "inStock": true,
    "sku": "DSS-1029",
    "tags": [
      "dept:kids"
    ],
    "vendor": "DSS",
    "status": "published",
    "rating": 0,
    "reviewCount": 0,
    "createdAt": "2026-11-19T10:00:00.000Z",
    "updatedAt": "2026-11-27T10:00:00.000Z"
  }
];

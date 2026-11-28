# DSS Textiles — NestJS Backend API

High-performance, modular backend for **DSS Textiles** (textile store for men, women and kids), built with **NestJS 11** and integrated with production-grade cloud services.

---

## 🛠️ Tech Stack & Integrated Services

| Component | Technology | Purpose |
|---|---|---|
| **Framework** | [NestJS 11](https://nestjs.com/) (Node.js + TypeScript) | Clean modular architecture, dependency injection, and DTO validation |
| **Database** | [Supabase](https://supabase.com/) (PostgreSQL + RLS) | Relational database for orders, customers, and product inventory |
| **Storage** | [Supabase Storage](https://supabase.com/storage) | High-speed cloud storage for product photos and banner assets |
| **Caching** | [Upstash Redis](https://upstash.com/) (Serverless REST) | Product catalog and session caching with in-memory fallback |
| **Image CDN** | [Cloudflare Images / Resizing CDN](https://www.cloudflare.com/) | Real-time image optimization (`/cdn-cgi/image/width=...`) |
| **Payments** | [Razorpay](https://razorpay.com/) | Instant UPI, cards, netbanking & HMAC-SHA256 signature verification |
| **Logistics** | [Shiprocket](https://www.shiprocket.in/) & [Delhivery](https://www.delhivery.com/) | Multi-courier intelligent routing, pincode check, and live tracking |

---

## 📁 Architecture Overview

```
backend/
├── src/
│   ├── config/             # Configuration loaders
│   ├── data/               # Seed data (100 products & 30 collections)
│   ├── services/           # Global integration service modules
│   │   ├── supabase/       # Supabase DB & Storage client
│   │   ├── redis/          # Upstash Redis cache (with in-memory fallback)
│   │   ├── cloudflare/     # Cloudflare image optimization CDN
│   │   ├── razorpay/       # Razorpay order creation & webhook/signature verify
│   │   └── logistics/      # Shiprocket & Delhivery serviceability & tracking
│   ├── modules/            # Core business domain modules
│   │   ├── catalog/        # Product search, filters, collections & caching
│   │   ├── cart/           # Pricing engine, coupon validation & shipping fee
│   │   └── orders/         # Order lifecycle, payments & tracking
│   ├── app.module.ts       # Root module wiring all services
│   └── main.ts             # Global prefix (/api/v1), CORS, ValidationPipe
├── .env.example            # Environment variables template
├── .env                    # Local environment config
└── tsconfig.json
```

---

## 🚀 Getting Started

### 1. Install Dependencies
```bash
npm install
```

### 2. Environment Configuration
Copy `.env.example` to `.env` and fill in your service credentials:
```env
PORT=5000
NODE_ENV=development

# Supabase
SUPABASE_URL=https://your-project.supabase.co
SUPABASE_ANON_KEY=your-anon-key
SUPABASE_SERVICE_ROLE_KEY=your-service-role-key

# Upstash Redis
UPSTASH_REDIS_REST_URL=https://your-redis.upstash.io
UPSTASH_REDIS_REST_TOKEN=your-token

# Cloudflare Image CDN
CLOUDFLARE_IMAGE_CDN_DOMAIN=https://cdn.dsstextiles.in

# Razorpay
RAZORPAY_KEY_ID=rzp_test_yourkey
RAZORPAY_KEY_SECRET=your-secret

# Logistics
SHIPROCKET_API_KEY=your-shiprocket-key
DELHIVERY_API_KEY=your-delhivery-key
```
> **Note**: If credentials are left empty or use placeholder values, all services gracefully run in **simulation / mock mode**, allowing local development without third-party dependencies!

### 3. Run the Development Server
```bash
# Development mode with hot-reload
npm run start:dev

# Production build
npm run build
node dist/main.js
```

---

## 📡 API Endpoints Reference

Base URL: `http://localhost:5000/api/v1`

### 1. Health & Status
- **`GET /api/v1/health`**
  Returns operational status of DSS Textiles backend and connected service providers.

### 2. Product Catalog (`/catalog`)
- **`GET /api/v1/catalog/products`**
  - Query params: `collection`, `category`, `search`, `sort` (`featured`, `price-asc`, `price-desc`, `discount`), `minPrice`, `maxPrice`, `page`, `limit`.
  - Cached in Redis for 3 minutes.
- **`GET /api/v1/catalog/products/:handle`**
  - Returns product specifications, color variants, size array, and related items.
- **`GET /api/v1/catalog/collections`**
  - List of categories (Oversized Tees, Cargos, Hoodies, Combos, etc.).
- **`GET /api/v1/catalog/featured`**
  - Curated sets: New Drops, Best Sellers, and Combo deals.

### 3. Cart & Calculations (`/cart`)
- **`POST /api/v1/cart/calculate`**
  Calculates subtotal, applies coupon codes (`DB10`, `PREPAID10`, `COMBO100`), checks free shipping threshold (₹499), and computes pincode delivery estimates across **Shiprocket** and **Delhivery**.

### 4. Orders & Checkout (`/orders`)
- **`POST /api/v1/orders`**
  Create order with customer address, chosen payment method (`razorpay` or `cod`), and courier preference (`Shiprocket` or `Delhivery`).
  - For `razorpay`: creates and returns Razorpay Order ID.
  - For `cod`: automatically generates AWB and tracking timeline.
- **`POST /api/v1/orders/verify`**
  Verifies payment signature using HMAC SHA256 and assigns logistics shipment.
- **`GET /api/v1/orders/:orderNumber`**
  Retrieves order record and shipment status.
- **`GET /api/v1/orders/track/:awbNumber`**
  Live tracking timeline from Shiprocket or Delhivery.

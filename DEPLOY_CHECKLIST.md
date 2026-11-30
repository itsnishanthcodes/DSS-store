# DSS Textiles: go-live checklist (Render + Cloudflare + Upstash)

No custom domain yet, so everything runs on free subdomains:

| What | Address |
|---|---|
| Storefront (Cloudflare Pages project `dss-store`) | `https://dss-store.pages.dev` |
| API (Render service `dss-textiles-api`) | `https://dss-textiles-api.onrender.com` |
| Image CDN (Cloudflare Worker) | `https://dss-textiles-image-cdn.<your-account>.workers.dev` |

These are already filled in `render.yaml`, `frontend/.env.production` and `robots.txt`. If Render or Pages gives you a different name (because one is taken), change it in those three files and in `CORS_ORIGINS`.

## 0. Code

Committed and pushed to `https://github.com/itsnishanthcodes/DSS-store`.

## 1. Upstash Redis

1. console.upstash.com → Create database → Redis, region **ap-south-1 (Mumbai)** or **ap-southeast-1 (Singapore)**, TLS on (default).
2. Open the database → **Connect** → copy the **TCP** URL. It looks like `rediss://default:<password>@<name>.upstash.io:6379`. The `rediss://` (double s) matters: that turns on TLS.
3. That single URL is `REDIS_URL` on Render. The REST URL/token are not used.

If Redis is unreachable the API keeps running on an in-memory cache, so check the Render log for `Redis TCP connected successfully` after deploy.

## 2. Render (API)

1. dashboard.render.com → **New → Blueprint** → pick the GitHub repo. It reads `render.yaml` (root dir `backend`, region Singapore, health check `/api/v1/health`). JWT and internal secrets are generated automatically, and `SITE_URL`, `FRONTEND_URL`, `PUBLIC_API_ORIGIN` and `CORS_ORIGINS` are preset to the free addresses.
2. Fill the prompted values:

| Key | Value |
|---|---|
| `ADMIN_PASSWORD` | strong, 12+ characters |
| `DATABASE_URL` | Supabase → Connect → Transaction pooler (port 6543) |
| `SUPABASE_URL`, `SUPABASE_SERVICE_ROLE_KEY`, `SUPABASE_ANON_KEY` | Supabase → Project settings → API |
| `REDIS_URL` | the Upstash `rediss://` URL |
| `CLOUDFLARE_IMAGE_CDN_DOMAIN` | the workers.dev URL from step 4 (can be added later) |
| `RAZORPAY_KEY_ID` / `_KEY_SECRET` / `_WEBHOOK_SECRET` | Razorpay dashboard (live keys) |
| `SHIPPER_NAME`, `SHIPPER_ADDRESS`, `SHIPPER_CITY`, `SHIPPER_PINCODE`, `SHIPPER_PHONE` | the shop's real return address |
| `BREVO_API_KEY`, `BREVO_SENDER_EMAIL` | Brevo, if sending order emails |
| `SHIPROCKET_API_KEY`, `DELHIVERY_API_KEY` | only if you use them now |

3. Custom domain: skip for now.
4. If Render says the name `dss-textiles-api` is taken, it gives a different `.onrender.com` URL. Update it in `frontend/.env.production`, `robots.txt` and `PUBLIC_API_ORIGIN`.
5. Razorpay → Settings → Webhooks → URL `https://dss-textiles-api.onrender.com/api/v1/payments/webhook`, events `payment.captured` and `payment.failed`, same secret as `RAZORPAY_WEBHOOK_SECRET`.
6. Test: `curl https://dss-textiles-api.onrender.com/api/v1/health`

Note: the Free plan sleeps after 15 minutes idle, so first page loads take ~30 s and Razorpay webhooks can time out. Starter ($7/mo) is set in the blueprint.

## 3. Cloudflare Pages (storefront)

1. dash.cloudflare.com → Workers & Pages → Create → **Pages → Connect to Git** → pick `DSS-store`. Name the project **`dss-store`** so the URL is `dss-store.pages.dev`.
2. Build settings:
   - Framework preset: **None** (or Vite)
   - Root directory: `frontend`
   - Build command: `npm run build`
   - Output directory: `dist`
3. Environment variables: only `NODE_VERSION` = `22`. The API and site URLs come from `frontend/.env.production` in the repo. Once the worker is deployed, either set `VITE_IMAGE_CDN_URL` in the Pages dashboard to the workers.dev URL, or put it in `frontend/.env.production` and push.
4. Custom domain: skip for now.
5. `_redirects` (SPA routing) and `_headers` (caching) in `frontend/public` are picked up automatically.

If you change a `VITE_*` value later, trigger a new deploy (Deployments → Retry), since the old build still has the old value.

## 4. Cloudflare image CDN (Worker)

The worker in `workers/image-cdn` proxies Supabase Storage, caches each image at the edge for a year and resizes it.

```bash
cd workers/image-cdn
npm install
npx wrangler login
npx wrangler deploy
```

- No domain needed: it deploys to `workers.dev`, and the command prints the URL. Put that URL in Render (`CLOUDFLARE_IMAGE_CDN_DOMAIN`) and Pages (`VITE_IMAGE_CDN_URL`).
- Resizing (`?width=600`) only works on a Cloudflare zone (your own domain), not on workers.dev, so it is off (`IMAGE_RESIZING = "false"` in `wrangler.toml`). Images are still cached at the edge and served at full size. When you have a domain, enable Images → Transformations on it and set that to "true".
- Test: open `https://<worker-url>/health`, then a real product image such as `https://<worker-url>/products/<file>.webp?width=600`.

## 5. Final checks

- Storefront loads products, product images come from the workers.dev URL (browser DevTools → Network).
- Add to cart → checkout → Razorpay test payment → order appears in admin.
- `/track-order` works.
- `https://dss-textiles-api.onrender.com/api/v1/seo/sitemap.xml` lists `https://dss-store.pages.dev/...` links.
- Render log shows Redis connected and no CORS rejections.

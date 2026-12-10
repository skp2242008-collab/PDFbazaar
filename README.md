# PDFBazaar

A production-ready digital products marketplace built with Next.js (App Router, TypeScript), Tailwind CSS, MongoDB + Mongoose, Google OAuth, Cloudinary private raw storage, Cashfree & Razorpay payment adapters, Nodemailer SMTP delivery, and full SSR SEO.

## Features

- **Authentication**: Google OAuth 2.0 with PKCE + signed `httpOnly` JWT session cookie. No passwords stored.
- **Role-Based Access**: Server-side lowercase `Admin_email` enforcement on all admin pages and APIs.
- **Catalog & Dynamic Filtering**: Admin-managed Categories and single Types per product, dynamic category cards with type dropdowns (`All` + DB types), shallow-routed product popup (`/p/[slug]`), and bot-filtered, deduped view counters.
- **Cart & Guest Checkout**: Persistent MongoDB cart for signed-in users, localStorage cart with automatic merge on login for guests, and email-only guest checkout.
- **Payments**: `PaymentProvider` abstraction supporting Cashfree (Sandbox/Production) and Razorpay behind `PAYMENT_GATEWAY`, with official API verification, HMAC webhook signature checks, and atomic idempotent fulfillment.
- **Secure Downloads**: `StorageProvider` abstraction with Cloudinary (`image` for previews, private `raw` for paid files), short-lived download tokens (`DOWNLOAD_TOKEN_SECRET`), server-side download proxy, `DownloadActivity` audit log, expiring guest access links, and rate-limited non-enumerating link resend.
- **Admin Dashboard**: Overview stats & charts, Category/Type manager with safe product reassignment, Product CRUD + multi-image/file uploads, User analytics, Order/Payment verification, and Contact Enquiries (`Kya chahiye?`).
- **SEO & Performance**: SSR category/type/product pages, dynamic `sitemap.xml` & `robots.txt`, JSON-LD (`Product`, `Offer`, `AggregateRating`, `BreadcrumbList`), `noindex` on private/transactional routes, lazy-loaded modals & charts, security headers (CSP, HSTS, X-Frame-Options), and no footer.

## Setup Instructions

1. **Install dependencies**:
   ```bash
   npm install
   ```

2. **Configure environment variables**:
   Copy `.env.example` to `.env` and fill in your credentials:
   ```bash
   cp .env.example .env
   ```
   Generate secrets with:
   ```bash
   node -e "console.log(require('crypto').randomBytes(48).toString('hex'))"
   ```

3. **Seed initial categories & types**:
   ```bash
   npm run seed
   ```

4. **Run development server**:
   ```bash
   npm run dev
   ```
   Open [http://localhost:3000](http://localhost:3000).

5. **Run tests, typecheck & production build**:
   ```bash
   npm run typecheck
   npm test
   npm run build
   npm start
   ```

## Switching Payment Gateways

Set `PAYMENT_GATEWAY=CASHFREE` or `PAYMENT_GATEWAY=RAZORPAY` along with the corresponding gateway environment variables and redeploy. Webhook URLs:
- Cashfree: `/api/webhooks/cashfree`
- Razorpay: `/api/webhooks/razorpay`

## Deployment

Deploy as a single Next.js application (e.g., Vercel, Railway, Render, or Node.js container on port 3000):
- Set all production environment variables from `.env.example` (including `APP_URL`, `CLIENT_URL`, `GOOGLE_REDIRECT_URI` pointing to your HTTPS domain, and `NODE_ENV=production`).
- Run `npm run build` followed by `npm start`.

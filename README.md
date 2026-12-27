# SnapShop API

Backend API powering **SnapShop AI** — an e-commerce product aggregation and visual search platform built with **NestJS**, **MongoDB**, **Redis/Bull**, and local ML/OCR tooling.

---

## Architecture & Tech Stack

| Layer | Technology |
| :--- | :--- |
| **Framework** | NestJS · TypeScript · Express |
| **Database** | MongoDB · Mongoose |
| **Queues & Caching** | Redis · Bull (`@nestjs/bull`) |
| **AI, Vision & Search** | `@xenova/transformers` · `tesseract.js` (OCR) · `fuse.js` (fuzzy search) · `sharp` |
| **Scraping & Media** | Puppeteer · Cloudinary · Multer |
| **Security & Docs** | Passport (JWT & Local) · Helmet · `@nestjs/throttler` · Zod · Swagger/OpenAPI |
| **Testing** | Jest · Supertest |

---

## Modules (`src/modules/`)

| Module | Responsibility |
| :--- | :--- |
| `auth` | User authentication & authorization using Passport (Local + JWT) and bcrypt |
| `products` | Product catalog modeling, querying, and persistence |
| `vendors` | Multi-vendor management and storefront metadata |
| `scraper` | Automated product ingestion pipelines powered by Puppeteer & background Bull queues |
| `search` | Text/fuzzy search (`fuse.js`) and visual/embedding-assisted matching (`@xenova/transformers`) |
| `upload` | Image upload handling with Multer, Sharp processing, and Cloudinary storage |
| `analytics` | Platform usage and product search analytics |

Additional structure:
- `src/config/` — typed configuration and environment validation (`env.validation.ts`)
- `src/common/` — shared decorators, interfaces, pipes, and types
- `src/scripts/seed.ts` — database seeding script

---

## Getting Started

```bash
# Install dependencies
pnpm install

# Start in development mode (watch)
pnpm start:dev

# Production build & start
pnpm build
pnpm start:prod
```

---

## Scripts

| Command | Description |
| :--- | :--- |
| `pnpm start:dev` | Run NestJS in watch mode |
| `pnpm build` | Compile production bundle |
| `pnpm lint` | Run ESLint with auto-fix |
| `pnpm test` | Run unit tests with Jest |
| `pnpm test:e2e` | Run end-to-end tests with Supertest |

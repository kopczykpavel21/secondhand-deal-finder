# Z druhé ruky — Secondhand Deal Finder

Search several Czech secondhand marketplaces at once and get one list, ranked by how
good a deal each listing is.

**Live site:** https://secondhand-deal-finder-web.vercel.app

It is a hobby project, open source under the [MIT license](LICENSE): use it, copy it,
change it. Improvements — especially **new sources** and **better ranking** — are very
welcome; see [CONTRIBUTING.md](CONTRIBUTING.md).

---

## Sources

| Source | On the public site | Notes |
|--------|--------------------|-------|
| **Bazoš** | ✅ | Most reliable. No seller ratings. |
| **Sbazar** | ✅ | |
| **Vinted** | ✅ | Mostly clothing and household items. |
| **Aukro** | — | Off by default. Aukro shows a Cloudflare bot challenge to requests from cloud hosting, so it fails on the public site — but it works when you run the app on your own computer (`ENABLE_AUKRO=true`). |
| TipCars | — | Off by default: Cloudflare challenges every automated request. |
| Facebook Marketplace | — | Experimental; a login wall blocks it almost always. |

The repo also contains apps for Poland (`web-pl`), Germany (`web-de`), Austria
(`web-at`) and Greece (`web-gr`) with their own sources (OLX, Kleinanzeigen,
willhaben, Shpock, …).

---

## Run it on your own computer

You need [Node.js](https://nodejs.org) 20 or newer.

```bash
git clone https://github.com/kopczykpavel21/secondhand-deal-finder.git
cd secondhand-deal-finder
npm install
npm run dev
```

Open http://localhost:3000. No database, Redis, API keys or browser download are
needed — searches go straight to the marketplaces and results are cached in memory.

**To include Aukro**, create `apps/web/.env.local` containing:

```
ENABLE_AUKRO=true
```

and restart `npm run dev`. All other settings are described in
[`.env.example`](.env.example) (copy it to `apps/web/.env.local`).

Other countries: `npm run dev:pl`, `npm run dev:de`, `npm run dev:at`, `npm run dev:gr`.

Tests:

```bash
npx tsx --test packages/platform/src/safe-fetch.test.ts \
  packages/scoring/src/components/listing-kind.test.ts \
  packages/source-adapters/src/aukro/aukro.test.ts
```

---

## How it works

```
apps/
  web/              Czech site (Next.js) — UI + API routes (/api/search, /api/feedback, …)
  web-pl|de|at|gr/  Sites for other markets
  worker-*/         Optional background search workers (production only, via Redis)
  research-*/       Research pipelines built on the same adapters (not needed for the site)
packages/
  source-adapters/  One adapter per marketplace: fetch a search page, return listings
  core/             Search coordinator: runs adapters in parallel, de-duplicates, caches
  scoring/          Ranking: relevance, value for money, condition, freshness, …
  platform/         Shared server code: Postgres, Redis, rate limits, feedback store
  types/            Shared TypeScript types and per-market config
```

A search runs every enabled adapter in parallel, drops spare parts, accessories and
junk listings, merges duplicates, and scores each listing 0–100. The default sort is
**most relevant**; "best deal" weighs price against comparable listings.

| Score component | Weight | What it measures |
|-----------------|--------|------------------|
| Relevance | 0.50 | How well the title/description matches the query |
| Value for money | 0.25 | Price against comparable listings in the same search |
| Condition | 0.15 | New → like new → good → fair → poor |
| Engagement | 0.15 | Views relative to listing age (where the site shows them) |
| Freshness | 0.10 | How recently it was listed |
| Completeness | 0.10 | How many listing fields are filled in |
| Seller trust | 0.10 | Seller rating and review count (where available) |
| Spam penalty | −0.40 | Phone-number / spam patterns |

Weights live in [`packages/scoring/src/weights.ts`](packages/scoring/src/weights.ts).

---

## API

`GET /api/search?query=iphone+13` returns JSON with `results`, `total` and a per-source
`sources` status. Useful parameters: `priceMin`, `priceMax`, `sources`
(comma-separated, e.g. `bazos,vinted`), `sortBy`
(`most_relevant`, `best_deal`, `newest`, `cheapest`, `priciest`, `safest`), `limit`
(1–50), and `debug=true` for raw listings, score breakdowns and adapter logs.

---

## Deploying your own copy

The public site runs the web app on Vercel and Postgres, Redis and the search workers
on Railway; see [docs/DEPLOYMENT-VERCEL-RAILWAY.md](docs/DEPLOYMENT-VERCEL-RAILWAY.md).
In production set `ADMIN_KEY` — the feedback list is refused without it.

---

## Research

`apps/research-harvester` and `apps/research-vehicles-cz` use the same adapters for
academic work on product durability and secondhand markets; the `research/` folders
contain working paper drafts. Raw harvested data is never committed (it contains
seller details).

## Responsible use

Listings belong to the marketplaces and their sellers. The adapters read public search
pages and do not try to get around bot protection or logins. Contributions should keep
it that way: respect each site's `robots.txt` and terms, and leave a source off rather
than work around a block.

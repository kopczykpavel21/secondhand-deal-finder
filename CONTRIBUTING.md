# Contributing

Thanks for helping! Bug reports, ideas and pull requests are all welcome — open an
issue first if the change is large, so we can agree on the approach.

## Good first contributions

- **A new source** — another Czech (or Polish, German, …) secondhand marketplace.
- **Better ranking** — relevance, spotting accessories and spare parts, comparing like
  with like. Try your change on real searches with `debug=true` (see the README).
- **Aukro from servers** — an official route (API, feed, partnership) that lets the
  public site show Aukro again.
- **UI** — filters, mobile layout, saved searches, price alerts.

## Adding a source

1. Write an adapter in `packages/source-adapters/src/<name>/index.ts`: a class that
   extends `BaseAdapter` and implements `searchListings`, `detectPromoted` and
   `extractSellerSignals`. `bazos/` and `sbazar/` are good, short examples. Prefer the
   site's JSON (embedded page state or a public API) over parsing HTML.
2. Export it from `packages/source-adapters/src/index.ts`.
3. Add its id to the `Source` type in `packages/types/src/index.ts` and its label to
   the market's `sourceLabels` (and `sourceOptions`) in
   `packages/types/src/market-config.ts`.
4. Register it in the market's `build…Adapters` function in
   `packages/platform/src/polish-search.ts` — behind an `ENABLE_<NAME>` flag while it is
   experimental — and give it a concurrency limit in
   `packages/platform/src/source-limiter.ts`.
5. UI: add it to `SourceBadge.tsx`, `LoadingAnimation.tsx` and `FilterPanel.tsx` in
   `apps/web/src/components/`, and to the allowed domains in
   `apps/web/src/app/api/listing-description/route.ts` if descriptions should load.
6. Report failures honestly: if the site blocks you or returns an error page, throw or
   log it so the source shows as failing — never return an empty list as "success".

Ground rules for sources: use only public pages, respect the site's `robots.txt` and
terms, keep request rates low, store no seller personal data, and **do not try to get
around bot protection, CAPTCHAs or logins**. If a site blocks automated access, the
source stays off.

## Before opening a pull request

```bash
npx tsc --noEmit -p apps/web          # type-check (repeat for any app you touched)
npx tsx --test packages/platform/src/safe-fetch.test.ts \
  packages/scoring/src/components/listing-kind.test.ts \
  packages/source-adapters/src/aukro/aukro.test.ts
```

Add a test for new parsing logic — the Aukro tests show how to test against captured
HTML without network access. Never commit `.env` files, keys, or harvested data.

## Security

If you find a security problem, please don't open a public issue — use GitHub's
"Report a vulnerability" button on the repository's Security tab.

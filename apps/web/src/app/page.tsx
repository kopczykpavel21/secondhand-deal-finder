'use client';

import { useState, useEffect, useRef } from 'react';
import type { SearchFilters, SortOption } from '@sdf/types';
import { useSearch } from '@/hooks/useSearch';
import { SearchBar } from '@/components/SearchBar';
import { FilterPanel, SORT_OPTIONS } from '@/components/FilterPanel';
import { ResultCard } from '@/components/ResultCard';
import { SourceStatusBar } from '@/components/SourceStatusBar';
import { MethodologyPanel } from '@/components/MethodologyPanel';
import { LoadingAnimation } from '@/components/LoadingAnimation';
import { FeedbackModal } from '@/components/FeedbackModal';

const PAGE_SIZE = 25;
const FETCH_LIMIT = 50;
/**
 * Sister sites for other countries, linked from the footer. Only list a country
 * after checking that its live site shows listings from at least two sources
 * (4 Dec 2026: Poland passed; Germany, Austria and Greece showed Vinted only).
 */
const OTHER_COUNTRIES = [
  { flag: '🇵🇱', name: 'Polsko', href: 'https://secondhand-deal-finder-web-pl.vercel.app' },
];

const DISMISSED_KEY = 'sdf-dismissed';
const MAX_DISMISSED = 500;

function loadDismissed(): Set<string> {
  if (typeof window === 'undefined') return new Set();
  try {
    const raw = localStorage.getItem(DISMISSED_KEY);
    return raw ? new Set(JSON.parse(raw) as string[]) : new Set();
  } catch { return new Set(); }
}

function saveDismissed(ids: Set<string>) {
  try {
    // FIFO: keep only the most recent MAX_DISMISSED entries
    const arr = [...ids].slice(-MAX_DISMISSED);
    localStorage.setItem(DISMISSED_KEY, JSON.stringify(arr));
  } catch { /* storage full — ignore */ }
}

export default function HomePage() {
  const { state, search } = useSearch();
  const [filters, setFilters] = useState<SearchFilters>({ sortBy: 'best_deal' });
  const [currentQuery, setCurrentQuery] = useState('');
  const [debugMode, setDebugMode] = useState(false);
  const [page, setPage] = useState(0);
  const [dismissed, setDismissed] = useState<Set<string>>(new Set());
  const [feedbackOpen, setFeedbackOpen] = useState(false);
  const mainRef = useRef<HTMLElement>(null);

  // Load dismissed IDs from localStorage after mount (avoids SSR mismatch)
  useEffect(() => { setDismissed(loadDismissed()); }, []);

  function dismissListing(id: string) {
    setDismissed((prev) => {
      const next = new Set(prev).add(id);
      saveDismissed(next);
      return next;
    });
  }

  function handleSearch(query: string) {
    setCurrentQuery(query);
    setPage(0);
    search(query, { ...filters, debug: debugMode, limit: FETCH_LIMIT });

    // Jump down to the results area — with the filter panel open, the
    // products can start below the fold and it's not obvious a search ran.
    (document.activeElement as HTMLElement | null)?.blur();
    requestAnimationFrame(() => {
      mainRef.current?.scrollIntoView({ behavior: 'smooth', block: 'start' });
    });
  }

  function changeSort(sortBy: SortOption) {
    const updated = { ...filters, sortBy };
    setFilters(updated);
    setPage(0);
    search(currentQuery, { ...updated, debug: debugMode, limit: FETCH_LIMIT });
  }

  // Unified data accessors — work for both 'loading' (partial) and 'success'
  const isLoading  = state.status === 'loading';
  const isSuccess  = state.status === 'success';
  const activeConditions = filters.conditions ?? [];
  const locationQuery    = (filters.location ?? '').trim().toLowerCase();

  const allResults = (isLoading || isSuccess ? state.results : [])
    .filter((r) => !dismissed.has(r.id))
    .filter((r) => activeConditions.length === 0 || activeConditions.includes(r.condition))
    .filter((r) => !locationQuery || (r.location ?? '').toLowerCase().includes(locationQuery));
  const sources    = isLoading || isSuccess ? state.sources : [];
  const total      = isLoading || isSuccess ? state.total   : 0;

  // Market price: median of relevant (high-relevance) listings
  const marketPrices = allResults
    .filter((r) => r.scoreComponents.relevance > 0.5 && r.price != null)
    .map((r) => r.price as number)
    .sort((a, b) => a - b);
  const marketMedian =
    marketPrices.length >= 3
      ? marketPrices[Math.floor(marketPrices.length / 2)]
      : null;

  // Paginate client-side — no re-fetch needed
  const pageStart   = page * PAGE_SIZE;
  const results     = allResults.slice(pageStart, pageStart + PAGE_SIZE);
  const hasResults  = allResults.length > 0;
  const hasNextPage = allResults.length > pageStart + PAGE_SIZE;
  const hasPrevPage = page > 0;
  const noResults   = isSuccess && allResults.length === 0;
  const showAnimation = isLoading && !hasResults;

  return (
    <div className="min-h-screen bg-gradient-to-b from-slate-100 to-slate-50">
      {/* Header */}
      <header className="pt-12 pb-8 px-4">
        <div className="text-center mb-8">
          <div className="inline-flex items-center gap-2 bg-brand-100 text-brand-700 text-xs font-semibold px-3 py-1 rounded-full mb-4">
            <span className="w-2 h-2 bg-brand-500 rounded-full animate-pulse" />
            Beta · Bazoš · Sbazar · Vinted
          </div>
          <h1 className="text-3xl sm:text-4xl font-bold text-slate-900 tracking-tight">
            Z druhé ruky
          </h1>
          <p className="mt-2 text-slate-500 text-base sm:text-lg max-w-md mx-auto">
            Jedno hledání na Bazoši, Sbazaru i Vintedu – nejvýhodnější nabídky uvidíte jako první.
          </p>
        </div>

        {/* Search */}
        <div className="max-w-2xl mx-auto space-y-3">
          <SearchBar onSearch={handleSearch} loading={isLoading} />
          <FilterPanel filters={filters} onChange={setFilters} onSortChange={changeSort} />
          <button
            onClick={() => setDebugMode((v) => !v)}
            className={`text-xs px-2.5 py-1.5 rounded-full border transition-colors ${
              debugMode
                ? 'bg-brand-50 border-brand-300 text-brand-700 font-medium'
                : 'bg-white border-slate-200 text-slate-500 hover:border-slate-300 hover:text-slate-700'
            }`}
          >
            {debugMode ? 'Skrýt skóre' : 'Zobrazit skóre'}
          </button>
        </div>
      </header>

      {/* Main content */}
      <main ref={mainRef} className="max-w-2xl mx-auto px-4 pb-16">

        {/* Loading animation — only when no partial results yet */}
        {showAnimation && (
          <LoadingAnimation
            completedSources={state.completedSources}
            totalSources={state.totalSources}
            activeSource={state.activeSource}
            completedStatuses={state.sources}
          />
        )}

        {/* Partial/full results */}
        {hasResults && (
          <>
            {/* Meta bar */}
            <div className="flex items-center justify-between mb-4 flex-wrap gap-2">
              <div className="flex items-center gap-2">
                <div className="text-sm text-slate-500">
                  <span className="font-semibold text-slate-800">{pageStart + 1}–{pageStart + results.length}</span>
                  {' '}z {total} výsledků · „{currentQuery}"
                  {isSuccess && (
                    <span className="text-slate-400"> · {state.executionMs}ms</span>
                  )}
                  {marketMedian != null && (
                    <span className="ml-2 text-xs bg-slate-100 text-slate-500 px-2 py-0.5 rounded-full">
                      Tržní cena ~{new Intl.NumberFormat('cs-CZ', { style: 'currency', currency: 'CZK', maximumFractionDigits: 0 }).format(marketMedian)}
                    </span>
                  )}
                </div>
                {/* Spinner while more sources still loading */}
                {isLoading && (
                  <span className="w-4 h-4 border-2 border-slate-200 border-t-brand-500 rounded-full animate-spin" />
                )}
              </div>
              <div className="flex items-center gap-2">
                <div className="flex items-center gap-1.5">
                  <span className="text-xs text-slate-400">Řadit:</span>
                  <select
                    aria-label="Řadit výsledky"
                    value={filters.sortBy ?? 'best_deal'}
                    onChange={(e) => changeSort(e.target.value as SortOption)}
                    className="text-xs bg-white border border-slate-200 rounded-lg px-2 py-1.5 text-slate-600 hover:border-slate-300 focus:outline-none focus:ring-2 focus:ring-brand-500 cursor-pointer"
                  >
                    {SORT_OPTIONS.map((opt) => (
                      <option key={opt.id} value={opt.id}>{opt.label}</option>
                    ))}
                  </select>
                </div>
                <SourceStatusBar sources={sources} />
              </div>
            </div>

            {/* Loading pills — which sources are still pending */}
            {isLoading && (
              <div className="mb-3">
                <LoadingAnimation
                  completedSources={state.completedSources}
                  totalSources={state.totalSources}
                  activeSource={state.activeSource}
                  completedStatuses={state.sources}
                />
              </div>
            )}

            <div className="space-y-3">
              {results.map((listing, i) => (
                <ResultCard
                  key={listing.id}
                  listing={listing}
                  rank={pageStart + i + 1}
                  debugMode={debugMode}
                  onDismiss={() => dismissListing(listing.id)}
                />
              ))}
            </div>

            {/* "Nenašli jste" relevance switch — shown when sorted by deal score */}
            {isSuccess && (filters.sortBy ?? 'best_deal') !== 'most_relevant' && (
              <div className="mt-6 p-4 bg-slate-50 border border-slate-200 rounded-2xl flex flex-col sm:flex-row sm:items-center gap-3">
                <div className="flex-1 min-w-0">
                  <p className="text-sm font-medium text-slate-700">Nenašli jste co jste hledali?</p>
                  <p className="text-xs text-slate-400 mt-0.5">
                    Zkuste řazení podle nejlepší shody — ignoruje cenu a upřednostní přesné výsledky.
                    Hodí se např. při hledání aut: zadejte min. cenu 10 000 Kč, ať odfiltrujete díly a příslušenství.
                  </p>
                </div>
                <button
                  onClick={() => changeSort('most_relevant')}
                  className="shrink-0 px-4 py-2 bg-white border border-slate-300 rounded-xl text-sm font-medium text-slate-700 hover:border-brand-400 hover:text-brand-600 transition-colors shadow-sm whitespace-nowrap"
                >
                  Hledat podle shody →
                </button>
              </div>
            )}

            {/* Pagination */}
            {(hasPrevPage || hasNextPage) && (
              <div className="mt-6 flex items-center justify-center gap-3">
                {hasPrevPage && (
                  <button
                    onClick={() => { setPage((p) => p - 1); window.scrollTo({ top: 0, behavior: 'smooth' }); }}
                    className="px-5 py-2.5 bg-white border border-slate-200 rounded-xl text-sm font-medium text-slate-600 hover:border-brand-400 hover:text-brand-600 transition-colors shadow-sm"
                  >
                    ← Předchozí
                  </button>
                )}
                <span className="text-sm text-slate-400">
                  strana {page + 1} z {Math.ceil(allResults.length / PAGE_SIZE)}
                </span>
                {hasNextPage && (
                  <button
                    onClick={() => { setPage((p) => p + 1); window.scrollTo({ top: 0, behavior: 'smooth' }); }}
                    className="px-5 py-2.5 bg-white border border-slate-200 rounded-xl text-sm font-medium text-slate-600 hover:border-brand-400 hover:text-brand-600 transition-colors shadow-sm"
                  >
                    Další →
                  </button>
                )}
              </div>
            )}

            {/* Methodology panel */}
            {debugMode && (
              <MethodologyPanel sortBy={filters.sortBy ?? 'best_deal'} />
            )}
          </>
        )}

        {/* Error */}
        {state.status === 'error' && (
          <div className="bg-red-50 border border-red-200 rounded-2xl p-6 text-center">
            <p className="font-semibold text-red-700">Hledání selhalo</p>
            <p className="text-red-500 text-sm mt-1">{state.message}</p>
          </div>
        )}

        {/* No results */}
        {noResults && (
          <div className="bg-white border border-slate-200 rounded-2xl p-10 text-center">
            <svg className="w-12 h-12 text-slate-300 mx-auto mb-4" fill="none" stroke="currentColor" viewBox="0 0 24 24">
              <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={1.5} d="M9.172 16.172a4 4 0 015.656 0M9 10h.01M15 10h.01M21 12a9 9 0 11-18 0 9 9 0 0118 0z" />
            </svg>
            <p className="font-semibold text-slate-700">Žádné výsledky</p>
            <p className="text-slate-400 text-sm mt-1">Zkuste jiné klíčové slovo nebo upravte filtry.</p>
          </div>
        )}

        {/* Empty state */}
        {state.status === 'idle' && (
          <div className="text-center mt-16 text-slate-400 space-y-3">
            <svg className="w-16 h-16 mx-auto text-slate-200" fill="none" stroke="currentColor" viewBox="0 0 24 24">
              <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={1} d="M3 3h2l.4 2M7 13h10l4-8H5.4M7 13L5.4 5M7 13l-2.293 2.293c-.63.63-.184 1.707.707 1.707H17m0 0a2 2 0 100 4 2 2 0 000-4zm-8 2a2 2 0 11-4 0 2 2 0 014 0z" />
            </svg>
            <p className="font-medium text-slate-400">Napište co hledáte</p>
            <p className="text-sm text-slate-300">Prohledáme Bazoš, Sbazar a Vinted najednou.</p>
          </div>
        )}
      </main>

      <footer className="text-center text-xs text-slate-400 pb-8 space-y-3">
        <div className="flex flex-wrap items-center justify-center gap-2">
          <span>Také v dalších zemích:</span>
          {OTHER_COUNTRIES.map((c) => (
            <a
              key={c.href}
              href={c.href}
              target="_blank"
              rel="noopener noreferrer"
              className="inline-flex items-center gap-1.5 px-3 py-1 bg-white border border-slate-200 rounded-full text-slate-600 hover:border-brand-400 hover:text-brand-600 transition-colors"
            >
              <span aria-hidden="true">{c.flag}</span>
              {c.name}
              <span className="px-1.5 py-0.5 rounded-full bg-amber-50 text-amber-700 border border-amber-200 text-[10px] font-semibold uppercase tracking-wide">
                beta
              </span>
            </a>
          ))}
        </div>
        <p>
          Secondhand Deal Finder · MVP · Data ze třetích stran, pouze pro informaci ·{' '}
          <button onClick={() => setFeedbackOpen(true)} className="underline hover:text-brand-600">
            Zpětná vazba
          </button>
        </p>
      </footer>

      {/* Floating feedback button — on phones a small icon-only circle at the
          bottom left, where it only overlaps listing photos (scores, prices and
          links sit on the right); the labelled pill, bottom right, from sm up. */}
      <button
        onClick={() => setFeedbackOpen(true)}
        aria-label="Zpětná vazba"
        title="Zpětná vazba"
        className="fixed bottom-4 left-4 sm:left-auto sm:bottom-6 sm:right-6 z-40 flex items-center justify-center gap-2 w-11 h-11 sm:w-auto sm:h-auto sm:px-4 sm:py-2.5 bg-white/90 sm:bg-white backdrop-blur border border-slate-200 rounded-full shadow-md sm:shadow-lg text-sm font-medium text-slate-600 hover:border-brand-400 hover:text-brand-600 hover:shadow-xl transition-all"
      >
        <span className="text-base" aria-hidden="true">💬</span>
        <span className="hidden sm:inline">Zpětná vazba</span>
      </button>

      {/* Feedback modal */}
      {feedbackOpen && <FeedbackModal onClose={() => setFeedbackOpen(false)} />}
    </div>
  );
}

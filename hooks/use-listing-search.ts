import { searchListings, type ListingFilters, type ListingSort, type OwnerListing } from '@/lib/listings';
import * as React from 'react';

const FILTER_DEBOUNCE_MS = 300;

type SearchState = {
  items: OwnerListing[];
  total: number | null;
  hasMore: boolean;
  isLoading: boolean;
  isLoadingMore: boolean;
  isRefreshing: boolean;
  error: string | null;
};

/**
 * Single source of results for the list AND the map: both read the same `items`,
 * so a filter always applies to both views.
 * - Debounces filter changes (typing, fast taps) before querying.
 * - Ignores answers from older requests, so fast changes never show stale results.
 * - Loads the next page on demand.
 */
function useListingSearch(filters: ListingFilters, sort: ListingSort) {
  const [state, setState] = React.useState<SearchState>({
    items: [],
    total: null,
    hasMore: false,
    isLoading: true,
    isLoadingMore: false,
    isRefreshing: false,
    error: null,
  });
  const requestId = React.useRef(0);
  const page = React.useRef(0);
  const latest = React.useRef({ filters, sort });
  latest.current = { filters, sort };

  const runFirstPage = React.useCallback(async (mode: 'load' | 'refresh') => {
    const current = ++requestId.current;
    page.current = 0;
    setState((previous) => ({
      ...previous,
      isLoading: mode === 'load',
      isRefreshing: mode === 'refresh',
      error: null,
    }));
    const result = await searchListings(latest.current.filters, latest.current.sort, 0);
    if (current !== requestId.current) return;
    setState((previous) =>
      result.ok
        ? {
            ...previous,
            items: result.data.items,
            total: result.data.total,
            hasMore: result.data.hasMore,
            isLoading: false,
            isRefreshing: false,
          }
        : { ...previous, isLoading: false, isRefreshing: false, error: result.message }
    );
  }, []);

  // Re-query when filters or sort change, after a short pause.
  const key = JSON.stringify({ filters, sort });
  React.useEffect(() => {
    setState((previous) => ({ ...previous, isLoading: true }));
    const timer = setTimeout(() => runFirstPage('load'), FILTER_DEBOUNCE_MS);
    return () => clearTimeout(timer);
  }, [key, runFirstPage]);

  const loadMore = React.useCallback(async () => {
    if (state.isLoading || state.isLoadingMore || !state.hasMore) return;
    const current = requestId.current;
    const nextPage = page.current + 1;
    setState((previous) => ({ ...previous, isLoadingMore: true }));
    const result = await searchListings(latest.current.filters, latest.current.sort, nextPage);
    if (current !== requestId.current) return;
    if (result.ok) {
      page.current = nextPage;
      setState((previous) => {
        const known = new Set(previous.items.map((item) => item.id));
        return {
          ...previous,
          items: [...previous.items, ...result.data.items.filter((item) => !known.has(item.id))],
          hasMore: result.data.hasMore,
          total: result.data.total ?? previous.total,
          isLoadingMore: false,
        };
      });
    } else {
      setState((previous) => ({ ...previous, isLoadingMore: false }));
    }
  }, [state.isLoading, state.isLoadingMore, state.hasMore]);

  const refresh = React.useCallback(() => runFirstPage('refresh'), [runFirstPage]);
  const retry = React.useCallback(() => runFirstPage('load'), [runFirstPage]);

  return { ...state, loadMore, refresh, retry };
}

export { useListingSearch };

// Star Wars API specific utilities with caching and pagination support
import { ApiCacheService } from "./caching.js";
import { logger } from "./logger.js";

// SWAPI base URL. Set SWAPI_BASE_URL to use another API that returns the same data shape.
const SWAPI_BASE_URL = (process.env.SWAPI_BASE_URL || "https://swapi.dev/api").replace(/\/+$/, "");

// How long to keep combined multi-page results
const ALL_PAGES_TTL_SECONDS = 3600;

// Create an instance of the cache service configured for the SWAPI
const swapiCache = new ApiCacheService(SWAPI_BASE_URL, {
  stdTTL: 1800, // 30 minutes cache lifetime
  checkPeriod: 600, // Check for expired items every 10 minutes
  useClones: false, // Store references to improve memory usage
  maxKeys: 500, // Limit total cache entries to prevent memory leaks
});

/**
 * Fetches data from the Star Wars API with caching
 * @param endpoint - API endpoint path
 * @param params - Optional query parameters
 * @param skipCache - Whether to bypass the cache
 * @returns The API response data
 */
export async function fetchWithCache<T>(
  endpoint: string,
  params?: Record<string, string | number>,
  skipCache = false
): Promise<T> {
  return swapiCache.fetchWithCache<T>(endpoint, params, skipCache);
}

/**
 * Fetches all pages of paginated results while preserving the response structure
 * @param endpoint - API endpoint path
 * @param params - Optional query parameters, without a page
 * @returns A response with all results from all pages combined
 */
export async function fetchAllPages<T extends { results: Array<any>; count: number }>(
  endpoint: string,
  params?: Record<string, string | number>
): Promise<T> {
  const allPagesKey = `all_pages:${endpoint}`;
  const cached = swapiCache.getCached<T>(allPagesKey, params);
  if (cached) return cached;

  // Get the first page to understand the structure and total count
  const firstPage = await fetchWithCache<T>(endpoint, { ...params, page: 1 });

  // If there's only one page or no results, return as is
  if (!firstPage.results?.length || firstPage.count <= firstPage.results.length) {
    return firstPage;
  }

  // Fetch the remaining pages in parallel
  const totalPages = Math.ceil(firstPage.count / firstPage.results.length);
  const pageRequests: Promise<T>[] = [];
  for (let page = 2; page <= totalPages; page++) {
    pageRequests.push(fetchWithCache<T>(endpoint, { ...params, page }));
  }
  const additionalPages = await Promise.all(pageRequests);

  // Combine all results, keeping the structure of a single page
  const result = {
    ...firstPage,
    results: [...firstPage.results, ...additionalPages.flatMap((page) => page.results)],
    next: null,
    previous: null,
  };
  logger.info(`[Pagination] Combined ${result.results.length} items from ${totalPages} pages of ${endpoint}`);

  swapiCache.store(allPagesKey, params, result, ALL_PAGES_TTL_SECONDS);
  return result;
}

/**
 * Gets cache statistics for the SWAPI cache
 */
export function getCacheStats() {
  return swapiCache.getCacheStats();
}

/**
 * Clears the SWAPI cache partially or completely
 * @param endpoint - Specific endpoint to clear (optional)
 */
export function clearCache(endpoint?: string): void {
  swapiCache.clearCache(endpoint);
}

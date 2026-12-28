// Generic caching utilities that can be used with any API
import axios from "axios";
import NodeCache from "node-cache";
import { logger } from "./logger.js";

// Give up on an API that never answers, so a tool call can't hang
const REQUEST_TIMEOUT_MS = 15_000;

/**
 * Configuration options for creating a cache instance
 */
export interface CacheOptions {
  /** TTL in seconds for standard cache items */
  stdTTL?: number;
  /** How often to check for expired items (seconds) */
  checkPeriod?: number;
  /** Whether to clone objects on get/set operations */
  useClones?: boolean;
  /** Maximum number of keys in cache */
  maxKeys?: number;
}

/**
 * Cache statistics for monitoring performance
 */
export interface CacheStats {
  /** Number of cache hits */
  hits: number;
  /** Number of cache misses */
  misses: number;
  /** Total requests processed */
  totalRequests: number;
  /** Hit rate as percentage string */
  hitRate: string;
  /** Number of keys in cache */
  size: number;
}

/**
 * A generic caching service for API responses
 */
export class ApiCacheService {
  private cache: NodeCache;
  private baseUrl: string;
  private stats = {
    hits: 0,
    misses: 0,
    totalRequests: 0,
  };

  /**
   * Creates a new instance of the API cache service
   * @param baseUrl - Base URL for the API
   * @param options - Cache configuration options
   */
  constructor(baseUrl: string, options: CacheOptions = {}) {
    this.baseUrl = baseUrl;
    this.cache = new NodeCache({
      stdTTL: options.stdTTL ?? 1800, // Default: 30 minutes
      checkperiod: options.checkPeriod ?? 600, // Default: 10 minutes
      useClones: options.useClones ?? false, // Default: don't clone for memory efficiency
      maxKeys: options.maxKeys ?? 500, // Default: limit to 500 entries
    });
  }

  /**
   * Creates a deterministic cache key from endpoint and parameters
   * @param endpoint - API endpoint path
   * @param params - Optional query parameters
   * @returns A unique cache key
   */
  createCacheKey(endpoint: string, params?: Record<string, string | number>): string {
    // Normalize the endpoint to handle both relative and absolute URLs
    const normalizedEndpoint = endpoint.startsWith("http") ? endpoint.replace(this.baseUrl, "") : endpoint;

    // Create a stable cache key by sorting parameters alphabetically
    const paramString = params
      ? Object.entries(params)
          .sort(([a], [b]) => a.localeCompare(b))
          .map(([k, v]) => `${k}=${v}`)
          .join("&")
      : "";

    return `${normalizedEndpoint}|${paramString}`;
  }

  /**
   * Looks up a cached value and counts the hit
   * @returns The cached value, or undefined when it isn't cached
   */
  getCached<T>(endpoint: string, params?: Record<string, string | number>): T | undefined {
    const cached = this.cache.get<T>(this.createCacheKey(endpoint, params));
    if (cached !== undefined) {
      this.stats.totalRequests++;
      this.stats.hits++;
      logger.info(`[Cache Hit] ${endpoint}`);
    }
    return cached;
  }

  /**
   * Stores a value in the cache
   * @param ttl - Time to live in seconds (defaults to the cache's standard TTL)
   */
  store<T>(endpoint: string, params: Record<string, string | number> | undefined, value: T, ttl?: number): void {
    const cacheKey = this.createCacheKey(endpoint, params);
    try {
      if (ttl === undefined) this.cache.set(cacheKey, value);
      else this.cache.set(cacheKey, value, ttl);
    } catch (error) {
      // node-cache throws when it is full. The data is still good, so carry on without caching it.
      logger.error(`[Cache] Could not store ${cacheKey}`, error);
    }
  }

  /**
   * Fetches data from an API with caching
   * @param endpoint - API endpoint path
   * @param params - Optional query parameters
   * @param skipCache - Whether to bypass the cache
   * @param retryOptions - Options for retry behavior on rate limiting
   * @returns The API response data
   */
  async fetchWithCache<T>(
    endpoint: string,
    params?: Record<string, string | number>,
    skipCache = false,
    retryOptions = { maxRetries: 3, delay: 2000 }
  ): Promise<T> {
    if (!skipCache) {
      const cached = this.getCached<T>(endpoint, params);
      if (cached !== undefined) return cached;
    }

    this.stats.totalRequests++;
    this.stats.misses++;

    const url = endpoint.startsWith("http") ? endpoint : `${this.baseUrl}${endpoint}`;

    for (let attempt = 0; ; attempt++) {
      try {
        const startTime = Date.now();
        const response = await axios.get<T>(url, { params, timeout: REQUEST_TIMEOUT_MS });
        logger.info(`[API] ${endpoint} fetched in ${Date.now() - startTime}ms`);

        if (!skipCache) this.store(endpoint, params, response.data);
        return response.data;
      } catch (error) {
        if (!axios.isAxiosError(error)) throw error;

        if (error.response?.status === 404) {
          throw new Error(`Resource not found: ${endpoint}`);
        }

        if (error.response?.status === 429 && attempt < retryOptions.maxRetries) {
          logger.info(`[Rate Limited] ${endpoint}, retrying in ${retryOptions.delay}ms`);
          await new Promise((resolve) => setTimeout(resolve, retryOptions.delay));
          continue;
        }

        throw new Error(`API Error: ${error.message}`);
      }
    }
  }

  /**
   * Gets statistics about the cache usage
   */
  getCacheStats(): CacheStats {
    return {
      hits: this.stats.hits,
      misses: this.stats.misses,
      totalRequests: this.stats.totalRequests,
      hitRate: `${((this.stats.hits / Math.max(1, this.stats.totalRequests)) * 100).toFixed(1)}%`,
      size: this.cache.keys().length,
    };
  }

  /**
   * Clears the cache partially or completely
   * @param pattern - Optional pattern to match keys to clear
   */
  clearCache(pattern?: string): void {
    if (pattern) {
      // Clear only entries related to this pattern
      const keysToDelete = this.cache.keys().filter((key) => key.includes(pattern));
      keysToDelete.forEach((key) => this.cache.del(key));
      logger.info(`[Cache] Cleared ${keysToDelete.length} entries matching pattern: ${pattern}`);
    } else {
      // Clear all entries
      const count = this.cache.keys().length;
      this.cache.flushAll();
      logger.info(`[Cache] Cleared all ${count} cached entries`);
    }
  }
}

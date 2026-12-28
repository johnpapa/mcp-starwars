import { z } from "zod";
import {
  CacheControlSchema,
  FilmCollectionSchema,
  FilmSchema,
  GetByIdSchema,
  ListResourceSchema,
  PeopleCollectionSchema,
  PeopleSchema,
  PlanetCollectionSchema,
  PlanetSchema,
  SpeciesCollectionSchema,
  SpeciesSchema,
  StarshipCollectionSchema,
  StarshipSchema,
  VehicleCollectionSchema,
  VehicleSchema,
} from "./schemas.js";
import { clearCache, fetchAllPages, fetchWithCache, getCacheStats } from "./swapiService.js";

// Define the tool interface
export interface SwapiTool<T extends z.ZodObject> {
  description: string;
  schema: T;
  annotations: { readOnlyHint: boolean; openWorldHint: boolean; destructiveHint?: boolean };
  handler: (args: z.infer<T>) => Promise<unknown>;
}

type ListArgs = z.infer<typeof ListResourceSchema>;

const readsSwapi = { readOnlyHint: true, openWorldHint: true };

/**
 * Fetches a list endpoint: every page by default, or one page when fetchAllPages is false
 */
function fetchList<T extends { results: Array<any>; count: number }>(endpoint: string, args: ListArgs): Promise<T> {
  const params: Record<string, string | number> = args.search ? { search: args.search } : {};
  return args.fetchAllPages
    ? fetchAllPages<T>(endpoint, params)
    : fetchWithCache<T>(endpoint, { ...params, page: args.page });
}

// Define all SWAPI tools
export const starwarsTools = {
  get_people: {
    description: "List Star Wars characters with automatic pagination and optional search",
    schema: ListResourceSchema,
    annotations: readsSwapi,
    handler: (args) => fetchList<z.infer<typeof PeopleCollectionSchema>>("/people/", args),
  } satisfies SwapiTool<typeof ListResourceSchema>,

  get_person_by_id: {
    description: "Get details about a specific Star Wars character by ID",
    schema: GetByIdSchema,
    annotations: readsSwapi,
    handler: ({ id }) => fetchWithCache<z.infer<typeof PeopleSchema>>(`/people/${id}/`),
  } satisfies SwapiTool<typeof GetByIdSchema>,

  get_planets: {
    description: "List Star Wars planets with automatic pagination and optional search",
    schema: ListResourceSchema,
    annotations: readsSwapi,
    handler: (args) => fetchList<z.infer<typeof PlanetCollectionSchema>>("/planets/", args),
  } satisfies SwapiTool<typeof ListResourceSchema>,

  get_planet_by_id: {
    description: "Get details about a specific Star Wars planet by ID",
    schema: GetByIdSchema,
    annotations: readsSwapi,
    handler: ({ id }) => fetchWithCache<z.infer<typeof PlanetSchema>>(`/planets/${id}/`),
  } satisfies SwapiTool<typeof GetByIdSchema>,

  get_films: {
    description: "List Star Wars films with automatic pagination and optional search",
    schema: ListResourceSchema,
    annotations: readsSwapi,
    handler: (args) => fetchList<z.infer<typeof FilmCollectionSchema>>("/films/", args),
  } satisfies SwapiTool<typeof ListResourceSchema>,

  get_film_by_id: {
    description: "Get details about a specific Star Wars film by ID",
    schema: GetByIdSchema,
    annotations: readsSwapi,
    handler: ({ id }) => fetchWithCache<z.infer<typeof FilmSchema>>(`/films/${id}/`),
  } satisfies SwapiTool<typeof GetByIdSchema>,

  get_species_list: {
    description: "List Star Wars species with automatic pagination and optional search",
    schema: ListResourceSchema,
    annotations: readsSwapi,
    handler: (args) => fetchList<z.infer<typeof SpeciesCollectionSchema>>("/species/", args),
  } satisfies SwapiTool<typeof ListResourceSchema>,

  get_species_by_id: {
    description: "Get details about a specific Star Wars species by ID",
    schema: GetByIdSchema,
    annotations: readsSwapi,
    handler: ({ id }) => fetchWithCache<z.infer<typeof SpeciesSchema>>(`/species/${id}/`),
  } satisfies SwapiTool<typeof GetByIdSchema>,

  get_vehicles: {
    description: "List Star Wars vehicles with automatic pagination and optional search",
    schema: ListResourceSchema,
    annotations: readsSwapi,
    handler: (args) => fetchList<z.infer<typeof VehicleCollectionSchema>>("/vehicles/", args),
  } satisfies SwapiTool<typeof ListResourceSchema>,

  get_vehicle_by_id: {
    description: "Get details about a specific Star Wars vehicle by ID",
    schema: GetByIdSchema,
    annotations: readsSwapi,
    handler: ({ id }) => fetchWithCache<z.infer<typeof VehicleSchema>>(`/vehicles/${id}/`),
  } satisfies SwapiTool<typeof GetByIdSchema>,

  get_starships: {
    description: "List Star Wars starships with automatic pagination and optional search",
    schema: ListResourceSchema,
    annotations: readsSwapi,
    handler: (args) => fetchList<z.infer<typeof StarshipCollectionSchema>>("/starships/", args),
  } satisfies SwapiTool<typeof ListResourceSchema>,

  get_starship_by_id: {
    description: "Get details about a specific Star Wars starship by ID",
    schema: GetByIdSchema,
    annotations: readsSwapi,
    handler: ({ id }) => fetchWithCache<z.infer<typeof StarshipSchema>>(`/starships/${id}/`),
  } satisfies SwapiTool<typeof GetByIdSchema>,

  clear_cache: {
    description: "Clear the Star Wars API cache (partially or completely)",
    schema: CacheControlSchema,
    annotations: { readOnlyHint: false, destructiveHint: false, openWorldHint: false },
    handler: async ({ endpoint }) => {
      clearCache(endpoint);
      return {
        message: endpoint ? `Cache cleared for endpoint: ${endpoint}` : "Complete cache cleared successfully",
      };
    },
  } satisfies SwapiTool<typeof CacheControlSchema>,

  get_cache_stats: {
    description: "Get statistics about the Star Wars API cache usage",
    schema: z.object({}),
    annotations: { readOnlyHint: true, openWorldHint: false },
    handler: async () => getCacheStats(),
  } satisfies SwapiTool<z.ZodObject<{}>>,
};

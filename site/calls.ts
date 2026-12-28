// Turns what a visitor picks on the page into MCP tool calls. No page code here, so it can be tested in Node.js.

export interface ToolCall {
  name: string;
  arguments: Record<string, unknown>;
}

export interface InputSchema {
  properties?: Record<string, { type?: string; description?: string; default?: unknown }>;
  required?: string[];
}

export type FieldKind = "checkbox" | "number" | "text";

export function fieldKind(property: { type?: string }): FieldKind {
  if (property.type === "boolean") return "checkbox";
  return property.type === "number" || property.type === "integer" ? "number" : "text";
}

/** Reads form values into tool arguments. Blank fields are left out, so the server's defaults apply. */
export function toArguments(schema: InputSchema, values: Record<string, string | boolean>): Record<string, unknown> {
  const args: Record<string, unknown> = {};
  for (const [name, property] of Object.entries(schema.properties ?? {})) {
    const value = values[name];
    if (typeof value === "boolean") args[name] = value;
    else if (value?.trim()) args[name] = fieldKind(property) === "number" ? Number(value) : value.trim();
  }
  return args;
}

const byIdTools: Record<string, string> = {
  people: "get_person_by_id",
  planets: "get_planet_by_id",
  films: "get_film_by_id",
  species: "get_species_by_id",
  vehicles: "get_vehicle_by_id",
  starships: "get_starship_by_id",
};

/** Finds the call that looks up a SWAPI link, such as https://swapi.dev/api/films/1/ */
export function callForLink(value: unknown): ToolCall | undefined {
  const match = typeof value === "string" && value.match(/^https?:\/\/[^/]+\/api\/(\w+)\/(\d+)\/?$/);
  if (!match || !Object.hasOwn(byIdTools, match[1])) return undefined;
  return { name: byIdTools[match[1]], arguments: { id: match[2] } };
}

/** The columns worth showing for a list, most useful first */
export function columnsFor(item: Record<string, unknown>): string[] {
  const wanted = [
    ["title", "episode_id", "director", "release_date"],
    ["name", "climate", "terrain", "population"],
    ["name", "classification", "language", "average_lifespan"],
    ["name", "model", "cost_in_credits", "passengers"],
    ["name", "height", "mass", "birth_year"],
  ];
  return wanted.find((columns) => columns.every((c) => c in item)) ?? Object.keys(item).slice(0, 4);
}

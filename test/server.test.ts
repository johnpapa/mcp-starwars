import assert from "node:assert/strict";
import { spawn } from "node:child_process";
import { readFileSync } from "node:fs";
import { after, before, beforeEach, test } from "node:test";
import { fileURLToPath } from "node:url";
import { Client } from "@modelcontextprotocol/client";
import { StdioClientTransport } from "@modelcontextprotocol/client/stdio";
import { FakeSwapi } from "./fake-swapi.js";

// These run the built server the way an MCP host does: as a child process over stdio
const serverPath = fileURLToPath(new URL("../dist/index.js", import.meta.url));
const { version } = JSON.parse(readFileSync(new URL("../package.json", import.meta.url), "utf8"));

const swapi = new FakeSwapi();
const client = new Client({ name: "tests", version: "1.0.0" });
let baseUrl: string;

const env = () => ({ PATH: process.env.PATH!, NO_PROXY: "127.0.0.1", SWAPI_BASE_URL: baseUrl });

async function call(name: string, args: Record<string, unknown> = {}) {
  const result = await client.callTool({ name, arguments: args });
  const [content] = result.content as { type: string; text: string }[];
  return { isError: result.isError ?? false, text: content.text };
}

const callJson = async (name: string, args?: Record<string, unknown>) => JSON.parse((await call(name, args)).text);

before(async () => {
  baseUrl = await swapi.start();
  await client.connect(
    new StdioClientTransport({ command: process.execPath, args: [serverPath], env: env(), stderr: "ignore" })
  );
});

beforeEach(async () => {
  await call("clear_cache");
  swapi.requests = [];
  swapi.rateLimited = 0;
});

after(async () => {
  await client.close();
  swapi.stop();
});

test("reports the version from package.json", () => {
  assert.equal(client.getServerVersion()?.version, version);
});

test("lists all 15 tools with descriptions and schemas", async () => {
  const { tools } = await client.listTools();
  assert.deepEqual(tools.map((t) => t.name).sort(), [
    "clear_cache",
    "get_cache_stats",
    "get_film_by_id",
    "get_films",
    "get_people",
    "get_person_by_id",
    "get_planet_by_id",
    "get_planets",
    "get_species_by_id",
    "get_species_list",
    "get_starship_by_id",
    "get_starships",
    "get_vehicle_by_id",
    "get_vehicles",
    "universal-answer",
  ]);
  for (const tool of tools) {
    assert.ok(tool.description, tool.name);
    assert.equal(tool.inputSchema.type, "object", tool.name);
  }
});

test("combines every page, with no duplicates", async () => {
  const people = await callJson("get_people");
  assert.equal(people.results.length, 25);
  assert.equal(new Set(people.results.map((p: { name: string }) => p.name)).size, 25);
  assert.equal(swapi.requests.length, 3);
});

test("ignores page when fetching all pages", async () => {
  const people = await callJson("get_people", { page: 3 });
  assert.equal(people.results.length, 25);
  assert.equal(people.results[0].name, "Luke Skywalker");
});

test("fetches a single page when asked", async () => {
  const people = await callJson("get_people", { page: 3, fetchAllPages: false });
  assert.equal(people.results.length, 5);
  assert.equal(swapi.requests.length, 1);
});

test("serves a repeated list from the cache without calling the API", async () => {
  await call("get_people");
  swapi.requests = [];
  assert.equal((await callJson("get_people")).results.length, 25);
  assert.deepEqual(swapi.requests, []);
});

test("keeps searches apart in the cache", async () => {
  await call("get_people");
  assert.deepEqual((await callJson("get_people", { search: "luke" })).results, [{ name: "Luke Skywalker" }]);
  assert.equal((await callJson("get_people", { search: "person" })).results.length, 24);
  assert.deepEqual((await callJson("get_people", { search: "nobody" })).results, []);
});

test("counts cache hits and clears them", async () => {
  const before = await callJson("get_cache_stats");
  await call("get_person_by_id", { id: 1 });
  await call("get_person_by_id", { id: 1 });
  const stats = await callJson("get_cache_stats");
  assert.equal(stats.hits - before.hits, 1);
  assert.equal(stats.misses - before.misses, 1);
  assert.equal(stats.size, 1);

  await call("clear_cache", { endpoint: "people" });
  assert.equal((await callJson("get_cache_stats")).size, 0);
});

test("accepts an ID as a number or a string", async () => {
  assert.equal((await callJson("get_person_by_id", { id: 1 })).name, "Luke Skywalker");
  assert.equal((await callJson("get_person_by_id", { id: "1" })).name, "Luke Skywalker");
});

test("rejects IDs that aren't positive whole numbers before calling the API", async () => {
  for (const id of ["../films/1", "", "0", -1, 1.5]) {
    const outcome = await call("get_person_by_id", { id }).then(
      (r) => r.isError,
      () => true
    );
    assert.equal(outcome, true, `id ${JSON.stringify(id)}`);
  }
  assert.deepEqual(swapi.requests, []);
});

test("returns a tool error for a missing resource", async () => {
  const result = await call("get_person_by_id", { id: 999 });
  assert.equal(result.isError, true);
  assert.match(result.text, /Resource not found/);
});

test("retries when rate limited, then gives up", async () => {
  swapi.rateLimited = 1;
  assert.equal((await callJson("get_person_by_id", { id: 1 })).name, "Luke Skywalker");
  assert.equal(swapi.requests.length, 2);

  swapi.requests = [];
  swapi.rateLimited = 100;
  const result = await call("get_person_by_id", { id: 2 });
  assert.equal(result.isError, true);
  assert.equal(swapi.requests.length, 4);
});

test("universal-answer does its math", async () => {
  assert.equal((await call("universal-answer", { x: 2, y: 3 })).text, "48");
});

test("writes only protocol messages to stdout", async () => {
  const child = spawn(process.execPath, [serverPath], { env: env(), stdio: ["pipe", "pipe", "ignore"] });
  const send = (message: object) => child.stdin.write(`${JSON.stringify({ jsonrpc: "2.0", ...message })}\n`);
  let stdout = "";

  const done = new Promise<void>((resolve, reject) => {
    child.on("error", reject);
    child.on("exit", () => resolve());
    child.stdout.on("data", (chunk) => {
      stdout += chunk;
      if (stdout.includes('"id":2')) child.kill();
    });
  });

  send({
    id: 1,
    method: "initialize",
    params: { protocolVersion: "2025-06-18", capabilities: {}, clientInfo: { name: "raw", version: "1" } },
  });
  send({ method: "notifications/initialized" });
  send({ id: 2, method: "tools/call", params: { name: "get_people", arguments: {} } });
  await done;

  const lines = stdout.trim().split("\n");
  assert.ok(lines.length >= 2);
  for (const line of lines) assert.equal(JSON.parse(line).jsonrpc, "2.0");
});

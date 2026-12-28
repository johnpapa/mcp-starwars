import assert from "node:assert/strict";
import { test } from "node:test";
import { callForLink, columnsFor, toArguments } from "../site/calls.js";

const listSchema = {
  properties: { page: { type: "integer" }, search: { type: "string" }, fetchAllPages: { type: "boolean" } },
};

test("demo: leaves blank fields out of the arguments", () => {
  assert.deepEqual(toArguments(listSchema, { page: "", search: "  ", fetchAllPages: true }), { fetchAllPages: true });
});

test("demo: converts numbers and trims text", () => {
  assert.deepEqual(toArguments(listSchema, { page: "2", search: " luke ", fetchAllPages: false }), {
    page: 2,
    search: "luke",
    fetchAllPages: false,
  });
  assert.deepEqual(toArguments({ properties: { x: { type: "number" } } }, { x: "0" }), { x: 0 });
});

test("demo: keeps an ID as typed, so the server is the one to check it", () => {
  assert.deepEqual(toArguments({ properties: { id: {} } }, { id: "abc" }), { id: "abc" });
});

test("demo: turns SWAPI links into lookups", () => {
  assert.deepEqual(callForLink("https://swapi.dev/api/films/1/"), { name: "get_film_by_id", arguments: { id: "1" } });
  for (const value of ["https://swapi.dev/api/constructor/1/", "https://swapi.dev/api/films/", "Luke", 7, null]) {
    assert.equal(callForLink(value), undefined);
  }
});

test("demo: picks columns for each kind of list", () => {
  assert.equal(columnsFor({ title: "", episode_id: 4, director: "", release_date: "" })[0], "title");
  assert.deepEqual(columnsFor({ a: 1, b: 2 }), ["a", "b"]);
});

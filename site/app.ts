// The live demo. The same server code that ships to npm runs here in the page, and a real MCP client
// talks to it through an in-memory transport instead of stdio.
import { Client } from "@modelcontextprotocol/client";
import { InMemoryTransport } from "@modelcontextprotocol/server";
import pkg from "../package.json" with { type: "json" };
import { createServer } from "../src/server.js";
import { getCacheStats } from "../src/swapiService.js";
import { callForLink, columnsFor, fieldKind, toArguments, type InputSchema, type ToolCall } from "./calls.js";

const { version } = pkg;

const questions: { text: string; call: ToolCall }[] = [
  { text: "Who is Luke Skywalker?", call: { name: "get_people", arguments: { search: "luke" } } },
  { text: "Which planets are there?", call: { name: "get_planets", arguments: {} } },
  { text: "What is the Millennium Falcon?", call: { name: "get_starship_by_id", arguments: { id: "10" } } },
  { text: "Which films are there?", call: { name: "get_films", arguments: {} } },
  { text: "Is the cache helping?", call: { name: "get_cache_stats", arguments: {} } },
];

const $ = <T extends HTMLElement>(id: string) => document.getElementById(id) as T;

type Child = Node | string;
function h<K extends keyof HTMLElementTagNameMap>(
  tag: K,
  props: Partial<HTMLElementTagNameMap[K]> = {},
  ...children: Child[]
): HTMLElementTagNameMap[K] {
  const element = Object.assign(document.createElement(tag), props);
  element.append(...children);
  return element;
}

const label = (key: string) =>
  key
    .replace(/_|(?<=[a-z])(?=[A-Z][a-z])/g, " ")
    .toLowerCase()
    .replace(/^\w/, (c) => c.toUpperCase());

// --- Connect a real client to the real server, and keep the messages that pass between them

const [clientSide, serverSide] = InMemoryTransport.createLinkedPair();
let messages: { from: string; message: unknown }[] = [];
for (const [from, transport] of [
  ["Client", clientSide],
  ["Server", serverSide],
] as const) {
  const send = transport.send.bind(transport);
  transport.send = (message, options) => {
    messages.push({ from, message });
    return send(message, options);
  };
}

const client = new Client({ name: "mcp-starwars-demo", version });
await createServer(version).connect(serverSide);
await client.connect(clientSide);
const { tools } = await client.listTools();

// --- The form, built from each tool's own input schema

const toolSelect = $<HTMLSelectElement>("tool");
const fields = $("fields");
const schemaOf = (name: string) => tools.find((t) => t.name === name)?.inputSchema as InputSchema;

for (const tool of tools) toolSelect.append(h("option", { value: tool.name }, tool.name));

function showForm(call: ToolCall) {
  toolSelect.value = call.name;
  $("about").textContent = tools.find((t) => t.name === call.name)?.description ?? "";
  const schema = schemaOf(call.name);
  fields.replaceChildren(
    ...Object.entries(schema.properties ?? {}).map(([name, property]) => {
      const kind = fieldKind(property);
      const value = call.arguments[name] ?? property.default;
      const input = h("input", { id: `field-${name}`, name, type: kind });
      if (kind === "checkbox") input.checked = value === true;
      else {
        input.value = value === undefined ? "" : String(value);
        input.step = "any";
        input.required = schema.required?.includes(name) ?? false;
      }
      const hint = property.description ?? "";
      return h(
        "div",
        { className: `field ${kind}` },
        h("label", { htmlFor: input.id }, name),
        input,
        ...(hint ? [h("small", {}, hint)] : [])
      );
    })
  );
  syncPage();
}

// The server ignores page while it fetches every page, so don't offer it then
function syncPage() {
  const all = fields.querySelector<HTMLInputElement>("#field-fetchAllPages");
  const page = fields.querySelector<HTMLInputElement>("#field-page");
  if (all && page) page.disabled = all.checked;
}

function readForm(): ToolCall {
  const values: Record<string, string | boolean> = {};
  for (const input of fields.querySelectorAll("input")) {
    if (!input.disabled) values[input.name] = input.type === "checkbox" ? input.checked : input.value;
  }
  return { name: toolSelect.value, arguments: toArguments(schemaOf(toolSelect.value), values) };
}

// --- Results

const callButton = (call: ToolCall, text: string) =>
  h("button", { type: "button", className: "link", onclick: () => void run(call) }, text);

function showValue(value: unknown): Child {
  if (Array.isArray(value)) {
    if (!value.length) return "None";
    return h("span", { className: "links" }, ...value.map(showValue));
  }
  const call = callForLink(value);
  if (call) return callButton(call, `${call.name.replace(/^get_|_by_id$/g, "")} ${call.arguments.id}`);
  return String(value);
}

function showRecord(record: Record<string, unknown>): HTMLElement {
  const { name, title, ...rest } = record;
  const heading = name ?? title;
  const hidden = ["created", "edited", "url"];
  return h(
    "div",
    {},
    ...(heading ? [h("h3", {}, String(heading))] : []),
    h(
      "dl",
      {},
      ...Object.entries(rest)
        .filter(([key]) => !hidden.includes(key))
        .flatMap(([key, value]) => [h("dt", {}, label(key)), h("dd", {}, showValue(value))])
    )
  );
}

function showList(list: { count: number; results: Record<string, unknown>[] }): HTMLElement {
  if (!list.results.length) return h("p", {}, "Nothing matched that search.");
  if (list.results.length === 1) return showRecord(list.results[0]);
  const columns = columnsFor(list.results[0]);
  const total = list.results.length === list.count ? `${list.count} results` : `${list.results.length} of ${list.count}`;
  return h(
    "div",
    {},
    h("p", { className: "count" }, `${total}. Pick a name to look it up by ID.`),
    h(
      "div",
      { className: "scroll", tabIndex: 0 },
      h(
        "table",
        {},
        h("thead", {}, h("tr", {}, ...columns.map((c) => h("th", { scope: "col" }, label(c))))),
        h(
          "tbody",
          {},
          ...list.results.map((item) =>
            h(
              "tr",
              {},
              ...columns.map((column, i) => {
                const call = i === 0 ? callForLink(item.url) : undefined;
                return h("td", {}, call ? callButton(call, String(item[column])) : String(item[column]));
              })
            )
          )
        )
      )
    )
  );
}

function showText(text: string): HTMLElement {
  let data: unknown;
  try {
    data = JSON.parse(text);
  } catch {
    return h("p", { className: "big" }, text);
  }
  if (typeof data !== "object" || data === null) return h("p", { className: "big" }, String(data));
  if ("results" in data) return showList(data as Parameters<typeof showList>[0]);
  return showRecord(data as Record<string, unknown>);
}

const MAX_MESSAGE = 4000;
function showMessages() {
  $("messages").replaceChildren(
    ...messages.map(({ from, message }) => {
      const json = JSON.stringify(message, null, 2);
      const extra = json.length - MAX_MESSAGE;
      return h(
        "div",
        {},
        h("h3", {}, from === "Client" ? "Client asks" : "Server answers"),
        h(
          "pre",
          { tabIndex: 0 },
          extra > 0 ? `${json.slice(0, MAX_MESSAGE)}\n… ${extra.toLocaleString()} more characters` : json
        )
      );
    })
  );
}

/** Brings the answer into view when the visitor asked from further up or down the page */
function showAnswer() {
  const { top } = $("answer").getBoundingClientRect();
  if (top < 0 || top > innerHeight * 0.7) $("answer").scrollIntoView();
}

let latest = 0;
async function run(call: ToolCall) {
  const id = ++latest;
  showForm(call);
  for (const button of $("questions").querySelectorAll("button")) {
    const { call: asked } = questions[Number(button.dataset.index)];
    button.setAttribute("aria-pressed", String(JSON.stringify(asked) === JSON.stringify(call)));
  }
  const output = $("output");
  $("status").textContent = `Calling ${call.name}…`;
  output.setAttribute("aria-busy", "true");

  messages = [];
  const started = performance.now();
  const missesBefore = getCacheStats().misses;
  let view: HTMLElement;
  let failed = false;
  try {
    const result = await client.callTool(call);
    const text = (result.content as { text: string }[])[0]?.text ?? "";
    failed = result.isError === true;
    view = failed ? h("p", { className: "error" }, text) : showText(text);
  } catch (error) {
    failed = true;
    view = h("p", { className: "error" }, error instanceof Error ? error.message : String(error));
  }
  if (id !== latest) return; // a newer call has started

  const requests = getCacheStats().misses - missesBefore;
  const reads = call.name.startsWith("get_") && call.name !== "get_cache_stats";
  const source = !reads
    ? "no API request"
    : requests
      ? `${requests} API request${requests > 1 ? "s" : ""}`
      : "from the cache";
  $("status").textContent = failed
    ? `${call.name} returned an error`
    : `${call.name} answered in ${Math.round(performance.now() - started)} ms, ${source}`;
  output.removeAttribute("aria-busy");
  output.replaceChildren(view);
  showMessages();
  if (id > 1) showAnswer();
}

// --- Page controls

$("questions").append(
  ...questions.map(({ text, call }, index) => {
    const button = h("button", { type: "button", onclick: () => void run(call) }, text);
    button.dataset.index = String(index);
    return button;
  })
);
toolSelect.addEventListener("change", () => showForm({ name: toolSelect.value, arguments: {} }));
fields.addEventListener("change", syncPage);
$("call").addEventListener("submit", (event) => {
  event.preventDefault();
  void run(readForm());
});

for (const button of document.querySelectorAll<HTMLButtonElement>("button.copy")) {
  button.addEventListener("click", async () => {
    const code = button.parentElement!.querySelector("code")!;
    try {
      await navigator.clipboard.writeText(code.textContent!);
      button.textContent = "Copied";
    } catch {
      getSelection()?.selectAllChildren(code);
      button.textContent = "Selected";
    }
    setTimeout(() => (button.textContent = "Copy"), 2000);
  });
}

$("demo").hidden = false;
$("loading").hidden = true;
void run(questions[0].call);

import { createServer, type Server } from "node:http";
import type { AddressInfo } from "node:net";

const PAGE_SIZE = 10;
const people = Array.from({ length: 25 }, (_, i) => ({ name: i === 0 ? "Luke Skywalker" : `Person ${i + 1}` }));

/** A small stand-in for swapi.dev, with the same paging, search and 404s */
export class FakeSwapi {
  /** Every path requested, in order */
  requests: string[] = [];
  /** How many of the next requests to answer with 429 Too Many Requests */
  rateLimited = 0;
  private server: Server;

  constructor() {
    this.server = createServer((req, res) => {
      const url = new URL(req.url!, "http://localhost");
      this.requests.push(req.url!);

      const send = (status: number, body: unknown) => {
        res.writeHead(status, { "content-type": "application/json" });
        res.end(JSON.stringify(body));
      };

      if (this.rateLimited > 0) {
        this.rateLimited--;
        return send(429, { detail: "Request was throttled." });
      }

      const byId = url.pathname.match(/^\/api\/people\/(\d+)\/$/);
      if (byId) {
        const person = people[Number(byId[1]) - 1];
        return person ? send(200, person) : send(404, { detail: "Not found" });
      }
      if (url.pathname !== "/api/people/") return send(404, { detail: "Not found" });

      const search = url.searchParams.get("search")?.toLowerCase() ?? "";
      const matches = people.filter((p) => p.name.toLowerCase().includes(search));
      const page = Number(url.searchParams.get("page") ?? 1);
      const results = matches.slice((page - 1) * PAGE_SIZE, page * PAGE_SIZE);
      if (page > 1 && !results.length) return send(404, { detail: "Not found" });
      send(200, { count: matches.length, next: null, previous: null, results });
    });
  }

  async start(): Promise<string> {
    await new Promise<void>((resolve) => this.server.listen(0, "127.0.0.1", resolve));
    return `http://127.0.0.1:${(this.server.address() as AddressInfo).port}/api`;
  }

  stop(): void {
    this.server.closeAllConnections();
    this.server.close();
  }
}

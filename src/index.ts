#!/usr/bin/env node
import { readFileSync } from "node:fs";
import { StdioServerTransport } from "@modelcontextprotocol/server/stdio";
import { logger } from "./logger.js";
import { createServer } from "./server.js";

const { version } = JSON.parse(readFileSync(new URL("../package.json", import.meta.url), "utf8")) as {
  version: string;
};

async function main() {
  await createServer(version).connect(new StdioServerTransport());
  logger.info("Star Wars MCP Server running on stdio");
}

main().catch((error) => {
  logger.error("Server failed to start", error);
  process.exit(1);
});

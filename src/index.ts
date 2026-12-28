#!/usr/bin/env node
import { StdioServerTransport } from "@modelcontextprotocol/server/stdio";
import { logger } from "./logger.js";
import { createServer } from "./server.js";

async function main() {
  await createServer().connect(new StdioServerTransport());
  logger.info("Star Wars MCP Server running on stdio");
}

main().catch((error) => {
  logger.error("Server failed to start", error);
  process.exit(1);
});

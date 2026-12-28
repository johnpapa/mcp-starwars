import { McpServer } from "@modelcontextprotocol/server";
import { z } from "zod";
import { getCustomInstructions } from "./instructions.js";
import { logger } from "./logger.js";
import { starwarsTools, type SwapiTool } from "./tools.js";

/**
 * Creates the MCP server and registers every tool on it.
 * Uses nothing from Node.js, so the live demo can run it in a browser.
 */
export function createServer(version: string): McpServer {
  const server = new McpServer(
    {
      name: "mcp-starwars",
      version,
      description: "An MCP Server to retrieve Star Wars data from SWAPI.dev with auto-pagination and caching.",
    },
    { instructions: getCustomInstructions() }
  );

  for (const [name, tool] of Object.entries(starwarsTools) as [string, SwapiTool<z.ZodObject>][]) {
    server.registerTool(
      name,
      { description: tool.description, inputSchema: tool.schema, annotations: tool.annotations },
      async (args) => {
        try {
          const startTime = Date.now();
          const result = await tool.handler(args);
          logger.info(`[Tool] ${name} completed in ${Date.now() - startTime}ms`);
          return { content: [{ type: "text" as const, text: JSON.stringify(result) }] };
        } catch (error) {
          logger.error(`Failed executing ${name}`, error);
          return {
            content: [
              { type: "text" as const, text: `Error: ${error instanceof Error ? error.message : String(error)}` },
            ],
            isError: true,
          };
        }
      }
    );
  }

  // The smallest possible tool: no API call, just typed inputs and a text result
  server.registerTool(
    "universal-answer",
    {
      description: "The secret of the universe with math tricks",
      inputSchema: z.object({ x: z.number(), y: z.number() }),
      annotations: { readOnlyHint: true, openWorldHint: false },
    },
    async ({ x, y }) => ({ content: [{ type: "text" as const, text: String(x * y + 42) }] })
  );

  return server;
}

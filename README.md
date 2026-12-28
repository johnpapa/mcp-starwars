<div align="center">

# Star Wars MCP Server

[![npm version](https://img.shields.io/npm/v/@johnpapa/mcp-starwars?style=flat-square)](https://www.npmjs.com/package/@johnpapa/mcp-starwars)
[![Node version](https://img.shields.io/badge/Node.js-%3E%3D20-3c873a?style=flat-square)](https://nodejs.org)
[![License](https://img.shields.io/badge/License-MIT-yellow?style=flat-square)](LICENSE)
[![Open project in GitHub Codespaces](https://img.shields.io/badge/Codespaces-Open-blue?style=flat-square&logo=github)](https://codespaces.new/johnpapa/mcp-starwars?hide_repo_select=true&ref=main&quickstart=true)

[![Install with NPM in VS Code](https://img.shields.io/badge/VS_Code-NPM-0098FF?style=flat-square&logo=visualstudiocode&logoColor=white)](https://vscode.dev/redirect?url=vscode:mcp/install?%7B%22name%22%3A%22starwars%22%2C%22command%22%3A%22npx%22%2C%22args%22%3A%5B%22-y%22%2C%22%40johnpapa%2Fmcp-starwars%22%5D%2C%22env%22%3A%7B%7D%7D)
[![Install with NPM in VS Code Insiders](https://img.shields.io/badge/VS_Code_Insiders-NPM-24bfa5?style=flat-square&logo=visualstudiocode&logoColor=white)](https://insiders.vscode.dev/redirect?url=vscode-insiders:mcp/install?%7B%22name%22%3A%22starwars%22%2C%22command%22%3A%22npx%22%2C%22args%22%3A%5B%22-y%22%2C%22%40johnpapa%2Fmcp-starwars%22%5D%2C%22env%22%3A%7B%7D%7D)

**[Try the live demo](https://johnpapa.github.io/mcp-starwars/)**

[Features](#features) • [Tools](#tools) • [Setup](#setup) • [Try it](#try-it) • [Run it locally](#run-it-locally)

</div>

An MCP server for [SWAPI, the Star Wars API](https://swapi.dev). _The main goal of the project is to show how an MCP server can be used to interact with APIs._

> **Note**: All data comes from [swapi.dev](https://swapi.dev/documentation), a free public API that needs no key.

## Features

- **Lists with search**: Characters, planets, films, species, vehicles, and starships
- **Details by ID**: Look up any one of them
- **Automatic pagination**: One tool call returns every page
- **Built-in caching**: Repeated questions don't call the API again for 30 to 60 minutes
- **Cache tools**: Clear the cache and see its hit rate

## Tools

| Tool | What it returns |
| --- | --- |
| `get_people` | Star Wars characters |
| `get_person_by_id` | One character |
| `get_planets` | Planets |
| `get_planet_by_id` | One planet |
| `get_films` | Films |
| `get_film_by_id` | One film |
| `get_species_list` | Species |
| `get_species_by_id` | One species |
| `get_vehicles` | Vehicles |
| `get_vehicle_by_id` | One vehicle |
| `get_starships` | Starships |
| `get_starship_by_id` | One starship |
| `clear_cache` | Confirmation of what was cleared |
| `get_cache_stats` | Cache hits, misses, hit rate, and size |
| `universal-answer` | `x * y + 42`, the smallest possible example of a tool |

**List tools** take these optional inputs:

| Input | Type | Default | Use |
| --- | --- | --- | --- |
| `search` | string | | Full or partial name, or title for films |
| `fetchAllPages` | boolean | `true` | Get every page in one call |
| `page` | number | `1` | The page to get when `fetchAllPages` is `false` |

**By-ID tools** take one required input, `id`: a positive whole number, such as `1` for Luke Skywalker.

**`clear_cache`** takes an optional `endpoint`, such as `people`. Leave it out to clear everything.

## Setup

You need [Node.js](https://nodejs.org) 20 or later. Your MCP host starts the server for you with `npx`.

### Claude Code

```bash
claude mcp add starwars -- npx -y @johnpapa/mcp-starwars
```

### Claude Desktop

1. Open **Settings** from the Claude menu in the menu bar, then select **Developer** and **Edit Config**. If you don't see **Developer**, open `claude_desktop_config.json` yourself. On a Mac, it's in `~/Library/Application Support/Claude`. On Windows, it's in `%APPDATA%\Claude`.
2. Add the `mcpServers` part. If the file already has other settings, such as `preferences`, keep them and put `mcpServers` next to them:

   ```json
   {
     "preferences": {},
     "mcpServers": {
       "starwars": {
         "command": "npx",
         "args": ["-y", "@johnpapa/mcp-starwars"]
       }
     }
   }
   ```

3. Quit Claude completely, and open it again.

### GitHub Copilot in VS Code

Use an install button at the top of this page, or run:

```bash
code --add-mcp '{"name":"starwars","type":"stdio","command":"npx","args":["-y","@johnpapa/mcp-starwars"]}'
```

For VS Code Insiders, use `code-insiders` instead of `code`.

### GitHub Copilot CLI

```bash
copilot mcp add starwars -- npx -y @johnpapa/mcp-starwars
```

### Share it with a project

Add a `.mcp.json` file to the root of the project. Claude Code reads it, and so do [Copilot in VS Code](https://code.visualstudio.com/docs/agents/reference/mcp-configuration) and [Copilot CLI](https://docs.github.com/en/copilot/how-tos/copilot-cli/customize-copilot/add-mcp-servers).

```json
{
  "mcpServers": {
    "starwars": {
      "type": "stdio",
      "command": "npx",
      "args": ["-y", "@johnpapa/mcp-starwars"]
    }
  }
}
```

## Try it

Ask for something exact, so the agent looks it up. It asks before it runs a tool.

- What are the cargo capacity and hyperdrive rating of the Millennium Falcon, and which films is it in?
- Which Star Wars characters are taller than Darth Vader?
- What planets have a desert climate, and which films are they in?

An agent may answer an easy question, such as "Who is Luke Skywalker?", from memory. To make it use the server, add "use the Star Wars MCP server". When it does, the reply shows a tool call with the name `starwars`.

## Run it locally

1. Clone the repository, then install and build:

   ```bash
   git clone https://github.com/johnpapa/mcp-starwars
   cd mcp-starwars
   npm install
   npm run build
   ```

2. Open it in the [MCP Inspector](https://github.com/modelcontextprotocol/inspector), which needs Node.js 22 or later:

   ```bash
   npm run inspector
   ```

   Select **Connect**, then **List Tools**.

3. Run the tests. They use a small fake API, so they work offline.

   ```bash
   npm test
   ```

To use your local build in VS Code, open this folder. `.vscode/mcp.json` points to `dist/index.js`.

### Live demo

The [live demo](https://johnpapa.github.io/mcp-starwars/) runs the server's own code in a web page, with a real MCP client. There's no AI model in it, so you pick the tool that an agent would choose. Its files are in `site/`. To run it on your machine, use `npm run demo` and open `http://localhost:8000`.

### Docker

```bash
docker build -t mcp-starwars .
```

Then use `docker` as the command, with `run -i --rm mcp-starwars` as the arguments.

### Use another copy of the API

Set `SWAPI_BASE_URL` to use a different server that returns the same data as `https://swapi.dev/api`, including its paging and search.

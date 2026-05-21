import type { SessionManager } from "./core/session.js"

/**
 * MCPServer — expose a tscelest SessionManager as an MCP server.
 *
 * @example stdio (Claude Desktop / Cursor)
 * ```ts
 * import { SessionManager, MCPServer } from "tscelest"
 * import { AnthropicAdapter } from "tscelest"
 *
 * const server = new MCPServer({
 *   sessionFactory: () => new SessionManager({
 *     provider: new AnthropicAdapter({ model: "claude-sonnet-4-6" }),
 *   }),
 *   name: "my-agent",
 * })
 * await server.serveStdio()
 * ```
 *
 * claude_desktop_config.json:
 * ```json
 * { "mcpServers": { "my-agent": { "command": "node", "args": ["server.js"] } } }
 * ```
 */
export class MCPServer {
  private readonly factory:      () => SessionManager
  private readonly name:         string
  private readonly description:  string

  constructor(opts: {
    sessionFactory: () => SessionManager
    name?:          string
    description?:   string
  }) {
    this.factory     = opts.sessionFactory
    this.name        = opts.name        ?? "tscelest-agent"
    this.description = opts.description ?? "A tscelest AI agent exposed as an MCP server"
  }

  private async _buildServer() {
    const { Server }  = await import("@modelcontextprotocol/sdk/server/index.js")
    const { CallToolRequestSchema, ListToolsRequestSchema } =
      await import("@modelcontextprotocol/sdk/types.js")

    const server = new Server(
      { name: this.name, version: "0.1.0" },
      { capabilities: { tools: {} } },
    )

    const factory     = this.factory
    const description = this.description

    server.setRequestHandler(ListToolsRequestSchema, async () => ({
      tools: [{
        name:        "run",
        description,
        inputSchema: {
          type:       "object",
          required:   ["prompt"],
          properties: { prompt: { type: "string", description: "The instruction for the agent." } },
        },
      }],
    }))

    server.setRequestHandler(CallToolRequestSchema, async (request) => {
      if (request.params.name !== "run") {
        return { content: [{ type: "text", text: `Unknown tool: ${request.params.name}` }] }
      }
      const prompt = (request.params.arguments as { prompt?: string })?.prompt ?? ""
      try {
        const session = factory()
        const result  = await session.run(prompt)
        const meta    = `\n\n---\niterations: ${result.iterations} | tokens: ${result.tokensUsed}`
        return { content: [{ type: "text", text: result.response + meta }] }
      } catch (err) {
        return { content: [{ type: "text", text: `Error: ${String(err)}` }] }
      }
    })

    return server
  }

  async serveStdio(): Promise<void> {
    const { StdioServerTransport } = await import("@modelcontextprotocol/sdk/server/stdio.js")
    const server    = await this._buildServer()
    const transport = new StdioServerTransport()
    await server.connect(transport)
    // Keep the process alive
    await new Promise<never>(() => {})
  }
}

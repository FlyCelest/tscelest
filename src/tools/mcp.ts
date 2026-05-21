import { FunctionTool } from "./function_tool.js"

/**
 * MCPAdapter — consume any MCP server as FunctionTools.
 *
 * Supports stdio (local subprocess) and SSE (remote HTTP).
 *
 * @example stdio
 * ```ts
 * const mcp = new MCPAdapter({ command: "uvx", args: ["mcp-server-time"] })
 * await mcp.connect()
 * const tools = await mcp.discoverTools()
 * const session = new SessionManager({ provider, tools })
 * ```
 *
 * @example SSE with auth
 * ```ts
 * const mcp = new MCPAdapter({
 *   url:           "https://my-server.com/sse",
 *   headers:        { Authorization: "Bearer sk-..." },
 *   autoReconnect: true,
 * })
 * ```
 */
export class MCPAdapter {
  private readonly opts: MCPAdapterOptions
  private session:   unknown = null
  private exitStack: unknown = null

  constructor(opts: MCPAdapterOptions) {
    if (!opts.url && !opts.command) throw new Error("Provide 'url' (SSE) or 'command' (stdio).")
    this.opts = opts
  }

  async connect(): Promise<void> {
    const { Client }     = await import("@modelcontextprotocol/sdk/client/index.js")
    const { StdioClientTransport } = await import("@modelcontextprotocol/sdk/client/stdio.js")
    const { SSEClientTransport }   = await import("@modelcontextprotocol/sdk/client/sse.js")

    let transport: unknown
    if (this.opts.url) {
      const url = new URL(this.opts.url)
      transport = new SSEClientTransport(url)
    } else {
      transport = new StdioClientTransport({
        command: this.opts.command!,
        args:    this.opts.args ?? [],
        env:     this.opts.env,
      })
    }

    const client = new Client({ name: "tscelest-mcp-client", version: "0.1.0" })
    await client.connect(transport as Parameters<typeof client.connect>[0])
    this.session = client
  }

  async disconnect(): Promise<void> {
    if (this.session) {
      await (this.session as { close: () => Promise<void> }).close()
      this.session = null
    }
  }

  async discoverTools(): Promise<FunctionTool[]> {
    if (!this.session) throw new Error("Not connected. Call connect() first.")

    const client = this.session as { listTools: () => Promise<{ tools: MCPToolDef[] }> }
    const { tools } = await client.listTools()
    return tools.map(t => this._wrap(t))
  }

  private _wrap(mcpTool: MCPToolDef): FunctionTool {
    const session = this.session as {
      callTool: (name: string, args: Record<string, unknown>) => Promise<{ content: Array<{ text?: string }> }>
    }
    return new FunctionTool({
      name:        mcpTool.name,
      description: mcpTool.description ?? "",
      parameters:  (mcpTool.inputSchema ?? { type: "object", properties: {} }) as unknown as FunctionTool["parameters"],
      fn: async (args) => {
        const response = await session.callTool(mcpTool.name, args)
        return response.content
          .filter(b => b.text !== undefined)
          .map(b => b.text)
          .join(" ")
      },
    })
  }

  async [Symbol.asyncDispose]() { await this.disconnect() }
}

interface MCPToolDef {
  name:        string
  description?: string
  inputSchema?: Record<string, unknown>
}

interface MCPAdapterOptions {
  url?:           string
  command?:       string
  args?:          string[]
  env?:           Record<string, string>
  headers?:       Record<string, string>
  autoReconnect?: boolean
  maxRetries?:    number
}

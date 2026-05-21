import { randomUUID } from "crypto"
import type { ProviderAdapter, Message } from "../providers/base.js"
import type { FunctionTool } from "../tools/function_tool.js"
import type { CelestPlugin } from "../plugins/base.js"
import { DEFAULT_CONFIG, type SessionConfig } from "./config.js"
import type { SessionResult, ToolCallRecord } from "./result.js"

export class SessionManager {
  private readonly config:   Required<SessionConfig>
  private readonly provider: ProviderAdapter
  private readonly tools:    FunctionTool[]
  private readonly plugins:  CelestPlugin[]

  constructor(opts: {
    config?:   SessionConfig
    provider:  ProviderAdapter
    tools?:    FunctionTool[]
    plugins?:  CelestPlugin[]
  }) {
    this.config   = { ...DEFAULT_CONFIG, ...opts.config }
    this.provider = opts.provider
    this.tools    = opts.tools   ?? []
    this.plugins  = opts.plugins ?? []
  }

  async run(prompt: string): Promise<SessionResult> {
    const sessionId  = randomUUID()
    const messages: Message[] = [{ role: "user", content: prompt }]
    let   iterations = 0
    let   tokensUsed = 0
    let   toolExecutions = 0
    const toolCallRecords: ToolCallRecord[] = []

    await this._runPlugins(p => p.onSessionStart(sessionId, this.config))

    try {
      while (iterations < this.config.maxIterations) {
        iterations++

        const response = await this.provider.complete(
          this.config.systemPrompt,
          messages,
          this.tools,
          this.config,
        )
        tokensUsed += response.tokensUsed

        // Final response — no tool calls
        if (response.toolCalls.length === 0) {
          const result: SessionResult = {
            response:   response.content,
            iterations,
            tokensUsed,
            toolCalls:  toolCallRecords,
          }
          await this._runPlugins(p => p.onSessionEnd(sessionId, result))
          return result
        }

        // Add assistant turn with tool calls
        messages.push({ role: "assistant", content: response.content, toolCalls: response.toolCalls })

        // Execute each tool
        for (const tc of response.toolCalls) {
          if (toolExecutions >= this.config.maxToolExecutions) break

          await this._runPlugins(p => p.onToolCall(tc.name, tc.args))

          const tool   = this.tools.find(t => t.name === tc.name)
          const start  = Date.now()
          let   result: unknown

          try {
            result = tool ? await tool.fn(tc.args) : `Unknown tool: ${tc.name}`
          } catch (err) {
            result = `Error: ${String(err)}`
          }

          const executionTimeMs = Date.now() - start
          const record: ToolCallRecord = { ...tc, result, executionTimeMs }
          toolCallRecords.push(record)
          toolExecutions++

          await this._runPlugins(p => p.onToolResult(record))

          messages.push({
            role:      "tool_result",
            toolCallId: tc.id,
            name:      tc.name,
            content:   typeof result === "string" ? result : JSON.stringify(result),
          })
        }
      }

      throw new Error(`Max iterations (${this.config.maxIterations}) reached`)
    } catch (error) {
      await this._runPlugins(p => p.onError(sessionId, error instanceof Error ? error : new Error(String(error))))
      throw error
    }
  }

  private async _runPlugins(fn: (p: CelestPlugin) => Promise<void>): Promise<void> {
    for (const plugin of this.plugins) {
      try { await fn(plugin) } catch { /* plugin errors never crash the session */ }
    }
  }
}

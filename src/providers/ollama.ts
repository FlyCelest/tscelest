import type { FunctionTool } from "../tools/function_tool.js"
import type { SessionConfig } from "../core/config.js"
import type { Message, ProviderAdapter, ProviderResponse, ToolUseBlock } from "./base.js"

interface OllamaChatMessage {
  role:       "system" | "user" | "assistant" | "tool"
  content:    string
  tool_calls?: Array<{ function: { name: string; arguments: Record<string, unknown> } }>
}

export class OllamaAdapter implements ProviderAdapter {
  readonly model: string
  readonly host:  string

  constructor(opts: { model?: string; host?: string } = {}) {
    this.model = opts.model ?? "llama3.2"
    this.host  = (opts.host ?? "http://localhost:11434").replace(/\/$/, "")
  }

  async complete(
    systemPrompt: string,
    messages:     Message[],
    tools:        FunctionTool[],
    config:       SessionConfig,
  ): Promise<ProviderResponse> {
    const ollamaMessages = this.toOllamaMessages(systemPrompt, messages)
    const ollamaTools    = tools.map(t => ({
      type:     "function",
      function: { name: t.name, description: t.description, parameters: t.parameters },
    }))

    const body: Record<string, unknown> = {
      model:    this.model,
      messages: ollamaMessages,
      options:  { temperature: config.temperature ?? 0.7, num_predict: config.maxTokens ?? 4096 },
      stream:   false,
    }
    if (ollamaTools.length > 0) body["tools"] = ollamaTools

    const res  = await fetch(`${this.host}/api/chat`, {
      method:  "POST",
      headers: { "Content-Type": "application/json" },
      body:    JSON.stringify(body),
    })
    if (!res.ok) throw new Error(`Ollama error ${res.status}: ${await res.text()}`)

    const data = await res.json() as {
      message: {
        content:     string
        tool_calls?: Array<{ function: { name: string; arguments: Record<string, unknown> } }>
      }
      prompt_eval_count?: number
      eval_count?:        number
    }

    const toolCalls: ToolUseBlock[] = (data.message.tool_calls ?? []).map((tc, i) => ({
      id:   `tool_${i}_${Date.now()}`,
      name: tc.function.name,
      args: tc.function.arguments,
    }))

    return {
      content:    data.message.content ?? "",
      toolCalls,
      tokensUsed: (data.prompt_eval_count ?? 0) + (data.eval_count ?? 0),
      stopReason: toolCalls.length > 0 ? "tool_use" : "end_turn",
    }
  }

  private toOllamaMessages(systemPrompt: string, messages: Message[]): OllamaChatMessage[] {
    const result: OllamaChatMessage[] = [{ role: "system", content: systemPrompt }]

    for (const msg of messages) {
      if (msg.role === "user") {
        result.push({ role: "user", content: msg.content })
      } else if (msg.role === "assistant") {
        const m: OllamaChatMessage = { role: "assistant", content: msg.content }
        if ((msg.toolCalls ?? []).length > 0) {
          m.tool_calls = (msg.toolCalls ?? []).map(tc => ({
            function: { name: tc.name, arguments: tc.args },
          }))
        }
        result.push(m)
      } else if (msg.role === "tool_result") {
        result.push({ role: "tool", content: msg.content })
      }
    }
    return result
  }
}

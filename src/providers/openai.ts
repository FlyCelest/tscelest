import OpenAI from "openai"
import type { FunctionTool } from "../tools/function_tool.js"
import type { SessionConfig } from "../core/config.js"
import type { Message, ProviderAdapter, ProviderResponse, ToolUseBlock } from "./base.js"

export class OpenAIAdapter implements ProviderAdapter {
  private client: OpenAI
  readonly model: string

  constructor(opts: { model?: string; apiKey?: string; baseURL?: string } = {}) {
    this.model  = opts.model ?? "gpt-4o"
    this.client = new OpenAI({ apiKey: opts.apiKey, baseURL: opts.baseURL })
  }

  async complete(
    systemPrompt: string,
    messages:     Message[],
    tools:        FunctionTool[],
    config:       SessionConfig,
  ): Promise<ProviderResponse> {
    const oaiMessages = this.toOpenAIMessages(systemPrompt, messages)
    const oaiTools    = tools.map(t => ({
      type:     "function" as const,
      function: { name: t.name, description: t.description, parameters: t.parameters },
    }))

    const response = await this.client.chat.completions.create({
      model:       this.model,
      messages:    oaiMessages,
      tools:       oaiTools.length > 0 ? oaiTools : undefined,
      max_tokens:  config.maxTokens  ?? 4096,
      temperature: config.temperature ?? 0.7,
    })

    const choice    = response.choices[0]
    const message   = choice.message
    const toolCalls: ToolUseBlock[] = []

    for (const tc of message.tool_calls ?? []) {
      toolCalls.push({
        id:   tc.id,
        name: tc.function.name,
        args: JSON.parse(tc.function.arguments) as Record<string, unknown>,
      })
    }

    return {
      content:    message.content ?? "",
      toolCalls,
      tokensUsed: (response.usage?.prompt_tokens ?? 0) + (response.usage?.completion_tokens ?? 0),
      stopReason: choice.finish_reason ?? "stop",
    }
  }

  private toOpenAIMessages(
    systemPrompt: string,
    messages:     Message[],
  ): OpenAI.ChatCompletionMessageParam[] {
    const result: OpenAI.ChatCompletionMessageParam[] = [
      { role: "system", content: systemPrompt },
    ]

    for (const msg of messages) {
      if (msg.role === "user") {
        result.push({ role: "user", content: msg.content })
      } else if (msg.role === "assistant") {
        if ((msg.toolCalls ?? []).length > 0) {
          result.push({
            role: "assistant",
            content: msg.content || null,
            tool_calls: (msg.toolCalls ?? []).map(tc => ({
              id:       tc.id,
              type:     "function" as const,
              function: { name: tc.name, arguments: JSON.stringify(tc.args) },
            })),
          })
        } else {
          result.push({ role: "assistant", content: msg.content })
        }
      } else if (msg.role === "tool_result") {
        result.push({ role: "tool", tool_call_id: msg.toolCallId, content: msg.content })
      }
    }
    return result
  }
}

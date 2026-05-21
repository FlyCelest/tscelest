import Anthropic from "@anthropic-ai/sdk"
import type { FunctionTool } from "../tools/function_tool.js"
import type { SessionConfig } from "../core/config.js"
import type { Message, ProviderAdapter, ProviderResponse, ToolUseBlock } from "./base.js"

export class AnthropicAdapter implements ProviderAdapter {
  private client: Anthropic
  readonly model: string

  constructor(opts: { model?: string; apiKey?: string; baseURL?: string } = {}) {
    this.model  = opts.model ?? "claude-sonnet-4-6"
    this.client = new Anthropic({
      apiKey:  opts.apiKey,
      baseURL: opts.baseURL,
    })
  }

  async complete(
    systemPrompt: string,
    messages:     Message[],
    tools:        FunctionTool[],
    config:       SessionConfig,
  ): Promise<ProviderResponse> {
    const anthropicMessages = this.toAnthropicMessages(messages)
    const anthropicTools    = tools.map(t => ({
      name:         t.name,
      description:  t.description,
      input_schema: t.parameters as Anthropic.Tool["input_schema"],
    }))

    const response = await this.client.messages.create({
      model:       this.model,
      system:      systemPrompt,
      messages:    anthropicMessages,
      tools:       anthropicTools.length > 0 ? anthropicTools : undefined,
      max_tokens:  config.maxTokens  ?? 4096,
      temperature: config.temperature ?? 0.7,
    })

    const toolCalls: ToolUseBlock[] = []
    let textContent = ""

    for (const block of response.content) {
      if (block.type === "text")     textContent += block.text
      if (block.type === "tool_use") {
        toolCalls.push({
          id:   block.id,
          name: block.name,
          args: block.input as Record<string, unknown>,
        })
      }
    }

    return {
      content:    textContent.trim(),
      toolCalls,
      tokensUsed: response.usage.input_tokens + response.usage.output_tokens,
      stopReason: response.stop_reason ?? "end_turn",
    }
  }

  private toAnthropicMessages(messages: Message[]): Anthropic.MessageParam[] {
    const result: Anthropic.MessageParam[] = []
    let i = 0

    while (i < messages.length) {
      const msg = messages[i]

      if (msg.role === "user") {
        result.push({ role: "user", content: msg.content })
        i++
      } else if (msg.role === "assistant") {
        const content: Anthropic.ContentBlockParam[] = []
        if (msg.content) content.push({ type: "text", text: msg.content })
        for (const tc of msg.toolCalls ?? []) {
          content.push({ type: "tool_use", id: tc.id, name: tc.name, input: tc.args })
        }
        result.push({ role: "assistant", content })
        i++
      } else if (msg.role === "tool_result") {
        // Group consecutive tool_results into one user message
        const toolResults: Anthropic.ToolResultBlockParam[] = []
        while (i < messages.length && messages[i].role === "tool_result") {
          const tr = messages[i] as Extract<Message, { role: "tool_result" }>
          toolResults.push({ type: "tool_result", tool_use_id: tr.toolCallId, content: tr.content })
          i++
        }
        result.push({ role: "user", content: toolResults })
      } else {
        i++
      }
    }
    return result
  }
}

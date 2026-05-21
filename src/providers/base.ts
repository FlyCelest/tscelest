import type { FunctionTool } from "../tools/function_tool.js"
import type { SessionConfig } from "../core/config.js"

// ── Common message format ─────────────────────────────────────

export type Message =
  | { role: "user";        content: string }
  | { role: "assistant";   content: string; toolCalls?: ToolUseBlock[] }
  | { role: "tool_result"; toolCallId: string; name: string; content: string }

export interface ToolUseBlock {
  id:   string
  name: string
  args: Record<string, unknown>
}

// ── Provider response ─────────────────────────────────────────

export interface ProviderResponse {
  content:    string
  toolCalls:  ToolUseBlock[]
  tokensUsed: number
  stopReason: "end_turn" | "tool_use" | "max_tokens" | "stop" | string
}

// ── Provider interface ────────────────────────────────────────

export interface ProviderAdapter {
  complete(
    systemPrompt: string,
    messages:     Message[],
    tools:        FunctionTool[],
    config:       SessionConfig,
  ): Promise<ProviderResponse>
}

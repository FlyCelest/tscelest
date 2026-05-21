import type { SessionResult, ToolCallRecord } from "../core/result.js"
import type { SessionConfig } from "../core/config.js"

export abstract class CelestPlugin {
  async onSessionStart(_sessionId: string, _config: SessionConfig): Promise<void> {}
  async onSessionEnd(_sessionId: string, _result: SessionResult): Promise<void>   {}
  async onToolCall(_name: string, _args: Record<string, unknown>): Promise<void>  {}
  async onToolResult(_record: ToolCallRecord): Promise<void>                       {}
  async onError(_sessionId: string, _error: Error): Promise<void>                 {}
}

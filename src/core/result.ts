export interface ToolCallRecord {
  id:              string
  name:            string
  args:            Record<string, unknown>
  result:          unknown
  executionTimeMs: number
}

export interface SessionResult {
  response:   string
  iterations: number
  tokensUsed: number
  toolCalls:  ToolCallRecord[]
}

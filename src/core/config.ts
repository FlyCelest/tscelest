export interface SessionConfig {
  systemPrompt?:     string
  maxIterations?:    number   // default 10
  temperature?:      number   // default 0.7
  maxTokens?:        number   // default 4096
  maxToolExecutions?: number  // default 20
}

export const DEFAULT_CONFIG: Required<SessionConfig> = {
  systemPrompt:      "You are a helpful AI assistant.",
  maxIterations:     10,
  temperature:       0.7,
  maxTokens:         4096,
  maxToolExecutions: 20,
}

export interface ToolParameters {
  type:        "object"
  properties:  Record<string, { type: string; description?: string; enum?: string[] }>
  required?:   string[]
  [key: string]: unknown
}

export class FunctionTool {
  readonly name:        string
  readonly description: string
  readonly parameters:  ToolParameters
  readonly fn:          (args: Record<string, unknown>) => Promise<unknown>

  constructor(opts: {
    name:        string
    description: string
    parameters:  ToolParameters
    fn:          (args: Record<string, unknown>) => Promise<unknown>
  }) {
    this.name        = opts.name
    this.description = opts.description
    this.parameters  = opts.parameters
    this.fn          = opts.fn
  }
}

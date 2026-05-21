# Contributing to tscelest

Thank you for your interest in contributing to tscelest!

## Getting Started

```bash
git clone https://github.com/FlyCelest/tscelest.git
cd tscelest
npm install
npm run build
```

## Development

```bash
npm run dev    # watch mode — rebuilds on file change
npm run lint   # TypeScript type check
npm run test   # run tests with vitest
```

## Project Structure

```
src/
├── core/
│   ├── session.ts      # SessionManager — ReAct loop
│   ├── config.ts       # SessionConfig interface
│   └── result.ts       # SessionResult, ToolCallRecord
├── providers/
│   ├── base.ts         # ProviderAdapter interface + message types
│   ├── anthropic.ts    # Anthropic Claude
│   ├── openai.ts       # OpenAI / Gemini / Mistral (OpenAI-compatible)
│   └── ollama.ts       # Ollama (local models)
├── tools/
│   ├── function_tool.ts # FunctionTool registration
│   └── mcp.ts           # MCPAdapter — consume MCP servers
├── plugins/
│   └── base.ts          # CelestPlugin lifecycle hooks
├── mcp_server.ts         # MCPServer — expose agent as MCP server
└── index.ts              # Public exports
```

## How to Contribute

### Adding a new Provider

1. Create `src/providers/<name>.ts`
2. Implement `ProviderAdapter` from `src/providers/base.ts`
3. Export from `src/index.ts`
4. Add to `package.json` `optionalDependencies` if a new SDK is needed

### Adding a new Plugin

1. Create `src/plugins/<name>.ts`
2. Extend `CelestPlugin` and override the hooks you need
3. Export from `src/index.ts`

## Pull Requests

- Fork the repo and create a branch from `main`
- Ensure `npm run lint` passes with no errors
- Ensure `npm run build` produces a clean `dist/`
- Write a clear PR description explaining **what** and **why**
- Keep PRs focused — one feature or fix per PR

## Commit Style

Use conventional commits:

```
feat: add VertexAI provider
fix: handle empty tool call response in OllamaAdapter
docs: update README with streaming example
chore: bump @anthropic-ai/sdk to 0.38
```

## Code Style

- TypeScript strict mode — no `any` unless absolutely necessary
- ESM only — no `require()` or CommonJS
- Keep files small and focused — one class/interface per file
- No comments explaining *what* the code does — only *why* when non-obvious

## Reporting Issues

Open an issue on [GitHub](https://github.com/FlyCelest/tscelest/issues) with:
- tscelest version
- Node.js version
- Minimal reproduction case
- Expected vs actual behavior

## License

By contributing, you agree that your contributions will be licensed under the same terms as this project.

---

Maintained by [FlyCelest](https://flycelest.com) — [eddy.celestin.raf@gmail.com](mailto:eddy.celestin.raf@gmail.com)

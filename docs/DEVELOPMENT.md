# Development

Contributor-facing overview of how the codebase is put together. For the exhaustive architecture reference — data model, evaluation engine, audio/MIDI subsystems, sequence diagrams — see [TDD.md](TDD.md), which this document summarizes and links into rather than duplicates.

## Project Structure

```
src/
├── types/        # Core TypeScript definitions
├── hooks/        # React state, audio/MIDI voice management, URL sync
├── lib/          # Pure logic: evaluator, node templates, MIDI parsing, URL encode/decode
├── worklet/      # AudioWorkletProcessors (run off the main thread, no React)
├── components/   # NodeCard, CurvePreview, EdgeLayer, Sidebar, MidiStatus
├── App.tsx       # Main canvas and event orchestration
└── main.tsx      # Application entry point
```

For the fully annotated, file-by-file map (what each hook/lib/component does and why), see [TDD.md §8 File map](TDD.md#8-file-map).

## Key Design Decisions

- **Pure React state** — No external state library; all graph state lives in `useNodeGraph` for simplicity and portability.
- **Recursive evaluation, zero React dependency** — A single shared `evaluateNode` drives chart previews, live param readouts, and both audio worklets. See [TDD.md §3](TDD.md#3-evaluation-engine-srclibevaluatorts).
- **Real-time audio via AudioWorklet** — Sample-by-sample graph evaluation on the audio thread, not a precomputed buffer. See [TDD.md §5](TDD.md#5-real-time-audio-engine-srcworkletcurve-audio-workletts).
- **SVG overlay + no drag library** — Edges render on a separate SVG layer behind the node cards, and dragging uses custom mouse handlers rather than a dependency. See [TDD.md §4](TDD.md#4-rendering-layer).

For the rule on when a new capability should be its own node type vs. a mode param on an existing one, see [AGENTS.md](../AGENTS.md). For the open roadmap and known issues, see [NOTES.md](NOTES.md).

## Tech Stack

| Layer         | Technology                                                                  |
| ------------- | --------------------------------------------------------------------------- |
| Framework     | React 18 (StrictMode)                                                       |
| Language      | TypeScript 5.5                                                              |
| Build Tool    | Vite 5                                                                      |
| Visualization | D3.js 7 (line generator, linear scales)                                     |
| Audio         | Web Audio API + AudioWorklet (native, no dependency)                        |
| MIDI          | Web MIDI API (native, no dependency — Chrome/Edge only, not Safari/Firefox) |
| Styling       | Inline CSS (no CSS-in-JS library)                                           |

## Building & Deploying

See [GETTING_STARTED.md](GETTING_STARTED.md#build-for-production) for build commands and the GitHub Pages deployment workflow.

# FM Node Synth

![titleCard](./docs/images/titleCard.png)

A lightweight, interactive node-based function curve editor built with **React 18**, **TypeScript**, and **Vite**. Create, wire, and visualize mathematical function curves in real time using a visual graph interface.

![Tech Stack](https://img.shields.io/badge/React-18-61DAFB?logo=react)
![Tech Stack](https://img.shields.io/badge/TypeScript-5.5-3178C6?logo=typescript)
![Tech Stack](https://img.shields.io/badge/Vite-5.3-646CFF?logo=vite)
![Tech Stack](https://img.shields.io/badge/D3-7.9-F9A03C?logo=d3)

---

## Highlights

- **Visual graph editing** — wire generator, math, utility, and MIDI nodes together on a pannable canvas
- **Live curve preview** — every Output node renders its own pannable/zoomable SVG chart, sampled from the graph in real time
- **Real-time audio** — Audio Out and Synth Out play the graph through the Web Audio API via a sample-accurate AudioWorklet, no precomputed buffers
- **MIDI in** — trigger polyphonic voices from a connected controller, or wire a CC knob into any parameter for live modulation
- **The URL is the save file** — no server, no account; copy the link to share a graph exactly as built

## Documentation

**User documentation**
- [GETTING STARTED](docs/GETTING_STARTED.md) — install, run, and a step-by-step usage guide
- [NODE TYPES](docs/NODE_TYPES.md) — the full node catalog and feature reference
- [EXAMPLES](docs/EXAMPLES.md) — pre-built shareable graph links

**Technical / design documentation**
- [DEVELOPMENT](docs/DEVELOPMENT.md) — project structure, key design decisions, build & deploy
- [TDD](docs/TDD.md) — deep architecture reference: data model, evaluation engine, audio/MIDI subsystems
- [AGENT](docs/AGENT.md) — conventions for adding new node types
- [NOTES](docs/NOTES.md) — roadmap and known issues
- [REFERENCE](docs/REFERENCE.md) — background reading and inspiration

## Quick Start

```bash
git clone https://github.com/<your-username>/fm-node-synth.git
cd fm-node-synth
npm install
npm run dev
```

The app will be available at `http://localhost:5173`. See [GETTING_STARTED.md](docs/GETTING_STARTED.md) for the full setup, build, and usage guide.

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

## License

MIT

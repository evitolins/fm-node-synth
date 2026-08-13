# Node Curve Editor

A lightweight, interactive node-based function curve editor built with **React 18**, **TypeScript**, and **Vite**. Create, wire, and visualize mathematical function curves in real time using a visual graph interface.

![Tech Stack](https://img.shields.io/badge/React-18-61DAFB?logo=react)
![Tech Stack](https://img.shields.io/badge/TypeScript-5.5-3178C6?logo=typescript)
![Tech Stack](https://img.shields.io/badge/Vite-5.3-646CFF?logo=vite)
![Tech Stack](https://img.shields.io/badge/D3-7.9-F9A03C?logo=d3)

---

## Features

### Function Nodes
Generate periodic and easing curves with adjustable parameters:

| Node | Parameters | Description |
|------|------------|-------------|
| **Sine** | `frequency`, `amplitude`, `phase` | Standard sinusoidal wave |
| **Square** | `frequency`, `amplitude`, `duty` | Square wave with configurable duty cycle (0–1) |
| **Ease In-Out** | `amplitude`, `phase` | Smooth S-curve easing function |

### Math Nodes
Combine and transform signals:

| Node | Inputs | Description |
|------|--------|-------------|
| **Sum** | `a`, `b` | Adds two input signals |
| **Multiply** | `a`, `b` | Multiplies two input signals |

### Utility Nodes

| Node | Parameters | Description |
|------|------------|-------------|
| **Constant** | `value` | Emits a fixed numeric value |
| **Output** | — | Drives an embedded, navigable curve preview in its own card; accepts N inputs, auto-extending as you wire them |
| **Audio Out** | `gain` | Plays its connected signal through the Web Audio API on a Play/Stop toggle; accepts one input |

### Real-Time Visualization
- **Embedded curve preview** — Every Output node shows its own live SVG chart, so multiple Output nodes each visualize their own branch independently
- **Multiple colored inputs** — An Output node's input list auto-extends as you wire it (like Blender's shader nodes) — wire a second, third, etc. signal in and each renders as its own colored line in the same chart, using a shared 8-color palette
- **300-sample resolution** with smooth SVG path rendering, resampled to whatever time range is currently in view
- **Pan & zoom** — Drag the chart to pan; scroll to zoom the time axis; Shift+scroll to zoom the amplitude axis independently, anchored at the cursor
- **Hover readout** — Moving the mouse over a chart shows a crosshair with every connected channel's `(x, y)` value at that point, color-matched to its line
- **Fit button** — Rescales the amplitude axis to fit all currently visible channels
- **Resizable** — Drag the bottom-right corner of a chart to resize it

### Signal-Driven Parameters
- **Any numeric param can be wired** — Every param (Sine's `frequency`, Constant's `value`, Audio Out's `gain`, etc.) has a small port dot next to it. Wire another node's output into it instead of typing a number, and the param tracks that node's output live
- **True modulation, not a snapshot** — A wired param is evaluated at the *same* `t` as the curve/audio sample being computed, so wiring a Sine into another node's `frequency` gives real FM-style modulation, not a fixed value
- **Live readout** — A wired param's field becomes read-only and continuously displays the current computed value
- **Click to disconnect** — Click an already-wired port (on a param or a regular input) to remove that connection; the field goes back to manual editing

### Audio Playback
- **Audio Out node** — Loops the connected signal through the Web Audio API; `t: 0→1` maps to exactly one second, so a node's `frequency` param is literal Hz (the demo graph's frequencies of 1–3 are near-inaudible — raise them, e.g. to 220/440, to hear a tone)
- **Live-updating** — While playing, the loop rebuilds automatically (with a brief click) as you tweak params or rewire the graph; unwired `gain` changes apply smoothly with no rebuild. Wired `gain` is baked into the buffer per-sample as true amplitude modulation instead
- Multiple Audio Out nodes can play simultaneously and independently

### Shareable State
- **The URL is the save file** — Node positions, types, params, and connections are encoded (JSON → base64url) into the URL hash (`#s=...`), debounced ~500ms after any change, using `history.replaceState` so it never spams browser history
- **Copy the URL to share** — Opening that URL reproduces the exact same graph, layout, and values; no server or account needed
- A missing or corrupted hash (e.g. a hand-edited or truncated link) falls back to the default demo graph instead of crashing

### Interactive Graph Editing
- **Drag to move** — Click and drag any node card to reposition it on the canvas
- **Drag to connect** — Click and drag from a **pink output port** (right side) to a **blue input port** (left side) to create connections
- **Replace connections** — Dragging a new wire to an already-connected input replaces the existing connection
- **Click to disconnect** — Click an already-connected input or param port to remove that wire
- **Inline parameter editing** — Click any numeric field and type to adjust values in real time
- **Delete nodes** — Click the ✕ button on any node card
- **Cycle detection** — The evaluator guards against circular graph connections

---

## Architecture

### Project Structure

```
src/
├── types/
│   └── index.ts              # Core TypeScript definitions
├── hooks/
│   ├── useNodeGraph.ts       # React state for nodes, edges, and graph mutations
│   ├── useEvaluator.ts       # Recursive math evaluation engine (shared evaluateNode)
│   ├── useAudioOut.ts        # Web Audio playback engine for Audio Out nodes
│   └── useUrlSync.ts         # Debounced graph → URL hash sync
├── lib/
│   ├── nodeInputs.ts         # Auto-extending multi-input slot logic + shared channel color palette
│   └── urlState.ts           # Graph ↔ base64url JSON encode/decode for the URL hash
├── components/
│   ├── NodeCard.tsx          # Draggable node UI with parameter inputs
│   ├── CurvePreview.tsx      # Embedded, pannable/zoomable D3 signal visualization
│   ├── EdgeLayer.tsx         # SVG Bezier curve connections
│   └── Toolbar.tsx           # Node creation palette
├── App.tsx                   # Main canvas and event orchestration
└── main.tsx                  # Application entry point
```

### Key Design Decisions

- **Pure React state** — No external state library; all graph state lives in `useNodeGraph` hook for simplicity and portability
- **Recursive evaluation** — A single shared `evaluateNode` walks the graph depth-first from whichever Output/Audio Out node is being sampled (each has its own independent view/playback)
- **SVG overlay layer** — Edges render on a separate SVG positioned behind the HTML node cards, enabling crisp Bezier curves without z-index conflicts
- **No external drag library** — Custom mouse-event handlers keep the bundle small and behavior predictable

---

## Getting Started

### Prerequisites
- Node.js 18+
- npm or yarn

### Installation

```bash
# Extract the project
unzip node-curve-editor.zip
cd node-curve-editor

# Install dependencies
npm install

# Start the dev server
npm run dev
```

The app will be available at `http://localhost:5173`.

### Build for Production

```bash
npm run build
```

Static files are output to the `dist/` directory.

---

## Usage Guide

### 1. Create Nodes
Click any button in the top-left toolbar to add a new node to the canvas.

### 2. Adjust Parameters
Click into the numeric fields on function nodes (e.g., **Frequency**, **Amplitude**) and edit values. The preview updates instantly.

### 3. Wire the Graph
- **Click and hold** the small **pink circle** on the right side of a source node
- **Drag** to the **blue circle** on the left side of a target node (a regular input, or the port dot next to any numeric param)
- **Release** to connect
- **Click** an already-connected port to disconnect it

### 4. View the Output
Any **Output** node shows a live curve preview embedded in its own card, with one input port per channel that auto-extends as you wire more signals in — each gets its own color in the chart. Add multiple Output nodes to visualize different branches of your graph side by side. Drag inside a chart to pan, scroll to zoom the time axis (Shift+scroll for amplitude), click **Fit** to rescale amplitude to the current view, and drag a chart's bottom-right corner to resize it.

### 5. Play Audio
Add an **Audio Out** node and wire a signal into its `in` port, then click **Play**. Frequencies are literal Hz, so raise a connected Sine/Square node's `frequency` (e.g. to 220 or 440) to hear a tone — the demo graph's default 1–3 is below the audible range.

### 6. Delete Nodes
Click the **✕** in the top-right corner of any node card. Connected edges — and any playing audio — are automatically cleaned up.

### 7. Share Your Graph
Just copy the URL — it stays in sync with the graph (positions, params, wiring) a moment after each change. Anyone who opens it sees the exact same setup.

---

## Default Demo Graph

The editor loads with a pre-built example:

```
Sine (freq=1, amp=1) ──┐
                       ├──→ Sum ──→ Output
Sine (freq=3, amp=0.3)─┘
```

This produces a **fundamental + 3rd harmonic** waveform. Try changing the second sine's frequency to `2` or `5` to see different timbres — or wire it into an **Audio Out** node and raise both frequencies into the audible range (e.g. 220/660) to actually hear it.

---

## Tech Stack

| Layer | Technology |
|-------|------------|
| Framework | React 18 (StrictMode) |
| Language | TypeScript 5.5 |
| Build Tool | Vite 5 |
| Visualization | D3.js 7 (line generator, linear scales) |
| Audio | Web Audio API (native, no dependency) |
| Styling | Inline CSS (no CSS-in-JS library) |

---

## License

MIT

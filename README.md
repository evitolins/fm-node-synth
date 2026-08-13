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
| **Output** | — | Drives the live curve preview; accepts one input |

### Real-Time Visualization
- **Live Curve Preview** — A D3-rendered plot in the top-right corner updates instantly as you modify parameters or rewire the graph
- **300-sample resolution** with smooth SVG path rendering
- **Grid overlay** for reference

### Interactive Graph Editing
- **Drag to move** — Click and drag any node card to reposition it on the canvas
- **Drag to connect** — Click and drag from a **pink output port** (right side) to a **blue input port** (left side) to create connections
- **Replace connections** — Dragging a new wire to an already-connected input replaces the existing connection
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
│   └── useEvaluator.ts       # Recursive math evaluation engine
├── components/
│   ├── NodeCard.tsx          # Draggable node UI with parameter inputs
│   ├── CurvePreview.tsx      # D3-based live signal visualization
│   ├── EdgeLayer.tsx         # SVG Bezier curve connections
│   └── Toolbar.tsx           # Node creation palette
├── App.tsx                   # Main canvas and event orchestration
└── main.tsx                  # Application entry point
```

### Key Design Decisions

- **Pure React state** — No external state library; all graph state lives in `useNodeGraph` hook for simplicity and portability
- **Recursive evaluation** — The evaluator walks the graph depth-first from the Output node, sampling at 300 points across `t ∈ [0, 1]`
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
- **Drag** to the **blue circle** on the left side of a target node
- **Release** to connect

### 4. View the Output
Any connected **Output** node drives the curve preview in the top-right. Add multiple Output nodes to visualize different branches of your graph.

### 5. Delete Nodes
Click the **✕** in the top-right corner of any node card. Connected edges are automatically cleaned up.

---

## Default Demo Graph

The editor loads with a pre-built example:

```
Sine (freq=1, amp=1) ──┐
                       ├──→ Sum ──→ Output
Sine (freq=3, amp=0.3)─┘
```

This produces a **fundamental + 3rd harmonic** waveform. Try changing the second sine's frequency to `2` or `5` to hear (visually) different timbres.

---

## Tech Stack

| Layer | Technology |
|-------|------------|
| Framework | React 18 (StrictMode) |
| Language | TypeScript 5.5 |
| Build Tool | Vite 5 |
| Visualization | D3.js 7 (line generator) |
| Styling | Inline CSS (no CSS-in-JS library) |

---

## License

MIT

# Getting Started

Setup, build, and a walkthrough of using the editor. For the full node catalog, see [NODE_TYPES.md](NODE_TYPES.md). For architecture, see [DEVELOPMENT.md](DEVELOPMENT.md).

## Prerequisites
- Node.js 18+
- npm or yarn

## Installation

```bash
# Clone the repo
git clone https://github.com/<your-username>/fm-node-synth.git
cd fm-node-synth

# Install dependencies
npm install

# Start the dev server
npm run dev
```

The app will be available at `http://localhost:5173`.

## Build for Production

```bash
npm run build
```

Static files are output to the `dist/` directory.

## Deployment

Pushing to `main` runs `.github/workflows/deploy.yml`, which builds the app and publishes `dist/` to GitHub Pages via `actions/deploy-pages`. One-time setup in the repo's GitHub settings: **Settings → Pages → Source → GitHub Actions**. Once enabled, the app is served at `https://<your-username>.github.io/fm-node-synth/`.

The workflow builds with `npm run build:gh-pages`, which passes `--base=/fm-node-synth/` to `vite build` since GitHub Pages serves project sites from that subpath. Local `npm run build`/`npm run dev`/`npm run preview` are unaffected and stay at `/`.

---

## Usage Guide

### 1. Create Nodes
Click any button in the left sidebar to add a new node to the canvas — types are grouped by category (Generator, MIDI, Math/Utility, Shaping, Output), each with its own accent color shared across every node in that category. Click the arrow tab at the sidebar's edge to collapse/expand it.

### 2. Adjust Parameters
Click into the numeric fields on function nodes (e.g., **Frequency**, **Amplitude**) and edit values. The preview updates instantly.

### 3. Wire the Graph
- **Click and hold** the small **pink circle** on the right side of a source node
- **Drag** to the **blue circle** on the left side of a target node (a regular input, or the port dot next to any numeric param)
- **Release** to connect
- **Click** an already-connected port to disconnect it

### 4. View the Output
Any **Output** node shows a live curve preview embedded in its own card, with one input port per channel that auto-extends as you wire more signals in — each gets its own color in the chart. Add multiple Output nodes to visualize different branches of your graph side by side. Drag inside a chart to pan, scroll to zoom the time axis (Shift+scroll for amplitude), click **Fit** to rescale amplitude to the current view, click **Reset** to restore the default view, and drag a chart's bottom-right corner to resize it.

### 5. Play Audio
Add an **Audio Out** node and wire a signal into its `in` port, then click **Play**. Frequencies are literal Hz, so raise a connected Sine/Square node's `frequency` (e.g. to 220 or 440) to hear a tone — the demo graph's default 1–3 is below the audible range.

### 6. Play MIDI
Click **Connect MIDI** (top right) and grant access. Add a **MIDI Note** node, wire its `pitch`/`velocity`/`gate` outputs into an oscillator → **Envelope** → **Synth Out** chain, and click **Play** on the Synth Out node — notes played on a connected controller trigger polyphonic voices. Add a **MIDI CC** node, click **Learn**, then move a physical knob/fader to fill in its `channel`/`cc`; wire its output into any param for live control.

### 7. Delete Nodes
Click the **✕** in the top-right corner of any node card. Connected edges — and any playing audio/synth voices — are automatically cleaned up.

### 8. Share Your Graph
Just copy the URL — it stays in sync with the graph (positions, params, wiring) a moment after each change. Anyone who opens it sees the exact same setup.

---

## Default Demo Graph

The editor loads with a pre-built FM-style example:

```mermaid
flowchart LR
    SineC["Sine\nfreq=1, amp=1"] -->|amplitude| SineB["Sine\nfreq=300, amp=0.3"]
    SineA["Sine\nfreq=100, amp=1"] --> Sum
    SineB --> Sum
    Sum --> Output
    Sum --> AudioOut["Audio Out\ngain=0.3"]
```

The 1Hz sine modulates the 300Hz carrier's `amplitude` param, giving a slow tremolo on that carrier before it's summed with the 100Hz carrier — both the combined waveform and the audible tone are visible/audible immediately via the Output chart and Audio Out node. Try raising all three frequencies into a more interesting audible relationship, or rewire the modulator into `frequency` instead of `amplitude` for true FM.

See [EXAMPLES.md](EXAMPLES.md) for more pre-built shareable graph links.

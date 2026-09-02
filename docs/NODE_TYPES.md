# Node Types & Features

The full node catalog and the graph-wide features built around it. For setup and a usage walkthrough, see [GETTING_STARTED.md](GETTING_STARTED.md). For internals, see [DEVELOPMENT.md](DEVELOPMENT.md) and [TDD.md](TDD.md).

## Function Nodes
Generate periodic curves with adjustable parameters:

| Node       | Parameters                        | Description                                    |
| ---------- | --------------------------------- | ---------------------------------------------- |
| **Sine**   | `frequency`, `amplitude`, `phase` | Standard sinusoidal wave                       |
| **Square** | `frequency`, `amplitude`, `duty`  | Square wave with configurable duty cycle (0–1) |

## Math Nodes
Combine and transform signals:

| Node         | Inputs            | Description                                                                                               |
| ------------ | ----------------- | --------------------------------------------------------------------------------------------------------- |
| **Sum**      | `in0`, `in1`, ... | Adds any number of input signals (auto-adds a slot as you wire more in)                                   |
| **Multiply** | `a`, `b`          | Multiplies `a` and `b` — each is typeable like Constant's `value`, or wireable for a live modulated input |

## Utility Nodes

| Node          | Parameters                           | Description                                                                                                          |
| ------------- | ------------------------------------ | -------------------------------------------------------------------------------------------------------------------- |
| **Constant**  | `value`                              | Emits a fixed numeric value                                                                                          |
| **Output**    | —                                    | Drives an embedded, navigable curve preview in its own card; accepts N inputs, auto-extending as you wire them       |
| **Audio Out** | `gain`                               | Plays its connected signal through a real-time AudioWorklet on a Play/Stop toggle; accepts one input                 |
| **Clamp**     | `min`, `max`                         | Restricts its `in` signal to the `[min, max]` range                                                                  |
| **Remap**     | `inMin`, `inMax`, `outMin`, `outMax` | Rescales its `in` signal from one range to another (not clamped to the output range — chain a Clamp for hard bounds) |
| **Round**     | —                                    | Rounds its `in` signal to the nearest whole number                                                                   |
| **Floor**     | —                                    | Rounds its `in` signal down to the nearest whole number                                                              |
| **Ceil**      | —                                    | Rounds its `in` signal up to the nearest whole number                                                                |

## MIDI Nodes
| Node          | Outputs / Params                                                                                    | Description                                                                                                                                                                                                                                                                                                                                                                           |
| ------------- | --------------------------------------------------------------------------------------------------- | --------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| **MIDI Note** | outputs: `pitch`, `velocity`, `gate` — params: `previewFrequency`, `previewVelocity`, `previewGate` | One node, three independent outputs for whichever voice is currently sounding — no need to chain a separate node per value. With no MIDI hardware connected (or in a chart preview), each output falls back to its `preview*` param so a patch's shape stays visible                                                                                                                  |
| **MIDI CC**   | `channel` (0=omni), `cc`, `min`, `max`                                                              | Emits a live-updating value from a MIDI knob/fader, scaled from `min` to `max`. Click **Learn** on the card, then move the physical control — its channel and CC number fill in automatically. Its last value persists across reload and shared URLs, and is pushed back to hardware that supports feedback (motorized faders, LED rings) on connect                                  |
| **Envelope**  | `attack`, `decay`, `sustain`, `release`, `easing`                                                   | Standard ADSR shaping applied to its `in` signal. `sustain > 0` holds at that level until note-off, then releases; `sustain = 0` gives a fixed-length percussive pluck. `easing` (0=linear, 1=eased) swaps every ramp segment's straight line for a smoothstep S-curve. With no active voice (chart preview), synthesizes a held note so the attack→decay→sustain shape stays visible |
| **Synth Out** | `channel` (0=omni), `gain`                                                                          | Polyphonic MIDI-triggered playback: renders every currently-held/releasing voice through its input subgraph and mixes them, on a Play/Stop toggle. Multiple Synth Out nodes on different `channel` values behave as separate instruments (basic multi-timbral setup)                                                                                                                  |

## Real-Time Visualization
- **Embedded curve preview** — Every Output node shows its own live SVG chart, so multiple Output nodes each visualize their own branch independently
- **Multiple colored inputs** — An Output node's input list auto-extends as you wire it (like Blender's shader nodes) — wire a second, third, etc. signal in and each renders as its own colored line in the same chart, using a shared 8-color palette
- **300-sample resolution** with smooth SVG path rendering, resampled to whatever time range is currently in view
- **Pan & zoom** — Drag the chart to pan; scroll to zoom the time axis; Shift+scroll to zoom the amplitude axis independently, anchored at the cursor
- **Hover readout** — Moving the mouse over a chart shows a crosshair with every connected channel's `(x, y)` value at that point, color-matched to its line
- **Per-channel visibility** — Click a channel's color dot (top-left) to hide/show its line; a hidden channel is also excluded from the hover readout. Purely visual — sampling keeps running for every channel, so toggling never re-triggers the chart to resample
- **Fit button** — Rescales the amplitude axis to fit all currently visible channels
- **Reset button** — Restores the default view (`x: [0, 1]`, `y: [-1.2, 1.2]`) after panning or zooming
- **Origin marker** — Faint lines at `y=0` (amplitude) and `x=0` (time) cross at a labeled `0`, so the origin stays visible as a fixed reference point even after panning
- **Resizable** — Drag the bottom-right corner of a chart to resize it
- **Fullscreen mode** — Click **⛶** to expand a chart to fill the viewport (all pan/zoom/hover/legend interactions keep working at full size); click **✕ Exit** or press **Escape** to return. While fullscreen, a small panel lists every MIDI CC node in the graph with its live value and a range bar, so knob positions stay visible without opening each node's own card

## Signal-Driven Parameters
- **Any numeric param can be wired** — Every param (Sine's `frequency`, Constant's `value`, Audio Out's `gain`, etc.) has a small port dot next to it. Wire another node's output into it instead of typing a number, and the param tracks that node's output live
- **True modulation, not a snapshot** — A wired param is evaluated at the *same* `t` as the curve/audio sample being computed, so wiring a Sine into another node's `frequency` gives real FM-style modulation, not a fixed value
- **Live readout** — A wired param's field becomes read-only and continuously displays the current computed value
- **Click to disconnect** — Click an already-wired port (on a param or a regular input) to remove that connection; the field goes back to manual editing

## Audio Playback
- **Real-time AudioWorklet engine** — Audio Out and Synth Out both run on `AudioWorkletProcessor`s that evaluate the graph sample-by-sample on the audio thread, using a monotonically increasing clock (no fixed-duration buffer, no rebuild-on-change click). `t` is literal seconds, so a node's `frequency` param is literal Hz (the demo graph's frequencies of 1–3 are near-inaudible — raise them, e.g. to 220/440, to hear a tone)
- **Live-updating with no rebuild** — Graph edits push straight to the worklet via its message port and apply on the next sample; unwired `gain` changes apply smoothly through a native `GainNode`. Wired `gain` is evaluated audio-rate against the signal instead, for true amplitude modulation
- Multiple Audio Out / Synth Out nodes can play simultaneously and independently, each on its own `AudioContext`

## MIDI
- **Connect MIDI** — Click the status readout (top right) to request Web MIDI access; it shows "not supported" in browsers without the API (Safari/Firefox), and the connected device name(s) with a brief flash on incoming activity once connected. All connected inputs are merged automatically — no per-device selection UI
- **Note triggering** — Wire a **MIDI Note** node's `pitch`/`velocity`/`gate` outputs into an oscillator → **Envelope** → **Synth Out** chain, then play notes on a connected controller. Overlapping notes are fully polyphonic; retriggering an already-sounding note steals/restarts that voice rather than layering a new one
- **CC wiring** — Wire a **MIDI CC** node's output into any param (like any other signal) for live knob control; use **Learn** to fill in its `channel`/`cc` from a physical control instead of typing MIDI numbers by hand
- **CC persistence** — Each MIDI CC node's last value is saved into the graph (debounced) and survives reload or opening a shared URL, instead of resetting to `min`. On connect (or when a new device is plugged in), that saved value is also pushed back out to any hardware that supports feedback — best-effort, since visible behavior depends entirely on the controller
- **Voice cleanup** — A released voice is dropped shortly after its output goes silent, with a 30-second hard safety timeout regardless of envelope shape, so a stuck note or an un-enveloped patch can't accumulate voices indefinitely

## Shareable State
- **The URL is the save file** — Node positions, types, params, and connections are encoded (JSON → base64url) into the URL hash (`#s=...`), debounced ~500ms after any change, using `history.replaceState` so it never spams browser history
- **Copy the URL to share** — Opening that URL reproduces the exact same graph, layout, and values; no server or account needed
- A missing or corrupted hash (e.g. a hand-edited or truncated link) falls back to the default demo graph instead of crashing

## Interactive Graph Editing
- **Drag to move** — Click and drag any node card to reposition it on the canvas
- **Hold Space to pan** — Hold the spacebar (DCC-style, like Photoshop/Blender's hand tool) to enter panning mode, then click-drag anywhere on the canvas — including over existing nodes and wires — to pan the whole graph together. Release Space to return to normal editing; releasing mid-drag stops the pan immediately. Typing a space into a text field is unaffected
- **Drag to connect** — Click and drag from a **pink output port** (right side) to a **blue input port** (left side) to create connections
- **Replace connections** — Dragging a new wire to an already-connected input replaces the existing connection
- **Click to disconnect** — Click an already-connected input or param port to remove that wire
- **Inline parameter editing** — Click any numeric field and type to adjust values in real time
- **Delete nodes** — Click the ✕ button on any node card
- **Duplicate nodes** — Click the ⧉ button on any node card to copy it (offset position, same param values, no wires — inputs and outputs both start unconnected)
- **Cycle detection** — The evaluator guards against circular graph connections
- **Multi-output nodes** — A node can expose more than one output port (currently just **MIDI Note**'s `pitch`/`velocity`/`gate`); each output row gets its own labeled port dot, wired independently to different destinations
- **Color-coded by category** — Every node card's border/label/accent color reflects its category (Generator, MIDI, Math/Utility, Shaping, Output) rather than an arbitrary per-type color, so related nodes stay visually grouped as the palette grows. Port dots (blue-in/pink-out, plus the rainbow palette on multi-input nodes) are a separate, unaffected convention

---

For guidance on when a new capability should be its own node type vs. a mode param on an existing one, see [AGENTS.md](../AGENTS.md).

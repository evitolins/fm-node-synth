# Technical Design Document — FM Node Synth

Internal architecture reference — the deep dive behind [DEVELOPMENT.md](DEVELOPMENT.md). For the user-facing feature list and node catalog, see [NODE_TYPES.md](NODE_TYPES.md); for setup and usage, see [GETTING_STARTED.md](GETTING_STARTED.md).

## 1. Overview

A node-based signal graph editor. Users wire together function/math/MIDI nodes on a canvas; the graph is evaluated as a pure function of time `t` to drive chart previews and real-time audio. There is no server — all state lives in React and the URL hash.

```mermaid
flowchart LR
    subgraph MainThread["Main thread (React)"]
        Graph["useNodeGraph\n(nodes, edges state)"]
        URL["useUrlSync\n<-> location.hash"]
        MIDI["useMidiInput\n(Web MIDI)"]
        UI["NodeCard / EdgeLayer /\nCurvePreview / Sidebar"]
        AOut["useAudioOut"]
        Synth["useMidiSynth"]
    end
    subgraph AudioThread["Audio thread (AudioWorkletGlobalScope)"]
        SOP["SignalOutProcessor\n(one per playing Audio Out)"]
        SVP["SynthVoiceProcessor\n(one per playing Synth Out)"]
    end
    Device["Hardware MIDI controller"] -->|MIDIMessageEvent| MIDI
    Graph <--> UI
    Graph --> URL
    Graph --> AOut
    Graph --> Synth
    MIDI -->|note/cc events| Synth
    MIDI -->|cc events| AOut
    MIDI -->|Learn: onUpdateParam| Graph
    AOut -->|postMessage: graph, cc| SOP
    Synth -->|postMessage: graph, note-on/off, cc| SVP
    SOP -->|PCM samples| Destination["AudioContext.destination"]
    SVP -->|PCM samples| Destination
```

## 2. Data model

```ts
NodeDef  { id, type: NodeType, x, y, params: Record<string, number> }
EdgeDef  { from, fromOutput?: string /* default 'out' */, to, toInput }
```

- `NodeType` is one of 16 values (`sine`, `square`, `sum`, `multiply`, `constant`, `output`, `audio-out`, `midi-note`, `midi-cc`, `envelope`, `synth-out`, `clamp`, `remap`, `round`, `floor`, `ceil`).
- `src/lib/nodeTemplates.ts` is the single source of truth for each type's shape — `inputs: string[]`, `outputs: string[]`, `params: string[]`, `paramDefaults`, an optional `paramStep` (per-param input step, e.g. whole-number MIDI channel/CC fields), and a `category` (`generator`/`midi`/`math`/`shaping`/`output`) used to derive display color via `getNodeColor()` from the shared `CATEGORY_COLORS` map, rather than each type carrying its own arbitrary color. `NodeCard`, `Sidebar`, and `useNodeGraph` all read from this one map instead of duplicating it.
- Every param also gets a port dot and can be wired like a structural input (`resolveWiredParam`) — this is how a `midi-cc` node modulates a `Sine`'s `frequency`, for example.
- `EdgeDef.fromOutput` supports **multi-output nodes** (currently just `midi-note`, exposing `pitch`/`velocity`/`gate` independently). It defaults to `'out'` wherever read, so pre-existing single-output edges need no migration.

## 3. Evaluation engine (`src/lib/evaluator.ts`)

`evaluateNode(node, nodes, edges, t, visited?, ctx?, outputKey = 'out')` is a **pure, recursive, side-effect-free** function — the single engine that drives chart previews, live param readouts, and both audio worklets. It has zero React dependency (a past bug: it briefly imported `useCallback`, which silently broke when the AudioWorklet — a realm with no `window`/`document` — imported it).

```mermaid
flowchart TD
    Start["evaluateNode(node, t, ctx)"] --> Visited{"node.id in\nvisited set?"}
    Visited -->|yes| Zero["return 0\n(cycle guard)"]
    Visited -->|no| Mark["add to visited"]
    Mark --> Switch{"switch(node.type)"}
    Switch -->|sine/square/ease| Leaf["compute from t\n+ getInput(param)"]
    Switch -->|sum| SumN["getMultiInputSlots(node.id, edges)\n.reduce(sum over getInput(slot))"]
    Switch -->|multiply| Combine["getInput('a', params.a) *\ngetInput('b', params.b)"]
    Switch -->|midi-note| Voice["read ctx.voice\n(branch on outputKey)"]
    Switch -->|midi-cc| CC["read ctx.ccValues\nkey = channel:cc"]
    Switch -->|envelope| Env["getInput('in') *\ncomputeAdsrLevel(ctx.voice, t)"]
    Leaf --> GetInput
    SumN --> GetInput
    Combine --> GetInput
    GetInput["getInput(port):\nfind edge -> source node\n-> evaluateNode(source, ..., fromOutput)"] --> Switch
```

- `getInput(port)` finds the edge feeding a structural input or param and recurses into the source node **at the same `t`** — this is what makes a wired param true modulation (e.g. FM synthesis) rather than a stale snapshot.
- `ctx: EvalContext = { voice?: VoiceContext, ccValues?: ReadonlyMap<string, number> }` threads unchanged through the whole recursion. `voice` carries the currently-sounding note's frequency/velocity/gate/timestamps (set by the synth engine); `ccValues` carries live MIDI CC values keyed `"channel:cc"`. Every non-MIDI node case ignores `ctx` entirely.
- `computeAdsrLevel` is pure and timestamp-based — release level is *recomputed* from the attack/decay formula at `noteOffTime`, never stored as mutable per-voice state.

## 4. Rendering layer

- `EdgeLayer.tsx` draws Bezier wires on an absolutely-positioned SVG behind the node cards — a separate overlay layer, rather than per-edge DOM elements interleaved with cards, so wires render as crisp Bezier curves with no z-index conflicts against the HTML node cards. Port positions come from `usePortPositions` (below), not computed pixel math — an earlier hand-calibrated-constants approach silently drifted twice as `NodeCard` content changed, so it was replaced with real DOM measurement.
- Node dragging uses custom mouse-event handlers instead of an external drag library, keeping the bundle small and behavior fully predictable/debuggable.
- `usePortPositions.ts`: each port dot registers itself via a ref callback (`` `${nodeId}:${'in'|'out'}:${portName}` `` keys); a `useLayoutEffect` keyed on `[nodes, edges]` re-measures every registered port's `getBoundingClientRect()` (relative to the canvas container) synchronously before paint. That dependency array covers every way a port currently moves in this app — dragging a node already flows through a `nodes` state update on each frame, as does adding/removing a node or edge — so wires never lag or drift, for any card content, with zero manual calibration.
- `CurvePreview.tsx` (embedded in `output` nodes) samples `evaluateNode` 300 times across the visible time domain per connected channel, redrawing on pan/zoom/param/CC change. It is the only place `evaluateNode` is called across a *range* of `t`; everywhere else evaluates at a single instant.
- `NodeCard.tsx` renders params as editable inputs that become read-only + live-updating once wired (`resolveWiredParam`), and renders type-specific affordances (Play/Stop for `audio-out`/`synth-out`, Learn for `midi-cc`, the live CC value bar).

## 5. Real-time audio engine (`src/worklet/curve-audio-worklet.ts`)

Both processors replaced an earlier buffer-loop-with-debounce design — the buffer approach couldn't represent an indefinitely-held note or a >50msg/sec CC stream without audible glitches. Instead, each processor evaluates the graph **sample-by-sample on the audio thread itself**, using a monotonically increasing sample clock.

```mermaid
sequenceDiagram
    participant UI as NodeCard (Play click)
    participant Hook as useAudioOut / useMidiSynth
    participant Engine as audioWorkletEngine.createWorkletVoice
    participant Proc as SignalOutProcessor /\nSynthVoiceProcessor

    UI->>Hook: toggle playingIds
    Hook->>Engine: createWorkletVoice(processorName, initialGraph)
    Engine->>Engine: new AudioContext()\naddModule(worklet, via ?worker&url)
    Engine->>Proc: new AudioWorkletNode(ctx, name,\n{processorOptions: initialGraph})
    Note over Proc: constructor reads processorOptions\nsynchronously — avoids a race where the\nfirst render quantum(s) run before a\npostMessage'd graph would arrive
    Engine-->>Hook: {node, gainNode, port, stop}
    Hook->>Proc: port.postMessage({type:'graph', ...}) on every graph change
    loop every 128-sample render quantum
        Proc->>Proc: process(): evaluate node(s) per sample,\nwrite to output buffer
    end
```

- **`SignalOutProcessor`** (`audio-out`): evaluates one node's signal directly. Unwired `gain` is applied via a native downstream `GainNode` (cheap, zero-latency); wired `gain` is evaluated audio-rate inside the worklet against the signal itself.
- **`SynthVoiceProcessor`** (`synth-out`): polyphonic. Maintains `Map<voiceId, Voice>` — keyed by an incrementing id, *not* by MIDI note number, specifically so retrigger mode is a one-line change later (steal reuses an existing voice id for a repeated note; layering would just always allocate a fresh id). Every voice is evaluated with its own `ctx.voice`, summed into the output buffer, then master gain is applied once to the mix (not per voice).
- Both processors maintain their own `ccValues: Map<string, number>`, updated via `'cc'` postMessages — separate from the throttled UI-facing copy in `useMidiInput`'s React state, since audio-rate reads shouldn't be gated by React's render cadence.

### Voice lifecycle (`synth-out`)

```mermaid
stateDiagram-v2
    [*] --> Held: note-on (new id, or steal existing voice for that note)
    Held --> Held: note-on, same note (steal - reuse id, refresh params)
    Held --> Released: note-off
    Released --> [*]: silent for 50ms (release grace window)
    Released --> [*]: 30s hard timeout (safety net, un-enveloped patches)
```

## 6. MIDI subsystem

`src/lib/midi.ts` parses raw MIDI bytes into a typed union (`noteon` / `noteoff` / `cc`), normalizing velocity/CC to 0–1 at the boundary. `useMidiInput.ts` owns the `MIDIAccess` lifecycle (gated behind an explicit "Connect MIDI" click, never on mount) and dispatches parsed events three ways:

```mermaid
flowchart TD
    Msg["MIDIInput.onmidimessage"] --> Parse["parseMidiMessage(bytes)"]
    Parse -->|cc, learningNodeId set| Learn["onUpdateParam(learningId, 'channel'/'cc', ...)\nthen clear learningNodeId"]
    Parse -->|cc, not learning| Store["setCcValues (UI state)\n+ onCC callback"]
    Parse -->|noteon| NoteOn["onNoteOn callback"]
    Parse -->|noteoff| NoteOff["onNoteOff callback"]
    Store --> AppCC["App.handleCC:\naudioOut.cc() + synth.cc()"]
    NoteOn --> AppNoteOn["synth.noteOn()\nbroadcast to every playing\nSynth Out worklet port"]
    NoteOff --> AppNoteOff["synth.noteOff()\n(same broadcast)"]
```

- **MIDI Learn** reuses the existing `onUpdateParam` plumbing that manual param edits already use — no separate code path.
- **CC values reach three independent consumers** that each needed their own fix/threading during development: the `midi-cc` node's own live-value UI, `resolveWiredParam`'s live readout on whatever it's wired into, and both worklets' audio-rate `ctx.ccValues`. Missing any one of these makes CC wiring look broken even though the others work.
- Multi-timbral routing is per-node, not per-device: `synth-out`/`midi-cc` have a `channel` param (`0` = omni); all connected MIDI inputs are merged rather than exposing a device-selection UI.

## 7. State persistence

`useUrlSync` debounces (500ms) writing `{v:1, nodes, edges}` → JSON → base64url into `location.hash` via `history.replaceState` (never `pushState`, so editing never spams browser history). `decodeGraphFromUrl` validates structurally on load (not against an enum) and falls back to the demo graph on anything missing/corrupt — this is also why adding new `NodeType`s or the `fromOutput` field never required a migration step.

**`midi-cc` values persist the same way, piggybacking on `node.params`.** Web MIDI has no "query current value" API, only change notifications, so a freshly-loaded graph has nothing to seed `ctx.ccValues` from. `App`'s `handleCC` debounces (300ms, per `channel:cc` key) a write of the live 0–1 value into `node.params.lastValue`; `evaluator.ts`'s `midi-cc` case and `NodeCard`'s live-value bar both fall back to `node.params.lastValue ?? 0` whenever `ctx.ccValues` has no entry for that key — so the persisted value is what a chart, a wired param, or a reopened shared URL shows until a physical control actually moves. The debounce keeps a live knob sweep (50+ messages/sec) from writing `node.params` (and re-rendering every card / re-pushing every worklet's graph) on every message; only the trailing value of a sweep survives.

As a best-effort complement, `useMidiInput` also tracks `access.outputs` and exposes `sendCC(channel, cc, value)` (fire-and-forget, wrapped in `try/catch`). `App` calls it once per `midi-cc` node whenever `[midi.status, midi.deviceNames]` changes (initial connect, or a device hot-plugged later) — never on ordinary graph edits — pushing each node's `lastValue` back out over `MIDIOutput.send()`. Whether that's visible depends on the hardware (motorized faders move, LED-ring controllers update, plain knobs ignore it).

## 8. File map

```
src/
├── types/index.ts              # NodeDef, EdgeDef, NodeType
├── lib/
│   ├── evaluator.ts             # pure evaluateNode/resolveWiredParam/computeAdsrLevel
│   ├── nodeTemplates.ts         # node shape source of truth
│   ├── nodeInputs.ts            # auto-extending Output slots, channel color palette
│   ├── midi.ts                  # raw MIDI byte parsing (pure)
│   ├── audioWorkletEngine.ts    # createWorkletVoice, resolveStaticGain
│   └── urlState.ts              # graph <-> URL hash
├── worklet/
│   ├── curve-audio-worklet.ts   # SignalOutProcessor + SynthVoiceProcessor
│   └── ambient.d.ts             # AudioWorkletGlobalScope types
├── hooks/
│   ├── useNodeGraph.ts, useUrlSync.ts
│   ├── useWorkletVoices.ts               # shared voice create/teardown/graph-push/gain-refresh, parameterized by processor + graph-message shape
│   ├── useAudioOut.ts, useMidiSynth.ts   # thin useWorkletVoices wrappers exposing their own broadcast helpers
│   ├── useMidiInput.ts                   # Web MIDI device/event lifecycle; also tracks outputs and exposes sendCC for best-effort hardware feedback
│   └── usePortPositions.ts               # measures real port-dot positions for EdgeLayer
├── components/
│   ├── NodeCard.tsx, EdgeLayer.tsx, CurvePreview.tsx, Sidebar.tsx
│   └── MidiStatus.tsx
└── App.tsx                      # wires all hooks together, owns interaction state
```

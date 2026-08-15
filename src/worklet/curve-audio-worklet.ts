import { evaluateNode } from '../lib/evaluator'
import type { EvalContext, VoiceContext } from '../lib/evaluator'
import type { NodeDef, EdgeDef } from '../types'

interface GraphMessage {
  type: 'graph'
  nodes: NodeDef[]
  edges: EdgeDef[]
  nodeId: string
}
interface SignalCcMessage {
  type: 'cc'
  channel: number
  cc: number
  value: number
}
type SignalInbound = GraphMessage | SignalCcMessage

function findEdgeSource(nodeId: string, key: string, nodes: NodeDef[], edges: EdgeDef[]) {
  const edge = edges.find((e) => e.to === nodeId && e.toInput === key)
  if (!edge) return null
  const source = nodes.find((n) => n.id === edge.from)
  return source ? { source, outputKey: edge.fromOutput ?? 'out' } : null
}

// Continuously evaluates one 'audio-out' node's signal, sample by sample, in
// real time — no precomputed/looped buffer, so there's no fixed duration and
// no rebuild-on-change seam. The initial graph arrives via processorOptions
// (synchronous); subsequent updates arrive via postMessage and apply on the
// next sample. Unwired 'gain' is left as a plain multiplier of 1 here and
// handled by a native GainNode downstream instead (smooth, zero-latency live
// adjustment), matching how it worked before this was a worklet.
class SignalOutProcessor extends AudioWorkletProcessor {
  private nodes: NodeDef[] = []
  private edges: EdgeDef[] = []
  private nodeId = ''
  private ccValues = new Map<string, number>()
  private sampleIndex = 0

  constructor(options?: AudioWorkletNodeOptions) {
    super(options)
    // Read synchronously at construction — available before the first
    // process() call, unlike a postMessage'd graph, whose cross-thread
    // delivery isn't guaranteed to land before rendering starts.
    const initial = options?.processorOptions as Partial<GraphMessage> | undefined
    if (initial?.nodes) this.nodes = initial.nodes
    if (initial?.edges) this.edges = initial.edges
    if (initial?.nodeId) this.nodeId = initial.nodeId
    this.port.onmessage = (e: MessageEvent<SignalInbound>) => {
      const msg = e.data
      if (msg.type === 'graph') {
        this.nodes = msg.nodes
        this.edges = msg.edges
        this.nodeId = msg.nodeId
      } else if (msg.type === 'cc') {
        this.ccValues.set(`${msg.channel}:${msg.cc}`, msg.value)
      }
    }
  }

  process(_inputs: Float32Array[][], outputs: Float32Array[][]): boolean {
    const channel = outputs[0]?.[0]
    if (!channel) return true

    const node = this.nodes.find((n) => n.id === this.nodeId)
    if (!node) {
      channel.fill(0)
      return true
    }
    const gain = findEdgeSource(node.id, 'gain', this.nodes, this.edges)
    const ctx: EvalContext = { ccValues: this.ccValues }

    for (let i = 0; i < channel.length; i++) {
      const t = this.sampleIndex / sampleRate
      const value = evaluateNode(node, this.nodes, this.edges, t, undefined, ctx)
      const gainValue = gain ? evaluateNode(gain.source, this.nodes, this.edges, t, undefined, ctx, gain.outputKey) : 1
      channel[i] = Math.max(-1, Math.min(1, value * gainValue))
      this.sampleIndex++
    }
    return true
  }
}

registerProcessor('signal-out-processor', SignalOutProcessor)

interface SynthGraphMessage {
  type: 'graph'
  nodes: NodeDef[]
  edges: EdgeDef[]
  sinkNodeId: string
}
interface NoteOnMessage {
  type: 'note-on'
  channel: number
  note: number
  velocity: number
}
interface NoteOffMessage {
  type: 'note-off'
  channel: number
  note: number
}
interface CcMessage {
  type: 'cc'
  channel: number
  cc: number
  value: number
}
type SynthInbound = SynthGraphMessage | NoteOnMessage | NoteOffMessage | CcMessage

interface Voice {
  id: number
  note: number
  channel: number
  frequency: number
  velocity: number
  noteOnTime: number
  noteOffTime: number | null
  gateOpen: boolean
  // Set to the sample-time timestamp of the first render block, after
  // release, whose output stayed below RELEASE_EPSILON — null while the
  // voice is still audible (or still held). Drives the grace-window cleanup
  // below, independent of the hard timeout.
  silentSince: number | null
}

function noteToFrequency(note: number): number {
  return 440 * Math.pow(2, (note - 69) / 12)
}

const RELEASE_EPSILON = 1e-4
const RELEASE_GRACE_SECONDS = 0.05
// Catches voices a graph never silences after release (no envelope wired,
// or one that never reaches true zero) — without this, a stuck note or a
// patch with no envelope would accumulate voices/CPU forever.
const HARD_RELEASE_TIMEOUT_SECONDS = 30

// Polyphonic engine for 'synth-out': one AudioWorkletNode renders every
// currently-held/releasing voice for its sink node, mixing them into a
// single output buffer per render quantum. Voices are keyed by an
// incrementing id rather than by note number specifically so retrigger mode
// is a one-line change later — steal (built here) reuses the existing
// voice id for a repeated note; layer (not built) would simply always
// allocate a fresh id. Note-off is identical in both modes: release every
// voice matching that note number.
class SynthVoiceProcessor extends AudioWorkletProcessor {
  private nodes: NodeDef[] = []
  private edges: EdgeDef[] = []
  private sinkNodeId = ''
  private voices = new Map<number, Voice>()
  private nextVoiceId = 0
  private ccValues = new Map<string, number>()
  private sampleIndex = 0

  constructor(options?: AudioWorkletNodeOptions) {
    super(options)
    const initial = options?.processorOptions as Partial<SynthGraphMessage> | undefined
    if (initial?.nodes) this.nodes = initial.nodes
    if (initial?.edges) this.edges = initial.edges
    if (initial?.sinkNodeId) this.sinkNodeId = initial.sinkNodeId

    this.port.onmessage = (e: MessageEvent<SynthInbound>) => {
      const msg = e.data
      switch (msg.type) {
        case 'graph':
          this.nodes = msg.nodes
          this.edges = msg.edges
          this.sinkNodeId = msg.sinkNodeId
          break
        case 'note-on':
          this.noteOn(msg.channel, msg.note, msg.velocity)
          break
        case 'note-off':
          this.noteOff(msg.channel, msg.note)
          break
        case 'cc':
          this.ccValues.set(`${msg.channel}:${msg.cc}`, msg.value)
          break
      }
    }
  }

  // 0 = omni: a synth-out left on its default channel hears every note; one
  // dialed to a specific channel only hears that channel — the basis for a
  // simple multi-timbral setup with several synth-out nodes on one graph.
  private matchesChannel(channel: number): boolean {
    const sinkChannel = this.nodes.find((n) => n.id === this.sinkNodeId)?.params.channel ?? 0
    return sinkChannel === 0 || sinkChannel === channel
  }

  private voicesForNote(note: number): Voice[] {
    return [...this.voices.values()].filter((v) => v.note === note)
  }

  private noteOn(channel: number, note: number, velocity: number) {
    if (!this.matchesChannel(channel)) return
    const t = this.sampleIndex / sampleRate
    const frequency = noteToFrequency(note)
    const existing = this.voicesForNote(note)[0]
    if (existing) {
      existing.channel = channel
      existing.frequency = frequency
      existing.velocity = velocity
      existing.noteOnTime = t
      existing.noteOffTime = null
      existing.gateOpen = true
      existing.silentSince = null
      return
    }
    const id = this.nextVoiceId++
    this.voices.set(id, {
      id,
      note,
      channel,
      frequency,
      velocity,
      noteOnTime: t,
      noteOffTime: null,
      gateOpen: true,
      silentSince: null,
    })
  }

  private noteOff(channel: number, note: number) {
    if (!this.matchesChannel(channel)) return
    const t = this.sampleIndex / sampleRate
    for (const voice of this.voicesForNote(note)) {
      voice.gateOpen = false
      voice.noteOffTime = t
    }
  }

  process(_inputs: Float32Array[][], outputs: Float32Array[][]): boolean {
    const channel = outputs[0]?.[0]
    if (!channel) return true
    channel.fill(0)

    const sink = this.nodes.find((n) => n.id === this.sinkNodeId)
    if (!sink) {
      this.sampleIndex += channel.length
      return true
    }

    for (const voice of this.voices.values()) {
      const voiceCtx: VoiceContext = {
        frequency: voice.frequency,
        velocity: voice.velocity,
        gateOpen: voice.gateOpen,
        noteOnTime: voice.noteOnTime,
        noteOffTime: voice.noteOffTime,
      }
      const ctx: EvalContext = { voice: voiceCtx, ccValues: this.ccValues }
      let peak = 0
      for (let i = 0; i < channel.length; i++) {
        const t = (this.sampleIndex + i) / sampleRate
        const value = evaluateNode(sink, this.nodes, this.edges, t, undefined, ctx)
        channel[i] += value
        peak = Math.max(peak, Math.abs(value))
      }

      if (!voice.gateOpen) {
        const now = (this.sampleIndex + channel.length) / sampleRate
        if (peak > RELEASE_EPSILON) {
          voice.silentSince = null
        } else if (voice.silentSince === null) {
          voice.silentSince = now
        }
        const releaseElapsed = voice.noteOffTime !== null ? now - voice.noteOffTime : 0
        const silentElapsed = voice.silentSince !== null ? now - voice.silentSince : 0
        if (silentElapsed >= RELEASE_GRACE_SECONDS || releaseElapsed >= HARD_RELEASE_TIMEOUT_SECONDS) {
          this.voices.delete(voice.id)
        }
      }
    }

    // Master gain applies once to the mixed sum, not per voice — matching
    // SignalOutProcessor: unwired 'gain' is a plain multiplier of 1 here and
    // handled by a native GainNode downstream; wired 'gain' is evaluated
    // audio-rate against the summed signal.
    const gain = findEdgeSource(sink.id, 'gain', this.nodes, this.edges)
    for (let i = 0; i < channel.length; i++) {
      const t = (this.sampleIndex + i) / sampleRate
      const gainValue = gain ? evaluateNode(gain.source, this.nodes, this.edges, t, undefined, undefined, gain.outputKey) : 1
      channel[i] = Math.max(-1, Math.min(1, channel[i] * gainValue))
    }

    this.sampleIndex += channel.length
    return true
  }
}

registerProcessor('synth-voice-processor', SynthVoiceProcessor)

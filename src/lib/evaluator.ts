import type { NodeDef, EdgeDef } from '../types'
import { getMultiInputSlots } from './nodeInputs'

export interface VoiceContext {
  frequency: number
  velocity: number
  gateOpen: boolean
  noteOnTime: number
  noteOffTime: number | null
}

export interface EvalContext {
  voice?: VoiceContext
  ccValues?: ReadonlyMap<string, number> // key `${channel}:${cc}`, normalized 0..1
}

// Same cubic as the 'ease-in-out' node — reused here as an alternate shape
// for ADSR ramp segments instead of a raw linear fraction.
function easeProgress(x: number, eased: boolean): number {
  if (!eased) return x
  return x < 0.5 ? 2 * x * x : 1 - Math.pow(-2 * x + 2, 2) / 2
}

// Level of a plain attack->decay->sustain ramp (no release) at a given
// elapsed time — used both for the held portion of a note and, during
// release, to reconstruct the level release should start from.
function attackDecayLevel(elapsed: number, attack: number, decay: number, sustain: number, eased: boolean): number {
  if (elapsed < attack) return attack > 0 ? easeProgress(elapsed / attack, eased) : 1
  const sinceDecayStart = elapsed - attack
  if (sinceDecayStart < decay) return decay > 0 ? 1 - (1 - sustain) * easeProgress(sinceDecayStart / decay, eased) : sustain
  return sustain
}

// Pure function of timestamps — no mutable per-voice envelope state anywhere.
// `sustain > 0` gives a held-note envelope (holds until note-off, then
// releases); `sustain = 0` gives a fixed-length percussive pluck that decays
// to silence on its own regardless of how long the note is held.
export function computeAdsrLevel(
  voice: VoiceContext | undefined,
  t: number,
  attack: number,
  decay: number,
  sustain: number,
  release: number,
  eased = false
): number {
  // No voice (chart preview, or a param resolved outside a worklet voice) —
  // synthesize a held note so the shape (attack -> decay -> sustain) is
  // visible without real MIDI input.
  const v = voice ?? { frequency: 0, velocity: 1, gateOpen: true, noteOnTime: 0, noteOffTime: null }

  if (v.gateOpen || v.noteOffTime === null) {
    return attackDecayLevel(Math.max(0, t - v.noteOnTime), attack, decay, sustain, eased)
  }

  // Released: ramp from whatever level the note was at the instant of
  // release down to 0 — recomputed from the same formula rather than a
  // stored snapshot, which is exactly the correct release-start level.
  const levelAtRelease = attackDecayLevel(Math.max(0, v.noteOffTime - v.noteOnTime), attack, decay, sustain, eased)
  const sinceRelease = t - v.noteOffTime
  if (release <= 0 || sinceRelease >= release) return 0
  return levelAtRelease * (1 - easeProgress(sinceRelease / release, eased))
}

export function evaluateNode(
  node: NodeDef,
  nodes: NodeDef[],
  edges: EdgeDef[],
  t: number,
  visited = new Set<string>(),
  ctx?: EvalContext,
  outputKey = 'out'
): number {
  if (visited.has(node.id)) return 0
  visited.add(node.id)

  // Used for both structural inputs (fallback 0) and numeric params (fallback
  // the manually-typed value) — a param wired to another node's output is
  // resolved by evaluating that node at the same t, giving true modulation.
  const getInput = (inputName: string, fallback = 0): number => {
    const edge = edges.find((e) => e.to === node.id && e.toInput === inputName)
    if (!edge) return fallback
    const src = nodes.find((n) => n.id === edge.from)
    if (!src) return fallback
    return evaluateNode(src, nodes, edges, t, new Set(visited), ctx, edge.fromOutput ?? 'out')
  }

  switch (node.type) {
    case 'constant':
      return getInput('value', node.params.value ?? 0)
    case 'sine': {
      const freq = getInput('frequency', node.params.frequency ?? 1)
      const amp = getInput('amplitude', node.params.amplitude ?? 1)
      const phase = getInput('phase', node.params.phase ?? 0)
      return amp * Math.sin(2 * Math.PI * freq * t + phase)
    }
    case 'square': {
      const freq = getInput('frequency', node.params.frequency ?? 1)
      const amp = getInput('amplitude', node.params.amplitude ?? 1)
      const duty = getInput('duty', node.params.duty ?? 0.5)
      return ((t * freq + 0.25) % 1 < duty ? 1 : -1) * amp
    }
    case 'ease-in-out': {
      const phase = getInput('phase', node.params.phase ?? 0)
      const amp = getInput('amplitude', node.params.amplitude ?? 1)
      const x = (t + phase) % 1
      const y = x < 0.5 ? 2 * x * x : 1 - Math.pow(-2 * x + 2, 2) / 2
      return (y - 0.5) * 2 * amp
    }
    case 'sum':
      return getMultiInputSlots(node.id, edges).reduce((total, slot) => total + getInput(slot), 0)
    case 'multiply':
      return getInput('a', node.params.a ?? 0) * getInput('b', node.params.b ?? 0)
    case 'output':
      // Output is a pure sink now — CurvePreview evaluates each connected
      // input edge's source directly to render one line per channel.
      return 0
    case 'audio-out':
      return getInput('in')
    case 'midi-note':
      // No structural inputs — reads whichever voice is currently being
      // evaluated. Preview params keep a patch's shape visible with no MIDI
      // hardware attached (or when this feeds something that isn't a voice
      // at all, like the chart).
      if (outputKey === 'pitch') return ctx?.voice?.frequency ?? node.params.previewFrequency ?? 440
      if (outputKey === 'velocity') return ctx?.voice?.velocity ?? node.params.previewVelocity ?? 1
      if (outputKey === 'gate') return ctx?.voice ? (ctx.voice.gateOpen ? 1 : 0) : (node.params.previewGate ?? 1)
      return 0
    case 'midi-cc': {
      // No "query current value" in Web MIDI, only change notifications, so
      // an untouched-this-session knob falls back to the last persisted
      // value (node.params.lastValue, written by App's debounced CC
      // handler) instead of always reading as `min`.
      const key = `${node.params.channel ?? 0}:${node.params.cc ?? 1}`
      const norm = ctx?.ccValues?.get(key) ?? node.params.lastValue ?? 0
      const min = node.params.min ?? 0
      const max = node.params.max ?? 1
      return min + norm * (max - min)
    }
    case 'envelope': {
      const a = getInput('attack', node.params.attack ?? 0.01)
      const d = getInput('decay', node.params.decay ?? 0.1)
      const s = getInput('sustain', node.params.sustain ?? 0.7)
      const r = getInput('release', node.params.release ?? 0.2)
      const eased = getInput('easing', node.params.easing ?? 0) >= 0.5
      return getInput('in', 0) * computeAdsrLevel(ctx?.voice, t, a, d, s, r, eased)
    }
    case 'synth-out':
      return getInput('in')
    case 'clamp': {
      const v = getInput('in', 0)
      const min = getInput('min', node.params.min ?? -1)
      const max = getInput('max', node.params.max ?? 1)
      return Math.min(max, Math.max(min, v))
    }
    case 'remap': {
      const v = getInput('in', 0)
      const inMin = getInput('inMin', node.params.inMin ?? -1)
      const inMax = getInput('inMax', node.params.inMax ?? 1)
      const outMin = getInput('outMin', node.params.outMin ?? 0)
      const outMax = getInput('outMax', node.params.outMax ?? 1)
      if (inMax === inMin) return outMin
      const frac = (v - inMin) / (inMax - inMin)
      // Not clamped to [outMin, outMax] — chain a Clamp node for hard bounds,
      // matching how map() works in Processing/Arduino/p5.
      return outMin + frac * (outMax - outMin)
    }
    case 'round':
      return Math.round(getInput('in', 0))
    case 'floor':
      return Math.floor(getInput('in', 0))
    case 'ceil':
      return Math.ceil(getInput('in', 0))
    default:
      return 0
  }
}

// For callers outside an in-progress evaluateNode recursion (UI display,
// audio param resolution) — always starts a fresh cycle-guard.
export function resolveWiredParam(
  node: NodeDef,
  nodes: NodeDef[],
  edges: EdgeDef[],
  key: string,
  fallback: number,
  t = 0,
  ctx?: EvalContext
): number {
  const edge = edges.find((e) => e.to === node.id && e.toInput === key)
  if (!edge) return fallback
  const src = nodes.find((n) => n.id === edge.from)
  if (!src) return fallback
  return evaluateNode(src, nodes, edges, t, new Set(), ctx, edge.fromOutput ?? 'out')
}

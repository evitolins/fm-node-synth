import type { NodeType } from '../types'

export interface NodeTemplate {
  label: string
  inputs: string[]
  outputs: string[]
  params: string[]
  color: string
  paramDefaults: Record<string, number>
  paramStep?: Partial<Record<string, number>>
}

export const NODE_TEMPLATES: Record<NodeType, NodeTemplate> = {
  sine: {
    label: 'Sine',
    inputs: [],
    outputs: ['out'],
    params: ['frequency', 'amplitude', 'phase'],
    color: '#3b82f6',
    paramDefaults: { frequency: 1, amplitude: 1, phase: 0 },
  },
  square: {
    label: 'Square',
    inputs: [],
    outputs: ['out'],
    params: ['frequency', 'amplitude', 'duty'],
    color: '#ef4444',
    paramDefaults: { frequency: 1, amplitude: 1, duty: 0.5 },
  },
  'ease-in-out': {
    label: 'Ease In-Out',
    inputs: [],
    outputs: ['out'],
    params: ['amplitude', 'phase'],
    color: '#10b981',
    paramDefaults: { amplitude: 1, phase: 0 },
  },
  sum: {
    label: 'Sum',
    inputs: ['a', 'b'],
    outputs: ['out'],
    params: [],
    color: '#8b5cf6',
    paramDefaults: {},
  },
  multiply: {
    label: 'Multiply',
    inputs: [],
    outputs: ['out'],
    params: ['a', 'b'],
    color: '#f59e0b',
    paramDefaults: { a: 0, b: 0 },
  },
  constant: {
    label: 'Constant',
    inputs: [],
    outputs: ['out'],
    params: ['value'],
    color: '#64748b',
    paramDefaults: { value: 0.5 },
  },
  output: {
    label: 'Output',
    inputs: ['in0'],
    outputs: [],
    params: [],
    color: '#ec4899',
    paramDefaults: {},
  },
  'audio-out': {
    label: 'Audio Out',
    inputs: ['in'],
    outputs: [],
    params: ['gain'],
    color: '#06b6d4',
    paramDefaults: { gain: 0.3 },
  },
  'midi-note': {
    label: 'MIDI Note',
    inputs: [],
    outputs: ['pitch', 'velocity', 'gate'],
    // Preview* params are the fallback used whenever this isn't being
    // evaluated inside a real worklet voice (chart preview, or a param
    // resolved on the main thread) — keeps a patch's shape visible with no
    // MIDI hardware attached.
    params: ['previewFrequency', 'previewVelocity', 'previewGate'],
    color: '#fb923c',
    paramDefaults: { previewFrequency: 440, previewVelocity: 1, previewGate: 1 },
  },
  'midi-cc': {
    label: 'MIDI CC',
    inputs: [],
    outputs: ['out'],
    params: ['channel', 'cc', 'min', 'max'],
    color: '#facc15',
    paramDefaults: { channel: 0, cc: 1, min: 0, max: 1 },
    paramStep: { channel: 1, cc: 1 },
  },
  envelope: {
    label: 'Envelope',
    inputs: ['in'],
    outputs: ['out'],
    params: ['attack', 'decay', 'sustain', 'release', 'easing'],
    color: '#14b8a6',
    paramDefaults: { attack: 0.01, decay: 0.1, sustain: 0.7, release: 0.2, easing: 0 },
    paramStep: { easing: 1 },
  },
  'synth-out': {
    label: 'Synth Out',
    inputs: ['in'],
    outputs: [],
    // 'channel' (MIDI channel filter, 0=omni) and 'gain' are read by the
    // audio engine directly, like audio-out's 'gain' — not part of the
    // generic evaluator switch.
    params: ['channel', 'gain'],
    color: '#a3e635',
    paramDefaults: { channel: 0, gain: 0.3 },
    paramStep: { channel: 1 },
  },
  clamp: {
    label: 'Clamp',
    inputs: ['in'],
    outputs: ['out'],
    params: ['min', 'max'],
    color: '#0ea5e9',
    paramDefaults: { min: -1, max: 1 },
  },
  remap: {
    label: 'Remap',
    inputs: ['in'],
    outputs: ['out'],
    params: ['inMin', 'inMax', 'outMin', 'outMax'],
    color: '#0ea5e9',
    paramDefaults: { inMin: -1, inMax: 1, outMin: 0, outMax: 1 },
  },
  round: {
    label: 'Round',
    inputs: ['in'],
    outputs: ['out'],
    params: [],
    color: '#0ea5e9',
    paramDefaults: {},
  },
  floor: {
    label: 'Floor',
    inputs: ['in'],
    outputs: ['out'],
    params: [],
    color: '#0ea5e9',
    paramDefaults: {},
  },
  ceil: {
    label: 'Ceil',
    inputs: ['in'],
    outputs: ['out'],
    params: [],
    color: '#0ea5e9',
    paramDefaults: {},
  },
}

import type { NodeType } from '../types'

export type NodeCategory = 'generator' | 'midi' | 'math' | 'shaping' | 'output'

export const CATEGORY_ORDER: NodeCategory[] = ['generator', 'midi', 'math', 'shaping', 'output']

export const CATEGORY_LABELS: Record<NodeCategory, string> = {
  generator: 'Generator',
  midi: 'MIDI',
  math: 'Math / Utility',
  shaping: 'Shaping',
  output: 'Output',
}

export const CATEGORY_COLORS: Record<NodeCategory, string> = {
  generator: '#3bf64b', // blue, from Sine
  midi: '#facc15', // amber, from MIDI CC
  math: '#0ea5e9', // sky, already shared by most math/utility nodes
  shaping: '#a214b8', // teal, from Envelope
  output: '#64748b', // slate/grey -- these are preview/monitor roles, not an audible sink
}

export interface NodeTemplate {
  label: string
  category: NodeCategory
  inputs: string[]
  outputs: string[]
  params: string[]
  paramDefaults: Record<string, number>
  paramStep?: Partial<Record<string, number>>
}

export const NODE_TEMPLATES: Record<NodeType, NodeTemplate> = {
  sine: {
    label: 'Sine',
    inputs: [],
    outputs: ['out'],
    params: ['frequency', 'amplitude', 'phase'],
    category: 'generator',
    paramDefaults: { frequency: 1, amplitude: 1, phase: 0 },
  },
  square: {
    label: 'Square',
    inputs: [],
    outputs: ['out'],
    params: ['frequency', 'amplitude', 'duty'],
    category: 'generator',
    paramDefaults: { frequency: 1, amplitude: 1, duty: 0.5 },
  },
  'ease-in-out': {
    label: 'Ease In-Out',
    inputs: [],
    outputs: ['out'],
    params: ['amplitude', 'phase'],
    category: 'generator',
    paramDefaults: { amplitude: 1, phase: 0 },
  },
  sum: {
    label: 'Sum',
    inputs: ['a', 'b'],
    outputs: ['out'],
    params: [],
    category: 'math',
    paramDefaults: {},
  },
  multiply: {
    label: 'Multiply',
    inputs: [],
    outputs: ['out'],
    params: ['a', 'b'],
    category: 'math',
    paramDefaults: { a: 0, b: 0 },
  },
  constant: {
    label: 'Constant',
    inputs: [],
    outputs: ['out'],
    params: ['value'],
    category: 'generator',
    paramDefaults: { value: 0.5 },
  },
  output: {
    label: 'Waveform',
    inputs: ['in0'],
    outputs: [],
    params: [],
    category: 'output',
    paramDefaults: {},
  },
  'audio-out': {
    label: 'Audio Out',
    inputs: ['in'],
    outputs: [],
    params: ['gain'],
    category: 'output',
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
    category: 'midi',
    paramDefaults: { previewFrequency: 440, previewVelocity: 1, previewGate: 1 },
  },
  'midi-cc': {
    label: 'MIDI CC',
    inputs: [],
    outputs: ['out'],
    params: ['channel', 'cc', 'min', 'max'],
    category: 'midi',
    paramDefaults: { channel: 0, cc: 1, min: 0, max: 1 },
    paramStep: { channel: 1, cc: 1 },
  },
  envelope: {
    label: 'Envelope',
    inputs: ['in'],
    outputs: ['out'],
    params: ['attack', 'decay', 'sustain', 'release', 'easing'],
    category: 'shaping',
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
    category: 'output',
    paramDefaults: { channel: 0, gain: 0.3 },
    paramStep: { channel: 1 },
  },
  clamp: {
    label: 'Clamp',
    inputs: ['in'],
    outputs: ['out'],
    params: ['min', 'max'],
    category: 'math',
    paramDefaults: { min: -1, max: 1 },
  },
  remap: {
    label: 'Remap',
    inputs: ['in'],
    outputs: ['out'],
    params: ['inMin', 'inMax', 'outMin', 'outMax'],
    category: 'math',
    paramDefaults: { inMin: -1, inMax: 1, outMin: 0, outMax: 1 },
  },
  round: {
    label: 'Round',
    inputs: ['in'],
    outputs: ['out'],
    params: [],
    category: 'math',
    paramDefaults: {},
  },
  floor: {
    label: 'Floor',
    inputs: ['in'],
    outputs: ['out'],
    params: [],
    category: 'math',
    paramDefaults: {},
  },
  ceil: {
    label: 'Ceil',
    inputs: ['in'],
    outputs: ['out'],
    params: [],
    category: 'math',
    paramDefaults: {},
  },
}

export function getNodeColor(type: NodeType): string {
  return CATEGORY_COLORS[NODE_TEMPLATES[type].category]
}

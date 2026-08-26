import type { EdgeDef, NodeDef } from '../types'

export const CHANNEL_COLORS = [
  '#38bdf8',
  '#f97316',
  '#a3e635',
  '#e879f9',
  '#facc15',
  '#fb7185',
  '#22d3ee',
  '#c084fc',
]

export function channelColor(index: number): string {
  return CHANNEL_COLORS[index % CHANNEL_COLORS.length]
}

// Blender-style auto-extending input list: 'in0', 'in1', ... up through one
// past the highest connected index, so a gap left by disconnecting a middle
// slot stays visible instead of collapsing/renumbering the slots after it.
export function getMultiInputSlots(nodeId: string, edges: EdgeDef[]): string[] {
  let maxIndex = -1
  for (const e of edges) {
    if (e.to !== nodeId) continue
    const match = /^in(\d+)$/.exec(e.toInput)
    if (match) maxIndex = Math.max(maxIndex, Number(match[1]))
  }
  return Array.from({ length: maxIndex + 2 }, (_, i) => `in${i}`)
}

// Shared by the evaluator, a MIDI CC node's own range-bar UI, and the Output
// fullscreen CC overlay -- all three need the exact same live value from the
// same raw ccValues map. There's no "query current value" in Web MIDI, only
// change notifications, so an untouched-this-session knob falls back to the
// last persisted value instead of always reading as `min`.
export function resolveMidiCc(node: NodeDef, ccValues: ReadonlyMap<string, number>): { norm: number; value: number } {
  const channel = node.params.channel ?? 0
  const cc = node.params.cc ?? 1
  const min = node.params.min ?? 0
  const max = node.params.max ?? 1
  const norm = ccValues.get(`${channel}:${cc}`) ?? node.params.lastValue ?? 0
  return { norm, value: min + norm * (max - min) }
}

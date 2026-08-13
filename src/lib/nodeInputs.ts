import type { EdgeDef } from '../types'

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

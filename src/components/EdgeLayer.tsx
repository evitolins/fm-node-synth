import React, { useMemo } from 'react'
import type { NodeDef, EdgeDef, NodeType } from '../types'
import { getMultiInputSlots } from '../lib/nodeInputs'

const NODE_TEMPLATES: Record<NodeType, { label: string; inputs: string[]; params: string[]; color: string }> = {
  sine: { label: 'Sine', inputs: [], params: ['frequency', 'amplitude', 'phase'], color: '#3b82f6' },
  square: { label: 'Square', inputs: [], params: ['frequency', 'amplitude', 'duty'], color: '#ef4444' },
  'ease-in-out': { label: 'Ease In-Out', inputs: [], params: ['amplitude', 'phase'], color: '#10b981' },
  sum: { label: 'Sum', inputs: ['a', 'b'], params: [], color: '#8b5cf6' },
  multiply: { label: 'Multiply', inputs: ['a', 'b'], params: [], color: '#f59e0b' },
  constant: { label: 'Constant', inputs: [], params: ['value'], color: '#64748b' },
  output: { label: 'Output', inputs: ['in0'], params: [], color: '#ec4899' },
  'audio-out': { label: 'Audio Out', inputs: ['in'], params: ['gain'], color: '#06b6d4' },
}

// Constants below are calibrated against actual rendered NodeCard geometry
// (measured via getBoundingClientRect on each node type), not guessed —
// NodeCard has no refs/DOM measurement wired up, so this is the pragmatic
// alternative to keep wire endpoints visually on their port dots.
// Center of the output port dot, measured from the card's left edge — not
// the full 180px card width, since the dot sits inset by the card's padding/
// border before reaching the content edge.
const OUTPUT_PORT_X = 161
const BASE_Y = 40
const INPUT_SPACING = 17
const INPUT_TRAILING_GAP = 20 // gap from the last input row to whatever follows it
const PARAM_ROW_H = 42
// Fixed-height content between a node's input rows and its params (currently
// just Audio Out's Play button).
const EXTRA_CONTENT_H: Partial<Record<NodeType, number>> = {
  'audio-out': 32,
}

// Y-cursor for whatever comes after the input rows (params, or the output
// port on 'sum'/'multiply', which have inputs but no params).
function cursorAfterInputs(inputCount: number, extra: number): number {
  if (inputCount === 0) return BASE_Y + extra
  return BASE_Y + (inputCount - 1) * INPUT_SPACING + INPUT_TRAILING_GAP + extra
}

function getPortY(node: NodeDef, edges: EdgeDef[], portKey: string): number {
  const tmpl = NODE_TEMPLATES[node.type]
  const inputKeys = node.type === 'output' ? getMultiInputSlots(node.id, edges) : tmpl.inputs
  const inputIdx = inputKeys.indexOf(portKey)
  if (inputIdx !== -1) return node.y + BASE_Y + inputIdx * INPUT_SPACING

  const cursor = cursorAfterInputs(inputKeys.length, EXTRA_CONTENT_H[node.type] ?? 0)
  const paramIdx = tmpl.params.indexOf(portKey)
  if (paramIdx !== -1) return node.y + cursor + paramIdx * PARAM_ROW_H
  if (portKey === 'out') return node.y + cursor + tmpl.params.length * PARAM_ROW_H
  return node.y + BASE_Y
}

interface EdgeLayerProps {
  nodes: NodeDef[]
  edges: EdgeDef[]
  dragEdge: { from: string; toX: number; toY: number } | null
}

const EdgeLayer: React.FC<EdgeLayerProps> = ({ nodes, edges, dragEdge }) => {
  const edgePaths = useMemo(() => {
    return edges
      .map((e) => {
        const src = nodes.find((n) => n.id === e.from)
        const dst = nodes.find((n) => n.id === e.to)
        if (!src || !dst) return null
        const x1 = src.x + OUTPUT_PORT_X
        const y1 = getPortY(src, edges, 'out')
        const x2 = dst.x
        const y2 = getPortY(dst, edges, e.toInput)
        const c1x = x1 + 60
        const c2x = x2 - 60
        return {
          id: `${e.from}-${e.to}-${e.toInput}`,
          d: `M${x1},${y1} C${c1x},${y1} ${c2x},${y2} ${x2},${y2}`,
        }
      })
      .filter(Boolean)
  }, [edges, nodes])

  const dragPath = useMemo(() => {
    if (!dragEdge) return null
    const src = nodes.find((n) => n.id === dragEdge.from)
    if (!src) return null
    const x1 = src.x + OUTPUT_PORT_X
    const y1 = getPortY(src, edges, 'out')
    const c1x = x1 + 60
    const c2x = dragEdge.toX - 60
    return `M${x1},${y1} C${c1x},${y1} ${c2x},${dragEdge.toY} ${dragEdge.toX},${dragEdge.toY}`
  }, [dragEdge, nodes, edges])

  return (
    <svg
      style={{
        position: 'absolute',
        inset: 0,
        width: '100%',
        height: '100%',
        pointerEvents: 'none',
        zIndex: 0,
      }}
    >
      {edgePaths.map((ep) => (
        <path key={ep!.id} d={ep!.d} fill="none" stroke="#475569" strokeWidth={2} />
      ))}
      {dragPath && (
        <path d={dragPath} fill="none" stroke="#38bdf8" strokeWidth={2} strokeDasharray="5,5" />
      )}
    </svg>
  )
}

export default EdgeLayer

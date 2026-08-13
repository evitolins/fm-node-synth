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

const HEADER_Y = 40
const INPUT_ROW_H = 20
const PARAM_ROW_H = 34
// Fixed-height content that sits between a node's input rows and its params
// (currently just Audio Out's Play button) — needed to offset param port
// positions since params are wireable too now.
const EXTRA_CONTENT_H: Partial<Record<NodeType, number>> = {
  'audio-out': 30,
}

function getPortY(dst: NodeDef, edges: EdgeDef[], toInput: string): number {
  const tmpl = NODE_TEMPLATES[dst.type]
  const inputKeys = dst.type === 'output' ? getMultiInputSlots(dst.id, edges) : tmpl.inputs
  const inputIdx = inputKeys.indexOf(toInput)
  if (inputIdx !== -1) return dst.y + HEADER_Y + inputIdx * INPUT_ROW_H
  const paramIdx = tmpl.params.indexOf(toInput)
  if (paramIdx !== -1) {
    const afterInputs = inputKeys.length > 0 ? inputKeys.length * INPUT_ROW_H + 8 : 0
    return dst.y + HEADER_Y + afterInputs + (EXTRA_CONTENT_H[dst.type] ?? 0) + paramIdx * PARAM_ROW_H
  }
  return dst.y + HEADER_Y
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
        const x1 = src.x + 180
        const y1 = src.y + 110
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
    const x1 = src.x + 180
    const y1 = src.y + 110
    const c1x = x1 + 60
    const c2x = dragEdge.toX - 60
    return `M${x1},${y1} C${c1x},${y1} ${c2x},${dragEdge.toY} ${dragEdge.toX},${dragEdge.toY}`
  }, [dragEdge, nodes])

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

import React, { useMemo } from 'react'
import type { NodeDef, EdgeDef, NodeType } from '../types'
import { getMultiInputSlots } from '../lib/nodeInputs'
import { NODE_TEMPLATES } from '../lib/nodeTemplates'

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
// Output rows are the same single-line dot+label shape as input rows (just
// right-aligned), so this reuses INPUT_SPACING — verified against
// getBoundingClientRect on 'midi-note' (3 outputs): rendered spacing matched
// exactly, wire endpoints landed within 2px of the actual port centers.
const OUTPUT_SPACING = INPUT_SPACING
// Fixed-height content between a node's input rows and its params (currently
// just Audio Out's Play button).
const EXTRA_CONTENT_H: Partial<Record<NodeType, number>> = {
  'audio-out': 32,
}

// Y-cursor for whatever comes after the input rows (params, or outputs on a
// node with inputs but no params, like 'sum'/'multiply').
function cursorAfterInputs(inputCount: number, extra: number): number {
  if (inputCount === 0) return BASE_Y + extra
  return BASE_Y + (inputCount - 1) * INPUT_SPACING + INPUT_TRAILING_GAP + extra
}

function getInputPortY(node: NodeDef, edges: EdgeDef[], portKey: string): number {
  const tmpl = NODE_TEMPLATES[node.type]
  const inputKeys = node.type === 'output' ? getMultiInputSlots(node.id, edges) : tmpl.inputs
  const inputIdx = inputKeys.indexOf(portKey)
  if (inputIdx !== -1) return node.y + BASE_Y + inputIdx * INPUT_SPACING

  const cursor = cursorAfterInputs(inputKeys.length, EXTRA_CONTENT_H[node.type] ?? 0)
  const paramIdx = tmpl.params.indexOf(portKey)
  if (paramIdx !== -1) return node.y + cursor + paramIdx * PARAM_ROW_H
  return node.y + BASE_Y
}

function getOutputPortY(node: NodeDef, edges: EdgeDef[], portKey: string): number {
  const tmpl = NODE_TEMPLATES[node.type]
  const inputKeys = node.type === 'output' ? getMultiInputSlots(node.id, edges) : tmpl.inputs
  const cursor = cursorAfterInputs(inputKeys.length, EXTRA_CONTENT_H[node.type] ?? 0)
  const afterParams = cursor + tmpl.params.length * PARAM_ROW_H
  const outputIdx = Math.max(tmpl.outputs.indexOf(portKey), 0)
  return node.y + afterParams + outputIdx * OUTPUT_SPACING
}

interface EdgeLayerProps {
  nodes: NodeDef[]
  edges: EdgeDef[]
  dragEdge: { from: string; fromOutput: string; toX: number; toY: number } | null
}

const EdgeLayer: React.FC<EdgeLayerProps> = ({ nodes, edges, dragEdge }) => {
  const edgePaths = useMemo(() => {
    return edges
      .map((e) => {
        const src = nodes.find((n) => n.id === e.from)
        const dst = nodes.find((n) => n.id === e.to)
        if (!src || !dst) return null
        const x1 = src.x + OUTPUT_PORT_X
        const y1 = getOutputPortY(src, edges, e.fromOutput ?? 'out')
        const x2 = dst.x
        const y2 = getInputPortY(dst, edges, e.toInput)
        const c1x = x1 + 60
        const c2x = x2 - 60
        return {
          id: `${e.from}-${e.fromOutput ?? 'out'}-${e.to}-${e.toInput}`,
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
    const y1 = getOutputPortY(src, edges, dragEdge.fromOutput)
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

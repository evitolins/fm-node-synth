import type { Node, Edge, Connection } from '@xyflow/react'
import type { NodeDef, EdgeDef, NodeType } from '../types'

export const PATCH_NODE_TYPE = 'patchNode'

export interface PatchNodeData extends Record<string, unknown> {
  nodeType: NodeType
}

export type PatchFlowNode = Node<PatchNodeData, typeof PATCH_NODE_TYPE>

// Every `NODE_TEMPLATES` entry keeps `inputs`, `outputs`, and `params` as
// disjoint key sets (verified across all 16 templates) — that's what lets a
// Handle's `id` be the raw template key with no prefix, so
// `EdgeDef.toInput`/`fromOutput` map straight across with no translation in
// either direction. If a future template ever gives one node an input and a
// param with the same key, prefer renaming one over reintroducing a prefix.

export function toFlowNode(n: NodeDef, selected: boolean): PatchFlowNode {
  return {
    id: n.id,
    type: PATCH_NODE_TYPE,
    position: { x: n.x, y: n.y },
    data: { nodeType: n.type },
    selected,
  }
}

export function edgeId(from: string, fromOutput: string, to: string, toInput: string): string {
  return `${from}:${fromOutput}->${to}:${toInput}`
}

export function toFlowEdge(e: EdgeDef, selected: boolean): Edge {
  const fromOutput = e.fromOutput ?? 'out'
  return {
    id: edgeId(e.from, fromOutput, e.to, e.toInput),
    source: e.from,
    sourceHandle: fromOutput,
    target: e.to,
    targetHandle: e.toInput,
    selected,
  }
}

export function connectionToEdgeDef(c: Connection): EdgeDef {
  return {
    from: c.source,
    fromOutput: c.sourceHandle ?? 'out',
    to: c.target,
    toInput: c.targetHandle!,
  }
}

import { useCallback } from 'react'
import type { NodeDef, EdgeDef } from '../types'

export function evaluateNode(
  node: NodeDef,
  nodes: NodeDef[],
  edges: EdgeDef[],
  t: number,
  visited = new Set<string>()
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
    return evaluateNode(src, nodes, edges, t, new Set(visited))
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
      return getInput('a') + getInput('b')
    case 'multiply':
      return getInput('a') * getInput('b')
    case 'output':
      // Output is a pure sink now — CurvePreview evaluates each connected
      // input edge's source directly to render one line per channel.
      return 0
    case 'audio-out':
      return getInput('in')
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
  t = 0
): number {
  const edge = edges.find((e) => e.to === node.id && e.toInput === key)
  if (!edge) return fallback
  const src = nodes.find((n) => n.id === edge.from)
  if (!src) return fallback
  return evaluateNode(src, nodes, edges, t)
}

export function useEvaluator() {
  return { evaluateNode: useCallback(evaluateNode, []) }
}

import { useCallback } from 'react'
import type { NodeDef, EdgeDef } from '../types'

export function useEvaluator() {
  const evaluateNode = useCallback(
    (node: NodeDef, nodes: NodeDef[], edges: EdgeDef[], t: number, visited = new Set<string>()): number => {
      if (visited.has(node.id)) return 0
      visited.add(node.id)

      const getInput = (inputName: string): number => {
        const edge = edges.find((e) => e.to === node.id && e.toInput === inputName)
        if (!edge) return 0
        const src = nodes.find((n) => n.id === edge.from)
        if (!src) return 0
        return evaluateNode(src, nodes, edges, t, new Set(visited))
      }

      switch (node.type) {
        case 'constant':
          return node.params.value ?? 0
        case 'sine': {
          const freq = node.params.frequency ?? 1
          const amp = node.params.amplitude ?? 1
          const phase = node.params.phase ?? 0
          return amp * Math.sin(2 * Math.PI * freq * t + phase)
        }
        case 'square': {
          const freq = node.params.frequency ?? 1
          const amp = node.params.amplitude ?? 1
          const duty = node.params.duty ?? 0.5
          return ((t * freq + 0.25) % 1 < duty ? 1 : -1) * amp
        }
        case 'ease-in-out': {
          const x = (t + (node.params.phase ?? 0)) % 1
          const y = x < 0.5 ? 2 * x * x : 1 - Math.pow(-2 * x + 2, 2) / 2
          return (y - 0.5) * 2 * (node.params.amplitude ?? 1)
        }
        case 'sum':
          return getInput('a') + getInput('b')
        case 'multiply':
          return getInput('a') * getInput('b')
        case 'output':
          return getInput('in')
        default:
          return 0
      }
    },
    []
  )

  return { evaluateNode }
}
